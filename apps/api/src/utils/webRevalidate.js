const env = require("#config/env.js");

const DEFAULT_TIMEOUT_MS = 3000;

/**
 * Chuẩn hóa danh sách đường dẫn cần revalidate (bắt đầu bằng `/`, loại trùng lặp, giới hạn tối đa 50).
 * @param {string[]} paths
 * @returns {string[]}
 */
function normalizePaths(paths) {
  if (!Array.isArray(paths)) return [];
  const seen = new Set();
  const out = [];

  for (const raw of paths) {
    const trimmed = String(raw || "").trim();
    if (!trimmed || !trimmed.startsWith("/") || trimmed.includes("..")) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length >= 50) break;
  }

  return out;
}

/**
 * Kích hoạt làm mới cache On-Demand ISR của Next.js (`POST WEB_REVALIDATE_URL`).
 * - Đọc động `process.env.WEB_REVALIDATE_URL` & `process.env.REVALIDATE_SECRET` (fallback về `env.webRevalidate`)
 *   để tương thích kiểm thử runtime lẫn cấu hình môi trường.
 * - Tuyệt đối non-blocking với lỗi mạng/timeout/HTTP: KHÔNG BAO GIỜ ném lỗi làm hỏng giao dịch lưu DB.
 * - Nếu chưa cấu hình ở môi trường Dev/Test thì bỏ qua êm không ghi lỗi.
 *
 * @param {string[]} paths
 * @param {{ fetchFn?: typeof fetch, timeoutMs?: number, url?: string, secret?: string }} [options]
 */
async function triggerWebRevalidate(paths = [], options = {}) {
  const cleanPaths = normalizePaths(paths);
  if (cleanPaths.length === 0) {
    return { ok: false, skipped: true, reason: "empty_paths", paths: [] };
  }

  const targetUrl = String(
    options.url !== undefined
      ? options.url
      : process.env.WEB_REVALIDATE_URL !== undefined
        ? process.env.WEB_REVALIDATE_URL
        : env.webRevalidate?.url || ""
  ).trim();

  const secret = String(
    options.secret !== undefined
      ? options.secret
      : process.env.REVALIDATE_SECRET !== undefined
        ? process.env.REVALIDATE_SECRET
        : env.webRevalidate?.secret || ""
  ).trim();

  if (!targetUrl || !secret) {
    return { ok: false, skipped: true, reason: "not_configured", paths: cleanPaths };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return { ok: false, skipped: true, reason: "invalid_url", paths: cleanPaths };
    }
  } catch (_err) {
    return { ok: false, skipped: true, reason: "invalid_url", paths: cleanPaths };
  }

  const timeoutMs =
    Number.isInteger(options.timeoutMs) && options.timeoutMs > 0
      ? options.timeoutMs
      : env.webRevalidate?.timeoutMs || DEFAULT_TIMEOUT_MS;

  const fetchImpl = typeof options.fetchFn === "function" ? options.fetchFn : globalThis.fetch;
  if (typeof fetchImpl !== "function") {
    return { ok: false, skipped: true, reason: "fetch_unavailable", paths: cleanPaths };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (typeof timer.unref === "function") {
    timer.unref();
  }

  try {
    const res = await fetchImpl(parsedUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-revalidate-secret": secret,
      },
      body: JSON.stringify({ paths: cleanPaths }),
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        skipped: false,
        status: res.status,
        reason: "http_error",
        paths: cleanPaths,
      };
    }

    return {
      ok: true,
      skipped: false,
      status: res.status,
      paths: cleanPaths,
    };
  } catch (err) {
    return {
      ok: false,
      skipped: false,
      reason: err?.name === "AbortError" ? "timeout" : "network_error",
      error: err?.message || "Revalidate request failed",
      paths: cleanPaths,
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  normalizePaths,
  triggerWebRevalidate,
};
