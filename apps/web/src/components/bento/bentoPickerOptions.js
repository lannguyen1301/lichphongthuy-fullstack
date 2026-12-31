const THIEN_CAN = [
  "Giáp",
  "Ất",
  "Bính",
  "Đinh",
  "Mậu",
  "Kỷ",
  "Canh",
  "Tân",
  "Nhâm",
  "Quý",
];

const DIA_CHI = [
  "Tý",
  "Sửu",
  "Dần",
  "Mão",
  "Thìn",
  "Tỵ",
  "Ngọ",
  "Mùi",
  "Thân",
  "Dậu",
  "Tuất",
  "Hợi",
];

export const DEFAULT_YEAR_SEARCH_PLACEHOLDER =
  "Gõ năm hoặc Can Chi (VD: 1986, Bính Dần)...";

export function pad2Number(num) {
  return String(Number(num) || 0).padStart(2, "0");
}

/**
 * Tính tên Can Chi của một năm dương/âm lịch (vd: 1986 -> "Bính Dần", 2026 -> "Bính Ngọ").
 */
export function getYearCanChiLabel(year) {
  const y = Number(year);
  if (!Number.isFinite(y)) return "";
  const canIdx = (((y + 6) % 10) + 10) % 10;
  const chiIdx = (((y + 8) % 12) + 12) % 12;
  return `${THIEN_CAN[canIdx]} ${DIA_CHI[chiIdx]}`;
}

/**
 * Chuẩn hóa lựa chọn Ngày cho BentoPicker:
 * - Ô lưới hiển thị số gọn 2 chữ số `01`..`31` (`shortLabel`)
 * - Nút tóm tắt hiển thị `Ngày 01`..`Ngày 31` (`label`)
 */
export function buildDayPickerOptions(maxDays = 31, totalSlots = maxDays) {
  const safeSlots = Math.max(1, Number(totalSlots) || 31);
  const safeMax = Math.max(1, Number(maxDays) || safeSlots);
  return Array.from({ length: safeSlots }, (_, idx) => {
    const d = idx + 1;
    const dd = pad2Number(d);
    return {
      value: d,
      label: `Ngày ${dd}`,
      shortLabel: dd,
      ...(d > safeMax ? { disabled: true } : {}),
    };
  });
}

/**
 * Chuẩn hóa lựa chọn Tháng cho BentoPicker:
 * - Đồng bộ duy nhất 1 định dạng `Tháng 01`..`Tháng 12` trên toàn hệ thống.
 */
export function buildMonthPickerOptions({ subLabels = null } = {}) {
  return Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const mm = pad2Number(m);
    const sub = Array.isArray(subLabels) ? subLabels[idx] || "" : "";
    return {
      value: m,
      label: `Tháng ${mm}`,
      ...(sub ? { subLabel: sub } : {}),
    };
  });
}

/**
 * Chuẩn hóa lựa chọn Năm cho BentoPicker:
 * - Sắp xếp tăng dần thống nhất (`minYear` -> `maxYear`)
 * - Hiển thị số năm + tên Can Chi (`label: "1986"`, `subLabel: "Bính Dần"`).
 */
export function buildYearPickerOptions({ minYear = 1900, maxYear = 2100 } = {}) {
  const start = Math.min(minYear, maxYear);
  const end = Math.max(minYear, maxYear);
  return Array.from({ length: end - start + 1 }, (_, idx) => {
    const y = start + idx;
    return {
      value: y,
      label: String(y),
      subLabel: getYearCanChiLabel(y),
    };
  });
}

/**
 * Định dạng hiển thị tóm tắt cho nút chọn Năm (`1986 • Bính Dần`).
 */
export function formatYearCanChiSummary(year, fallback = "Chọn năm") {
  const y = Number(year);
  if (!Number.isFinite(y)) return fallback;
  return `${y} • ${getYearCanChiLabel(y)}`;
}
