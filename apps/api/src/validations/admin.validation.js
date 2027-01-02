const { z } = require("zod");
const { isSafePlainText } = require("#utils/sanitize.js");
const { isRealDateOnly } = require("#utils/dateOnly.js");

const ANNOUNCEMENT_TONES = ["info", "warning", "danger"];
const USER_STATUSES = ["ACTIVE", "SUSPENDED"];
const ANALYTICS_DAYS_ALLOWLIST = [7, 30, 90];

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const ISO_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

function parseAuditDateBoundary(rawVal, boundary = "start") {
  if (rawVal === undefined || rawVal === null) return null;
  const trimmed = String(rawVal).trim();
  if (!trimmed) return null;

  if (DATE_ONLY_PATTERN.test(trimmed)) {
    if (!isRealDateOnly(trimmed)) return "INVALID";
    const suffix = boundary === "end" ? "T23:59:59.999+07:00" : "T00:00:00.000+07:00";
    const parsed = new Date(`${trimmed}${suffix}`);
    return Number.isNaN(parsed.getTime()) ? "INVALID" : parsed;
  }

  if (ISO_DATETIME_PATTERN.test(trimmed)) {
    if (!isRealDateOnly(trimmed.slice(0, 10))) return "INVALID";
    const parsed = new Date(trimmed);
    return Number.isNaN(parsed.getTime()) ? "INVALID" : parsed;
  }

  return "INVALID";
}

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

const listAdminUsersQuerySchema = z.object({
  page: positivePageField,
  limit: buildLimitField(10, 50),
  search: z
    .string()
    .trim()
    .max(100, "Từ khóa tìm kiếm tối đa 100 ký tự")
    .refine((val) => val === "" || isSafePlainText(val), {
      message: "Từ khóa tìm kiếm chứa ký tự không hợp lệ",
    })
    .optional()
    .transform((val) => (val ? val : undefined)),
  role: z
    .string()
    .trim()
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      const lower = val.toLowerCase();
      if (lower === "all") return undefined;
      return lower;
    })
    .refine((val) => val === undefined || val === "user" || val === "admin", {
      message: "role chỉ chấp nhận: user, admin hoặc all",
    }),
  status: z
    .string()
    .trim()
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      const upper = val.toUpperCase();
      if (upper === "ALL") return undefined;
      return upper;
    })
    .refine((val) => val === undefined || USER_STATUSES.includes(val), {
      message: "status chỉ chấp nhận: ACTIVE, SUSPENDED hoặc all",
    }),
});

const adminUserIdParamsSchema = z.object({
  id: z.string().uuid("ID người dùng phải là UUID hợp lệ"),
});

const updateUserStatusBodySchema = z
  .object({
    status: z
      .string({ required_error: "Trạng thái tài khoản là bắt buộc" })
      .trim()
      .transform((val) => val.toUpperCase())
      .refine((val) => USER_STATUSES.includes(val), {
        message: "status chỉ chấp nhận ACTIVE hoặc SUSPENDED",
      }),
    reason: z
      .string({ invalid_type_error: "Lý do phải là chuỗi văn bản" })
      .trim()
      .max(300, "Lý do tối đa 300 ký tự")
      .refine((val) => val === "" || isSafePlainText(val, { multiline: false }), {
        message: "Lý do chứa ký tự không an toàn",
      })
      .optional()
      .nullable()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .strict();

const updateSystemSettingsBodySchema = z
  .object({
    aiEnabled: z
      .boolean({ invalid_type_error: "aiEnabled phải là giá trị boolean (true/false)" })
      .optional(),
    announcementEnabled: z
      .boolean({
        invalid_type_error: "announcementEnabled phải là giá trị boolean (true/false)",
      })
      .optional(),
    announcementText: z
      .string({ invalid_type_error: "announcementText phải là chuỗi văn bản" })
      .trim()
      .max(400, "Nội dung thông báo tối đa 400 ký tự")
      .refine((val) => val === "" || isSafePlainText(val, { multiline: false }), {
        message: "Nội dung thông báo chứa thẻ HTML hoặc ký tự không an toàn",
      })
      .optional(),
    announcementTone: z
      .enum(ANNOUNCEMENT_TONES, {
        errorMap: () => ({
          message: `announcementTone chỉ chấp nhận: ${ANNOUNCEMENT_TONES.join(", ")}`,
        }),
      })
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.aiEnabled === undefined &&
      data.announcementEnabled === undefined &&
      data.announcementText === undefined &&
      data.announcementTone === undefined
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Cần gửi ít nhất một trường cấu hình để cập nhật",
      });
    }
  });

const listAuditLogsQuerySchema = z.object({
  page: positivePageField,
  limit: buildLimitField(20, 50),
  action: z
    .string()
    .trim()
    .max(80, "Tên hành động lọc tối đa 80 ký tự")
    .refine((val) => val === "" || /^[A-Za-z0-9_:-]+$/.test(val), {
      message: "action chỉ chấp nhận chữ cái, chữ số và ký tự gạch dưới",
    })
    .optional()
    .transform((val) => {
      if (!val || val.toLowerCase() === "all") return undefined;
      return val.toUpperCase();
    }),
});

const analyticsOverviewQuerySchema = z.object({
  days: z.preprocess(
    (val) => {
      if (val === undefined || val === null || val === "") return 30;
      if (typeof val === "string") {
        const trimmed = val.trim();
        if (trimmed === "") return 30;
        if (!/^\d+$/.test(trimmed)) return Number.NaN;
        return Number(trimmed);
      }
      return val;
    },
    z
      .number({ invalid_type_error: "days chỉ chấp nhận các giá trị: 7, 30 hoặc 90" })
      .int("days chỉ chấp nhận các giá trị: 7, 30 hoặc 90")
      .refine((val) => ANALYTICS_DAYS_ALLOWLIST.includes(val), {
        message: "days chỉ chấp nhận các giá trị: 7, 30 hoặc 90",
      })
  ),
});

const exportAuditLogsQuerySchema = z
  .object({
    action: z
      .string()
      .trim()
      .max(80, "Tên hành động lọc tối đa 80 ký tự")
      .refine((val) => val === "" || /^[A-Za-z0-9_:-]+$/.test(val), {
        message: "action chỉ chấp nhận chữ cái, chữ số và ký tự gạch dưới",
      })
      .optional()
      .transform((val) => {
        if (!val || val.toLowerCase() === "all") return undefined;
        return val.toUpperCase();
      }),
    from: z.string().trim().max(40, "Tham số from quá dài").optional(),
    to: z.string().trim().max(40, "Tham số to quá dài").optional(),
  })
  .superRefine((data, ctx) => {
    const parsedFrom = parseAuditDateBoundary(data.from, "start");
    if (parsedFrom === "INVALID") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["from"],
        message: "from phải có định dạng YYYY-MM-DD hoặc ISO-8601 hợp lệ",
      });
    }

    const parsedTo = parseAuditDateBoundary(data.to, "end");
    if (parsedTo === "INVALID") {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to"],
        message: "to phải có định dạng YYYY-MM-DD hoặc ISO-8601 hợp lệ",
      });
    }

    if (parsedFrom instanceof Date && parsedTo instanceof Date && parsedFrom > parsedTo) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["from"],
        message: "Ngày bắt đầu (from) không được lớn hơn ngày kết thúc (to)",
      });
    }
  })
  .transform((data) => {
    const fromRaw = data.from && data.from.length > 0 ? data.from : undefined;
    const toRaw = data.to && data.to.length > 0 ? data.to : undefined;
    const fromDate = parseAuditDateBoundary(fromRaw, "start");
    const toDate = parseAuditDateBoundary(toRaw, "end");
    return {
      action: data.action,
      from: fromDate instanceof Date ? fromDate : undefined,
      to: toDate instanceof Date ? toDate : undefined,
      fromRaw,
      toRaw,
    };
  });

module.exports = {
  ANNOUNCEMENT_TONES,
  USER_STATUSES,
  ANALYTICS_DAYS_ALLOWLIST,
  listAdminUsersQuerySchema,
  adminUserIdParamsSchema,
  updateUserStatusBodySchema,
  updateSystemSettingsBodySchema,
  listAuditLogsQuerySchema,
  analyticsOverviewQuerySchema,
  exportAuditLogsQuerySchema,
};
