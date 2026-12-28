const env = require("#config/env.js");
const redisConfig = require("#config/redis.js");
const healthRepository = require("#repositories/health.repository.js");

/**
 * Service kiểm tra sức khỏe hệ thống API, kết nối PostgreSQL & trạng thái Redis Cache/Store
 */
async function getSystemHealth() {
  const redisHealth = await redisConfig.getRedisHealth();
  const baseInfo = {
    service: "lichphongthuy-api",
    environment: env.nodeEnv,
    uptimeSeconds: Math.round(process.uptime()),
    redis: redisHealth,
  };

  if (!env.db.isConfigured) {
    return {
      ...baseInfo,
      status: "degraded",
      database: {
        status: "unconfigured",
        target: env.db.database,
        message: "Chưa cấu hình DB_PASSWORD trong apps/api/.env",
      },
    };
  }

  try {
    const dbInfo = await healthRepository.pingDatabase();
    return {
      ...baseInfo,
      status: "up",
      database: {
        status: "up",
        name: dbInfo.databaseName,
        version: dbInfo.serverVersion,
        serverTime: dbInfo.serverTime,
      },
    };
  } catch (err) {
    return {
      ...baseInfo,
      status: "degraded",
      database: {
        status: "down",
        target: env.db.database,
        message: err.message || err.code || "Không thể kết nối PostgreSQL",
      },
    };
  }
}

module.exports = {
  getSystemHealth,
};
