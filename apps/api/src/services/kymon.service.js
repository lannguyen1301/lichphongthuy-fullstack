const {
  KyMonEngine,
  SimEngine,
  ensureEnginesReady,
} = require("@lichphongthuy/shared-engines");
const ApiError = require("#utils/ApiError.js");

function extractChartInput(payload) {
  return {
    year: payload.year,
    month: payload.month,
    day: payload.day,
    hour: payload.hour,
    minute: payload.minute,
  };
}

function buildKyMonChart(payload) {
  ensureEnginesReady();
  const chart = KyMonEngine.buildChart(extractChartInput(payload));
  const purposeAnalysis = payload.purposeId
    ? KyMonEngine.analyzePurpose(chart, payload.purposeId)
    : null;

  return {
    chart,
    ...(purposeAnalysis ? { purposeAnalysis } : {}),
  };
}

function analyzeKyMonPurpose(payload) {
  ensureEnginesReady();
  const chart = KyMonEngine.buildChart(extractChartInput(payload));
  const purposeAnalysis = KyMonEngine.analyzePurpose(chart, payload.purposeId);

  return {
    chart,
    purposeAnalysis,
  };
}

function matchKyMonPhone(payload) {
  ensureEnginesReady();
  const chart = KyMonEngine.buildChart(extractChartInput(payload));
  const phoneMatch = KyMonEngine.matchPhoneWithChart(chart, payload.phone, SimEngine);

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

module.exports = {
  buildKyMonChart,
  analyzeKyMonPurpose,
  matchKyMonPhone,
};
