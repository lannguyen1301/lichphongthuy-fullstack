const express = require("express");
const uploadController = require("#controllers/upload.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { requireAuth } = require("#middlewares/auth.middleware.js");
const { uploadRateLimit } = require("#middlewares/rateLimit.middleware.js");
const { floorplanUpload } = require("#middlewares/upload.middleware.js");
const { floorplanFileNameParamsSchema } = require("#validations/upload.validation.js");

const router = express.Router();

router.use(requireAuth);

router.get("/floorplans", uploadController.listFloorplans);
router.post("/floorplans", uploadRateLimit, floorplanUpload, uploadController.uploadFloorplan);
router.delete(
  "/floorplans/:fileName",
  uploadRateLimit,
  validate({ params: floorplanFileNameParamsSchema }),
  uploadController.deleteFloorplan
);

module.exports = router;
