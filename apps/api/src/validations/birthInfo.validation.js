const { z } = require("zod");
const env = require("#config/env.js");
const { isRealDateOnly, todayDateOnly } = require("#utils/dateOnly.js");

/** 12 khóa giờ sinh khớp LunarEngine (Tỵ dùng "ty_snake" để không trùng "ty" = Tý) */
const BIRTH_HOUR_KEYS = [
  "ty",
  "suu",
  "dan",
  "mao",
  "thin",
  "ty_snake",
  "ngo",
  "mui",
  "than",
  "dau",
  "tuat",
  "hoi",
];

const GENDERS = ["male", "female"];
const MIN_BIRTH_DATE = "1900-01-01";

// Chặn thẻ HTML và ký tự điều khiển (cho phép xuống dòng \n, \r, \t trong ghi chú)
const FORBIDDEN_TEXT_REGEX = /[<>]|[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

/**
 * Tạo field chuỗi an toàn: trim, giới hạn độ dài, không chứa thẻ HTML / ký tự điều khiển
 */
function safeTextField(label, { min = 1, max }) {
  return z
    .string({
      required_error: `${label} là bắt buộc`,
      invalid_type_error: `${label} phải là chuỗi ký tự`,
    })
    .trim()
    .min(min, min === 1 ? `${label} không được để trống` : `${label} phải có ít nhất ${min} ký tự`)
    .max(max, `${label} tối đa ${max} ký tự`)
    .refine(
      (val) => !FORBIDDEN_TEXT_REGEX.test(val),
      `${label} không được chứa thẻ HTML hoặc ký tự điều khiển`
    );
}

const birthDateField = z
  .string({
    required_error: "birthDate là bắt buộc",
    invalid_type_error: "birthDate phải là chuỗi YYYY-MM-DD",
  })
  .trim()
  .refine((val) => isRealDateOnly(val), "birthDate phải là ngày có thật theo định dạng YYYY-MM-DD")
  .refine((val) => val >= MIN_BIRTH_DATE, `birthDate không được trước ${MIN_BIRTH_DATE}`)
  .refine(
    (val) => val <= todayDateOnly(env.scheduler.timezone),
    "birthDate không được ở tương lai"
  );

const genderField = z.enum(GENDERS, {
  errorMap: () => ({ message: "gender phải là 'male' hoặc 'female'" }),
});

const birthHourKnownField = z.boolean({
  invalid_type_error: "birthHourKnown phải là true hoặc false",
});

// Chấp nhận "unknown" (dữ liệu legacy / seed) và chuẩn hóa về null ở bước transform
const birthHourKeyField = z
  .enum([...BIRTH_HOUR_KEYS, "unknown"], {
    errorMap: () => ({
      message: `birthHourKey phải thuộc: ${BIRTH_HOUR_KEYS.join(", ")}`,
    }),
  })
  .nullable();

/**
 * Quy tắc cặp (birthHourKnown, birthHourKey) — bắt buộc gửi cùng nhau:
 *  - known = true  -> key phải là 1 trong 12 giờ sinh
 *  - known = false -> key phải trống (null / "unknown")
 */
function refineBirthHourPair(data, ctx) {
  const { birthHourKnown: known, birthHourKey: key } = data;

  if (known === undefined && key === undefined) return;

  if (known === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["birthHourKnown"],
      message: "birthHourKnown là bắt buộc khi gửi birthHourKey",
    });
    return;
  }

  if (known === true && (key === undefined || key === null || key === "unknown")) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["birthHourKey"],
      message: "birthHourKey là bắt buộc khi birthHourKnown = true",
    });
  }

  if (known === false && key !== undefined && key !== null && key !== "unknown") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["birthHourKey"],
      message: "birthHourKey phải để trống khi birthHourKnown = false",
    });
  }
}

/**
 * Chuẩn hóa sau validate: known=false -> key = null (cột nullable, không cần migration)
 */
function normalizeBirthHourPair(data) {
  if (data.birthHourKnown === undefined) return data;
  return {
    ...data,
    birthHourKey: data.birthHourKnown ? data.birthHourKey : null,
  };
}

const uuidParamsSchema = z
  .object({
    id: z
      .string({ required_error: "id là bắt buộc" })
      .trim()
      .uuid("id phải là UUID hợp lệ"),
  })
  .strict();

module.exports = {
  BIRTH_HOUR_KEYS,
  GENDERS,
  MIN_BIRTH_DATE,
  safeTextField,
  birthDateField,
  genderField,
  birthHourKnownField,
  birthHourKeyField,
  refineBirthHourPair,
  normalizeBirthHourPair,
  uuidParamsSchema,
};
