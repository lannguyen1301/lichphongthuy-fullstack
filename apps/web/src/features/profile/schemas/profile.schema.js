import * as yup from "yup";
import {
  THEME_ELEMENTS,
  fullNameFieldSchema,
  themeElementFieldSchema,
} from "@/features/auth/schemas/auth.schema.js";

export const BIRTH_HOUR_KEYS = [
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

export const BIRTH_HOUR_OPTIONS = [
  { value: "ty", label: "Giờ Tý", subLabel: "23:00 – 00:59" },
  { value: "suu", label: "Giờ Sửu", subLabel: "01:00 – 02:59" },
  { value: "dan", label: "Giờ Dần", subLabel: "03:00 – 04:59" },
  { value: "mao", label: "Giờ Mão", subLabel: "05:00 – 06:59" },
  { value: "thin", label: "Giờ Thìn", subLabel: "07:00 – 08:59" },
  { value: "ty_snake", label: "Giờ Tỵ", subLabel: "09:00 – 10:59" },
  { value: "ngo", label: "Giờ Ngọ", subLabel: "11:00 – 12:59" },
  { value: "mui", label: "Giờ Mùi", subLabel: "13:00 – 14:59" },
  { value: "than", label: "Giờ Thân", subLabel: "15:00 – 16:59" },
  { value: "dau", label: "Giờ Dậu", subLabel: "17:00 – 18:59" },
  { value: "tuat", label: "Giờ Tuất", subLabel: "19:00 – 20:59" },
  { value: "hoi", label: "Giờ Hợi", subLabel: "21:00 – 22:59" },
];

export const GENDERS = ["male", "female"];
export const MIN_BIRTH_DATE = "1900-01-01";
export const MAX_FAMILY_MEMBERS = 20;

export const VEGAN_MODES = ["2", "4", "6", "10", "custom"];

export const VEGAN_PLAN_OPTIONS = [
  {
    mode: "2",
    title: "Nhị Trai (2 ngày)",
    sub: "Mùng 1 & Rằm (1, 15 Âm lịch)",
  },
  {
    mode: "4",
    title: "Tứ Trai (4 ngày)",
    sub: "1, 14, 15, 30 (hoặc 29 tháng thiếu)",
  },
  {
    mode: "6",
    title: "Lục Trai (6 ngày)",
    sub: "8, 14, 15, 23, 29, 30 Âm lịch",
  },
  {
    mode: "10",
    title: "Thập Trai (10 ngày)",
    sub: "1, 8, 14, 15, 18, 23, 24, 28, 29, 30",
  },
  {
    mode: "custom",
    title: "Tùy chỉnh ngày Âm",
    sub: "Tự chọn ngày từ Mùng 1 đến 30 Âm lịch",
  },
];

export const FAMILY_SORT_OPTIONS = [
  { value: "createdAt_desc", label: "Mới thêm gần nhất" },
  { value: "createdAt_asc", label: "Cũ nhất trước" },
  { value: "fullName_asc", label: "Tên A → Z" },
  { value: "birthDate_asc", label: "Lớn tuổi trước" },
  { value: "birthDate_desc", label: "Nhỏ tuổi trước" },
];

export const SUGGESTED_RELATIONS = [
  "Vợ / Chồng",
  "Con cái",
  "Cha / Mẹ",
  "Anh / Chị / Em",
  "Đối tác",
  "Khác",
];

// Cho phép xuống dòng \n, \r, \t trong ghi chú; cấm thẻ HTML và ký tự điều khiển
const FORBIDDEN_TEXT_REGEX = /[<>]|[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export function isRealDateOnly(dateStr) {
  if (typeof dateStr !== "string") return false;
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

export function todayDateOnlyVietnam() {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch (_err) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
}

export function getDaysInSolarMonth(year, month) {
  const safeYear = Number(year) || 2000;
  const safeMonth = Number(month) || 1;
  return new Date(Date.UTC(safeYear, safeMonth, 0)).getUTCDate();
}

export function formatIsoDateParts(year, month, day) {
  const y = String(year).padStart(4, "0");
  const m = String(month).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIsoDateParts(isoStr, fallback = { year: 1995, month: 1, day: 1 }) {
  if (!isRealDateOnly(isoStr)) {
    return { ...fallback };
  }
  const [y, m, d] = isoStr.split("-").map(Number);
  return { year: y, month: m, day: d };
}

export const requiredBirthDateSchema = yup
  .string()
  .transform((val) => (typeof val === "string" ? val.trim() : val))
  .required("Ngày sinh là bắt buộc")
  .test(
    "real-date",
    "Ngày sinh phải là ngày có thật theo định dạng YYYY-MM-DD",
    (val) => Boolean(val && isRealDateOnly(val))
  )
  .test(
    "min-date",
    `Ngày sinh không được trước ${MIN_BIRTH_DATE}`,
    (val) => !val || val >= MIN_BIRTH_DATE
  )
  .test(
    "not-future",
    "Ngày sinh không được ở tương lai",
    (val) => !val || val <= todayDateOnlyVietnam()
  );

export const optionalBirthDateSchema = yup
  .string()
  .nullable()
  .transform((val) => {
    if (val === undefined || val === null) return "";
    return typeof val === "string" ? val.trim() : val;
  })
  .test(
    "real-date-if-present",
    "Ngày sinh phải là ngày có thật theo định dạng YYYY-MM-DD",
    (val) => !val || isRealDateOnly(val)
  )
  .test(
    "min-date-if-present",
    `Ngày sinh không được trước ${MIN_BIRTH_DATE}`,
    (val) => !val || val >= MIN_BIRTH_DATE
  )
  .test(
    "not-future-if-present",
    "Ngày sinh không được ở tương lai",
    (val) => !val || val <= todayDateOnlyVietnam()
  );

/**
 * Lược đồ cập nhật Hồ sơ Bản mệnh (Tab 1).
 * Cho phép lưu riêng họ tên / màu Ngũ Hành ngay cả khi chưa bật khai báo ngày sinh;
 * khi đã bật khai báo ngày sinh thì kiểm tra chặt ngày thực + giới tính + cặp (birthHourKnown, birthHourKey).
 */
export const birthProfileFormSchema = yup
  .object({
    fullName: fullNameFieldSchema,
    themeElement: themeElementFieldSchema,
    includeBirthInfo: yup.boolean().default(false),
    birthDate: optionalBirthDateSchema.when("includeBirthInfo", {
      is: true,
      then: () => requiredBirthDateSchema,
    }),
    gender: yup
      .string()
      .nullable()
      .when("includeBirthInfo", {
        is: true,
        then: () =>
          yup
            .string()
            .required("Giới tính là bắt buộc")
            .oneOf(GENDERS, "Giới tính phải là Nam hoặc Nữ"),
      }),
    birthHourKnown: yup.boolean().default(false),
    birthHourKey: yup
      .string()
      .nullable()
      .transform((val) => (val === "" || val === "unknown" ? null : val))
      .when(["includeBirthInfo", "birthHourKnown"], {
        is: (includeBirthInfo, birthHourKnown) => Boolean(includeBirthInfo && birthHourKnown),
        then: () =>
          yup
            .string()
            .required("Vui lòng chọn canh giờ sinh khi đã bật 'Biết giờ sinh'")
            .oneOf(BIRTH_HOUR_KEYS, "Canh giờ sinh không hợp lệ"),
        otherwise: (schema) =>
          schema.test(
            "must-be-empty-when-unknown",
            "Canh giờ sinh phải để trống khi chưa rõ giờ sinh",
            (val, ctx) => {
              if (!ctx.parent.includeBirthInfo || !ctx.parent.birthHourKnown) {
                return true;
              }
              return val === null || val === undefined;
            }
          ),
      }),
  })
  .noUnknown();

/**
 * Tạo payload PATCH /profile tuân thủ `.strict()` và quy tắc cặp `(birthHourKnown, birthHourKey)` của Backend.
 */
export function buildProfilePatchPayload(values, originalProfile = {}) {
  const patch = {};

  const trimmedName = String(values.fullName || "").trim();
  if (trimmedName && trimmedName !== (originalProfile?.fullName || "")) {
    patch.fullName = trimmedName;
  }

  if (
    values.themeElement &&
    THEME_ELEMENTS.includes(values.themeElement) &&
    values.themeElement !== originalProfile?.themeElement
  ) {
    patch.themeElement = values.themeElement;
  }

  if (values.includeBirthInfo) {
    const nextBirthDate = String(values.birthDate || "").trim();
    const nextGender = values.gender || "male";
    const nextKnown = Boolean(values.birthHourKnown);
    const nextKey = nextKnown ? values.birthHourKey || null : null;

    if (nextBirthDate && nextBirthDate !== (originalProfile?.birthDate || "")) {
      patch.birthDate = nextBirthDate;
    }

    if (nextGender && nextGender !== (originalProfile?.gender || "")) {
      patch.gender = nextGender;
    }

    const origKnown = Boolean(originalProfile?.birthHourKnown);
    const origKey = origKnown ? originalProfile?.birthHourKey || null : null;

    if (
      nextKnown !== origKnown ||
      nextKey !== origKey ||
      (!originalProfile?.birthDate && nextBirthDate)
    ) {
      // Bắt buộc gửi CÙNG NHAU cặp (birthHourKnown, birthHourKey) theo refineBirthHourPair của Backend
      patch.birthHourKnown = nextKnown;
      patch.birthHourKey = nextKey;
    }
  }

  return patch;
}

/**
 * Lược đồ Thêm / Cập nhật Người thân (Tab 2).
 */
export const familyMemberSchema = yup
  .object({
    fullName: fullNameFieldSchema,
    relation: yup
      .string()
      .transform((val) => (typeof val === "string" ? val.trim() : val))
      .required("Mối quan hệ là bắt buộc")
      .min(1, "Mối quan hệ không được để trống")
      .max(60, "Mối quan hệ tối đa 60 ký tự")
      .test(
        "safe-relation",
        "Mối quan hệ không được chứa thẻ HTML hoặc ký tự điều khiển",
        (val) => !val || !FORBIDDEN_TEXT_REGEX.test(val)
      ),
    birthDate: requiredBirthDateSchema,
    gender: yup
      .string()
      .required("Giới tính là bắt buộc")
      .oneOf(GENDERS, "Giới tính phải là Nam hoặc Nữ"),
    birthHourKnown: yup.boolean().default(false),
    birthHourKey: yup
      .string()
      .nullable()
      .transform((val) => (val === "" || val === "unknown" ? null : val))
      .when("birthHourKnown", {
        is: true,
        then: () =>
          yup
            .string()
            .required("Vui lòng chọn canh giờ sinh")
            .oneOf(BIRTH_HOUR_KEYS, "Canh giờ sinh không hợp lệ"),
        otherwise: () => yup.string().nullable().transform(() => null),
      }),
    note: yup
      .string()
      .nullable()
      .transform((val) => {
        if (val === undefined || val === null) return null;
        const trimmed = String(val).trim();
        return trimmed.length === 0 ? null : trimmed;
      })
      .max(500, "Ghi chú tối đa 500 ký tự")
      .test(
        "safe-note",
        "Ghi chú không được chứa thẻ HTML hoặc ký tự điều khiển",
        (val) => !val || !FORBIDDEN_TEXT_REGEX.test(val)
      ),
  })
  .noUnknown();

export function buildFamilyMemberPayload(values) {
  const known = Boolean(values.birthHourKnown);
  const rawNote = typeof values.note === "string" ? values.note.trim() : "";
  return {
    fullName: String(values.fullName || "").trim(),
    relation: String(values.relation || "").trim(),
    birthDate: String(values.birthDate || "").trim(),
    gender: values.gender === "female" ? "female" : "male",
    birthHourKnown: known,
    birthHourKey: known ? values.birthHourKey : null,
    note: rawNote ? rawNote : null,
  };
}

/**
 * Lược đồ PUT /profile/notification-settings (Tab 3).
 */
export const notificationSettingsSchema = yup
  .object({
    dailyFortuneEnabled: yup.boolean().default(true),
    lunarReminderEnabled: yup.boolean().default(true),
    enabled: yup.boolean().default(false),
    mode: yup
      .string()
      .nullable()
      .transform((val) => (val === "" ? null : val))
      .test(
        "valid-vegan-mode",
        `Chế độ ăn chay phải thuộc: ${VEGAN_MODES.join(", ")}`,
        (val) => val === null || val === undefined || VEGAN_MODES.includes(val)
      )
      .test(
        "mode-required-when-enabled",
        "Vui lòng chọn chế độ ăn chay khi bật nhắc lịch ăn chay",
        (val, ctx) => {
          if (!ctx.parent.enabled) return true;
          return Boolean(val && VEGAN_MODES.includes(val));
        }
      ),
    days: yup
      .array()
      .of(
        yup
          .number()
          .integer("Ngày Âm lịch phải là số nguyên")
          .min(1, "Ngày Âm lịch phải từ 1 đến 30")
          .max(30, "Ngày Âm lịch phải từ 1 đến 30")
      )
      .max(30, "Tối đa 30 ngày Âm lịch")
      .default([])
      .test(
        "days-required-when-custom",
        "Vui lòng chọn ít nhất 1 ngày Âm lịch cho chế độ Tùy chỉnh",
        (val, ctx) => {
          if (ctx.parent.enabled && ctx.parent.mode === "custom") {
            return Array.isArray(val) && val.length > 0;
          }
          return true;
        }
      ),
  })
  .noUnknown();

export function buildNotificationSettingsPayload(values) {
  const enabled = Boolean(values.enabled);
  const mode = values.mode && VEGAN_MODES.includes(values.mode) ? values.mode : null;
  const cleanDays =
    mode === "custom" && Array.isArray(values.days)
      ? Array.from(
          new Set(
            values.days
              .map(Number)
              .filter((d) => Number.isInteger(d) && d >= 1 && d <= 30)
          )
        ).sort((a, b) => a - b)
      : [];

  return {
    dailyFortuneEnabled: Boolean(values.dailyFortuneEnabled),
    lunarReminderEnabled: Boolean(values.lunarReminderEnabled),
    enabled,
    mode,
    days: cleanDays,
  };
}
