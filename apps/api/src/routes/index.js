const express = require("express");
const healthRouter = require("#routes/health.route.js");
const authRouter = require("#routes/auth.route.js");

const router = express.Router();

router.use("/health", healthRouter);
router.use("/auth", authRouter);

module.exports = router;
