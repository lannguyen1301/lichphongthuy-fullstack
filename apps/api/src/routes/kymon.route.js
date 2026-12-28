const express = require("express");
const kymonController = require("#controllers/kymon.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { optionalAuth } = require("#middlewares/auth.middleware.js");
const { divinationRateLimit } = require("#middlewares/rateLimit.middleware.js");
const {
  kymonChartBodySchema,
  kymonPurposeBodySchema,
  kymonMatchPhoneBodySchema,
} = require("#validations/kymon.validation.js");

const router = express.Router();

router.use(optionalAuth);
router.use(divinationRateLimit);

router.post("/chart", validate({ body: kymonChartBodySchema }), kymonController.chart);
router.post("/purpose", validate({ body: kymonPurposeBodySchema }), kymonController.purpose);
router.post(
  "/match-phone",
  validate({ body: kymonMatchPhoneBodySchema }),
  kymonController.matchPhone
);

module.exports = router;
