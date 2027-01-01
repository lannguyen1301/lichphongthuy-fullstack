const express = require("express");
const cmsPublicController = require("#controllers/cmsPublic.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const {
  cmsSlugParamsSchema,
  publicPrayersQuerySchema,
  publicFiguresQuerySchema,
  publicHolidaysQuerySchema,
} = require("#validations/cms.validation.js");

const router = express.Router();

router.get(
  "/public/prayers",
  validate({ query: publicPrayersQuerySchema }),
  cmsPublicController.listPublicPrayers
);
router.get(
  "/public/prayers/:slug",
  validate({ params: cmsSlugParamsSchema }),
  cmsPublicController.getPublicPrayerBySlug
);

router.get(
  "/public/figures",
  validate({ query: publicFiguresQuerySchema }),
  cmsPublicController.listPublicFigures
);
router.get(
  "/public/figures/:slug",
  validate({ params: cmsSlugParamsSchema }),
  cmsPublicController.getPublicFigureBySlug
);

router.get(
  "/public/holidays",
  validate({ query: publicHolidaysQuerySchema }),
  cmsPublicController.listPublicHolidays
);

module.exports = router;
