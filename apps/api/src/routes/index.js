const express = require("express");
const healthRouter = require("#routes/health.route.js");

const router = express.Router();

router.use("/health", healthRouter);

module.exports = router;
