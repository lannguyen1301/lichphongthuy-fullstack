const express = require("express");
const aiController = require("#controllers/ai.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { optionalAuth, requireAuth } = require("#middlewares/auth.middleware.js");
const { aiRateLimit } = require("#middlewares/aiRateLimit.middleware.js");
const {
  consultAiBodySchema,
  listAiSessionsQuerySchema,
  aiSessionParamsSchema,
} = require("#validations/ai.validation.js");

const router = express.Router();

// POST /api/v1/ai/consult — SSE Streaming luận giải theo ngữ cảnh (hỗ trợ cả Guest & User)
router.post(
  "/consult",
  optionalAuth,
  aiRateLimit,
  validate({ body: consultAiBodySchema }),
  aiController.consult
);

// Quản lý lịch sử phiên hội thoại AI
router.get(
  "/sessions",
  requireAuth,
  validate({ query: listAiSessionsQuerySchema }),
  aiController.listSessions
);

router.get(
  "/sessions/:id",
  optionalAuth,
  validate({ params: aiSessionParamsSchema }),
  aiController.getSession
);

router.delete(
  "/sessions/:id",
  requireAuth,
  validate({ params: aiSessionParamsSchema }),
  aiController.deleteSession
);

module.exports = router;
