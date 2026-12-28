const { z } = require("zod");
const env = require("#config/env.js");
const { isSafePlainText } = require("#utils/sanitize.js");
const { uuidParamsSchema } = require("#validations/birthInfo.validation.js");

const AI_CONSULT_FEATURES = ["sim", "kymon", "phitinh", "bazi"];

const aiFeatureField = z.enum(AI_CONSULT_FEATURES, {
  errorMap: () => ({
    message: `feature phải thuộc một trong các phân hệ: ${AI_CONSULT_FEATURES.join(", ")}`,
  }),
});

const questionField = z
  .string({
    required_error: "Câu hỏi (question) là bắt buộc",
    invalid_type_error: "Câu hỏi (question) phải là chuỗi ký tự",
  })
  .trim()
  .min(1, "Câu hỏi không được để trống")
  .max(1200, "Câu hỏi tối đa 1200 ký tự")
  .refine(
    (val) => isSafePlainText(val, { multiline: true, allowComparisonOperators: true }),
    "Câu hỏi không được chứa thẻ HTML hoặc mã thực thi nguy hiểm"
  );

const consultAiBodySchema = z
  .object({
    feature: aiFeatureField,
    question: questionField,
    sessionId: z
      .string({ invalid_type_error: "sessionId phải là chuỗi UUID" })
      .trim()
      .uuid("sessionId phải là UUID hợp lệ")
      .optional(),
    guestToken: z
      .string({ invalid_type_error: "guestToken phải là chuỗi ký tự" })
      .trim()
      .min(16, "guestToken không hợp lệ")
      .max(128, "guestToken không hợp lệ")
      .optional(),
    contextInput: z
      .record(z.string(), z.unknown(), {
        invalid_type_error: "contextInput phải là một object JSON",
      })
      .optional()
      .default({}),
    _testChunkDelayMs: z.number().int().min(0).max(500).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (env.isProd && data._testChunkDelayMs !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["_testChunkDelayMs"],
        message: "Trường nội bộ không được phép sử dụng ở môi trường production",
      });
    }
  });

const listAiSessionsQuerySchema = z
  .object({
    page: z.coerce
      .number({ invalid_type_error: "page phải là số nguyên dương" })
      .int("page phải là số nguyên")
      .min(1, "page tối thiểu là 1")
      .default(1),
    limit: z.coerce
      .number({ invalid_type_error: "limit phải là số nguyên dương" })
      .int("limit phải là số nguyên")
      .min(1, "limit tối thiểu là 1")
      .max(50, "limit tối đa là 50")
      .default(15),
    feature: aiFeatureField.optional(),
    cursor: z.string({ invalid_type_error: "cursor phải là chuỗi" }).trim().max(512, "cursor quá dài").optional(),
  })
  .strict();

const aiSessionParamsSchema = uuidParamsSchema;

module.exports = {
  AI_CONSULT_FEATURES,
  consultAiBodySchema,
  listAiSessionsQuerySchema,
  aiSessionParamsSchema,
};
