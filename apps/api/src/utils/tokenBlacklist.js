/**
 * Quản lý danh sách thu hồi tức thì (Blacklist) cho Access Token theo jti + TTL.
 * Thiết kế theo Adapter interface sạch để Chặng 5.2 có thể chuyển thẳng sang Redis SETEX
 * mà không cần thay đổi logic ở auth.middleware.js hay auth.service.js.
 */
const revokedAccessTokens = new Map();

function pruneExpired() {
  const now = Date.now();
  for (const [jti, expiresAtMs] of revokedAccessTokens.entries()) {
    if (expiresAtMs <= now) {
      revokedAccessTokens.delete(jti);
    }
  }
}

/**
 * Đưa jti của Access Token vào Blacklist cho đến khi hết hạn tự nhiên
 * @param {string} jti
 * @param {number} [expUnixSeconds] - Thời điểm hết hạn (giây Unix timestamp từ JWT exp)
 */
function blacklistAccessToken(jti, expUnixSeconds) {
  if (!jti) return;

  const expiresAtMs =
    typeof expUnixSeconds === "number" && expUnixSeconds > 0
      ? expUnixSeconds * 1000
      : Date.now() + 30 * 60 * 1000;

  if (expiresAtMs <= Date.now()) {
    return;
  }

  if (revokedAccessTokens.size > 500) {
    pruneExpired();
  }

  revokedAccessTokens.set(jti, expiresAtMs);
}

/**
 * Kiểm tra Access Token jti đã bị thu hồi hay chưa
 * @param {string} jti
 * @returns {boolean}
 */
function isAccessTokenBlacklisted(jti) {
  if (!jti) return false;
  const expiresAtMs = revokedAccessTokens.get(jti);
  if (!expiresAtMs) return false;

  if (expiresAtMs <= Date.now()) {
    revokedAccessTokens.delete(jti);
    return false;
  }

  return true;
}

function clearAll() {
  revokedAccessTokens.clear();
}

module.exports = {
  blacklistAccessToken,
  isAccessTokenBlacklisted,
  pruneExpired,
  clearAll,
};
