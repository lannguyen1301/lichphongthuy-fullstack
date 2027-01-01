const healthService = require("#services/health.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

const checkHealth = asyncHandler(async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const healthData = await healthService.getSystemHealth();
  return sendSuccess(res, {
    statusCode: 200,
    data: healthData,
    message: "Hệ thống API Lịch Phong Thủy v2 đang hoạt động",
  });
});

module.exports = {
  checkHealth,
};
