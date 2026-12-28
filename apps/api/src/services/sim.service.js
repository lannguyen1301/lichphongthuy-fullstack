const { SimEngine, ensureEnginesReady } = require("@lichphongthuy/shared-engines");
const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const birthContextService = require("#services/birthContext.service.js");
const cacheService = require("#services/cache.service.js");

function buildPersonalizationSummary(ctx) {
  return {
    source: ctx.source,
    subject: ctx.subject,
    simUserProfile: ctx.simUserProfile,
    bazi: ctx.destiny ? ctx.destiny.bazi : null,
  };
}

async function analyzeSim(payload, authUserId = null) {
  ensureEnginesReady();
  // Bước 1: Luôn kiểm tra Auth / chống IDOR & đọc thông tin bản mệnh mới nhất trước khi tra Cache
  const ctx = await birthContextService.resolvePersonalizationContext(authUserId, payload);

  const normalized = SimEngine.normalizePhone(payload.phone);
  if (!normalized || !normalized.valid) {
    throw ApiError.badRequest(normalized?.error || "Số điện thoại không hợp lệ", {
      code: "INVALID_PHONE_NUMBER",
    });
  }

  const elementSystem = payload.elementSystem || "lacthu";
  const career = payload.career || "sales";

  // Bước 2: Khóa SHA-256 chỉ chứa thông số toán học thuần (TUYỆT ĐỐI KHÔNG chứa fullName, userId, familyMemberId)
  const cacheKey = cacheService.buildDivinationCacheKey("sim", {
    v: 1,
    op: "analyze",
    digits: normalized.digits,
    mode: normalized.mode,
    elementSystem,
    career,
    simUserProfile: ctx.simUserProfile || null,
  });

  const cachedAnalysis = await cacheService.remember(
    cacheKey,
    {
      ttlSeconds: env.cache.divinationTtlSeconds,
      enabled: env.cache.divinationEnabled,
    },
    async () => {
      const result = SimEngine.analyzePhone(normalized.digits, {
        userProfile: ctx.simUserProfile,
        elementSystem,
        career,
      });

      if (!result || !result.valid) {
        throw ApiError.badRequest(result?.error || "Số điện thoại không hợp lệ", {
          code: "INVALID_PHONE_NUMBER",
        });
      }

      return result;
    }
  );

  // Bước 3: Gắn lại chuỗi input gốc và envelope cá nhân hóa riêng của request hiện tại
  return {
    analysis: {
      ...cachedAnalysis,
      input: String(payload.phone ?? "").trim(),
    },
    personalization: buildPersonalizationSummary(ctx),
  };
}

async function compareSim(payload, authUserId = null) {
  ensureEnginesReady();
  const ctx = await birthContextService.resolvePersonalizationContext(authUserId, payload);

  const normA = SimEngine.normalizePhone(payload.phoneA);
  const normB = SimEngine.normalizePhone(payload.phoneB);

  if (!normA?.valid || !normB?.valid) {
    const errMsg = !normA?.valid
      ? `SIM 1: ${normA?.error || "Số điện thoại không hợp lệ"}`
      : `SIM 2: ${normB?.error || "Số điện thoại không hợp lệ"}`;
    throw ApiError.badRequest(errMsg, {
      code: "INVALID_PHONE_NUMBER",
    });
  }

  if (normA.digits === normB.digits && normA.mode === normB.mode) {
    throw ApiError.badRequest("Hai số điện thoại đối chiếu không được trùng nhau", {
      code: "DUPLICATE_COMPARE_PHONES",
    });
  }

  const elementSystem = payload.elementSystem || "lacthu";
  const career = payload.career || "sales";

  const cacheKey = cacheService.buildDivinationCacheKey("sim", {
    v: 1,
    op: "compare",
    digitsA: normA.digits,
    modeA: normA.mode,
    digitsB: normB.digits,
    modeB: normB.mode,
    elementSystem,
    career,
    simUserProfile: ctx.simUserProfile || null,
  });

  const cachedComparison = await cacheService.remember(
    cacheKey,
    {
      ttlSeconds: env.cache.divinationTtlSeconds,
      enabled: env.cache.divinationEnabled,
    },
    async () => {
      const result = SimEngine.comparePhones(normA.digits, normB.digits, {
        userProfile: ctx.simUserProfile,
        elementSystem,
        career,
      });

      if (!result || !result.valid) {
        throw ApiError.badRequest(result?.error || "Số điện thoại đối chiếu không hợp lệ", {
          code: "INVALID_PHONE_NUMBER",
        });
      }

      return result;
    }
  );

  return {
    comparison: {
      ...cachedComparison,
      phoneA: cachedComparison.phoneA
        ? { ...cachedComparison.phoneA, input: String(payload.phoneA ?? "").trim() }
        : cachedComparison.phoneA,
      phoneB: cachedComparison.phoneB
        ? { ...cachedComparison.phoneB, input: String(payload.phoneB ?? "").trim() }
        : cachedComparison.phoneB,
    },
    personalization: buildPersonalizationSummary(ctx),
  };
}

module.exports = {
  analyzeSim,
  compareSim,
};
