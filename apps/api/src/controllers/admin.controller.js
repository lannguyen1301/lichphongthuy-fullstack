const env = require("#config/env.js");
const healthService = require("#services/health.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

/**
 * GET /api/v1/admin/system — Chẩn đoán sức khỏe & cấu hình vận hành hệ thống dành riêng cho Admin.
 * - Bắt buộc gắn `Cache-Control: no-store` để proxy/trình duyệt không lưu đệm thông tin quản trị.
 * - Tuyệt đối KHÔNG trả về mật khẩu, JWT secret, API key hay connection string.
 */
const getSystemOverview = asyncHandler(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  const health = await healthService.getSystemHealth({ includeDetails: true });

  const runtime = {
    nodeVersion: process.version,
    nodeEnv: env.nodeEnv,
    trustProxy: env.http.trustProxy,
    corsOrigins: [...env.corsOrigins],
    queueDriver: env.queue.driver,
    mailDriver: env.mail.driver,
    aiProvider: env.ai.provider,
    redisEnabled: env.redis.enabled,
    rateLimitEnabled: env.rateLimit.enabled,
    divinationCacheEnabled: env.cache.divinationEnabled,
  };

  const actor = {
    id: req.user.id,
    email: req.user.email,
    role: req.user.role,
  };

  return sendSuccess(res, {
    statusCode: 200,
    data: {
      health,
      runtime,
      actor,
    },
    message: "Lấy thông tin chẩn đoán quản trị hệ thống thành công",
  });
});

module.exports = {
  getSystemOverview,
};
