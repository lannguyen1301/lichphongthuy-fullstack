/**
 * Chuẩn hóa địa chỉ IP client tương thích với cấu hình Express `trust proxy`.
 * - Chỉ tin tưởng `req.ip` đã được Express giải mã theo `app.set("trust proxy", env.http.trustProxy)`.
 * - TUYỆT ĐỐI KHÔNG tự đọc thô header `X-Forwarded-For` khi `trust proxy = false` để chống IP Spoofing vượt Rate Limit.
 * - Gộp địa chỉ IPv4-mapped IPv6 (`::ffff:127.0.0.1` -> `127.0.0.1`) về cùng một định danh duy nhất.
 */

const IPV4_MAPPED_PREFIX_RE = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i;

function normalizeIp(rawIp) {
  if (typeof rawIp !== "string") return "";
  const trimmed = rawIp.trim();
  if (!trimmed) return "";

  const mappedMatch = trimmed.match(IPV4_MAPPED_PREFIX_RE);
  if (mappedMatch) {
    return mappedMatch[1];
  }

  return trimmed;
}

/**
 * Lấy địa chỉ IP chuẩn của client cho Rate Limit & Audit Log.
 * @param {import('express').Request | Record<string, any>} req
 * @returns {string}
 */
function resolveClientIp(req) {
  if (typeof req?.ip === "string" && req.ip.trim()) {
    return normalizeIp(req.ip) || "unknown";
  }

  const socketIp = req?.socket?.remoteAddress || req?.connection?.remoteAddress || "";
  return normalizeIp(socketIp) || "unknown";
}

module.exports = {
  normalizeIp,
  resolveClientIp,
};
