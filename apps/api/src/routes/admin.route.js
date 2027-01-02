const express = require("express");
const adminController = require("#controllers/admin.controller.js");
const adminCmsRouter = require("#routes/adminCms.route.js");
const validate = require("#middlewares/validate.middleware.js");
const { requireAdmin } = require("#middlewares/auth.middleware.js");
const {
  listAdminUsersQuerySchema,
  adminUserIdParamsSchema,
  updateUserStatusBodySchema,
  updateSystemSettingsBodySchema,
  listAuditLogsQuerySchema,
  analyticsOverviewQuerySchema,
  exportAuditLogsQuerySchema,
} = require("#validations/admin.validation.js");

const router = express.Router();

// Bảo vệ cứng 100% tuyến /api/v1/admin/* bằng requireAdmin (đã đăng nhập + không bị khóa + role === 'admin')
router.use(requireAdmin);

router.get("/system", adminController.getSystemOverview);
router.get("/overview", adminController.getOverview);
router.get(
  "/analytics/overview",
  validate({ query: analyticsOverviewQuerySchema }),
  adminController.getAnalyticsOverview
);
router.get(
  "/users",
  validate({ query: listAdminUsersQuerySchema }),
  adminController.listUsers
);
router.patch(
  "/users/:id/status",
  validate({ params: adminUserIdParamsSchema, body: updateUserStatusBodySchema }),
  adminController.updateUserStatus
);
router.get("/settings", adminController.getSettings);
router.patch(
  "/settings",
  validate({ body: updateSystemSettingsBodySchema }),
  adminController.updateSettings
);
router.get(
  "/audit-logs",
  validate({ query: listAuditLogsQuerySchema }),
  adminController.listAuditLogs
);
router.get(
  "/audit-logs/export",
  validate({ query: exportAuditLogsQuerySchema }),
  adminController.exportAuditLogsCsv
);

// Phân hệ Content CMS (Văn khấn, Danh nhân, Ngày lễ)
router.use("/cms", adminCmsRouter);

module.exports = router;
