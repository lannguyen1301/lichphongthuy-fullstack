const express = require("express");
const authController = require("#controllers/auth.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { requireAuth } = require("#middlewares/auth.middleware.js");
const {
  authStrictRateLimit,
  authSessionRateLimit,
} = require("#middlewares/rateLimit.middleware.js");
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

router.post(
  "/register",
  authStrictRateLimit,
  validate({ body: registerBodySchema }),
  authController.register
);
router.post(
  "/login",
  authStrictRateLimit,
  validate({ body: loginBodySchema }),
  authController.login
);
router.post(
  "/refresh",
  authSessionRateLimit,
  validate({ body: refreshBodySchema }),
  authController.refresh
);
router.post(
  "/logout",
  authSessionRateLimit,
  validate({ body: logoutBodySchema }),
  authController.logout
);
router.post("/logout-all", requireAuth, authSessionRateLimit, authController.logoutAll);
router.get("/me", requireAuth, authController.getMe);
router.post(
  "/verify-email",
  authStrictRateLimit,
  validate({ body: verifyEmailBodySchema }),
  authController.verifyEmail
);
router.post(
  "/resend-verification",
  authStrictRateLimit,
  validate({ body: resendVerificationBodySchema }),
  authController.resendVerification
);
router.post(
  "/forgot-password",
  authStrictRateLimit,
  validate({ body: forgotPasswordBodySchema }),
  authController.forgotPassword
);
router.post(
  "/reset-password",
  authStrictRateLimit,
  validate({ body: resetPasswordBodySchema }),
  authController.resetPassword
);

module.exports = router;
