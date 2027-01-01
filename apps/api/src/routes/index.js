const express = require("express");
const healthRouter = require("#routes/health.route.js");
const authRouter = require("#routes/auth.route.js");
const profileRouter = require("#routes/profile.route.js");
const familyMemberRouter = require("#routes/familyMember.route.js");
const simRouter = require("#routes/sim.route.js");
const kymonRouter = require("#routes/kymon.route.js");
const phitinhRouter = require("#routes/phitinh.route.js");
const readingRouter = require("#routes/reading.route.js");
const aiRouter = require("#routes/ai.route.js");
const uploadRouter = require("#routes/upload.route.js");
const adminRouter = require("#routes/admin.route.js");
const systemRouter = require("#routes/system.route.js");
const cmsPublicRouter = require("#routes/cmsPublic.route.js");

const router = express.Router();

router.use("/health", healthRouter);
router.use("/auth", authRouter);
router.use("/profile", profileRouter);
router.use("/family-members", familyMemberRouter);
router.use("/sim", simRouter);
router.use("/kymon", kymonRouter);
router.use("/phitinh", phitinhRouter);
router.use("/readings", readingRouter);
router.use("/ai", aiRouter);
router.use("/uploads", uploadRouter);
router.use("/admin", adminRouter);
router.use("/system", systemRouter);
router.use("/cms", cmsPublicRouter);

module.exports = router;
