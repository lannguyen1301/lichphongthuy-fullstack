import * as yup from "yup";
import { isRealDateOnly } from "@/features/profile/schemas/profile.schema.js";

const FORBIDDEN_TEXT_REGEX = /[<>]|[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

export const READING_FEATURE_META = Object.freeze({
  sim: {
    key: "sim",
    label: "Phong Thủy SIM",
    shortLabel: "SIM",
    route: "/phong-thuy-sim",
    badgeTone: "sim",
    symbol: "☎",
    placeholder: "Ví dụ: SIM làm ăn chính 2026...",
  },
  kymon: {
    key: "kymon",
    label: "Kỳ Môn Độn Giáp",
    shortLabel: "Kỳ Môn",
    route: "/ky-mon",
    badgeTone: "kymon",
    symbol: "❖",
    placeholder: "Ví dụ: Bàn Kỳ Môn khai trương...",
  },
  phitinh: {
    key: "phitinh",
    label: "Huyền Không Phi Tinh",
    shortLabel: "Phi Tinh",
    route: "/phi-tinh",
    badgeTone: "phitinh",
    symbol: "✦",
    placeholder: "Ví dụ: Tinh bàn nhà hướng Ngọ Vận 9...",
  },
  bazi: {
    key: "bazi",
    label: "Bát Tự Tứ Trụ",
    shortLabel: "Bát Tự",
    route: "/bat-tu",
    badgeTone: "bazi",
    symbol: "☯",
    placeholder: "Ví dụ: Lá số Bát Tự Nguyễn Minh An...",
  },
  tuvi: {
    key: "tuvi",
    label: "Tử Vi Nam Phái",
    shortLabel: "Tử Vi",
    route: "/tu-vi",
    badgeTone: "tuvi",
    symbol: "★",
    placeholder: "Ví dụ: Lá số Tử Vi hạn 2026...",
  },
  iching: {
    key: "iching",
    label: "Kinh Dịch 64 Quẻ",
    shortLabel: "Kinh Dịch",
    route: "/tien-ich?tab=divination&tool=iching",
    badgeTone: "iching",
    symbol: "䷀",
    placeholder: "Ví dụ: Quẻ hỏi hướng mở rộng dự án...",
  },
});

export const READING_FILTER_PILLS = [
  { value: "all", label: "Tất cả" },
  { value: "sim", label: "SIM" },
  { value: "kymon", label: "Kỳ Môn" },
  { value: "phitinh", label: "Phi Tinh" },
  { value: "bazi", label: "Bát Tự" },
  { value: "tuvi", label: "Tử Vi" },
  { value: "iching", label: "Kinh Dịch" },
];

export const READING_SORT_OPTIONS = [
  { value: "pinnedFirst", label: "Ưu tiên Đã ghim" },
  { value: "createdAt_desc", label: "Mới lưu gần nhất" },
  { value: "createdAt_asc", label: "Cũ nhất trước" },
  { value: "title_asc", label: "Tiêu đề A → Z" },
];

export const SOLAR_HOUR_24_OPTIONS = [
  { value: 0, label: "00:00", subLabel: "Tý sớm" },
  { value: 1, label: "01:00", subLabel: "Giờ Sửu" },
  { value: 2, label: "02:00", subLabel: "Giờ Sửu" },
  { value: 3, label: "03:00", subLabel: "Giờ Dần" },
  { value: 4, label: "04:00", subLabel: "Giờ Dần" },
  { value: 5, label: "05:00", subLabel: "Giờ Mão" },
  { value: 6, label: "06:00", subLabel: "Giờ Mão" },
  { value: 7, label: "07:00", subLabel: "Giờ Thìn" },
  { value: 8, label: "08:00", subLabel: "Giờ Thìn" },
  { value: 9, label: "09:00", subLabel: "Giờ Tỵ" },
  { value: 10, label: "10:00", subLabel: "Giờ Tỵ" },
  { value: 11, label: "11:00", subLabel: "Giờ Ngọ" },
  { value: 12, label: "12:00", subLabel: "Chính Ngọ" },
  { value: 13, label: "13:00", subLabel: "Giờ Mùi" },
  { value: 14, label: "14:00", subLabel: "Giờ Mùi" },
  { value: 15, label: "15:00", subLabel: "Giờ Thân" },
  { value: 16, label: "16:00", subLabel: "Giờ Thân" },
  { value: 17, label: "17:00", subLabel: "Giờ Dậu" },
  { value: 18, label: "18:00", subLabel: "Giờ Dậu" },
  { value: 19, label: "19:00", subLabel: "Giờ Tuất" },
  { value: 20, label: "20:00", subLabel: "Giờ Tuất" },
  { value: 21, label: "21:00", subLabel: "Giờ Hợi" },
  { value: 22, label: "22:00", subLabel: "Giờ Hợi" },
  { value: 23, label: "23:00", subLabel: "Tý muộn" },
];

export const saveReadingFormSchema = yup
  .object({
    title: yup
      .string()
      .transform((val) => (typeof val === "string" ? val.trim() : ""))
      .max(180, "Tiêu đề tối đa 180 ký tự")
      .test(
        "safe-title",
        "Tiêu đề không được chứa thẻ HTML hoặc ký tự điều khiển",
        (val) => !val || !FORBIDDEN_TEXT_REGEX.test(val)
      )
      .default(""),
    isPinned: yup.boolean().default(false),
  })
  .noUnknown();

export const renameReadingFormSchema = yup
  .object({
    title: yup
      .string()
      .transform((val) => (typeof val === "string" ? val.trim() : ""))
      .required("Tiêu đề không được để trống")
      .min(1, "Tiêu đề không được để trống")
      .max(180, "Tiêu đề tối đa 180 ký tự")
      .test(
        "safe-rename-title",
        "Tiêu đề không được chứa thẻ HTML hoặc ký tự điều khiển",
        (val) => Boolean(val && !FORBIDDEN_TEXT_REGEX.test(val))
      ),
  })
  .noUnknown();

function pad2(num) {
  return String(num ?? 0).padStart(2, "0");
}

/**
 * Lấy thời điểm hiện tại chuẩn múi giờ Việt Nam GMT+7 (Asia/Ho_Chi_Minh).
 */
export function getVietnamNowParts(baseDate = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(baseDate);

    const pick = (type) => Number(parts.find((p) => p.type === type)?.value);
    const year = pick("year");
    const month = pick("month");
    const day = pick("day");
    const hour = pick("hour") % 24;
    const minute = pick("minute");

    return {
      date: `${year}-${pad2(month)}-${pad2(day)}`,
      year,
      month,
      day,
      hour,
      minute,
    };
  } catch (_err) {
    const d = baseDate instanceof Date ? baseDate : new Date();
    const year = d.getFullYear();
    const month = d.getMonth() + 1;
    const day = d.getDate();
    return {
      date: `${year}-${pad2(month)}-${pad2(day)}`,
      year,
      month,
      day,
      hour: d.getHours(),
      minute: d.getMinutes(),
    };
  }
}

/**
 * Đọc mốc ngày/giờ GMT+7 đồng nhất với HTML SSR khi trang đang ở frame hydrate đầu tiên,
 * sau khi hydrate xong sẽ dùng trực tiếp giờ thực `getVietnamNowParts()`.
 */
export function getSsrSafeVietnamNowParts() {
  if (
    typeof window !== "undefined" &&
    !window.__LPT_HYDRATED__ &&
    typeof document !== "undefined" &&
    document.documentElement
  ) {
    const ssrDate = document.documentElement.getAttribute("data-ssr-date") || "";
    const ssrHourRaw = document.documentElement.getAttribute("data-ssr-hour");
    const match = ssrDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      const parsedHour =
        ssrHourRaw !== null && ssrHourRaw !== "" ? Number.parseInt(ssrHourRaw, 10) : 9;
      const hour =
        Number.isInteger(parsedHour) && parsedHour >= 0 && parsedHour <= 23 ? parsedHour : 9;
      return {
        date: ssrDate,
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
        hour,
        minute: 0,
      };
    }
  }

  return getVietnamNowParts();
}

/**
 * Lùi hoặc tiến thời điểm Dương lịch theo số giờ (ví dụ -2h / +2h để chuyển canh giờ),
 * tự giới hạn an toàn trong khoảng năm 1900..2100 của Backend.
 */
export function shiftSolarDateTimeByHours({ date, hour = 12, minute = 0 }, deltaHours = 2) {
  const safeIso = isRealDateOnly(date) ? date : getVietnamNowParts().date;
  const [y, m, d] = safeIso.split("-").map(Number);
  const utcMs =
    Date.UTC(y, m - 1, d, Number(hour) || 0, Number(minute) || 0, 0) +
    Number(deltaHours) * 3600000;

  const shifted = new Date(utcMs);
  const nextYear = shifted.getUTCFullYear();
  if (nextYear < 1900 || nextYear > 2100) {
    return {
      date: safeIso,
      year: y,
      month: m,
      day: d,
      hour: Number(hour) || 0,
      minute: Number(minute) || 0,
    };
  }

  const nextMonth = shifted.getUTCMonth() + 1;
  const nextDay = shifted.getUTCDate();
  return {
    date: `${nextYear}-${pad2(nextMonth)}-${pad2(nextDay)}`,
    year: nextYear,
    month: nextMonth,
    day: nextDay,
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
  };
}

/**
 * Chuyển đổi lựa chọn Bản mệnh trên UI thành đúng 1 khóa cá nhân hóa hợp lệ cho Backend.
 */
export function resolvePersonalizationSelection(selection, { isAuthenticated = false, user = null } = {}) {
  const mode = selection?.mode || "none";

  if (mode === "self") {
    if (!isAuthenticated || !user) {
      return {
        payloadFields: {},
        isReady: true,
        activeMode: "none",
        warningMessage: "",
      };
    }

    if (!user.birthDate) {
      return {
        payloadFields: {},
        isReady: false,
        activeMode: "self_missing_birth",
        warningMessage:
          "Hồ sơ Bản mệnh của bạn chưa cập nhật ngày sinh. Hệ thống tạm chấm khách quan — hãy cập nhật tại Hồ sơ hoặc chọn 'Nhập nhanh ngày sinh'.",
      };
    }

    return {
      payloadFields: { useMyProfile: true },
      isReady: true,
      activeMode: "self",
      warningMessage: "",
    };
  }

  if (mode === "family") {
    if (!isAuthenticated || !selection?.familyMemberId) {
      return {
        payloadFields: {},
        isReady: false,
        activeMode: "none",
        warningMessage: "Vui lòng chọn một hồ sơ người thân để cá nhân hóa.",
      };
    }

    return {
      payloadFields: { familyMemberId: selection.familyMemberId },
      isReady: true,
      activeMode: "family",
      warningMessage: "",
    };
  }

  if (mode === "inline") {
    const inline = selection?.inlineBirth || {};
    if (!isRealDateOnly(inline.birthDate)) {
      return {
        payloadFields: {},
        isReady: false,
        activeMode: "none",
        warningMessage: "Ngày sinh nhập nhanh chưa hợp lệ.",
      };
    }

    const known = Boolean(inline.birthHourKnown && inline.birthHourKey);
    return {
      payloadFields: {
        birthInfo: {
          birthDate: inline.birthDate,
          gender: inline.gender === "female" ? "female" : "male",
          birthHourKnown: known,
          birthHourKey: known ? inline.birthHourKey : null,
        },
      },
      isReady: true,
      activeMode: "inline",
      warningMessage: "",
    };
  }

  return {
    payloadFields: {},
    isReady: true,
    activeMode: "none",
    warningMessage: "",
  };
}

export function buildReadingReplayUrl(reading) {
  if (!reading?.id) return "/";
  const meta = READING_FEATURE_META[reading.feature] || READING_FEATURE_META.sim;
  const separator = meta.route.includes("?") ? "&" : "?";
  return `${meta.route}${separator}readingId=${encodeURIComponent(reading.id)}`;
}

export function formatReadingTimestamp(isoString) {
  if (!isoString) return "";
  try {
    const dt = new Date(isoString);
    if (Number.isNaN(dt.getTime())) return String(isoString);
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(dt);
  } catch (_err) {
    return String(isoString);
  }
}

const HOUR_KEY_LABELS = {
  ty: "Giờ Tý",
  suu: "Giờ Sửu",
  dan: "Giờ Dần",
  mao: "Giờ Mão",
  thin: "Giờ Thìn",
  ty_snake: "Giờ Tỵ",
  ti: "Giờ Tỵ",
  ngo: "Giờ Ngọ",
  mui: "Giờ Mùi",
  than: "Giờ Thân",
  dau: "Giờ Dậu",
  tuat: "Giờ Tuất",
  hoi: "Giờ Hợi",
  unknown: "Chưa rõ giờ (Tam Trụ)",
};

const CHI_IDX_LABELS = [
  "Giờ Tý",
  "Giờ Sửu",
  "Giờ Dần",
  "Giờ Mão",
  "Giờ Thìn",
  "Giờ Tỵ",
  "Giờ Ngọ",
  "Giờ Mùi",
  "Giờ Thân",
  "Giờ Dậu",
  "Giờ Tuất",
  "Giờ Hợi",
];

export function summarizeSavedReadingInput(reading) {
  const input = reading?.inputPayload || {};
  const snap = reading?.resultSnapshot || {};
  const feature = reading?.feature;

  if (feature === "sim") {
    const sys = input.elementSystem === "hado" ? "Hà Đồ" : "Lạc Thư";
    if (input.mode === "compare") {
      return `Đối chiếu 2 SIM: ${input.phoneA || "?"} vs ${input.phoneB || "?"} • Hệ ${sys}`;
    }
    return `Phân tích SIM: ${input.phone || "?"} • Hệ ${sys}`;
  }

  if (feature === "kymon") {
    const datePart = input.date || `${input.year || ""}-${pad2(input.month)}-${pad2(input.day)}`;
    const timePart = `${pad2(input.hour ?? 12)}:${pad2(input.minute ?? 0)}`;
    if (input.mode === "match_phone") {
      return `Đối chiếu SĐT ${input.phone || ""} • Thời điểm ${datePart} ${timePart}`;
    }
    if (input.mode === "purpose") {
      return `Luận Dụng Thần (${input.purposeId || ""}) • Thời điểm ${datePart} ${timePart}`;
    }
    return `Thời Gia Chuyển Bàn • Thời điểm ${datePart} ${timePart} (GMT+7)`;
  }

  if (feature === "phitinh") {
    if (input.mode === "house" || "degree" in input) {
      const pText = input.buildYear
        ? `Xây năm ${input.buildYear}`
        : `Vận ${input.period ?? 9}`;
      return `Tinh Bàn Nhà Ở • Hướng ${input.degree ?? 180}° • ${pText} • Lưu niên ${input.annualYear || ""}`;
    }
    const datePart = input.date || "";
    const timePart = `${pad2(input.hour ?? 12)}:${pad2(input.minute ?? 0)}`;
    return `Thời Không Phi Tinh 4 Lớp • ${datePart} ${timePart} (GMT+7)`;
  }

  if (feature === "bazi") {
    const parts = [];
    if (input.fullName) parts.push(input.fullName);
    parts.push(input.gender === "female" ? "Nữ" : "Nam");
    if (input.day && input.month && input.year) {
      const calLabel = input.calendarType === "lunar" ? "Âm lịch" : "Dương lịch";
      parts.push(`${pad2(input.day)}/${pad2(input.month)}/${input.year} (${calLabel})`);
    }
    if (input.hourKey && HOUR_KEY_LABELS[input.hourKey]) {
      parts.push(HOUR_KEY_LABELS[input.hourKey]);
    } else if (Number.isInteger(input.hour)) {
      parts.push(`${pad2(input.hour)}:00`);
    }
    if (snap?.yongShen?.dungThanVi) {
      parts.push(`Dụng Thần: ${snap.yongShen.dungThanVi}`);
    }
    return parts.join(" • ") || "Lá số Bát Tự Tứ Trụ";
  }

  if (feature === "tuvi") {
    const parts = [];
    if (input.fullName) parts.push(input.fullName);
    parts.push(input.gender === "female" ? "Nữ" : "Nam");
    if (input.day && input.month && input.year) {
      const calLabel =
        input.calendarType === "lunar"
          ? input.isLeap
            ? "Âm lịch nhuận"
            : "Âm lịch"
          : "Dương lịch";
      parts.push(`${pad2(input.day)}/${pad2(input.month)}/${input.year} (${calLabel})`);
    }
    if (Number.isInteger(input.hourChiIdx) && CHI_IDX_LABELS[input.hourChiIdx]) {
      parts.push(CHI_IDX_LABELS[input.hourChiIdx]);
    }
    if (input.viewYear) {
      parts.push(`Hạn ${input.viewYear}`);
    }
    const preview = input.summaryPreview || snap?.summaryPreview;
    if (typeof preview === "string" && preview.trim()) {
      parts.push(preview.trim());
    } else if (preview && typeof preview === "object") {
      const previewBits = [preview.cuc, preview.mainStars, preview.menh, preview.than].filter(Boolean);
      if (previewBits.length > 0) {
        parts.push(previewBits.slice(0, 2).join(" • "));
      }
    }
    return parts.join(" • ") || "Lá số Tử Vi Nam Phái";
  }

  if (feature === "iching") {
    const lines = Array.isArray(input.lines) ? input.lines : [];
    const changing = [];
    lines.forEach((val, idx) => {
      if (val === 6 || val === 9) changing.push(`H${idx + 1}`);
    });
    const parts = [];
    if (snap?.primaryName) {
      parts.push(`Quẻ #${pad2(snap.primaryNumber)} ${snap.primaryName}`);
    } else if (lines.length === 6) {
      parts.push(`Lục hào (${lines.join("-")})`);
    }
    parts.push(
      changing.length > 0
        ? `Động ${changing.join(", ")}${snap?.transformedShortName ? ` → ${snap.transformedShortName}` : ""}`
        : "Quẻ Tĩnh (không hào động)"
    );
    if (input.question) {
      parts.push(`Hỏi: ${input.question}`);
    }
    return parts.join(" • ");
  }

  return READING_FEATURE_META[feature]?.label || "Bản ghi tra cứu đã lưu";
}
