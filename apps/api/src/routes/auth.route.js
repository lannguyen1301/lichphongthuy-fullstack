const express = require("express");
const authController = require("#controllers/auth.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { requireAuth } = require("#middlewares/auth.middleware.js");
const {
  registerBodySchema,
  loginBodySchema,
  refreshBodySchema,
  logoutBodySchema,
  verifyEmailBodySchema,
  resendVerificationBodySchema,
  forgotPasswordBodySchema,
  resetPasswordBodySchema,
} = require("#validations/auth.validation.js");

const router = express.Router();

router.post("/register", validate({ body: registerBodySchema }), authController.register);
router.post("/login", validate({ body: loginBodySchema }), authController.login);
router.post("/refresh", validate({ body: refreshBodySchema }), authController.refresh);
router.post("/logout", validate({ body: logoutBodySchema }), authController.logout);
router.post("/logout-all", requireAuth, authController.logoutAll);
router.get("/me", requireAuth, authController.getMe);
router.post("/verify-email", validate({ body: verifyEmailBodySchema }), authController.verifyEmail);
router.post(
  "/resend-verification",
  validate({ body: resendVerificationBodySchema }),
  authController.resendVerification
);
router.post(
  "/forgot-password",
  validate({ body: forgotPasswordBodySchema }),
  authController.forgotPassword
);
router.post(
  "/reset-password",
  validate({ body: resetPasswordBodySchema }),
  authController.resetPassword
);

module.exports = router;
