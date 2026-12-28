const redisConfig = require("#config/redis.js");

/**
 * Quản lý danh sách thu hồi tức thì (Blacklist) cho Access Token theo jti + TTL:
 * - Tầng L0 (In-Memory Map): Phản hồi 0ms trên tiến trình hiện tại & làm Fallback mượt khi mất kết nối Redis.
 * - Tầng L1 (Redis SET PX): Chia sẻ trạng thái thu hồi token nguyên tử xuyên suốt mọi worker PM2 và qua các lần restart.
 */
const revokedAccessTokens = new Map();
const trackedRedisKeys = new Set();

function buildBlacklistKey(jti) {
  return redisConfig.redisKey("auth", "bl", jti);
}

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
 * @returns {Promise<boolean>}
 */
async function blacklistAccessToken(jti, expUnixSeconds) {
  if (!jti) return false;

  const expiresAtMs =
    typeof expUnixSeconds === "number" && expUnixSeconds > 0
      ? expUnixSeconds * 1000
      : Date.now() + 30 * 60 * 1000;

  const remainingMs = Math.round(expiresAtMs - Date.now());
  if (remainingMs <= 0) {
    return false;
  }

  if (revokedAccessTokens.size > 500) {
    pruneExpired();
  }

  revokedAccessTokens.set(jti, expiresAtMs);

  const redis = redisConfig.getReadyRedis();
  if (redis) {
    const key = buildBlacklistKey(jti);
    try {
      await redis.set(key, "1", "PX", remainingMs);
      if (trackedRedisKeys.size < 2000) {
        trackedRedisKeys.add(key);
      }
    } catch (_err) {
      // Đã ghi L0 Memory an toàn; không chặn luồng Logout nếu Redis chập chờn
    }
  }

  return true;
}

/**
 * Kiểm tra Access Token jti đã bị thu hồi hay chưa (L0 Memory -> L1 Redis)
 * @param {string} jti
 * @returns {Promise<boolean>}
 */
async function isAccessTokenBlacklisted(jti) {
  if (!jti) return false;

  const localExpiresAtMs = revokedAccessTokens.get(jti);
  if (localExpiresAtMs) {
    if (localExpiresAtMs > Date.now()) {
      return true;
    }
    revokedAccessTokens.delete(jti);
  }

  const redis = redisConfig.getReadyRedis();
  if (redis) {
    try {
      const key = buildBlacklistKey(jti);
      const exists = await redis.exists(key);
      if (Number(exists) > 0) {
        return true;
      }
    } catch (_err) {
      // Fallback êm về kết quả L0 Memory
    }
  }

  return false;
}

/**
 * Xóa sạch L0 Memory đồng bộ ngay lập tức (tương thích `finally` của các bộ test hiện có)
 * và trả về Promise dọn các key đã ghi trên Redis (nếu có).
 */
function clearAll({ memoryOnly = false } = {}) {
  revokedAccessTokens.clear();

  if (memoryOnly || trackedRedisKeys.size === 0) {
    return Promise.resolve();
  }

  const keysToClear = Array.from(trackedRedisKeys);
  trackedRedisKeys.clear();

  const redis = redisConfig.getReadyRedis();
  if (!redis) {
    return Promise.resolve();
  }

  return Promise.resolve(redis.del(...keysToClear)).catch(() => {});
}

module.exports = {
  buildBlacklistKey,
  blacklistAccessToken,
  isAccessTokenBlacklisted,
  pruneExpired,
  clearAll,
};
