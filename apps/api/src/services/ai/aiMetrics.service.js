/**
 * Bộ đếm telemetry nhẹ theo tiến trình cho từng AI Provider (Gemini / OpenRouter / Ollama / Mock).
 * Kết hợp với thống kê lịch sử từ PostgreSQL (`ai_sessions` + `ai_messages`) để theo dõi chính xác
 * cả các lỗi trước khi fallback (vd: Gemini lỗi rồi tự chuyển sang OpenRouter thành công).
 */
const providerStats = new Map();

function ensureBucket(providerName) {
  const key = String(providerName || "unknown").trim().toLowerCase() || "unknown";
  let bucket = providerStats.get(key);
  if (!bucket) {
    bucket = {
      attempts: 0,
      successes: 0,
      errors: 0,
      lastErrorCode: null,
      lastErrorAt: null,
    };
    providerStats.set(key, bucket);
  }
  return bucket;
}

function recordAttempt(providerName) {
  const bucket = ensureBucket(providerName);
  bucket.attempts += 1;
}

function recordSuccess(providerName) {
  const bucket = ensureBucket(providerName);
  bucket.successes += 1;
}

function recordError(providerName, errorCode = "AI_STREAM_ERROR") {
  const bucket = ensureBucket(providerName);
  bucket.errors += 1;
  bucket.lastErrorCode = String(errorCode || "AI_STREAM_ERROR");
  bucket.lastErrorAt = new Date().toISOString();
}

function getRuntimeMetrics() {
  const snapshot = {};
  for (const [key, value] of providerStats.entries()) {
    snapshot[key] = { ...value };
  }
  return snapshot;
}

function resetRuntimeMetrics() {
  providerStats.clear();
}

module.exports = {
  recordAttempt,
  recordSuccess,
  recordError,
  getRuntimeMetrics,
  resetRuntimeMetrics,
};
