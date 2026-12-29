function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

/**
 * Chuẩn hóa cấu trúc `ageHarmony` từ `LunarEngine` (`{ good, bad }`)
 * thành đầy đủ `{ good, bad, tamHop, lucHop, xung }` để hiển thị rõ Tam hợp, Lục hợp, Lục xung.
 * Trong `AGE_HARMONY_MAP` của `LunarEngine`:
 * - `good` luôn theo thứ tự: `"TamHợp1, TamHợp2, LụcHợp"`
 * - `bad` luôn bắt đầu bằng Địa Chi Lục Xung: `"LụcXung, Hại, Phá"`
 */
export function normalizeAgeHarmony(rawHarmony) {
  const base = rawHarmony && typeof rawHarmony === "object" ? rawHarmony : {};
  const goodParts = String(base.good || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const badParts = String(base.bad || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const tamHop =
    (typeof base.tamHop === "string" && base.tamHop.trim()) ||
    goodParts.slice(0, 2).join(", ") ||
    "—";
  const lucHop =
    (typeof base.lucHop === "string" && base.lucHop.trim()) ||
    goodParts[2] ||
    goodParts[goodParts.length - 1] ||
    "—";
  const xung =
    (typeof base.xung === "string" && base.xung.trim()) ||
    badParts[0] ||
    "—";

  return {
    ...base,
    tamHop,
    lucHop,
    xung,
  };
}

/**
 * Tách ngày/tháng/năm/giờ chuẩn múi giờ Việt Nam GMT+7 (`Asia/Ho_Chi_Minh`).
 * Chấp nhận: chuỗi `"YYYY-MM-DD"`, object `{ year, month, day, hour }`, hoặc `Date`.
 */
export function getVietnamDateParts(targetDate = new Date()) {
  if (typeof targetDate === "string") {
    const isoMatch = targetDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (isoMatch) {
      const year = Number(isoMatch[1]);
      const month = Number(isoMatch[2]);
      const day = Number(isoMatch[3]);
      return {
        year,
        month,
        day,
        hour: 9,
        isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
      };
    }
  }

  if (
    targetDate &&
    typeof targetDate === "object" &&
    !(targetDate instanceof Date) &&
    Number.isFinite(Number(targetDate.year)) &&
    Number.isFinite(Number(targetDate.month)) &&
    Number.isFinite(Number(targetDate.day))
  ) {
    const year = Number(targetDate.year);
    const month = Number(targetDate.month);
    const day = Number(targetDate.day);
    const hour = Number.isFinite(Number(targetDate.hour)) ? Number(targetDate.hour) : 9;
    return {
      year,
      month,
      day,
      hour,
      isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
    };
  }

  const date = targetDate instanceof Date ? targetDate : new Date(targetDate);
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(safeDate);

    const pick = (type) => Number(parts.find((item) => item.type === type)?.value);
    const year = pick("year");
    const month = pick("month");
    const day = pick("day");
    const hour = pick("hour") % 24;

    if (year && month && day) {
      return {
        year,
        month,
        day,
        hour,
        isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
      };
    }
  } catch (_err) {
    // Fallback xuống múi giờ cục bộ nếu môi trường thiếu ICU timeZone
  }

  const year = safeDate.getFullYear();
  const month = safeDate.getMonth() + 1;
  const day = safeDate.getDate();
  const hour = safeDate.getHours();
  return {
    year,
    month,
    day,
    hour,
    isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

/**
 * Đọc mốc ngày/giờ đã gắn trên `<html data-ssr-date data-ssr-hour>` khi trang đang ở pha hydrate đầu tiên,
 * đảm bảo kết quả `LunarEngine` trên Client khớp 1:1 với HTML SSR/SSG (0 lỗi React #418 kể cả qua ngày mới).
 */
export function readSsrAnchoredVietnamParts() {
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
      return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
        hour: Number.isInteger(parsedHour) && parsedHour >= 0 && parsedHour <= 23 ? parsedHour : 9,
        isoDate: ssrDate,
      };
    }
  }

  return getVietnamDateParts();
}

export default normalizeAgeHarmony;
