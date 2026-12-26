const { SimEngine, ensureEnginesReady } = require("@lichphongthuy/shared-engines");
const ApiError = require("#utils/ApiError.js");
const birthContextService = require("#services/birthContext.service.js");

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
  const ctx = await birthContextService.resolvePersonalizationContext(authUserId, payload);

  const analysis = SimEngine.analyzePhone(payload.phone, {
    userProfile: ctx.simUserProfile,
    elementSystem: payload.elementSystem,
    career: payload.career,
  });

  if (!analysis || !analysis.valid) {
    throw ApiError.badRequest(analysis?.error || "Số điện thoại không hợp lệ", {
      code: "INVALID_PHONE_NUMBER",
    });
  }

  return {
    analysis,
    personalization: buildPersonalizationSummary(ctx),
  };
}

async function compareSim(payload, authUserId = null) {
  ensureEnginesReady();
  const ctx = await birthContextService.resolvePersonalizationContext(authUserId, payload);

  const comparison = SimEngine.comparePhones(payload.phoneA, payload.phoneB, {
    userProfile: ctx.simUserProfile,
    elementSystem: payload.elementSystem,
    career: payload.career,
  });

  if (!comparison || !comparison.valid) {
    throw ApiError.badRequest(comparison?.error || "Số điện thoại đối chiếu không hợp lệ", {
      code: "INVALID_PHONE_NUMBER",
    });
  }

  if (
    comparison.phoneA.digits === comparison.phoneB.digits &&
    comparison.phoneA.mode === comparison.phoneB.mode
  ) {
    throw ApiError.badRequest("Hai số điện thoại đối chiếu không được trùng nhau", {
      code: "DUPLICATE_COMPARE_PHONES",
    });
  }

  return {
    comparison,
    personalization: buildPersonalizationSummary(ctx),
  };
}

module.exports = {
  analyzeSim,
  compareSim,
};
