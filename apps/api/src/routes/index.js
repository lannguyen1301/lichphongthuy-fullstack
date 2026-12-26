const express = require("express");
const healthRouter = require("#routes/health.route.js");
const authRouter = require("#routes/auth.route.js");
const profileRouter = require("#routes/profile.route.js");
const familyMemberRouter = require("#routes/familyMember.route.js");

const router = express.Router();

router.use("/health", healthRouter);
router.use("/auth", authRouter);
router.use("/profile", profileRouter);
router.use("/family-members", familyMemberRouter);

module.exports = router;
