const express = require("express");
const authController = require("#controllers/auth.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { requireAuth } = require("#middlewares/auth.middleware.js");
const {
  registerBodySchema,
  loginBodySchema,
  refreshBodySchema,
  logoutBodySchema,
} = require("#validations/auth.validation.js");

const router = express.Router();

router.post("/register", validate({ body: registerBodySchema }), authController.register);
router.post("/login", validate({ body: loginBodySchema }), authController.login);
router.post("/refresh", validate({ body: refreshBodySchema }), authController.refresh);
router.post("/logout", validate({ body: logoutBodySchema }), authController.logout);
router.post("/logout-all", requireAuth, authController.logoutAll);
router.get("/me", requireAuth, authController.getMe);

module.exports = router;
