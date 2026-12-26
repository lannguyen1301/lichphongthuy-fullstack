const express = require("express");
const readingController = require("#controllers/reading.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { requireAuth } = require("#middlewares/auth.middleware.js");
const {
  readingParamsSchema,
  createReadingBodySchema,
  updateReadingBodySchema,
  listReadingsQuerySchema,
} = require("#validations/reading.validation.js");

const router = express.Router();

router.use(requireAuth);

router.get("/", validate({ query: listReadingsQuerySchema }), readingController.list);
// "/stats" phải khai báo TRƯỚC "/:id"
router.get("/stats", readingController.stats);
router.post("/", validate({ body: createReadingBodySchema }), readingController.create);
router.get("/:id", validate({ params: readingParamsSchema }), readingController.getOne);
router.patch(
  "/:id",
  validate({ params: readingParamsSchema, body: updateReadingBodySchema }),
  readingController.update
);
router.delete("/:id", validate({ params: readingParamsSchema }), readingController.remove);

module.exports = router;
