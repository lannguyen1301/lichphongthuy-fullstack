const { z } = require("zod");
const { FLOORPLAN_URL_SHAPE_REGEX } = require("#utils/uploadPaths.js");
const {
  BIRTH_HOUR_KEYS,
  genderField,
  safeTextField,
  uuidParamsSchema,
} = require("#validations/birthInfo.validation.js");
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

/** Toàn bộ 6/6 feature đã kích hoạt Engine tính toán deterministic trên Backend */
const ACTIVE_ENGINE_FEATURES = ["sim", "kymon", "phitinh", "bazi", "tuvi", "iching"];

const CHI_IDX_TO_HOUR_KEY = [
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

const CHI_IDX_TO_HOUR24 = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];

const HOUR_KEY_TO_CHI_IDX = {
  ty: 0,
  suu: 1,
  dan: 2,
  mao: 3,
  thin: 4,
  ty_snake: 5,
  ti: 5,
  ngo: 6,
  mui: 7,
  than: 8,
  dau: 9,
  tuat: 10,
  hoi: 11,
};

function isValidSolarCalendarDate(year, month, day) {
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function hour24ToChiIdx(hour24) {
  const h = ((Math.trunc(Number(hour24)) % 24) + 24) % 24;
  return Math.floor(((h + 1) % 24) / 2);
}

function getCurrentVietnamYear() {
  const now = new Date(Date.now() + 7 * 3600000);
  const y = now.getUTCFullYear();
  return y >= 1900 && y <= 2100 ? y : 2026;
}

const baziHourValueSchema = z.union([
  z
    .number({ invalid_type_error: "hour phải là số nguyên 0–23 hoặc khóa canh giờ" })
    .int("hour phải là số nguyên")
    .min(0, "hour phải từ 0 đến 23")
    .max(23, "hour phải từ 0 đến 23"),
  z.enum([...BIRTH_HOUR_KEYS, "ti", "unknown"], {
    errorMap: () => ({
      message: "hour phải là số 0–23, 'unknown' hoặc 1 trong 12 canh giờ",
    }),
  }),
]);

const tuviHourValueSchema = z.union([
  z
    .number({ invalid_type_error: "hour phải là số nguyên 0–23 hoặc khóa canh giờ" })
    .int("hour phải là số nguyên")
    .min(0, "hour phải từ 0 đến 23")
    .max(23, "hour phải từ 0 đến 23"),
  z.enum([...BIRTH_HOUR_KEYS, "ti"], {
    errorMap: () => ({
      message: "hour phải là số 0–23 hoặc 1 trong 12 canh giờ",
    }),
  }),
]);

const baziReadingInputSchema = z
  .object({
    year: z
      .number({ required_error: "year là bắt buộc", invalid_type_error: "year phải là số nguyên" })
      .int("year phải là số nguyên")
      .min(1900, "year phải từ 1900 đến 2100")
      .max(2100, "year phải từ 1900 đến 2100"),
    month: z
      .number({ required_error: "month là bắt buộc", invalid_type_error: "month phải là số nguyên" })
      .int("month phải là số nguyên")
      .min(1, "month phải từ 1 đến 12")
      .max(12, "month phải từ 1 đến 12"),
    day: z
      .number({ required_error: "day là bắt buộc", invalid_type_error: "day phải là số nguyên" })
      .int("day phải là số nguyên")
      .min(1, "day phải từ 1 đến 31")
      .max(31, "day phải từ 1 đến 31"),
    hour: baziHourValueSchema.nullable().optional(),
    birthHour: baziHourValueSchema.nullable().optional(),
    hourKey: z
      .enum([...BIRTH_HOUR_KEYS, "ti", "unknown"], {
        errorMap: () => ({ message: "hourKey phải là 'unknown' hoặc 1 trong 12 canh giờ" }),
      })
      .nullable()
      .optional(),
    gender: genderField.default("male"),
    calendarType: z
      .enum(["solar", "lunar"], {
        errorMap: () => ({ message: "calendarType phải là 'solar' hoặc 'lunar'" }),
      })
      .default("solar"),
    longitude: z
      .number({ invalid_type_error: "longitude phải là số" })
      .min(100, "longitude phải trong khoảng 100 đến 112")
      .max(112, "longitude phải trong khoảng 100 đến 112")
      .optional(),
    fullName: safeTextField("fullName", { max: 80, multiline: false }).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.calendarType === "solar" && !isValidSolarCalendarDate(data.year, data.month, data.day)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["day"],
        message: "Ngày Dương lịch không tồn tại",
      });
    }
    if (data.calendarType === "lunar" && data.day > 30) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["day"],
        message: "Ngày Âm lịch chỉ từ 1 đến 30",
      });
    }
  })
  .transform((data) => {
    const rawHour =
      data.hourKey !== undefined
        ? data.hourKey
        : data.hour !== undefined
          ? data.hour
          : data.birthHour;

    let hourKey = "unknown";
    let hour = null;

    if (typeof rawHour === "number") {
      hour = rawHour;
      hourKey = CHI_IDX_TO_HOUR_KEY[hour24ToChiIdx(rawHour)];
    } else if (typeof rawHour === "string" && rawHour !== "unknown") {
      const chiIdx = HOUR_KEY_TO_CHI_IDX[rawHour];
      hourKey = CHI_IDX_TO_HOUR_KEY[chiIdx];
      hour =
        typeof data.hour === "number"
          ? data.hour
          : typeof data.birthHour === "number"
            ? data.birthHour
            : CHI_IDX_TO_HOUR24[chiIdx];
    }

    return {
      year: data.year,
      month: data.month,
      day: data.day,
      hourKey,
      ...(hour !== null ? { hour } : {}),
      gender: data.gender,
      calendarType: data.calendarType,
      ...(data.longitude !== undefined ? { longitude: Math.round(data.longitude * 10) / 10 } : {}),
      ...(data.fullName ? { fullName: data.fullName } : {}),
    };
  });

const tuviSummaryPreviewObjectSchema = z
  .object({
    menh: safeTextField("summaryPreview.menh", { max: 80, multiline: false }).optional(),
    than: safeTextField("summaryPreview.than", { max: 80, multiline: false }).optional(),
    cuc: safeTextField("summaryPreview.cuc", { max: 80, multiline: false }).optional(),
    mainStars: safeTextField("summaryPreview.mainStars", { max: 140, multiline: false }).optional(),
    napAm: safeTextField("summaryPreview.napAm", { max: 80, multiline: false }).optional(),
  })
  .strict();

const tuviSummaryPreviewSchema = z.union([
  safeTextField("summaryPreview", { max: 280, multiline: false }),
  tuviSummaryPreviewObjectSchema,
]);

const tuviReadingInputSchema = z
  .object({
    year: z
      .number({ required_error: "year là bắt buộc", invalid_type_error: "year phải là số nguyên" })
      .int("year phải là số nguyên")
      .min(1900, "year phải từ 1900 đến 2100")
      .max(2100, "year phải từ 1900 đến 2100"),
    month: z
      .number({ required_error: "month là bắt buộc", invalid_type_error: "month phải là số nguyên" })
      .int("month phải là số nguyên")
      .min(1, "month phải từ 1 đến 12")
      .max(12, "month phải từ 1 đến 12"),
    day: z
      .number({ required_error: "day là bắt buộc", invalid_type_error: "day phải là số nguyên" })
      .int("day phải là số nguyên")
      .min(1, "day phải từ 1 đến 31")
      .max(31, "day phải từ 1 đến 31"),
    hourChiIdx: z
      .number({ invalid_type_error: "hourChiIdx phải là số nguyên 0–11" })
      .int("hourChiIdx phải là số nguyên")
      .min(0, "hourChiIdx phải từ 0 đến 11")
      .max(11, "hourChiIdx phải từ 0 đến 11")
      .optional(),
    hour: tuviHourValueSchema.optional(),
    birthHour: tuviHourValueSchema.optional(),
    gender: genderField.default("male"),
    calendarType: z
      .enum(["solar", "lunar"], {
        errorMap: () => ({ message: "calendarType phải là 'solar' hoặc 'lunar'" }),
      })
      .default("solar"),
    isLeap: z
      .boolean({ invalid_type_error: "isLeap phải là true hoặc false" })
      .default(false),
    viewYear: z
      .number({ invalid_type_error: "viewYear phải là số nguyên" })
      .int("viewYear phải là số nguyên")
      .min(1900, "viewYear phải từ 1900 đến 2100")
      .max(2100, "viewYear phải từ 1900 đến 2100")
      .optional(),
    fullName: safeTextField("fullName", { max: 80, multiline: false }).optional(),
    summaryPreview: tuviSummaryPreviewSchema.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.calendarType === "solar" && !isValidSolarCalendarDate(data.year, data.month, data.day)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["day"],
        message: "Ngày Dương lịch không tồn tại",
      });
    }
    if (data.calendarType === "lunar" && data.day > 30) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["day"],
        message: "Ngày Âm lịch chỉ từ 1 đến 30",
      });
    }
  })
  .transform((data) => {
    let chiIdx = 0;
    let hour = 0;

    if (data.hourChiIdx !== undefined) {
      chiIdx = data.hourChiIdx;
      hour =
        typeof data.hour === "number"
          ? data.hour
          : typeof data.birthHour === "number"
            ? data.birthHour
            : CHI_IDX_TO_HOUR24[chiIdx];
    } else {
      const rawHour = data.hour !== undefined ? data.hour : data.birthHour;
      if (typeof rawHour === "number") {
        hour = rawHour;
        chiIdx = hour24ToChiIdx(rawHour);
      } else if (typeof rawHour === "string") {
        chiIdx = HOUR_KEY_TO_CHI_IDX[rawHour] ?? 0;
        hour = CHI_IDX_TO_HOUR24[chiIdx];
      }
    }

    const cleanSummary =
      data.summaryPreview && typeof data.summaryPreview === "object"
        ? Object.keys(data.summaryPreview).length > 0
          ? data.summaryPreview
          : undefined
        : data.summaryPreview;

    return {
      year: data.year,
      month: data.month,
      day: data.day,
      hourChiIdx: chiIdx,
      hour,
      gender: data.gender,
      calendarType: data.calendarType,
      isLeap: data.calendarType === "lunar" ? Boolean(data.isLeap) : false,
      viewYear: data.viewYear ?? getCurrentVietnamYear(),
      ...(data.fullName ? { fullName: data.fullName } : {}),
      ...(cleanSummary !== undefined ? { summaryPreview: cleanSummary } : {}),
    };
  });

const ichingReadingInputSchema = z
  .object({
    lines: z
      .array(
        z
          .number({ invalid_type_error: "Mỗi hào phải là số nguyên 6, 7, 8 hoặc 9" })
          .int("Mỗi hào phải là số nguyên")
          .refine(
            (val) => val === 6 || val === 7 || val === 8 || val === 9,
            "Mỗi hào phải thuộc giá trị 6, 7, 8 hoặc 9"
          ),
        {
          required_error: "lines là bắt buộc",
          invalid_type_error: "lines phải là mảng đúng 6 hào",
        }
      )
      .length(6, "lines phải có đúng 6 hào (từ Hào 1 đến Hào 6)"),
    castMode: z
      .enum(["quick", "step"], {
        errorMap: () => ({ message: "castMode phải là 'quick' hoặc 'step'" }),
      })
      .default("quick"),
    question: safeTextField("question", { max: 240, multiline: false }).optional(),
    castAt: safeTextField("castAt", { max: 40, multiline: false })
      .refine((val) => !Number.isNaN(Date.parse(val)), "castAt phải là thời điểm ISO hợp lệ")
      .optional(),
  })
  .strict()
  .transform((data) => ({
    lines: data.lines,
    castMode: data.castMode,
    ...(data.question ? { question: data.question } : {}),
    ...(data.castAt ? { castAt: data.castAt } : {}),
  }));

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

/** Feature cho phép đính kèm ảnh mặt bằng nhà vào bản ghi đã lưu */
const FLOORPLAN_READING_FEATURES = ["kymon", "phitinh"];

/**
 * Tách `floorplanUrl` / `floorplanRotation` khỏi payload trước khi đưa cho schema `.strict()` của engine.
 * Hai trường này KHÔNG tham gia tính toán — chỉ là metadata hiển thị đính kèm bản lưu.
 */
function splitFloorplanFields(rawObj) {
  if (!rawObj || typeof rawObj !== "object" || Array.isArray(rawObj)) {
    return { rest: rawObj, hasFloorplan: false };
  }
  const { floorplanUrl, floorplanRotation, ...rest } = rawObj;
  return {
    rest,
    floorplanUrl,
    floorplanRotation,
    hasFloorplan: floorplanUrl !== undefined || floorplanRotation !== undefined,
  };
}

/** Kiểm tra hình dạng (đúng mẫu đường dẫn) — quyền sở hữu theo userId được kiểm ở reading.service */
function validateFloorplanFields(split, ctx) {
  let ok = true;
  if (split.floorplanUrl === undefined) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["inputPayload", "floorplanUrl"],
      message: "floorplanUrl là bắt buộc khi gửi floorplanRotation",
    });
    ok = false;
  } else if (
    typeof split.floorplanUrl !== "string" ||
    !FLOORPLAN_URL_SHAPE_REGEX.test(split.floorplanUrl)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["inputPayload", "floorplanUrl"],
      message:
        "floorplanUrl phải có dạng /uploads/floorplans/<userId>/<uuid>.jpg|png|webp",
    });
    ok = false;
  }

  if (
    split.floorplanRotation !== undefined &&
    (typeof split.floorplanRotation !== "number" ||
      !Number.isFinite(split.floorplanRotation) ||
      split.floorplanRotation < 0 ||
      split.floorplanRotation > 360)
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["inputPayload", "floorplanRotation"],
      message: "floorplanRotation phải là số từ 0 đến 360",
    });
    ok = false;
  }
  return ok;
}

function floorplanOutput(split) {
  if (!split.hasFloorplan) return {};
  return {
    floorplanUrl: split.floorplanUrl,
    ...(split.floorplanRotation !== undefined
      ? { floorplanRotation: Math.round(split.floorplanRotation * 10) / 10 }
      : {}),
  };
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
    const split = splitFloorplanFields(stripMode(raw));
    const bodyWithoutMode = split.rest;

    if (split.hasFloorplan) {
      if (!validateFloorplanFields(split, ctx)) return;
      if (!FLOORPLAN_READING_FEATURES.includes(data.feature)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["inputPayload", "floorplanUrl"],
          message: "floorplanUrl chỉ áp dụng cho feature kymon hoặc phitinh (chế độ house)",
        });
        return;
      }
    }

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
        ...floorplanOutput(split),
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
      if (mode !== "house" && split.hasFloorplan) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["inputPayload", "floorplanUrl"],
          message: "floorplanUrl chỉ áp dụng cho Tinh Bàn Nhà Ở (mode = 'house')",
        });
        return;
      }
      const parsed = schema.safeParse(bodyWithoutMode);
      if (!parsed.success) {
        forwardNestedIssues(parsed.error, ctx);
        return;
      }
      data.__normalizedInput = {
        mode,
        ...parsed.data,
        ...floorplanOutput(split),
      };
      return;
    }

    if (data.feature === "bazi") {
      const parsed = baziReadingInputSchema.safeParse(bodyWithoutMode);
      if (!parsed.success) {
        forwardNestedIssues(parsed.error, ctx);
        return;
      }
      data.__normalizedInput = parsed.data;
      return;
    }

    if (data.feature === "tuvi") {
      const parsed = tuviReadingInputSchema.safeParse(bodyWithoutMode);
      if (!parsed.success) {
        forwardNestedIssues(parsed.error, ctx);
        return;
      }
      data.__normalizedInput = parsed.data;
      return;
    }

    if (data.feature === "iching") {
      const parsed = ichingReadingInputSchema.safeParse(bodyWithoutMode);
      if (!parsed.success) {
        forwardNestedIssues(parsed.error, ctx);
        return;
      }
      data.__normalizedInput = parsed.data;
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
    cursor: z.string({ invalid_type_error: "cursor phải là chuỗi" }).trim().max(512, "cursor quá dài").optional(),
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
