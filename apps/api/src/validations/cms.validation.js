const { z } = require("zod");
const { isSafePlainText } = require("#utils/sanitize.js");

const CMS_STATUSES = ["DRAFT", "PUBLISHED"];
const CMS_CALENDAR_TYPES = ["SOLAR", "LUNAR"];
const CMS_HOLIDAY_CATEGORIES = ["NATIONAL", "TRADITIONAL", "RELIGIOUS", "SEASONAL"];
const CMS_IMPORT_TYPES = ["prayers", "figures", "holidays"];

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CATEGORY_KEY_REGEX = /^[a-z0-9]+(?:[-_][a-z0-9]+)*$/;

const positivePageField = z.preprocess(
  (val) => (val === undefined || val === "" ? 1 : Number(val)),
  z
    .number({ invalid_type_error: "page phải là số nguyên dương" })
    .int("page phải là số nguyên dương")
    .min(1, "page tối thiểu là 1")
    .max(10000, "page vượt quá giới hạn")
);

function buildLimitField(defaultVal = 15, maxVal = 50) {
  return z.preprocess(
    (val) => (val === undefined || val === "" ? defaultVal : Number(val)),
    z
      .number({ invalid_type_error: "limit phải là số nguyên dương" })
      .int("limit phải là số nguyên dương")
      .min(1, "limit tối thiểu là 1")
      .max(maxVal, `limit tối đa là ${maxVal}`)
  );
}

const optionalSearchQueryField = z
  .string()
  .trim()
  .max(120, "Từ khóa tìm kiếm tối đa 120 ký tự")
  .refine((val) => val === "" || isSafePlainText(val, { multiline: false }), {
    message: "Từ khóa tìm kiếm chứa ký tự không hợp lệ",
  })
  .optional()
  .transform((val) => (val ? val : undefined));

const optionalStatusFilterField = z
  .string()
  .trim()
  .optional()
  .transform((val) => {
    if (!val) return undefined;
    const upper = val.toUpperCase();
    if (upper === "ALL") return undefined;
    return upper;
  })
  .refine((val) => val === undefined || CMS_STATUSES.includes(val), {
    message: "status chỉ chấp nhận: DRAFT, PUBLISHED hoặc all",
  });

const optionalMonthFilterField = z.preprocess(
  (val) => {
    if (val === undefined || val === null || val === "" || String(val).toLowerCase() === "all") {
      return undefined;
    }
    return Number(val);
  },
  z
    .number({ invalid_type_error: "Tháng lọc phải là số nguyên từ 1 đến 12" })
    .int("Tháng lọc phải là số nguyên từ 1 đến 12")
    .min(1, "Tháng lọc tối thiểu là 1")
    .max(12, "Tháng lọc tối đa là 12")
    .optional()
);

const optionalCalendarTypeFilterField = z
  .string()
  .trim()
  .optional()
  .transform((val) => {
    if (!val) return undefined;
    const upper = val.toUpperCase();
    if (upper === "ALL") return undefined;
    return upper;
  })
  .refine((val) => val === undefined || CMS_CALENDAR_TYPES.includes(val), {
    message: "calendarType chỉ chấp nhận: SOLAR, LUNAR hoặc all",
  });

const slugField = z
  .string({ required_error: "Slug là bắt buộc", invalid_type_error: "Slug phải là chuỗi" })
  .trim()
  .min(2, "Slug tối thiểu 2 ký tự")
  .max(160, "Slug tối đa 160 ký tự")
  .refine((val) => SLUG_REGEX.test(val), {
    message: "Slug chỉ gồm chữ thường không dấu (a-z), chữ số (0-9) và dấu gạch ngang (-)",
  });

const statusField = z
  .string({ invalid_type_error: "status phải là chuỗi" })
  .trim()
  .transform((val) => val.toUpperCase())
  .refine((val) => CMS_STATUSES.includes(val), {
    message: "status chỉ chấp nhận DRAFT hoặc PUBLISHED",
  });

function safeSingleLineRequired(label, minLen, maxLen) {
  return z
    .string({ required_error: `${label} là bắt buộc`, invalid_type_error: `${label} phải là chuỗi` })
    .trim()
    .min(minLen, `${label} tối thiểu ${minLen} ký tự`)
    .max(maxLen, `${label} tối đa ${maxLen} ký tự`)
    .refine((val) => isSafePlainText(val, { multiline: false }), {
      message: `${label} chứa thẻ HTML hoặc ký tự không an toàn`,
    });
}

function safeSingleLineNullable(label, maxLen) {
  return z
    .string({ invalid_type_error: `${label} phải là chuỗi` })
    .trim()
    .max(maxLen, `${label} tối đa ${maxLen} ký tự`)
    .refine((val) => val === "" || isSafePlainText(val, { multiline: false }), {
      message: `${label} chứa thẻ HTML hoặc ký tự không an toàn`,
    })
    .nullable()
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      return val && val.length > 0 ? val : null;
    });
}

function safeMultilineRequired(label, minLen, maxLen) {
  return z
    .string({ required_error: `${label} là bắt buộc`, invalid_type_error: `${label} phải là chuỗi` })
    .trim()
    .min(minLen, `${label} tối thiểu ${minLen} ký tự`)
    .max(maxLen, `${label} tối đa ${maxLen} ký tự`)
    .refine((val) => isSafePlainText(val, { multiline: true }), {
      message: `${label} chứa thẻ HTML hoặc ký tự không an toàn`,
    });
}

function safeMultilineNullable(label, maxLen) {
  return z
    .string({ invalid_type_error: `${label} phải là chuỗi` })
    .trim()
    .max(maxLen, `${label} tối đa ${maxLen} ký tự`)
    .refine((val) => val === "" || isSafePlainText(val, { multiline: true }), {
      message: `${label} chứa thẻ HTML hoặc ký tự không an toàn`,
    })
    .nullable()
    .optional()
    .transform((val) => {
      if (val === undefined) return undefined;
      return val && val.length > 0 ? val : null;
    });
}

function isSafeCoverImagePath(val) {
  if (!val) return true;
  if (!isSafePlainText(val, { multiline: false })) return false;
  if (val.includes("..") || val.includes("\\") || /\s/.test(val)) return false;
  if (/^https?:\/\//i.test(val)) {
    try {
      const parsed = new URL(val);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }
  return /^\/?[a-zA-Z0-9._/-]+$/.test(val);
}

const safeCoverImageField = z
  .string({ invalid_type_error: "Ảnh bìa phải là chuỗi đường dẫn hợp lệ" })
  .trim()
  .max(500, "Đường dẫn ảnh bìa tối đa 500 ký tự")
  .refine((val) => val === "" || isSafeCoverImagePath(val), {
    message: "Đường dẫn ảnh bìa không hợp lệ hoặc chứa ký tự không an toàn",
  })
  .nullable()
  .optional()
  .transform((val) => {
    if (val === undefined) return undefined;
    return val && val.length > 0 ? val : null;
  });

function safeStringArrayField(label, { maxItems = 40, maxItemLen = 300, multiline = false } = {}) {
  return z
    .array(
      z
        .string({ invalid_type_error: `Mỗi mục trong ${label} phải là chuỗi` })
        .trim()
        .max(maxItemLen, `Mỗi mục trong ${label} tối đa ${maxItemLen} ký tự`)
        .refine((val) => val === "" || isSafePlainText(val, { multiline }), {
          message: `${label} chứa thẻ HTML hoặc ký tự không an toàn`,
        }),
      { invalid_type_error: `${label} phải là danh sách chuỗi` }
    )
    .max(maxItems, `${label} tối đa ${maxItems} mục`)
    .transform((arr) => arr.filter(Boolean));
}

const nullableYearField = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === "" || val === null) return null;
    return Number(val);
  },
  z
    .number({ invalid_type_error: "Năm phải là số nguyên" })
    .int("Năm phải là số nguyên")
    .min(-3000, "Năm không hợp lệ")
    .max(2100, "Năm tối đa là 2100")
    .nullable()
    .optional()
);

const nullableBirthMonthField = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === "" || val === null) return null;
    return Number(val);
  },
  z
    .number({ invalid_type_error: "Tháng sinh phải là số nguyên từ 1 đến 12" })
    .int("Tháng sinh phải là số nguyên từ 1 đến 12")
    .min(1, "Tháng sinh tối thiểu là 1")
    .max(12, "Tháng sinh tối đa là 12")
    .nullable()
    .optional()
);

const sortOrderField = z.preprocess(
  (val) => {
    if (val === undefined) return undefined;
    if (val === "" || val === null) return 0;
    return Number(val);
  },
  z
    .number({ invalid_type_error: "Thứ tự hiển thị phải là số nguyên" })
    .int("Thứ tự hiển thị phải là số nguyên")
    .min(-9999, "Thứ tự tối thiểu -9999")
    .max(99999, "Thứ tự tối đa 99999")
    .optional()
);

// ============================= PARAMS =============================

const cmsIdParamsSchema = z.object({
  id: z.string().uuid("ID bản ghi CMS phải là UUID hợp lệ"),
});

const cmsSlugParamsSchema = z.object({
  slug: slugField,
});

// ============================= PRAYERS SCHEMAS =============================

const listAdminPrayersQuerySchema = z.object({
  page: positivePageField,
  limit: buildLimitField(15, 50),
  search: optionalSearchQueryField,
  status: optionalStatusFilterField,
  category: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((val) => {
      if (!val || val.toLowerCase() === "all") return undefined;
      return val.toLowerCase();
    })
    .refine((val) => val === undefined || CATEGORY_KEY_REGEX.test(val), {
      message: "category không hợp lệ",
    }),
});

const createPrayerBodySchema = z
  .object({
    slug: slugField,
    title: safeSingleLineRequired("Tiêu đề bài văn khấn", 2, 250),
    category: z
      .string({ required_error: "Chuyên mục là bắt buộc" })
      .trim()
      .toLowerCase()
      .min(2, "Chuyên mục tối thiểu 2 ký tự")
      .max(80, "Chuyên mục tối đa 80 ký tự")
      .refine((val) => CATEGORY_KEY_REGEX.test(val), {
        message: "Chuyên mục chỉ gồm chữ thường không dấu, số và dấu gạch ngang",
      }),
    occasion: safeSingleLineNullable("Dịp hành lễ", 250),
    summary: safeMultilineNullable("Mô tả tóm tắt", 1000),
    content: safeMultilineRequired("Nội dung bài văn khấn", 10, 30000),
    offerings: safeStringArrayField("Danh sách lễ vật", { maxItems: 40, maxItemLen: 300 }).default([]),
    status: statusField.default("PUBLISHED"),
    sortOrder: sortOrderField.default(0),
  })
  .strict();

const updatePrayerBodySchema = z
  .object({
    slug: slugField.optional(),
    title: safeSingleLineRequired("Tiêu đề bài văn khấn", 2, 250).optional(),
    category: z
      .string()
      .trim()
      .toLowerCase()
      .min(2, "Chuyên mục tối thiểu 2 ký tự")
      .max(80, "Chuyên mục tối đa 80 ký tự")
      .refine((val) => CATEGORY_KEY_REGEX.test(val), {
        message: "Chuyên mục chỉ gồm chữ thường không dấu, số và dấu gạch ngang",
      })
      .optional(),
    occasion: safeSingleLineNullable("Dịp hành lễ", 250),
    summary: safeMultilineNullable("Mô tả tóm tắt", 1000),
    content: safeMultilineRequired("Nội dung bài văn khấn", 10, 30000).optional(),
    offerings: safeStringArrayField("Danh sách lễ vật", { maxItems: 40, maxItemLen: 300 }).optional(),
    status: statusField.optional(),
    sortOrder: sortOrderField.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!Object.values(data).some((v) => v !== undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cần gửi ít nhất một trường để cập nhật bài văn khấn",
      });
    }
  });

const publicPrayersQuerySchema = z.object({
  category: z
    .string()
    .trim()
    .max(80)
    .optional()
    .transform((val) => {
      if (!val || val.toLowerCase() === "all") return undefined;
      return val.toLowerCase();
    })
    .refine((val) => val === undefined || CATEGORY_KEY_REGEX.test(val), {
      message: "category không hợp lệ",
    }),
});

// ============================= FIGURES SCHEMAS =============================

const listAdminFiguresQuerySchema = z.object({
  page: positivePageField,
  limit: buildLimitField(15, 50),
  search: optionalSearchQueryField,
  status: optionalStatusFilterField,
  birthMonth: optionalMonthFilterField,
});

const createFigureBodySchema = z
  .object({
    slug: slugField,
    name: safeSingleLineRequired("Tên danh nhân", 2, 200),
    otherNames: safeStringArrayField("Tên gọi khác", { maxItems: 20, maxItemLen: 120 }).default([]),
    birthDate: safeSingleLineNullable("Ngày sinh", 40),
    birthYear: nullableYearField,
    deathDate: safeSingleLineNullable("Ngày mất", 40),
    deathYear: nullableYearField,
    birthMonth: nullableBirthMonthField,
    hometown: safeSingleLineNullable("Quê quán", 200),
    field: safeSingleLineNullable("Lĩnh vực / Danh hiệu", 200),
    categoryId: safeSingleLineNullable("Nhóm danh mục", 80),
    summary: safeMultilineNullable("Tóm tắt tiểu sử", 3000),
    biography: safeStringArrayField("Các đoạn tiểu sử", {
      maxItems: 40,
      maxItemLen: 4000,
      multiline: true,
    }).default([]),
    quote: safeMultilineNullable("Danh ngôn", 1500),
    coverImage: safeCoverImageField,
    sourceNote: safeSingleLineNullable("Nguồn tư liệu", 500),
    status: statusField.default("PUBLISHED"),
  })
  .strict();

const updateFigureBodySchema = z
  .object({
    slug: slugField.optional(),
    name: safeSingleLineRequired("Tên danh nhân", 2, 200).optional(),
    otherNames: safeStringArrayField("Tên gọi khác", { maxItems: 20, maxItemLen: 120 }).optional(),
    birthDate: safeSingleLineNullable("Ngày sinh", 40),
    birthYear: nullableYearField,
    deathDate: safeSingleLineNullable("Ngày mất", 40),
    deathYear: nullableYearField,
    birthMonth: nullableBirthMonthField,
    hometown: safeSingleLineNullable("Quê quán", 200),
    field: safeSingleLineNullable("Lĩnh vực / Danh hiệu", 200),
    categoryId: safeSingleLineNullable("Nhóm danh mục", 80),
    summary: safeMultilineNullable("Tóm tắt tiểu sử", 3000),
    biography: safeStringArrayField("Các đoạn tiểu sử", {
      maxItems: 40,
      maxItemLen: 4000,
      multiline: true,
    }).optional(),
    quote: safeMultilineNullable("Danh ngôn", 1500),
    coverImage: safeCoverImageField,
    sourceNote: safeSingleLineNullable("Nguồn tư liệu", 500),
    status: statusField.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!Object.values(data).some((v) => v !== undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cần gửi ít nhất một trường để cập nhật hồ sơ danh nhân",
      });
    }
  });

const publicFiguresQuerySchema = z.object({
  birthMonth: optionalMonthFilterField,
});

// ============================= HOLIDAYS SCHEMAS =============================

function validateDayForCalendar(calendarType, month, day) {
  if (!Number.isInteger(month) || !Number.isInteger(day)) return true;
  if (calendarType === "LUNAR") {
    return day >= 1 && day <= 30;
  }
  const maxDaysBySolarMonth = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day >= 1 && day <= (maxDaysBySolarMonth[month] || 31);
}

const listAdminHolidaysQuerySchema = z.object({
  page: positivePageField,
  limit: buildLimitField(15, 50),
  search: optionalSearchQueryField,
  status: optionalStatusFilterField,
  calendarType: optionalCalendarTypeFilterField,
  month: optionalMonthFilterField,
});

const calendarTypeField = z
  .string({ required_error: "Loại lịch là bắt buộc" })
  .trim()
  .transform((val) => val.toUpperCase())
  .refine((val) => CMS_CALENDAR_TYPES.includes(val), {
    message: "calendarType chỉ chấp nhận SOLAR hoặc LUNAR",
  });

const holidayCategoryField = z
  .string({ required_error: "Phân loại ngày lễ là bắt buộc" })
  .trim()
  .transform((val) => val.toUpperCase())
  .refine((val) => CMS_HOLIDAY_CATEGORIES.includes(val), {
    message: `category chỉ chấp nhận: ${CMS_HOLIDAY_CATEGORIES.join(", ")}`,
  });

const holidayDayField = z.preprocess(
  (val) => Number(val),
  z
    .number({ invalid_type_error: "Ngày phải là số nguyên từ 1 đến 31" })
    .int("Ngày phải là số nguyên từ 1 đến 31")
    .min(1, "Ngày tối thiểu là 1")
    .max(31, "Ngày tối đa là 31")
);

const holidayMonthField = z.preprocess(
  (val) => Number(val),
  z
    .number({ invalid_type_error: "Tháng phải là số nguyên từ 1 đến 12" })
    .int("Tháng phải là số nguyên từ 1 đến 12")
    .min(1, "Tháng tối thiểu là 1")
    .max(12, "Tháng tối đa là 12")
);

const createHolidayBodySchema = z
  .object({
    slug: slugField,
    title: safeSingleLineRequired("Tên ngày lễ / sự kiện", 2, 250),
    calendarType: calendarTypeField.default("SOLAR"),
    day: holidayDayField,
    month: holidayMonthField,
    category: holidayCategoryField.default("TRADITIONAL"),
    isPublicHoliday: z.boolean({ invalid_type_error: "isPublicHoliday phải là boolean" }).default(false),
    description: safeMultilineNullable("Mô tả ý nghĩa", 3000),
    ritualGuide: safeMultilineNullable("Hướng dẫn nghi lễ / phong tục", 5000),
    status: statusField.default("PUBLISHED"),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!validateDayForCalendar(data.calendarType, data.month, data.day)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["day"],
        message:
          data.calendarType === "LUNAR"
            ? "Ngày Âm lịch chỉ hợp lệ từ 1 đến 30"
            : `Ngày ${data.day} không hợp lệ trong tháng ${data.month} Dương lịch`,
      });
    }
  });

const updateHolidayBodySchema = z
  .object({
    slug: slugField.optional(),
    title: safeSingleLineRequired("Tên ngày lễ / sự kiện", 2, 250).optional(),
    calendarType: calendarTypeField.optional(),
    day: holidayDayField.optional(),
    month: holidayMonthField.optional(),
    category: holidayCategoryField.optional(),
    isPublicHoliday: z.boolean({ invalid_type_error: "isPublicHoliday phải là boolean" }).optional(),
    description: safeMultilineNullable("Mô tả ý nghĩa", 3000),
    ritualGuide: safeMultilineNullable("Hướng dẫn nghi lễ / phong tục", 5000),
    status: statusField.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!Object.values(data).some((v) => v !== undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cần gửi ít nhất một trường để cập nhật ngày lễ / sự kiện",
      });
    }
    if (data.calendarType && data.month && data.day) {
      if (!validateDayForCalendar(data.calendarType, data.month, data.day)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["day"],
          message:
            data.calendarType === "LUNAR"
              ? "Ngày Âm lịch chỉ hợp lệ từ 1 đến 30"
              : `Ngày ${data.day} không hợp lệ trong tháng ${data.month} Dương lịch`,
        });
      }
    }
  });

const publicHolidaysQuerySchema = z.object({
  calendarType: optionalCalendarTypeFilterField,
  month: optionalMonthFilterField,
});

// ============================= IMPORT DEFAULTS =============================

const importDefaultsBodySchema = z
  .object({
    types: z
      .array(
        z
          .string()
          .trim()
          .toLowerCase()
          .refine((val) => CMS_IMPORT_TYPES.includes(val), {
            message: `types chỉ chấp nhận: ${CMS_IMPORT_TYPES.join(", ")}`,
          })
      )
      .max(3)
      .optional(),
  })
  .strict()
  .optional()
  .default({});

module.exports = {
  CMS_STATUSES,
  CMS_CALENDAR_TYPES,
  CMS_HOLIDAY_CATEGORIES,
  CMS_IMPORT_TYPES,
  SLUG_REGEX,
  validateDayForCalendar,
  cmsIdParamsSchema,
  cmsSlugParamsSchema,
  listAdminPrayersQuerySchema,
  createPrayerBodySchema,
  updatePrayerBodySchema,
  publicPrayersQuerySchema,
  listAdminFiguresQuerySchema,
  createFigureBodySchema,
  updateFigureBodySchema,
  publicFiguresQuerySchema,
  listAdminHolidaysQuerySchema,
  createHolidayBodySchema,
  updateHolidayBodySchema,
  publicHolidaysQuerySchema,
  importDefaultsBodySchema,
};
