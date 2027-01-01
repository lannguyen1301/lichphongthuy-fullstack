const express = require("express");
const systemController = require("#controllers/system.controller.js");

const router = express.Router();

router.get("/public-config", systemController.getPublicConfig);

module.exports = router;
