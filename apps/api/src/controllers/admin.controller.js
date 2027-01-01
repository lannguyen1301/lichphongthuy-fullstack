const env = require("#config/env.js");
const healthService = require("#services/health.service.js");
const adminService = require("#services/admin.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { resolveClientIp } = require("#utils/clientIp.js");
const { sendSuccess } = require("#utils/response.js");

function setAdminNoStore(res) {
  res.setHeader("Cache-Control", "no-store");
}

/**
 * GET /api/v1/admin/system — Chẩn đoán sức khỏe & cấu hình vận hành hệ thống dành riêng cho Admin.
 * (Bảo toàn 100% tương thích với Chặng 6.1 & securityHardening.test.js)
 */
const getSystemOverview = asyncHandler(async (req, res) => {
  setAdminNoStore(res);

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

/**
 * GET /api/v1/admin/overview — Tổng quan KPI (User, SavedReading, AI Gemini/OpenRouter, DB/AI health).
 */
const getOverview = asyncHandler(async (_req, res) => {
  setAdminNoStore(res);
  const data = await adminService.getOverview();
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Lấy tổng quan vận hành quản trị thành công",
  });
});

/**
 * GET /api/v1/admin/users — Danh sách người dùng phân trang, tìm kiếm, lọc role & status.
 */
const listUsers = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const { items, meta } = await adminService.listUsers(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    data: { items },
    message: "Lấy danh sách người dùng thành công",
    meta,
  });
});

/**
 * PATCH /api/v1/admin/users/:id/status — Khóa / Mở khóa tài khoản và ghi AdminAuditLog.
 */
const updateUserStatus = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await adminService.updateUserStatus({
    targetUserId: req.params.id,
    status: req.body.status,
    reason: req.body.reason ?? null,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  const statusLabel = data.user.status === "SUSPENDED" ? "tạm khóa" : "mở khóa";
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: `Đã ${statusLabel} tài khoản ${data.user.email} thành công`,
  });
});

/**
 * GET /api/v1/admin/settings — Đọc cấu hình vận hành hệ thống.
 */
const getSettings = asyncHandler(async (_req, res) => {
  setAdminNoStore(res);
  const settings = await adminService.getSettings();
  return sendSuccess(res, {
    statusCode: 200,
    data: { settings },
    message: "Lấy cấu hình hệ thống thành công",
  });
});

/**
 * PATCH /api/v1/admin/settings — Cập nhật công tắc AI & Banner thông báo khẩn, ghi AdminAuditLog.
 */
const updateSettings = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await adminService.updateSettings({
    patch: req.body,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Cập nhật cấu hình vận hành hệ thống thành công",
  });
});

/**
 * GET /api/v1/admin/audit-logs — Nhật ký thao tác Admin mới nhất có phân trang & lọc action.
 */
const listAuditLogs = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const { items, meta } = await adminService.listAuditLogs(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    data: { items },
    message: "Lấy nhật ký thao tác quản trị thành công",
    meta,
  });
});

module.exports = {
  getSystemOverview,
  getOverview,
  listUsers,
  updateUserStatus,
  getSettings,
  updateSettings,
  listAuditLogs,
};
