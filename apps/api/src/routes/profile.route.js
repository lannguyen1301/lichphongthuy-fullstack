const express = require("express");
const profileController = require("#controllers/profile.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { requireAuth } = require("#middlewares/auth.middleware.js");
const {
  updateProfileBodySchema,
  notificationSettingsBodySchema,
} = require("#validations/profile.validation.js");

const router = express.Router();

router.use(requireAuth);

router.get("/", profileController.getProfile);
router.patch("/", validate({ body: updateProfileBodySchema }), profileController.updateProfile);
router.get("/overview", profileController.getOverview);
router.delete("/birth-info", profileController.clearBirthInfo);
router.get("/notification-settings", profileController.getNotificationSettings);
router.put(
  "/notification-settings",
  validate({ body: notificationSettingsBodySchema }),
  profileController.replaceNotificationSettings
);

module.exports = router;
