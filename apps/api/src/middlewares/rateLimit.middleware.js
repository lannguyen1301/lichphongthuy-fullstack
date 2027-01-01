const env = require("#config/env.js");
const redisConfig = require("#config/redis.js");
const ApiError = require("#utils/ApiError.js");
const { resolveClientIp } = require("#utils/clientIp.js");

/**
 * Lua Script đếm cửa sổ nguyên tử trên Redis (INCR + PEXPIRE + PTTL trong 1 RTT).
 * Tự động khôi phục PEXPIRE nếu phát hiện key bị mất TTL (`pttl < 0`).
 */
const WINDOW_RATE_LIMIT_LUA = `
local current = redis.call("INCR", KEYS[1])
local windowMs = tonumber(ARGV[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], windowMs)
end
local pttl = redis.call("PTTL", KEYS[1])
if not pttl or pttl < 0 then
  redis.call("PEXPIRE", KEYS[1], windowMs)
  pttl = windowMs
end
return {current, pttl}
`;

function createInMemoryWindowStore(maxEntries = 5000) {
  const buckets = new Map();
  let opCounter = 0;

  function sweepExpired(nowMs) {
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAtMs <= nowMs) {
        buckets.delete(key);
      }
    }
  }

  return {
    increment(key, windowMs, nowMs = Date.now()) {
      opCounter += 1;
      if (opCounter % 200 === 0 || buckets.size >= maxEntries) {
        sweepExpired(nowMs);
        while (buckets.size >= maxEntries) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey === undefined) break;
          buckets.delete(oldestKey);
        }
      }

      let bucket = buckets.get(key);
      if (!bucket || bucket.resetAtMs <= nowMs) {
        bucket = {
          count: 0,
          resetAtMs: nowMs + windowMs,
        };
      }

      bucket.count += 1;
      buckets.set(key, bucket);

      return {
        current: bucket.count,
        ttlMs: Math.max(1, bucket.resetAtMs - nowMs),
      };
    },
    clear() {
      buckets.clear();
      opCounter = 0;
    },
    size() {
      return buckets.size;
    },
  };
}

const sharedMemoryStore = createInMemoryWindowStore(5000);
const trackedRedisKeys = new Set();
let testEnabledOverride = null;

function isGeneralRateLimitActive(explicitEnabled) {
  if (typeof explicitEnabled === "function") {
    return Boolean(explicitEnabled());
  }
  if (explicitEnabled !== undefined) {
    return Boolean(explicitEnabled);
  }
  if (testEnabledOverride !== null) {
    return Boolean(testEnabledOverride);
  }
  return Boolean(env.rateLimit.enabled);
}

function resolveActorKey(req, keyStrategy) {
  if (typeof keyStrategy === "function") {
    return String(keyStrategy(req) || "unknown");
  }
  if (keyStrategy === "user_or_ip") {
    return req.user?.id ? `user:${req.user.id}` : `ip:${resolveClientIp(req)}`;
  }
  return `ip:${resolveClientIp(req)}`;
}

/**
 * Khởi tạo General HTTP Rate Limiter nguyên tử (Redis Lua + Memory Fallback).
 * Bọc try/catch đầy đủ để an toàn tuyệt đối trên Express 4.
 */
function createRateLimiter(options = {}) {
  const scope = String(options.scope || "general").trim();
  const windowMs = Math.max(100, Number(options.windowMs) || 60_000);
  const maxOption = options.max ?? 30;
  const keyStrategy = options.keyStrategy || "ip";
  const code = options.code || "TOO_MANY_REQUESTS";
  const message =
    options.message || "Tần suất gửi yêu cầu vượt quá giới hạn cho phép. Vui lòng thử lại sau.";
  const memoryStore = options.memoryStore || sharedMemoryStore;
  const getRedis = options.getReadyRedis || redisConfig.getReadyRedis;
  const buildKey = options.redisKey || redisConfig.redisKey;

  return async function rateLimitMiddleware(req, res, next) {
    try {
      if (!isGeneralRateLimitActive(options.enabled)) {
        return next();
      }

      const maxLimit =
        typeof maxOption === "function"
          ? Math.max(1, Number(maxOption(req)) || 1)
          : Math.max(1, Number(maxOption) || 1);

      const actorKey = resolveActorKey(req, keyStrategy);
      const nowMs = Date.now();
      const redisBucketKey = buildKey("rl", "gen", scope, actorKey);

      let current;
      let ttlMs;

      const redis = getRedis();
      if (redis) {
        try {
          if (trackedRedisKeys.size < 5000) {
            trackedRedisKeys.add(redisBucketKey);
          }
          const luaRes = await redis.eval(WINDOW_RATE_LIMIT_LUA, 1, redisBucketKey, windowMs);
          current = Number(luaRes?.[0]) || 1;
          ttlMs = Math.max(1, Number(luaRes?.[1]) || windowMs);
        } catch (_redisErr) {
          // Redis mất kết nối giữa chừng -> fallback xuống Memory Store
        }
      }

      if (current === undefined) {
        const memRes = memoryStore.increment(`${scope}:${actorKey}`, windowMs, nowMs);
        current = memRes.current;
        ttlMs = memRes.ttlMs;
      }

      const remaining = Math.max(0, maxLimit - current);
      const resetUnixSec = Math.ceil((nowMs + ttlMs) / 1000);
      const retryAfterSec = Math.max(1, Math.ceil(ttlMs / 1000));

      if (typeof res?.setHeader === "function") {
        res.setHeader("X-RateLimit-Limit", String(maxLimit));
        res.setHeader("X-RateLimit-Remaining", String(remaining));
        res.setHeader("X-RateLimit-Reset", String(resetUnixSec));
      }

      if (current > maxLimit) {
        if (typeof res?.setHeader === "function") {
          res.setHeader("Retry-After", String(retryAfterSec));
        }
        return next(
          ApiError.tooManyRequests(message, {
            code,
          })
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

// 1. Auth nghiêm ngặt (đăng nhập, đăng ký, quên/đặt lại mật khẩu, xác thực email)
const authStrictRateLimit = createRateLimiter({
  scope: "auth_strict",
  windowMs: env.rateLimit.authWindowMs,
  max: () => env.rateLimit.authMax,
  keyStrategy: "ip",
  code: "AUTH_RATE_LIMIT_EXCEEDED",
  message: "Quá nhiều yêu cầu xác thực từ địa chỉ IP của bạn. Vui lòng thử lại sau ít phút.",
});

// 2. Auth phiên (refresh, logout, logout-all)
const authSessionRateLimit = createRateLimiter({
  scope: "auth_session",
  windowMs: env.rateLimit.authWindowMs,
  max: () => env.rateLimit.authRefreshMax,
  keyStrategy: "ip",
  code: "AUTH_RATE_LIMIT_EXCEEDED",
  message: "Tần suất làm mới phiên vượt quá giới hạn cho phép. Vui lòng thử lại sau ít giây.",
});

// 3. Upload & xóa tệp (Avatar + Ảnh mặt bằng nhà — chạy trước Multer để bảo vệ RAM/băng thông)
const uploadRateLimit = createRateLimiter({
  scope: "upload",
  windowMs: env.rateLimit.uploadWindowMs,
  max: () => env.rateLimit.uploadMax,
  keyStrategy: "user_or_ip",
  code: "UPLOAD_RATE_LIMIT_EXCEEDED",
  message: "Bạn thao tác tải tệp quá nhanh. Vui lòng chờ vài phút rồi thử lại.",
});

// 4. Tra cứu Huyền học (SIM, Kỳ Môn, Phi Tinh — phân biệt hạn mức Guest IP vs User đăng nhập)
const divinationRateLimit = createRateLimiter({
  scope: "divination",
  windowMs: env.rateLimit.divinationWindowMs,
  max: (req) =>
    req.user?.id ? env.rateLimit.divinationUserMax : env.rateLimit.divinationGuestMax,
  keyStrategy: "user_or_ip",
  code: "DIVINATION_RATE_LIMIT_EXCEEDED",
  message: "Tần suất tra cứu vượt quá giới hạn cho phép. Vui lòng chờ ít giây rồi thử lại.",
});

function setGeneralRateLimitEnabledForTest(enabledOrNull = null) {
  testEnabledOverride = enabledOrNull === null ? null : Boolean(enabledOrNull);
}

function resetGeneralRateLimitStore() {
  sharedMemoryStore.clear();

  if (trackedRedisKeys.size === 0) {
    return Promise.resolve();
  }

  const keys = Array.from(trackedRedisKeys);
  trackedRedisKeys.clear();

  const redis = redisConfig.getReadyRedis();
  if (!redis) {
    return Promise.resolve();
  }

  return Promise.resolve(redis.del(...keys)).catch(() => {});
}

module.exports = {
  WINDOW_RATE_LIMIT_LUA,
  createInMemoryWindowStore,
  createRateLimiter,
  authStrictRateLimit,
  authSessionRateLimit,
  uploadRateLimit,
  divinationRateLimit,
  setGeneralRateLimitEnabledForTest,
  resetGeneralRateLimitStore,
};
