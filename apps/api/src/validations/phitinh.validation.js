const { z } = require("zod");
const {
  inlineBirthInfoSchema,
  useMyProfileField,
  familyMemberIdField,
  refinePersonalizationSources,
} = require("#validations/sim.validation.js");
const {
  MIN_SOLAR_YEAR,
  MAX_SOLAR_YEAR,
  nowInVietnamParts,
  solarDateTimeFields,
  refineSolarDateTime,
  normalizeSolarDateTime,
} = require("#validations/kymon.validation.js");

const DEFAULT_ACTIVE_LAYERS = Object.freeze({
  year: true,
  month: true,
  day: true,
  hour: true,
});

const activeLayersSchema = z
  .object({
    year: z.boolean({ invalid_type_error: "activeLayers.year phải là boolean" }).default(true),
    month: z.boolean({ invalid_type_error: "activeLayers.month phải là boolean" }).default(true),
    day: z.boolean({ invalid_type_error: "activeLayers.day phải là boolean" }).default(true),
    hour: z.boolean({ invalid_type_error: "activeLayers.hour phải là boolean" }).default(true),
  })
  .strict()
  .refine(
    (layers) => layers.year || layers.month || layers.day || layers.hour,
    "activeLayers phải bật ít nhất 1 lớp Phi Tinh (year, month, day hoặc hour)"
  );

const phitinhTimeChartBodySchema = z
  .object({
    ...solarDateTimeFields,
    activeLayers: activeLayersSchema.default(DEFAULT_ACTIVE_LAYERS),
    birthInfo: inlineBirthInfoSchema.optional(),
    useMyProfile: useMyProfileField.optional(),
    familyMemberId: familyMemberIdField.optional(),
  })
  .strict()
  .superRefine(refineSolarDateTime)
  .superRefine(refinePersonalizationSources)
  .transform(normalizeSolarDateTime);

const phitinhHouseChartBodySchema = z
  .object({
    degree: z
      .number({
        required_error: "degree (độ hướng nhà 0..360) là bắt buộc",
        invalid_type_error: "degree phải là số thực từ 0 đến 360",
      })
      .finite("degree phải là số hữu hạn")
      .min(0, "degree tối thiểu là 0")
      .max(360, "degree tối đa là 360"),
    period: z
      .number({ invalid_type_error: "period phải là số nguyên 1..9" })
      .int("period phải là số nguyên")
      .min(1, "period tối thiểu là 1")
      .max(9, "period tối đa là 9")
      .optional(),
    buildYear: z
      .number({ invalid_type_error: "buildYear phải là năm xây/nhập trạch" })
      .int("buildYear phải là số nguyên")
      .min(1800, "buildYear tối thiểu là 1800")
      .max(2200, "buildYear tối đa là 2200")
      .optional(),
    useSubstitute: z
      .union([z.boolean(), z.literal("auto")], {
        errorMap: () => ({ message: "useSubstitute phải là true, false hoặc 'auto'" }),
      })
      .default("auto"),
    annualYear: z
      .number({ invalid_type_error: "annualYear phải là số nguyên" })
      .int("annualYear phải là số nguyên")
      .min(MIN_SOLAR_YEAR, `annualYear tối thiểu là ${MIN_SOLAR_YEAR}`)
      .max(MAX_SOLAR_YEAR, `annualYear tối đa là ${MAX_SOLAR_YEAR}`)
      .optional(),
    birthInfo: inlineBirthInfoSchema.optional(),
    useMyProfile: useMyProfileField.optional(),
    familyMemberId: familyMemberIdField.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.period !== undefined && data.buildYear !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["buildYear"],
        message: "Chỉ gửi 'period' (1..9) hoặc 'buildYear', không gửi đồng thời cả hai",
      });
    }
  })
  .superRefine(refinePersonalizationSources)
  .transform((data) => ({
    ...data,
    annualYear: data.annualYear ?? nowInVietnamParts().year,
  }));

module.exports = {
  DEFAULT_ACTIVE_LAYERS,
  phitinhTimeChartBodySchema,
  phitinhHouseChartBodySchema,
};
