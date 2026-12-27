const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const { todayDateOnly } = require("#utils/dateOnly.js");

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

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

function resolveClientIp(req) {
  if (req?.ip) return String(req.ip).trim();
  const xff =
    typeof req?.get === "function"
      ? req.get("x-forwarded-for")
      : req?.headers?.["x-forwarded-for"];
  if (xff && typeof xff === "string") {
    return xff.split(",")[0].trim() || "unknown";
  }
  return req?.socket?.remoteAddress || "unknown";
}

/**
 * Middleware kiểm soát tần suất & ngân sách AI 4 tầng bảo vệ:
 * 1. Cầu dao tổng toàn hệ thống (`AI_GLOBAL_DAILY_LIMIT`, mặc định 2000 lượt/ngày) — chống bot đổi IP đốt token.
 * 2. Giới hạn luồng Stream đồng thời (`userConcurrent` = 1, `guestConcurrent` = 2).
 * 3. Giới hạn Burst theo phút (`userPerMin` = 12, `guestPerMin` = 5).
 * 4. Hạn mức ngày theo từng User / IP (`userPerDay` = 50, `guestPerDay` = 10).
 */
function createAiRateLimiter(overrides = {}) {
  const cfg = {
    globalPerDay: overrides.globalPerDay ?? env.ai.rateLimit.globalPerDay,
    guestPerMin: overrides.guestPerMin ?? env.ai.rateLimit.guestPerMin,
    guestPerDay: overrides.guestPerDay ?? env.ai.rateLimit.guestPerDay,
    guestConcurrent: overrides.guestConcurrent ?? env.ai.rateLimit.guestConcurrent,
    userPerMin: overrides.userPerMin ?? env.ai.rateLimit.userPerMin,
    userPerDay: overrides.userPerDay ?? env.ai.rateLimit.userPerDay,
    userConcurrent: overrides.userConcurrent ?? env.ai.rateLimit.userConcurrent,
  };

  const store = overrides.store || createInMemoryRateLimitStore();

  return function aiRateLimitMiddleware(req, res, next) {
    const nowMs = Date.now();
    const dayKey = todayDateOnly(env.scheduler.timezone);
    store.maybeSweep(nowMs, dayKey);

    const isAuthUser = Boolean(req.user?.id);
    const actorKey = isAuthUser ? `user:${req.user.id}` : `ip:${resolveClientIp(req)}`;

    const maxConcurrent = isAuthUser ? cfg.userConcurrent : cfg.guestConcurrent;
    const maxPerMin = isAuthUser ? cfg.userPerMin : cfg.guestPerMin;
    const maxPerDay = isAuthUser ? cfg.userPerDay : cfg.guestPerDay;

    // Tầng 1: Cầu dao tổng toàn hệ thống (kiểm tra trước khi cho phép mở lượt mới)
    const currentGlobal = store.getGlobalCount(dayKey);
    if (currentGlobal >= cfg.globalPerDay) {
      return next(
        ApiError.tooManyRequests(
          "Hệ thống Trợ lý AI đã đạt ngưỡng phục vụ tối đa trong ngày. Vui lòng quay lại vào ngày mai.",
          { code: "AI_GLOBAL_DAILY_LIMIT_EXCEEDED" }
        )
      );
    }

    // Tầng 2: Luồng Stream đồng thời trên cùng User hoặc IP
    const currentActive = store.activeStreams.get(actorKey) || 0;
    if (currentActive >= maxConcurrent) {
      return next(
        ApiError.tooManyRequests(
          "Bạn đang có một phiên AI đang trả lời. Vui lòng đợi hoàn tất hoặc bấm 'Dừng tạo' trước khi gửi câu mới.",
          { code: "AI_CONCURRENT_STREAM_LIMIT" }
        )
      );
    }

    // Tầng 3: Burst theo phút
    let minBucket = store.minuteBuckets.get(actorKey);
    if (!minBucket || minBucket.resetAt <= nowMs) {
      minBucket = { count: 0, resetAt: nowMs + MINUTE_MS };
    }
    if (minBucket.count >= maxPerMin) {
      return next(
        ApiError.tooManyRequests(
          `Bạn gửi câu hỏi quá nhanh (tối đa ${maxPerMin} lượt/phút). Vui lòng chờ ít giây rồi thử lại.`,
          { code: "AI_BURST_RATE_LIMIT" }
        )
      );
    }

    // Tầng 4: Hạn mức ngày theo User / Guest IP
    let dayBucket = store.dailyBuckets.get(actorKey);
    if (!dayBucket || dayBucket.dayKey !== dayKey) {
      dayBucket = { dayKey, count: 0, expiresAt: nowMs + DAY_MS };
    }
    if (dayBucket.count >= maxPerDay) {
      const hint = isAuthUser
        ? `Bạn đã sử dụng hết ${maxPerDay} lượt hỏi AI trong ngày hôm nay.`
        : `Khách chưa đăng nhập được hỏi tối đa ${maxPerDay} lượt/ngày. Vui lòng đăng nhập tài khoản để nâng hạn mức lên ${cfg.userPerDay} lượt/ngày.`;
      return next(
        ApiError.tooManyRequests(hint, {
          code: "AI_DAILY_QUOTA_EXCEEDED",
        })
      );
    }

    // Tất cả 4 tầng đều hợp lệ -> Ghi nhận bộ đếm
    minBucket.count += 1;
    store.minuteBuckets.set(actorKey, minBucket);

    dayBucket.count += 1;
    store.dailyBuckets.set(actorKey, dayBucket);

    store.incrementGlobalCount(dayKey);
    store.activeStreams.set(actorKey, currentActive + 1);

    let released = false;
    const releaseConcurrent = () => {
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
      res.on("close", releaseConcurrent);
      res.on("finish", releaseConcurrent);
    }

    if (typeof res?.setHeader === "function") {
      res.setHeader("X-RateLimit-Remaining-Minute", String(Math.max(0, maxPerMin - minBucket.count)));
      res.setHeader("X-RateLimit-Remaining-Day", String(Math.max(0, maxPerDay - dayBucket.count)));
    }

    return next();
  };
}

const aiRateLimit = createAiRateLimiter({ store: defaultStore });

function resetAiRateLimitStore() {
  defaultStore.reset();
}

module.exports = {
  createAiRateLimiter,
  aiRateLimit,
  resetAiRateLimitStore,
};
