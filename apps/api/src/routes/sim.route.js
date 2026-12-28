const express = require("express");
const simController = require("#controllers/sim.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { optionalAuth } = require("#middlewares/auth.middleware.js");
const { divinationRateLimit } = require("#middlewares/rateLimit.middleware.js");
const {
  analyzeSimBodySchema,
  compareSimBodySchema,
} = require("#validations/sim.validation.js");

const router = express.Router();

router.use(optionalAuth);
router.use(divinationRateLimit);

router.post("/analyze", validate({ body: analyzeSimBodySchema }), simController.analyze);
router.post("/compare", validate({ body: compareSimBodySchema }), simController.compare);

module.exports = router;
