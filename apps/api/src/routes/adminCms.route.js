const express = require("express");
const adminCmsController = require("#controllers/adminCms.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { requireAdmin } = require("#middlewares/auth.middleware.js");
const {
  cmsIdParamsSchema,
  listAdminPrayersQuerySchema,
  createPrayerBodySchema,
  updatePrayerBodySchema,
  listAdminFiguresQuerySchema,
  createFigureBodySchema,
  updateFigureBodySchema,
  listAdminHolidaysQuerySchema,
  createHolidayBodySchema,
  updateHolidayBodySchema,
  importDefaultsBodySchema,
} = require("#validations/cms.validation.js");

const router = express.Router();

// Bảo vệ cứng 100% tuyến /api/v1/admin/cms/* bằng requireAdmin
router.use(requireAdmin);

// Văn khấn
router.get(
  "/prayers",
  validate({ query: listAdminPrayersQuerySchema }),
  adminCmsController.listPrayers
);
router.post(
  "/prayers",
  validate({ body: createPrayerBodySchema }),
  adminCmsController.createPrayer
);
router.patch(
  "/prayers/:id",
  validate({ params: cmsIdParamsSchema, body: updatePrayerBodySchema }),
  adminCmsController.updatePrayer
);
router.delete(
  "/prayers/:id",
  validate({ params: cmsIdParamsSchema }),
  adminCmsController.deletePrayer
);

// Danh nhân
router.get(
  "/figures",
  validate({ query: listAdminFiguresQuerySchema }),
  adminCmsController.listFigures
);
router.post(
  "/figures",
  validate({ body: createFigureBodySchema }),
  adminCmsController.createFigure
);
router.patch(
  "/figures/:id",
  validate({ params: cmsIdParamsSchema, body: updateFigureBodySchema }),
  adminCmsController.updateFigure
);
router.delete(
  "/figures/:id",
  validate({ params: cmsIdParamsSchema }),
  adminCmsController.deleteFigure
);

// Ngày lễ / Sự kiện
router.get(
  "/holidays",
  validate({ query: listAdminHolidaysQuerySchema }),
  adminCmsController.listHolidays
);
router.post(
  "/holidays",
  validate({ body: createHolidayBodySchema }),
  adminCmsController.createHoliday
);
router.patch(
  "/holidays/:id",
  validate({ params: cmsIdParamsSchema, body: updateHolidayBodySchema }),
  adminCmsController.updateHoliday
);
router.delete(
  "/holidays/:id",
  validate({ params: cmsIdParamsSchema }),
  adminCmsController.deleteHoliday
);

// Đồng bộ dữ liệu gốc 1 chạm (Idempotent)
router.post(
  "/import-defaults",
  validate({ body: importDefaultsBodySchema }),
  adminCmsController.importDefaults
);

module.exports = router;
