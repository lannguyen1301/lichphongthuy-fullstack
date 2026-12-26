const { z } = require("zod");
const { loadEngineData } = require("@lichphongthuy/shared-engines");
const env = require("#config/env.js");
const { isRealDateOnly } = require("#utils/dateOnly.js");
const { phoneInputField } = require("#validations/sim.validation.js");

const kymonData = loadEngineData("kymon-data.json");
const KYMON_PURPOSE_IDS = (kymonData.purposeMap || []).map((p) => p.id);

const MIN_SOLAR_YEAR = 1900;
const MAX_SOLAR_YEAR = 2100;

const pad2 = (n) => String(n).padStart(2, "0");

/**
 * Lấy thời điểm hiện tại chuẩn múi giờ Việt Nam (Asia/Ho_Chi_Minh, GMT+7),
 * độc lập với múi giờ hệ điều hành của máy chủ VPS.
 */
function nowInVietnamParts(now = new Date(), timeZone = env.scheduler.timezone || "Asia/Ho_Chi_Minh") {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);

  const pick = (type) => Number(parts.find((p) => p.type === type)?.value);
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: pick("hour") % 24,
    minute: pick("minute"),
  };
}

const solarDateStringField = z
  .string({ invalid_type_error: "date phải là chuỗi YYYY-MM-DD" })
  .trim()
  .refine((val) => isRealDateOnly(val), "date phải là ngày Dương lịch có thật theo định dạng YYYY-MM-DD")
  .refine((val) => {
    const year = Number(val.slice(0, 4));
    return year >= MIN_SOLAR_YEAR && year <= MAX_SOLAR_YEAR;
  }, `Năm tra cứu phải nằm trong khoảng ${MIN_SOLAR_YEAR}–${MAX_SOLAR_YEAR}`);

const solarDateTimeFields = {
  date: solarDateStringField.optional(),
  year: z
    .number({ invalid_type_error: "year phải là số nguyên" })
    .int("year phải là số nguyên")
    .min(MIN_SOLAR_YEAR, `year tối thiểu là ${MIN_SOLAR_YEAR}`)
    .max(MAX_SOLAR_YEAR, `year tối đa là ${MAX_SOLAR_YEAR}`)
    .optional(),
  month: z
    .number({ invalid_type_error: "month phải là số nguyên" })
    .int("month phải là số nguyên")
    .min(1, "month phải từ 1 đến 12")
    .max(12, "month phải từ 1 đến 12")
    .optional(),
  day: z
    .number({ invalid_type_error: "day phải là số nguyên" })
    .int("day phải là số nguyên")
    .min(1, "day phải từ 1 đến 31")
    .max(31, "day phải từ 1 đến 31")
    .optional(),
  hour: z
    .number({ invalid_type_error: "hour phải là số nguyên (0..23)" })
    .int("hour phải là số nguyên")
    .min(0, "hour phải từ 0 đến 23")
    .max(23, "hour phải từ 0 đến 23")
    .optional(),
  minute: z
    .number({ invalid_type_error: "minute phải là số nguyên (0..59)" })
    .int("minute phải là số nguyên")
    .min(0, "minute phải từ 0 đến 59")
    .max(59, "minute phải từ 0 đến 59")
    .optional(),
};

/**
 * Kiểm tra tính nhất quán giữa `date` ("YYYY-MM-DD") và bộ `(year, month, day)`:
 * - Không gửi chồng chéo cả `date` lẫn `year/month/day`.
 * - Nếu gửi dạng rời `year/month/day` thì phải gửi đủ cả 3 và tạo thành ngày Dương lịch có thật.
 */
function refineSolarDateTime(data, ctx) {
  const hasDateStr = data.date !== undefined;
  const partKeys = ["year", "month", "day"].filter((k) => data[k] !== undefined);

  if (hasDateStr && partKeys.length > 0) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [partKeys[0]],
      message: "Chỉ gửi 'date' (YYYY-MM-DD) hoặc bộ (year, month, day), không gửi đồng thời cả hai",
    });
    return;
  }

  if (partKeys.length > 0 && partKeys.length < 3) {
    const missing = ["year", "month", "day"].find((k) => data[k] === undefined);
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [missing],
      message: "Phải gửi đủ cả 3 trường year, month, day khi không dùng trường date",
    });
    return;
  }

  if (partKeys.length === 3) {
    const iso = `${data.year}-${pad2(data.month)}-${pad2(data.day)}`;
    if (!isRealDateOnly(iso)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["day"],
        message: `Ngày ${iso} không tồn tại trên Dương lịch`,
      });
    }
  }
}

/**
 * Chuẩn hóa thời điểm tra cứu về cấu trúc cố định { date, year, month, day, hour, minute }:
 * - Nếu client không gửi ngày -> lấy thời điểm hiện tại theo GMT+7.
 * - Nếu client có gửi ngày nhưng bỏ trống hour/minute -> mặc định 12:00 trưa để kết quả luôn deterministic.
 */
function normalizeSolarDateTime(data) {
  const { date, year, month, day, hour, minute, ...rest } = data;
  let resolvedYear;
  let resolvedMonth;
  let resolvedDay;
  let resolvedHour;
  let resolvedMinute;

  if (date !== undefined) {
    const [y, m, d] = date.split("-").map(Number);
    resolvedYear = y;
    resolvedMonth = m;
    resolvedDay = d;
    resolvedHour = hour ?? 12;
    resolvedMinute = minute ?? 0;
  } else if (year !== undefined && month !== undefined && day !== undefined) {
    resolvedYear = year;
    resolvedMonth = month;
    resolvedDay = day;
    resolvedHour = hour ?? 12;
    resolvedMinute = minute ?? 0;
  } else {
    const nowVn = nowInVietnamParts();
    resolvedYear = nowVn.year;
    resolvedMonth = nowVn.month;
    resolvedDay = nowVn.day;
    resolvedHour = hour ?? nowVn.hour;
    resolvedMinute = minute ?? (hour !== undefined ? 0 : nowVn.minute);
  }

  const isoDate = `${resolvedYear}-${pad2(resolvedMonth)}-${pad2(resolvedDay)}`;
  return {
    ...rest,
    date: isoDate,
    year: resolvedYear,
    month: resolvedMonth,
    day: resolvedDay,
    hour: resolvedHour,
    minute: resolvedMinute,
  };
}

const purposeIdField = z.enum(KYMON_PURPOSE_IDS, {
  errorMap: () => ({
    message: `purposeId phải thuộc một trong 10 Dụng Thần sự việc: ${KYMON_PURPOSE_IDS.join(", ")}`,
  }),
});

const kymonChartBodySchema = z
  .object({
    ...solarDateTimeFields,
    purposeId: purposeIdField.optional(),
  })
  .strict()
  .superRefine(refineSolarDateTime)
  .transform(normalizeSolarDateTime);

const kymonPurposeBodySchema = z
  .object({
    ...solarDateTimeFields,
    purposeId: purposeIdField,
  })
  .strict()
  .superRefine(refineSolarDateTime)
  .transform(normalizeSolarDateTime);

const kymonMatchPhoneBodySchema = z
  .object({
    ...solarDateTimeFields,
    phone: phoneInputField,
  })
  .strict()
  .superRefine(refineSolarDateTime)
  .transform(normalizeSolarDateTime);

module.exports = {
  KYMON_PURPOSE_IDS,
  MIN_SOLAR_YEAR,
  MAX_SOLAR_YEAR,
  nowInVietnamParts,
  solarDateTimeFields,
  refineSolarDateTime,
  normalizeSolarDateTime,
  purposeIdField,
  kymonChartBodySchema,
  kymonPurposeBodySchema,
  kymonMatchPhoneBodySchema,
};
