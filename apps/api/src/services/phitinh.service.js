const { PhiTinhEngine, ensureEnginesReady } = require("@lichphongthuy/shared-engines");
const env = require("#config/env.js");
const birthContextService = require("#services/birthContext.service.js");
const cacheService = require("#services/cache.service.js");

function toBirthDateIso(rawBirthDate) {
  if (!rawBirthDate) return null;
  if (rawBirthDate instanceof Date) {
    return rawBirthDate.toISOString().slice(0, 10);
  }
  return String(rawBirthDate).trim().slice(0, 10);
}

/**
 * Loại bỏ `fullName` thật trước khi đưa vào PhiTinhEngine & Cache để đảm bảo 0% PII
 * tồn tại trong Redis/Memory (`chart.userCungPhi.name` trong cache luôn là "Bạn").
 */
function buildAnonymousPhiTinhProfile(phitinhUserProfile) {
  if (!phitinhUserProfile || !phitinhUserProfile.birthDate) {
    return null;
  }
  return {
    fullName: "Bạn",
    birthDate: toBirthDateIso(phitinhUserProfile.birthDate),
    gender: phitinhUserProfile.gender || "male",
  };
}

function hydrateChartCallerName(chart, phitinhUserProfile) {
  if (!chart || !chart.userCungPhi) {
    return chart;
  }
  const callerName = phitinhUserProfile?.fullName || "Bạn";
  return {
    ...chart,
    userCungPhi: {
      ...chart.userCungPhi,
      name: callerName,
    },
  };
}

async function buildTimeChart(payload, authUserId = null) {
  ensureEnginesReady();
  const ctx = await birthContextService.resolvePersonalizationContext(authUserId, payload);
  const anonProfile = buildAnonymousPhiTinhProfile(ctx.phitinhUserProfile);

  const cacheKey = cacheService.buildDivinationCacheKey("time", {
    v: 1,
    op: "phitinh:time",
    year: payload.year,
    month: payload.month,
    day: payload.day,
    hour: payload.hour,
    minute: payload.minute,
    activeLayers: payload.activeLayers || null,
    anonProfile,
  });

  const cachedChart = await cacheService.remember(
    cacheKey,
    {
      ttlSeconds: env.cache.timeChartTtlSeconds,
      enabled: env.cache.divinationEnabled,
    },
    async () =>
      PhiTinhEngine.buildTimeChart(
        {
          year: payload.year,
          month: payload.month,
          day: payload.day,
        },
        payload.hour,
        payload.minute,
        null,
        payload.activeLayers,
        { userProfile: anonProfile }
      )
  );

  return {
    chart: hydrateChartCallerName(cachedChart, ctx.phitinhUserProfile),
    personalization: {
      source: ctx.source,
      subject: ctx.subject,
    },
  };
}

async function buildHouseChart(payload, authUserId = null) {
  ensureEnginesReady();
  const ctx = await birthContextService.resolvePersonalizationContext(authUserId, payload);
  const anonProfile = buildAnonymousPhiTinhProfile(ctx.phitinhUserProfile);

  const period =
    payload.period ??
    (payload.buildYear ? PhiTinhEngine.getPeriodFromYear(payload.buildYear) : 9);

  const normalizedDegree = Math.round(Number(payload.degree) * 100) / 100;

  const cacheKey = cacheService.buildDivinationCacheKey("phitinh", {
    v: 1,
    op: "phitinh:house",
    period,
    degree: normalizedDegree,
    useSubstitute: payload.useSubstitute ?? "auto",
    annualYear: payload.annualYear,
    anonProfile,
  });

  const cachedChart = await cacheService.remember(
    cacheKey,
    {
      ttlSeconds: env.cache.divinationTtlSeconds,
      enabled: env.cache.divinationEnabled,
    },
    async () =>
      PhiTinhEngine.buildHouseChart({
        period,
        degree: payload.degree,
        useSubstitute: payload.useSubstitute,
        annualYear: payload.annualYear,
        userProfile: anonProfile,
      })
  );

  return {
    chart: hydrateChartCallerName(cachedChart, ctx.phitinhUserProfile),
    buildYear: payload.buildYear ?? null,
    personalization: {
      source: ctx.source,
      subject: ctx.subject,
    },
  };
}

module.exports = {
  buildTimeChart,
  buildHouseChart,
};
