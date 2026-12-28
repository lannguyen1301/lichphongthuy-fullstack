const {
  KyMonEngine,
  SimEngine,
  ensureEnginesReady,
} = require("@lichphongthuy/shared-engines");
const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const cacheService = require("#services/cache.service.js");

function extractChartInput(payload) {
  return {
    year: payload.year,
    month: payload.month,
    day: payload.day,
    hour: payload.hour,
    minute: payload.minute,
  };
}

async function buildKyMonChart(payload) {
  ensureEnginesReady();
  const chartInput = extractChartInput(payload);
  const purposeId = payload.purposeId ? String(payload.purposeId).trim() : null;

  const cacheKey = cacheService.buildDivinationCacheKey("time", {
    v: 1,
    op: "kymon:chart",
    ...chartInput,
    purposeId,
  });

  return cacheService.remember(
    cacheKey,
    {
      ttlSeconds: env.cache.timeChartTtlSeconds,
      enabled: env.cache.divinationEnabled,
    },
    async () => {
      const chart = KyMonEngine.buildChart(chartInput);
      const purposeAnalysis = purposeId
        ? KyMonEngine.analyzePurpose(chart, purposeId)
        : null;

      return {
        chart,
        ...(purposeAnalysis ? { purposeAnalysis } : {}),
      };
    }
  );
}

async function analyzeKyMonPurpose(payload) {
  ensureEnginesReady();
  const chartInput = extractChartInput(payload);
  const purposeId = String(payload.purposeId || "").trim();

  const cacheKey = cacheService.buildDivinationCacheKey("time", {
    v: 1,
    op: "kymon:purpose",
    ...chartInput,
    purposeId,
  });

  return cacheService.remember(
    cacheKey,
    {
      ttlSeconds: env.cache.timeChartTtlSeconds,
      enabled: env.cache.divinationEnabled,
    },
    async () => {
      const chart = KyMonEngine.buildChart(chartInput);
      const purposeAnalysis = KyMonEngine.analyzePurpose(chart, purposeId);

      return {
        chart,
        purposeAnalysis,
      };
    }
  );
}

async function matchKyMonPhone(payload) {
  ensureEnginesReady();
  const chartInput = extractChartInput(payload);
  const rawPhone = String(payload.phone ?? "").trim();
  const norm = SimEngine.normalizePhone(rawPhone);
  const strippedDigits = rawPhone.replace(/\D/g, "");

  if (strippedDigits.length < 4) {
    throw ApiError.badRequest("Vui lòng nhập ít nhất 4 chữ số cuối của số điện thoại", {
      code: "INVALID_PHONE_NUMBER",
    });
  }

  const canonicalPhone = norm && norm.valid ? norm.digits : strippedDigits;

  const cacheKey = cacheService.buildDivinationCacheKey("time", {
    v: 1,
    op: "kymon:match-phone",
    ...chartInput,
    phone: canonicalPhone,
    phoneValidMode: norm && norm.valid ? norm.mode : "raw_tail",
  });

  const cachedResult = await cacheService.remember(
    cacheKey,
    {
      ttlSeconds: env.cache.timeChartTtlSeconds,
      enabled: env.cache.divinationEnabled,
    },
    async () => {
      const chart = KyMonEngine.buildChart(chartInput);
      const phoneMatch = KyMonEngine.matchPhoneWithChart(
        chart,
        norm && norm.valid ? norm.digits : rawPhone,
        SimEngine
      );

      if (!phoneMatch || !phoneMatch.valid) {
        throw ApiError.badRequest(
          phoneMatch?.error || "Vui lòng nhập ít nhất 4 chữ số cuối của số điện thoại",
          { code: "INVALID_PHONE_NUMBER" }
        );
      }

      return {
        chart,
        phoneMatch,
      };
    }
  );

  if (cachedResult?.phoneMatch?.simAnalysis?.valid) {
    return {
      ...cachedResult,
      phoneMatch: {
        ...cachedResult.phoneMatch,
        simAnalysis: {
          ...cachedResult.phoneMatch.simAnalysis,
          input: rawPhone,
        },
      },
    };
  }

  return cachedResult;
}

module.exports = {
  buildKyMonChart,
  analyzeKyMonPurpose,
  matchKyMonPhone,
};
