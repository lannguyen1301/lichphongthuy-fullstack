const { PhiTinhEngine, ensureEnginesReady } = require("@lichphongthuy/shared-engines");
const birthContextService = require("#services/birthContext.service.js");

async function buildTimeChart(payload, authUserId = null) {
  ensureEnginesReady();
  const ctx = await birthContextService.resolvePersonalizationContext(authUserId, payload);

  const chart = PhiTinhEngine.buildTimeChart(
    {
      year: payload.year,
      month: payload.month,
      day: payload.day,
    },
    payload.hour,
    payload.minute,
    null,
    payload.activeLayers,
    { userProfile: ctx.phitinhUserProfile }
  );

  return {
    chart,
    personalization: {
      source: ctx.source,
      subject: ctx.subject,
    },
  };
}

async function buildHouseChart(payload, authUserId = null) {
  ensureEnginesReady();
  const ctx = await birthContextService.resolvePersonalizationContext(authUserId, payload);

  const period =
    payload.period ??
    (payload.buildYear ? PhiTinhEngine.getPeriodFromYear(payload.buildYear) : 9);

  const chart = PhiTinhEngine.buildHouseChart({
    period,
    degree: payload.degree,
    useSubstitute: payload.useSubstitute,
    annualYear: payload.annualYear,
    userProfile: ctx.phitinhUserProfile,
  });

  return {
    chart,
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
