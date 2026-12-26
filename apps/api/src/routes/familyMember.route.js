const express = require("express");
const familyMemberController = require("#controllers/familyMember.controller.js");
const validate = require("#middlewares/validate.middleware.js");
const { requireAuth } = require("#middlewares/auth.middleware.js");
const {
  familyMemberParamsSchema,
  createFamilyMemberBodySchema,
  updateFamilyMemberBodySchema,
  listFamilyMembersQuerySchema,
} = require("#validations/familyMember.validation.js");

const router = express.Router();

router.use(requireAuth);

router.get("/", validate({ query: listFamilyMembersQuerySchema }), familyMemberController.list);
// "/stats" phải khai báo TRƯỚC "/:id"
router.get("/stats", familyMemberController.stats);
router.post("/", validate({ body: createFamilyMemberBodySchema }), familyMemberController.create);
router.get("/:id", validate({ params: familyMemberParamsSchema }), familyMemberController.getOne);
router.patch(
  "/:id",
  validate({ params: familyMemberParamsSchema, body: updateFamilyMemberBodySchema }),
  familyMemberController.update
);
router.delete(
  "/:id",
  validate({ params: familyMemberParamsSchema }),
  familyMemberController.remove
);

module.exports = router;
