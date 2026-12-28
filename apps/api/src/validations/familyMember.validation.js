const { z } = require("zod");
const { fullNameField } = require("#validations/auth.validation.js");
const {
  safeTextField,
  birthDateField,
  genderField,
  birthHourKnownField,
  birthHourKeyField,
  refineBirthHourPair,
  normalizeBirthHourPair,
  uuidParamsSchema,
} = require("#validations/birthInfo.validation.js");

const MAX_FAMILY_MEMBERS_PER_USER = 20;

const relationField = safeTextField("relation", { max: 60 });
const noteField = safeTextField("note", { max: 500 });

const SORT_OPTIONS = [
  "createdAt_desc",
  "createdAt_asc",
  "fullName_asc",
  "birthDate_asc",
  "birthDate_desc",
];

const createFamilyMemberBodySchema = z
  .object({
    fullName: fullNameField,
    relation: relationField,
    birthDate: birthDateField,
    birthHourKnown: birthHourKnownField.optional(),
    birthHourKey: birthHourKeyField.optional(),
    gender: genderField,
    note: noteField.nullish(),
  })
  .strict()
  .superRefine(refineBirthHourPair)
  .transform((data) => {
    const normalized = normalizeBirthHourPair({
      ...data,
      birthHourKnown: data.birthHourKnown ?? false,
      birthHourKey: data.birthHourKey ?? null,
    });
    return { ...normalized, note: normalized.note ?? null };
  });

const updateFamilyMemberBodySchema = z
  .object({
    fullName: fullNameField.optional(),
    relation: relationField.optional(),
    birthDate: birthDateField.optional(),
    birthHourKnown: birthHourKnownField.optional(),
    birthHourKey: birthHourKeyField.optional(),
    gender: genderField.optional(),
    // null = xóa ghi chú
    note: noteField.nullable().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (Object.values(data).every((v) => v === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cần gửi ít nhất 1 trường để cập nhật",
      });
    }
  })
  .superRefine(refineBirthHourPair)
  .transform(normalizeBirthHourPair);

const listFamilyMembersQuerySchema = z
  .object({
    page: z.coerce
      .number({ invalid_type_error: "page phải là số" })
      .int("page phải là số nguyên")
      .min(1, "page tối thiểu là 1")
      .max(10000, "page quá lớn")
      .default(1),
    limit: z.coerce
      .number({ invalid_type_error: "limit phải là số" })
      .int("limit phải là số nguyên")
      .min(1, "limit tối thiểu là 1")
      .max(50, "limit tối đa là 50")
      .default(20),
    relation: z.string().trim().min(1).max(60).optional(),
    cursor: z.string({ invalid_type_error: "cursor phải là chuỗi" }).trim().max(512, "cursor quá dài").optional(),
    sort: z
      .enum(SORT_OPTIONS, {
        errorMap: () => ({ message: `sort phải thuộc: ${SORT_OPTIONS.join(", ")}` }),
      })
      .default("createdAt_desc"),
  })
  .strict();

module.exports = {
  MAX_FAMILY_MEMBERS_PER_USER,
  SORT_OPTIONS,
  familyMemberParamsSchema: uuidParamsSchema,
  createFamilyMemberBodySchema,
  updateFamilyMemberBodySchema,
  listFamilyMembersQuerySchema,
};
