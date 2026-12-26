const { z } = require("zod");
const { safeTextField, uuidParamsSchema } = require("#validations/birthInfo.validation.js");
const { analyzeSimBodySchema, compareSimBodySchema } = require("#validations/sim.validation.js");
const {
  kymonChartBodySchema,
  kymonPurposeBodySchema,
  kymonMatchPhoneBodySchema,
} = require("#validations/kymon.validation.js");
const {
  phitinhTimeChartBodySchema,
  phitinhHouseChartBodySchema,
} = require("#validations/phitinh.validation.js");

const MAX_SAVED_READINGS_PER_USER = 100;
const MAX_PINNED_READINGS_PER_USER = 20;

/** Toàn bộ giá trị enum FeatureType trong schema.prisma (cho phép lọc trên GET /readings) */
const ALL_READING_FEATURES = ["sim", "kymon", "phitinh", "bazi", "tuvi", "iching"];

/** Các feature đã kích hoạt Engine tính toán deterministic trên Backend ở Chặng 2.3 */
const ACTIVE_ENGINE_FEATURES = ["sim", "kymon", "phitinh"];

const READING_SORT_OPTIONS = ["pinnedFirst", "createdAt_desc", "createdAt_asc", "title_asc"];

const readingTitleField = safeTextField("title", { max: 180 });

/**
 * Parse boolean trên query string an toàn ("true" -> true, "false" -> false),
 * tránh bẫy z.coerce.boolean() biến chuỗi "false" thành true.
 */
const booleanQueryParam = (fieldName) =>
  z
    .union([z.boolean(), z.enum(["true", "false"])], {
      errorMap: () => ({ message: `${fieldName} phải là 'true' hoặc 'false'` }),
    })
    .transform((val) => val === true || val === "true");

function stripMode(rawObj) {
  if (!rawObj || typeof rawObj !== "object" || Array.isArray(rawObj)) return rawObj;
  const { mode: _ignored, ...rest } = rawObj;
  return rest;
}

function forwardNestedIssues(parsedError, ctx, basePath = ["inputPayload"]) {
  for (const issue of parsedError.issues) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [...basePath, ...issue.path],
      message: issue.message,
    });
  }
}

/**
 * Validate & chuẩn hóa `inputPayload` tương ứng với từng `feature` để Backend chạy lại Engine
 * sinh `resultSnapshot` chuẩn deterministic (TUYỆT ĐỐI không nhận `resultSnapshot` từ client).
 */
const createReadingBodySchema = z
  .object({
    feature: z.enum(ACTIVE_ENGINE_FEATURES, {
      errorMap: () => ({
        message: `feature hiện hỗ trợ lưu tự động cho: ${ACTIVE_ENGINE_FEATURES.join(", ")}`,
      }),
    }),
    title: readingTitleField.optional(),
    isPinned: z
      .boolean({ invalid_type_error: "isPinned phải là true hoặc false" })
      .default(false),
    inputPayload: z.record(z.unknown(), {
      required_error: "inputPayload là bắt buộc",
      invalid_type_error: "inputPayload phải là JSON object",
    }),
  })
  .strict()
  .superRefine((data, ctx) => {
    const raw = data.inputPayload;
    const rawMode = typeof raw.mode === "string" ? raw.mode.trim().toLowerCase() : null;
    const bodyWithoutMode = stripMode(raw);

    if (data.feature === "sim") {
      const isCompare =
        rawMode === "compare" ||
        (rawMode === null && ("phoneA" in raw || "phoneB" in raw));
      if (rawMode && !["analyze", "compare"].includes(rawMode)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["inputPayload", "mode"],
          message: "inputPayload.mode của SIM phải là 'analyze' hoặc 'compare'",
        });
        return;
      }
      const schema = isCompare ? compareSimBodySchema : analyzeSimBodySchema;
      const parsed = schema.safeParse(bodyWithoutMode);
      if (!parsed.success) {
        forwardNestedIssues(parsed.error, ctx);
        return;
      }
      data.__normalizedInput = {
        mode: isCompare ? "compare" : "analyze",
        ...parsed.data,
      };
      return;
    }

    if (data.feature === "kymon") {
      let mode = rawMode;
      if (!mode) {
        if ("phone" in raw) mode = "match_phone";
        else if ("purposeId" in raw && raw.purposeId !== undefined) mode = "purpose";
        else mode = "chart";
      }
      if (!["chart", "purpose", "match_phone"].includes(mode)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["inputPayload", "mode"],
          message: "inputPayload.mode của Kỳ Môn phải là 'chart', 'purpose' hoặc 'match_phone'",
        });
        return;
      }
      const schema =
        mode === "match_phone"
          ? kymonMatchPhoneBodySchema
          : mode === "purpose"
            ? kymonPurposeBodySchema
            : kymonChartBodySchema;
      const parsed = schema.safeParse(bodyWithoutMode);
      if (!parsed.success) {
        forwardNestedIssues(parsed.error, ctx);
        return;
      }
      data.__normalizedInput = {
        mode,
        ...parsed.data,
      };
      return;
    }

    if (data.feature === "phitinh") {
      let mode = rawMode;
      if (!mode) {
        mode = "degree" in raw ? "house" : "time";
      }
      if (!["time", "house"].includes(mode)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["inputPayload", "mode"],
          message: "inputPayload.mode của Phi Tinh phải là 'time' hoặc 'house'",
        });
        return;
      }
      const schema = mode === "house" ? phitinhHouseChartBodySchema : phitinhTimeChartBodySchema;
      const parsed = schema.safeParse(bodyWithoutMode);
      if (!parsed.success) {
        forwardNestedIssues(parsed.error, ctx);
        return;
      }
      data.__normalizedInput = {
        mode,
        ...parsed.data,
      };
    }
  })
  .transform((data) => ({
    feature: data.feature,
    title: data.title,
    isPinned: data.isPinned,
    inputPayload: data.__normalizedInput,
  }));

const updateReadingBodySchema = z
  .object({
    title: readingTitleField.optional(),
    isPinned: z.boolean({ invalid_type_error: "isPinned phải là true hoặc false" }).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.title === undefined && data.isPinned === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cần gửi ít nhất 1 trường để cập nhật (title hoặc isPinned)",
      });
    }
  });

const listReadingsQuerySchema = z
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
    feature: z
      .enum(ALL_READING_FEATURES, {
        errorMap: () => ({
          message: `feature phải thuộc: ${ALL_READING_FEATURES.join(", ")}`,
        }),
      })
      .optional(),
    isPinned: booleanQueryParam("isPinned").optional(),
    q: safeTextField("q", { max: 100 }).optional(),
    includeSnapshot: booleanQueryParam("includeSnapshot").default(false),
    sort: z
      .enum(READING_SORT_OPTIONS, {
        errorMap: () => ({
          message: `sort phải thuộc: ${READING_SORT_OPTIONS.join(", ")}`,
        }),
      })
      .default("pinnedFirst"),
  })
  .strict();

module.exports = {
  MAX_SAVED_READINGS_PER_USER,
  MAX_PINNED_READINGS_PER_USER,
  ALL_READING_FEATURES,
  ACTIVE_ENGINE_FEATURES,
  READING_SORT_OPTIONS,
  readingParamsSchema: uuidParamsSchema,
  createReadingBodySchema,
  updateReadingBodySchema,
  listReadingsQuerySchema,
};
