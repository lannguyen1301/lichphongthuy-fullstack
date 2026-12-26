const { z } = require("zod");
const { SimEngine } = require("@lichphongthuy/shared-engines");
const {
  safeTextField,
  birthDateField,
  genderField,
  birthHourKnownField,
  birthHourKeyField,
  refineBirthHourPair,
  normalizeBirthHourPair,
} = require("#validations/birthInfo.validation.js");

const CAREER_KEYS = SimEngine.CAREER_PROFILES.map((c) => c.key);

const ELEMENT_INPUT_ALIASES = Object.freeze({
  wood: "wood",
  moc: "wood",
  "mộc": "wood",
  fire: "fire",
  hoa: "fire",
  "hỏa": "fire",
  "hoả": "fire",
  earth: "earth",
  tho: "earth",
  "thổ": "earth",
  metal: "metal",
  kim: "metal",
  water: "water",
  thuy: "water",
  "thủy": "water",
  "thuỷ": "water",
});

/**
 * Validate chuỗi SĐT thô (chặn ký tự lạ/XSS); quy tắc nghiệp vụ 10 số / +84 / 4-6 số đuôi
 * được ủy quyền 100% cho SimEngine.normalizePhone() để không viết lặp logic.
 */
const phoneInputField = z
  .string({
    required_error: "Số điện thoại là bắt buộc",
    invalid_type_error: "Số điện thoại phải là chuỗi ký tự",
  })
  .trim()
  .min(4, "Số điện thoại phải có ít nhất 4 ký tự")
  .max(25, "Số điện thoại tối đa 25 ký tự")
  .refine(
    (val) => /^[+\d\s.\-()]+$/.test(val),
    "Số điện thoại chỉ được chứa chữ số và ký tự ngăn cách (+, khoảng trắng, dấu chấm, gạch ngang, ngoặc)"
  );

/**
 * Đồng bộ Hệ Ngũ Hành số: mặc định Hậu Thiên Lạc Thư ("lacthu"), tùy chọn Hà Đồ ("hado").
 * Chấp nhận cả alias "lac_thu" / "ha_do" để tương thích dữ liệu seed/client.
 */
const elementSystemField = z
  .string({ invalid_type_error: "elementSystem phải là chuỗi ký tự" })
  .trim()
  .toLowerCase()
  .refine(
    (val) => ["lacthu", "lac_thu", "hado", "ha_do"].includes(val),
    "elementSystem phải là 'lacthu' (Hậu Thiên Lạc Thư) hoặc 'hado' (Tiên Thiên Hà Đồ)"
  )
  .transform((val) => (val === "hado" || val === "ha_do" ? "hado" : "lacthu"))
  .default("lacthu");

const careerField = z
  .enum(CAREER_KEYS, {
    errorMap: () => ({
      message: `career phải thuộc một trong các nhóm ngành: ${CAREER_KEYS.join(", ")}`,
    }),
  })
  .default("sales");

const elementValueField = z
  .string({ invalid_type_error: "Ngũ hành phải là chuỗi ký tự" })
  .trim()
  .toLowerCase()
  .refine(
    (val) => Object.prototype.hasOwnProperty.call(ELEMENT_INPUT_ALIASES, val),
    "Ngũ hành phải thuộc: wood/Mộc, fire/Hỏa, earth/Thổ, metal/Kim, water/Thủy"
  )
  .transform((val) => ELEMENT_INPUT_ALIASES[val]);

const explicitSimUserProfileSchema = z
  .object({
    dungThan: elementValueField.optional(),
    hyThan: elementValueField.optional(),
    kyThan: elementValueField.optional(),
    menhElement: elementValueField.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (Object.values(data).every((v) => v === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "userProfile phải có ít nhất 1 trong các trường: dungThan, hyThan, kyThan, menhElement",
      });
    }
  });

/**
 * Thông tin ngày/giờ sinh gửi trực tiếp trên request (cho khách vãng lai chưa lưu hồ sơ)
 */
const inlineBirthInfoSchema = z
  .object({
    fullName: safeTextField("fullName", { max: 120 }).optional(),
    birthDate: birthDateField,
    birthHourKnown: birthHourKnownField.optional(),
    birthHourKey: birthHourKeyField.optional(),
    gender: genderField.optional(),
  })
  .strict()
  .superRefine(refineBirthHourPair)
  .transform((data) =>
    normalizeBirthHourPair({
      ...data,
      birthHourKnown: data.birthHourKnown ?? false,
      birthHourKey: data.birthHourKey ?? null,
    })
  );

const useMyProfileField = z.boolean({
  invalid_type_error: "useMyProfile phải là true hoặc false",
});

const familyMemberIdField = z
  .string({ invalid_type_error: "familyMemberId phải là chuỗi UUID" })
  .trim()
  .uuid("familyMemberId phải là UUID hợp lệ");

/**
 * Đảm bảo client chỉ chọn tối đa 1 nguồn cá nhân hóa bản mệnh để tránh xung đột ngầm
 */
function refinePersonalizationSources(data, ctx) {
  const sources = [];
  if (data.userProfile !== undefined) sources.push("userProfile");
  if (data.birthInfo !== undefined) sources.push("birthInfo");
  if (data.useMyProfile === true) sources.push("useMyProfile");
  if (data.familyMemberId !== undefined) sources.push("familyMemberId");

  if (sources.length > 1) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [sources[1]],
      message: `Chỉ được chọn tối đa 1 nguồn bản mệnh (đang gửi đồng thời: ${sources.join(", ")})`,
    });
  }
}

const analyzeSimBodySchema = z
  .object({
    phone: phoneInputField,
    elementSystem: elementSystemField,
    career: careerField,
    userProfile: explicitSimUserProfileSchema.optional(),
    birthInfo: inlineBirthInfoSchema.optional(),
    useMyProfile: useMyProfileField.optional(),
    familyMemberId: familyMemberIdField.optional(),
  })
  .strict()
  .superRefine(refinePersonalizationSources);

const compareSimBodySchema = z
  .object({
    phoneA: phoneInputField,
    phoneB: phoneInputField,
    elementSystem: elementSystemField,
    career: careerField,
    userProfile: explicitSimUserProfileSchema.optional(),
    birthInfo: inlineBirthInfoSchema.optional(),
    useMyProfile: useMyProfileField.optional(),
    familyMemberId: familyMemberIdField.optional(),
  })
  .strict()
  .superRefine(refinePersonalizationSources);

module.exports = {
  CAREER_KEYS,
  phoneInputField,
  elementSystemField,
  careerField,
  explicitSimUserProfileSchema,
  inlineBirthInfoSchema,
  useMyProfileField,
  familyMemberIdField,
  refinePersonalizationSources,
  analyzeSimBodySchema,
  compareSimBodySchema,
};
