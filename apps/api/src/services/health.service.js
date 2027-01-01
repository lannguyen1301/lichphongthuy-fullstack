const env = require("#config/env.js");
const redisConfig = require("#config/redis.js");
const healthRepository = require("#repositories/health.repository.js");

/**
 * Service kiểm tra sức khỏe hệ thống API, kết nối PostgreSQL & trạng thái Redis Cache/Store.
 * - Ở môi trường production, endpoint công khai `/api/v1/health` mặc định ẩn tên DB, phiên bản PostgreSQL
 *   và thông điệp lỗi nội bộ (`includeDetails = false`).
 * - Endpoint quản trị `/api/v1/admin/system` truyền `includeDetails: true` để xem chẩn đoán đầy đủ.
 *
 * @param {{ includeDetails?: boolean, dbTimeoutMs?: number }} [options]
 */
async function getSystemHealth(options = {}) {
  const includeDetails =
    options.includeDetails !== undefined ? Boolean(options.includeDetails) : !env.isProd;
  const uptimeSeconds = Math.round(process.uptime());
  const timestamp = new Date().toISOString();

  const redisHealth = await redisConfig.getRedisHealth();
  const publicRedis = includeDetails
    ? redisHealth
    : {
        status: redisHealth.status,
        driver: redisHealth.driver,
        ...(redisHealth.latencyMs !== undefined ? { latencyMs: redisHealth.latencyMs } : {}),
      };

  const baseInfo = {
    service: "lichphongthuy-api",
    ...(includeDetails ? { environment: env.nodeEnv } : {}),
    uptime: uptimeSeconds,
    uptimeSeconds,
    timestamp,
    redis: publicRedis,
  };

  if (!env.db.isConfigured) {
    return {
      ...baseInfo,
      status: "degraded",
      db: {
        status: "unconfigured",
      },
      database: includeDetails
        ? {
            status: "unconfigured",
            target: env.db.database,
            message: "Chưa cấu hình DB_PASSWORD trong apps/api/.env",
          }
        : {
            status: "unconfigured",
          },
    };
  }

  const startedAt = Date.now();
  try {
    const dbInfo = await healthRepository.pingDatabase({
      includeDetails,
      timeoutMs: options.dbTimeoutMs,
    });
    const latencyMs = Math.max(0, Date.now() - startedAt);
    return {
      ...baseInfo,
      status: "up",
      db: {
        status: "up",
        latencyMs,
      },
      database: includeDetails
        ? {
            status: "up",
            latencyMs,
            ...(dbInfo?.databaseName !== undefined ? { name: dbInfo.databaseName } : {}),
            ...(dbInfo?.serverVersion !== undefined ? { version: dbInfo.serverVersion } : {}),
            ...(dbInfo?.serverTime !== undefined ? { serverTime: dbInfo.serverTime } : {}),
          }
        : {
            status: "up",
            latencyMs,
          },
    };
  } catch (err) {
    const latencyMs = Math.max(0, Date.now() - startedAt);
    return {
      ...baseInfo,
      status: "degraded",
      db: {
        status: "down",
        latencyMs,
      },
      database: includeDetails
        ? {
            status: "down",
            latencyMs,
            target: env.db.database,
            message: err.message || err.code || "Không thể kết nối PostgreSQL",
          }
        : {
            status: "down",
            latencyMs,
          },
    };
  }
}

module.exports = {
  getSystemHealth,
};
