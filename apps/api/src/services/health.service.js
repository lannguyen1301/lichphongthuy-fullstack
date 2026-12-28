const env = require("#config/env.js");
const redisConfig = require("#config/redis.js");
const healthRepository = require("#repositories/health.repository.js");

/**
 * Service kiểm tra sức khỏe hệ thống API, kết nối PostgreSQL & trạng thái Redis Cache/Store.
 * - Ở môi trường production, endpoint công khai `/api/v1/health` mặc định ẩn tên DB, phiên bản PostgreSQL
 *   và thông điệp lỗi nội bộ (`includeDetails = false`).
 * - Endpoint quản trị `/api/v1/admin/system` truyền `includeDetails: true` để xem chẩn đoán đầy đủ.
 *
 * @param {{ includeDetails?: boolean }} [options]
 */
async function getSystemHealth(options = {}) {
  const includeDetails =
    options.includeDetails !== undefined ? Boolean(options.includeDetails) : !env.isProd;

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
    uptimeSeconds: Math.round(process.uptime()),
    redis: publicRedis,
  };

  if (!env.db.isConfigured) {
    return {
      ...baseInfo,
      status: "degraded",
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

  try {
    const dbInfo = await healthRepository.pingDatabase();
    return {
      ...baseInfo,
      status: "up",
      database: includeDetails
        ? {
            status: "up",
            name: dbInfo.databaseName,
            version: dbInfo.serverVersion,
            serverTime: dbInfo.serverTime,
          }
        : {
            status: "up",
          },
    };
  } catch (err) {
    return {
      ...baseInfo,
      status: "degraded",
      database: includeDetails
        ? {
            status: "down",
            target: env.db.database,
            message: err.message || err.code || "Không thể kết nối PostgreSQL",
          }
        : {
            status: "down",
          },
    };
  }
}

module.exports = {
  getSystemHealth,
};
