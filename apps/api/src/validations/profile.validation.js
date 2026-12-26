const { z } = require("zod");
const { THEME_ELEMENTS, fullNameField } = require("#validations/auth.validation.js");
const {
  birthDateField,
  genderField,
  birthHourKnownField,
  birthHourKeyField,
  refineBirthHourPair,
  normalizeBirthHourPair,
} = require("#validations/birthInfo.validation.js");

const VEGAN_MODES = ["2", "4", "6", "10", "custom"];

const themeElementField = z.enum(THEME_ELEMENTS, {
  errorMap: () => ({
    message: "themeElement phải thuộc một trong 5 hành: wood, fire, earth, metal, water",
  }),
});

/**
 * PATCH /profile — cập nhật một phần.
 * .strict(): gửi role / email / isVerified / passwordHash / avatarUrl... sẽ bị 400 (chống Mass Assignment).
 */
const updateProfileBodySchema = z
  .object({
    fullName: fullNameField.optional(),
    themeElement: themeElementField.optional(),
    birthDate: birthDateField.optional(),
    birthHourKnown: birthHourKnownField.optional(),
    birthHourKey: birthHourKeyField.optional(),
    gender: genderField.optional(),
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

/**
 * PUT /profile/notification-settings — ghi đè toàn bộ.
 * Lưu JSON phẳng đúng định dạng mà reminder.service.js (parseVeganSchedule) đang đọc.
 */
const notificationSettingsBodySchema = z
  .object({
    dailyFortuneEnabled: z.boolean({ invalid_type_error: "dailyFortuneEnabled phải là boolean" }).default(true),
    lunarReminderEnabled: z.boolean({ invalid_type_error: "lunarReminderEnabled phải là boolean" }).default(true),
    enabled: z.boolean({ invalid_type_error: "enabled phải là boolean" }).default(false),
    mode: z
      .enum(VEGAN_MODES, {
        errorMap: () => ({ message: `mode phải thuộc: ${VEGAN_MODES.join(", ")}` }),
      })
      .nullish(),
    days: z
      .array(
        z
          .number({ invalid_type_error: "days chỉ gồm số nguyên" })
          .int("days chỉ gồm số nguyên")
          .min(1, "Ngày Âm lịch phải từ 1 đến 30")
          .max(30, "Ngày Âm lịch phải từ 1 đến 30"),
        { invalid_type_error: "days phải là mảng số nguyên" }
      )
      .max(30, "days tối đa 30 phần tử")
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.enabled && !data.mode) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["mode"],
        message: "mode là bắt buộc khi bật nhắc ăn chay (enabled = true)",
      });
    }
    if (data.mode === "custom" && data.enabled && (!data.days || data.days.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["days"],
        message: "days không được rỗng khi mode = 'custom'",
      });
    }
  })
  .transform((data) => ({
    dailyFortuneEnabled: data.dailyFortuneEnabled,
    lunarReminderEnabled: data.lunarReminderEnabled,
    enabled: data.enabled,
    mode: data.mode ?? null,
    // Preset 2/4/6/10 tự suy ra ngày; chỉ giữ days (sắp xếp, loại trùng) cho mode custom
    days:
      data.mode === "custom"
        ? Array.from(new Set(data.days ?? [])).sort((a, b) => a - b)
        : [],
  }));

module.exports = {
  VEGAN_MODES,
  updateProfileBodySchema,
  notificationSettingsBodySchema,
};
