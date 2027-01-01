const env = require("#config/env.js");
const redisConfig = require("#config/redis.js");
const ApiError = require("#utils/ApiError.js");
const { resolveClientIp } = require("#utils/clientIp.js");
const { todayDateOnly } = require("#utils/dateOnly.js");

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const DAY_KEY_TTL_MS = 25 * 60 * 60 * 1000; // 25h để bao phủ trọn ngày GMT+7 trên Redis

/**
 * Lua Script nguyên tử 1-RTT kiểm tra đồng thời cả 4 tầng bảo vệ AI:
 * - Nếu vi phạm bất kỳ tầng nào (1..4) -> KHÔNG tăng bất kỳ bộ đếm nào, trả [0, tier, retrySec, 0, 0].
 * - Nếu cả 4 tầng hợp lệ -> INCR đồng thời cả 4 key kèm PEXPIRE (key conc có lease TTL tự nhả nếu crash).
 */
const AI_ACQUIRE_LUA = `
local gVal = tonumber(redis.call("GET", KEYS[1]) or "0")
local maxGlobal = tonumber(ARGV[1])
if gVal >= maxGlobal then
  local pttl = redis.call("PTTL", KEYS[1])
  local retrySec = (pttl and pttl > 0) and math.ceil(pttl / 1000) or 3600
  return {0, 1, retrySec, 0, 0}
end

local cVal = tonumber(redis.call("GET", KEYS[2]) or "0")
local maxConc = tonumber(ARGV[2])
if cVal >= maxConc then
  local pttl = redis.call("PTTL", KEYS[2])
  local retrySec = (pttl and pttl > 0) and math.min(15, math.ceil(pttl / 1000)) or 5
  return {0, 2, retrySec, 0, 0}
end

local mVal = tonumber(redis.call("GET", KEYS[3]) or "0")
local maxMin = tonumber(ARGV[3])
if mVal >= maxMin then
  local pttl = redis.call("PTTL", KEYS[3])
  local retrySec = (pttl and pttl > 0) and math.ceil(pttl / 1000) or 60
  return {0, 3, retrySec, 0, 0}
end

local dVal = tonumber(redis.call("GET", KEYS[4]) or "0")
local maxDay = tonumber(ARGV[4])
if dVal >= maxDay then
  local pttl = redis.call("PTTL", KEYS[4])
  local retrySec = (pttl and pttl > 0) and math.ceil(pttl / 1000) or 3600
  return {0, 4, retrySec, 0, 0}
end

local dayTtlMs = tonumber(ARGV[5])
local concLeaseMs = tonumber(ARGV[6])
local minWindowMs = tonumber(ARGV[7])

local nextG = redis.call("INCR", KEYS[1])
if nextG == 1 or redis.call("PTTL", KEYS[1]) < 0 then
  redis.call("PEXPIRE", KEYS[1], dayTtlMs)
end

redis.call("INCR", KEYS[2])
redis.call("PEXPIRE", KEYS[2], concLeaseMs)

local nextM = redis.call("INCR", KEYS[3])
if nextM == 1 or redis.call("PTTL", KEYS[3]) < 0 then
  redis.call("PEXPIRE", KEYS[3], minWindowMs)
end

local nextD = redis.call("INCR", KEYS[4])
if nextD == 1 or redis.call("PTTL", KEYS[4]) < 0 then
  redis.call("PEXPIRE", KEYS[4], dayTtlMs)
end

local remMin = math.max(0, maxMin - nextM)
local remDay = math.max(0, maxDay - nextD)
return {1, 0, 0, remMin, remDay}
`;

const AI_RELEASE_CONC_LUA = `
local cur = tonumber(redis.call("GET", KEYS[1]) or "0")
if cur <= 1 then
  redis.call("DEL", KEYS[1])
  return 0
end
return redis.call("DECR", KEYS[1])
`;

function createInMemoryRateLimitStore() {
  const minuteBuckets = new Map();
  const dailyBuckets = new Map();
  const activeStreams = new Map();
  let globalDayState = { dayKey: "", count: 0 };
  let opCounter = 0;

  function sweepExpired(nowMs, currentDayKey) {
    for (const [key, bucket] of minuteBuckets.entries()) {
      if (bucket.resetAt <= nowMs) {
        minuteBuckets.delete(key);
      }
    }
    for (const [key, bucket] of dailyBuckets.entries()) {
      if (bucket.dayKey !== currentDayKey || bucket.expiresAt <= nowMs) {
        dailyBuckets.delete(key);
      }
    }
  }

  return {
    minuteBuckets,
    dailyBuckets,
    activeStreams,
    getGlobalCount(dayKey) {
      if (globalDayState.dayKey !== dayKey) {
        globalDayState = { dayKey, count: 0 };
      }
      return globalDayState.count;
    },
    incrementGlobalCount(dayKey) {
      if (globalDayState.dayKey !== dayKey) {
        globalDayState = { dayKey, count: 0 };
      }
      globalDayState.count += 1;
      return globalDayState.count;
    },
    maybeSweep(nowMs, dayKey) {
      opCounter += 1;
      if (opCounter % 100 === 0) {
        sweepExpired(nowMs, dayKey);
      }
    },
    reset() {
      minuteBuckets.clear();
      dailyBuckets.clear();
      activeStreams.clear();
      globalDayState = { dayKey: "", count: 0 };
      opCounter = 0;
    },
  };
}

const defaultStore = createInMemoryRateLimitStore();
const trackedDefaultRedisKeys = new Set();
let instanceCounter = 0;
let aiRateLimitEnabledOverride = null;

function isAiRateLimitActive(explicitEnabled) {
  if (typeof explicitEnabled === "function") {
    return Boolean(explicitEnabled());
  }
  if (explicitEnabled !== undefined) {
    return Boolean(explicitEnabled);
  }
  if (aiRateLimitEnabledOverride !== null) {
    return Boolean(aiRateLimitEnabledOverride);
  }
  const rawEnvFlag = String(process.env.AI_RATE_LIMIT_ENABLED ?? "").trim().toLowerCase();
  if (["false", "0", "no", "off"].includes(rawEnvFlag)) {
    return false;
  }
  return true;
}

function buildTierRejectionError(tier, { isAuthUser, maxPerMin, maxPerDay, userPerDay }) {
  switch (tier) {
    case 1:
      return ApiError.tooManyRequests(
        "Hệ thống Trợ lý AI đã đạt ngưỡng phục vụ tối đa trong ngày. Vui lòng quay lại vào ngày mai.",
        { code: "AI_GLOBAL_DAILY_LIMIT_EXCEEDED" }
      );
    case 2:
      return ApiError.tooManyRequests(
        "Bạn đang có một phiên AI đang trả lời. Vui lòng đợi hoàn tất hoặc bấm 'Dừng tạo' trước khi gửi câu mới.",
        { code: "AI_CONCURRENT_STREAM_LIMIT" }
      );
    case 3:
      return ApiError.tooManyRequests(
        `Bạn gửi câu hỏi quá nhanh (tối đa ${maxPerMin} lượt/phút). Vui lòng chờ ít giây rồi thử lại.`,
        { code: "AI_BURST_RATE_LIMIT" }
      );
    case 4:
    default: {
      const hint = isAuthUser
        ? `Bạn đã sử dụng hết ${maxPerDay} lượt hỏi AI trong ngày hôm nay.`
        : `Khách chưa đăng nhập được hỏi tối đa ${maxPerDay} lượt/ngày. Vui lòng đăng nhập tài khoản để nâng hạn mức lên ${userPerDay} lượt/ngày.`;
      return ApiError.tooManyRequests(hint, {
        code: "AI_DAILY_QUOTA_EXCEEDED",
      });
    }
  }
}

/**
 * Middleware kiểm soát tần suất & ngân sách AI 4 tầng bảo vệ (Atomic Redis Lua + Memory Fallback):
 * 1. Cầu dao tổng toàn hệ thống (`AI_GLOBAL_DAILY_LIMIT`, mặc định 2000 lượt/ngày).
 * 2. Giới hạn luồng Stream đồng thời (`userConcurrent` = 1, `guestConcurrent` = 2) có lease TTL tự hồi phục.
 * 3. Giới hạn Burst theo phút (`userPerMin` = 12, `guestPerMin` = 5).
 * 4. Hạn mức ngày theo từng User / IP (`userPerDay` = 50, `guestPerDay` = 10).
 */
function createAiRateLimiter(overrides = {}) {
  instanceCounter += 1;
  const scope = overrides.scope || `inst_${instanceCounter}`;
  const isDefaultInstance = scope === "default";

  const cfg = {
    globalPerDay: overrides.globalPerDay ?? env.ai.rateLimit.globalPerDay,
    guestPerMin: overrides.guestPerMin ?? env.ai.rateLimit.guestPerMin,
    guestPerDay: overrides.guestPerDay ?? env.ai.rateLimit.guestPerDay,
    guestConcurrent: overrides.guestConcurrent ?? env.ai.rateLimit.guestConcurrent,
    userPerMin: overrides.userPerMin ?? env.ai.rateLimit.userPerMin,
    userPerDay: overrides.userPerDay ?? env.ai.rateLimit.userPerDay,
    userConcurrent: overrides.userConcurrent ?? env.ai.rateLimit.userConcurrent,
    concLeaseMs:
      overrides.concLeaseMs ?? Math.max(60_000, (env.ai.requestTimeoutMs || 60_000) + 30_000),
  };

  const hasExplicitMemoryOnlyStore = Boolean(overrides.store && !overrides.useRedis);
  const store = overrides.store || createInMemoryRateLimitStore();
  const getRedis = overrides.getReadyRedis || redisConfig.getReadyRedis;
  const buildKey = overrides.redisKey || redisConfig.redisKey;

  return async function aiRateLimitMiddleware(req, res, next) {
    try {
      if (!isAiRateLimitActive(overrides.enabled)) {
        return next();
      }

      const nowMs = Date.now();
      const dayKey = todayDateOnly(env.scheduler.timezone);

      const isAuthUser = Boolean(req.user?.id);
      const actorKey = isAuthUser ? `user:${req.user.id}` : `ip:${resolveClientIp(req)}`;

      const maxConcurrent = isAuthUser ? cfg.userConcurrent : cfg.guestConcurrent;
      const maxPerMin = isAuthUser ? cfg.userPerMin : cfg.guestPerMin;
      const maxPerDay = isAuthUser ? cfg.userPerDay : cfg.guestPerDay;

      const redis = hasExplicitMemoryOnlyStore ? null : getRedis();

      if (redis) {
        try {
          const globalKey = buildKey("rl", "ai", scope, "global", dayKey);
          const concKey = buildKey("rl", "ai", scope, "conc", actorKey);
          const minKey = buildKey("rl", "ai", scope, "min", actorKey);
          const dayActorKey = buildKey("rl", "ai", scope, "day", dayKey, actorKey);

          if (isDefaultInstance && trackedDefaultRedisKeys.size < 4000) {
            trackedDefaultRedisKeys.add(globalKey);
            trackedDefaultRedisKeys.add(concKey);
            trackedDefaultRedisKeys.add(minKey);
            trackedDefaultRedisKeys.add(dayActorKey);
          }

          const luaRes = await redis.eval(
            AI_ACQUIRE_LUA,
            4,
            globalKey,
            concKey,
            minKey,
            dayActorKey,
            cfg.globalPerDay,
            maxConcurrent,
            maxPerMin,
            maxPerDay,
            DAY_KEY_TTL_MS,
            cfg.concLeaseMs,
            MINUTE_MS
          );

          const allowed = Number(luaRes?.[0]) === 1;
          const tier = Number(luaRes?.[1]) || 0;
          const retryAfterSec = Math.max(1, Number(luaRes?.[2]) || 60);
          const remainingMin = Math.max(0, Number(luaRes?.[3]) || 0);
          const remainingDay = Math.max(0, Number(luaRes?.[4]) || 0);

          if (!allowed) {
            if (typeof res?.setHeader === "function") {
              res.setHeader("Retry-After", String(retryAfterSec));
            }
            return next(
              buildTierRejectionError(tier, {
                isAuthUser,
                maxPerMin,
                maxPerDay,
                userPerDay: cfg.userPerDay,
              })
            );
          }

          // Cờ idempotency `released`: đảm bảo chỉ gọi Lua Release tối đa 1 lần dù cả finish & close cùng phát
          let released = false;
          const releaseRedisConcurrent = () => {
            if (released) return;
            released = true;
            Promise.resolve(redis.eval(AI_RELEASE_CONC_LUA, 1, concKey)).catch(() => {});
          };

          if (typeof res?.on === "function") {
            res.on("close", releaseRedisConcurrent);
            res.on("finish", releaseRedisConcurrent);
          }

          if (typeof res?.setHeader === "function") {
            res.setHeader("X-RateLimit-Limit", String(maxPerMin));
            res.setHeader("X-RateLimit-Remaining-Minute", String(remainingMin));
            res.setHeader("X-RateLimit-Remaining-Day", String(remainingDay));
          }

          return next();
        } catch (_redisErr) {
          // Rớt mạng Redis giữa chừng -> chuyển mượt xuống Memory Store bên dưới
        }
      }

      // --- Nhánh Memory Fallback (hoặc khi Redis tắt ở dev/test) ---
      store.maybeSweep(nowMs, dayKey);

      const currentGlobal = store.getGlobalCount(dayKey);
      if (currentGlobal >= cfg.globalPerDay) {
        if (typeof res?.setHeader === "function") {
          res.setHeader("Retry-After", "3600");
        }
        return next(
          buildTierRejectionError(1, {
            isAuthUser,
            maxPerMin,
            maxPerDay,
            userPerDay: cfg.userPerDay,
          })
        );
      }

      const currentActive = store.activeStreams.get(actorKey) || 0;
      if (currentActive >= maxConcurrent) {
        if (typeof res?.setHeader === "function") {
          res.setHeader("Retry-After", "5");
        }
        return next(
          buildTierRejectionError(2, {
            isAuthUser,
            maxPerMin,
            maxPerDay,
            userPerDay: cfg.userPerDay,
          })
        );
      }

      let minBucket = store.minuteBuckets.get(actorKey);
      if (!minBucket || minBucket.resetAt <= nowMs) {
        minBucket = { count: 0, resetAt: nowMs + MINUTE_MS };
      }
      if (minBucket.count >= maxPerMin) {
        if (typeof res?.setHeader === "function") {
          const retrySec = Math.max(1, Math.ceil((minBucket.resetAt - nowMs) / 1000));
          res.setHeader("Retry-After", String(retrySec));
        }
        return next(
          buildTierRejectionError(3, {
            isAuthUser,
            maxPerMin,
            maxPerDay,
            userPerDay: cfg.userPerDay,
          })
        );
      }

      let dayBucket = store.dailyBuckets.get(actorKey);
      if (!dayBucket || dayBucket.dayKey !== dayKey) {
        dayBucket = { dayKey, count: 0, expiresAt: nowMs + DAY_MS };
      }
      if (dayBucket.count >= maxPerDay) {
        if (typeof res?.setHeader === "function") {
          const retrySec = Math.max(1, Math.ceil((dayBucket.expiresAt - nowMs) / 1000));
          res.setHeader("Retry-After", String(retrySec));
        }
        return next(
          buildTierRejectionError(4, {
            isAuthUser,
            maxPerMin,
            maxPerDay,
            userPerDay: cfg.userPerDay,
          })
        );
      }

      minBucket.count += 1;
      store.minuteBuckets.set(actorKey, minBucket);

      dayBucket.count += 1;
      store.dailyBuckets.set(actorKey, dayBucket);

      store.incrementGlobalCount(dayKey);
      store.activeStreams.set(actorKey, currentActive + 1);

      let released = false;
      const releaseMemoryConcurrent = () => {
        if (released) return;
        released = true;
        const active = store.activeStreams.get(actorKey) || 0;
        if (active <= 1) {
          store.activeStreams.delete(actorKey);
        } else {
          store.activeStreams.set(actorKey, active - 1);
        }
      };

      if (typeof res?.on === "function") {
        res.on("close", releaseMemoryConcurrent);
        res.on("finish", releaseMemoryConcurrent);
      }

      if (typeof res?.setHeader === "function") {
        res.setHeader("X-RateLimit-Limit", String(maxPerMin));
        res.setHeader(
          "X-RateLimit-Remaining-Minute",
          String(Math.max(0, maxPerMin - minBucket.count))
        );
        res.setHeader(
          "X-RateLimit-Remaining-Day",
          String(Math.max(0, maxPerDay - dayBucket.count))
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

const aiRateLimit = createAiRateLimiter({
  scope: "default",
  store: defaultStore,
  useRedis: true,
});

function setAiRateLimitEnabledForTest(enabledOrNull = null) {
  aiRateLimitEnabledOverride = enabledOrNull === null ? null : Boolean(enabledOrNull);
}

function resetAiRateLimitStore() {
  defaultStore.reset();

  if (trackedDefaultRedisKeys.size === 0) {
    return Promise.resolve();
  }

  const keys = Array.from(trackedDefaultRedisKeys);
  trackedDefaultRedisKeys.clear();

  const redis = redisConfig.getReadyRedis();
  if (!redis) {
    return Promise.resolve();
  }

  return Promise.resolve(redis.del(...keys)).catch(() => {});
}

module.exports = {
  AI_ACQUIRE_LUA,
  AI_RELEASE_CONC_LUA,
  createInMemoryRateLimitStore,
  createAiRateLimiter,
  aiRateLimit,
  setAiRateLimitEnabledForTest,
  resetAiRateLimitStore,
};
