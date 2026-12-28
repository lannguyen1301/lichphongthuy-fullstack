const express = require("express");
const adminController = require("#controllers/admin.controller.js");
const { requireAuth, requireRole } = require("#middlewares/auth.middleware.js");

const router = express.Router();

router.use(requireAuth, requireRole("admin"));

router.get("/system", adminController.getSystemOverview);

module.exports = router;
