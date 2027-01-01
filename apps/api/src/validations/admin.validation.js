const { z } = require("zod");
const { isSafePlainText } = require("#utils/sanitize.js");

const ANNOUNCEMENT_TONES = ["info", "warning", "danger"];
const USER_STATUSES = ["ACTIVE", "SUSPENDED"];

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

module.exports = {
  ANNOUNCEMENT_TONES,
  USER_STATUSES,
  listAdminUsersQuerySchema,
  adminUserIdParamsSchema,
  updateUserStatusBodySchema,
  updateSystemSettingsBodySchema,
  listAuditLogsQuerySchema,
};
