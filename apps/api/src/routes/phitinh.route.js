const express = require("express");
const phitinhController = require("#controllers/phitinh.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { optionalAuth } = require("#middlewares/auth.middleware.js");
const {
  phitinhTimeChartBodySchema,
  phitinhHouseChartBodySchema,
} = require("#validations/phitinh.validation.js");

const router = express.Router();

router.use(optionalAuth);

router.post(
  "/time-chart",
  validate({ body: phitinhTimeChartBodySchema }),
  phitinhController.timeChart
);
router.post(
  "/house-chart",
  validate({ body: phitinhHouseChartBodySchema }),
  phitinhController.houseChart
);

module.exports = router;
