import {
  LunarEngine,
  SimEngine,
  KyMonEngine,
  PhiTinhEngine,
  DestinyEngine,
  ensureEnginesReadyAsync,
} from "@lichphongthuy/shared-engines";
import {
  getVietnamDateParts,
  normalizeAgeHarmony,
  readSsrAnchoredVietnamParts,
} from "@/utils/lunarHarmony.js";

/**
 * Lấy trọn bộ thông tin Âm/Dương lịch, Can Chi, Nạp Âm, Tiết Khí & Giờ Hoàng Đạo
 * chạy đồng bộ 0ms ngay trên trình duyệt qua LunarEngine (Deterministic First).
 */
export function getDayLunarSnapshot(targetDate = new Date()) {
  const parts = getVietnamDateParts(targetDate);
  const info = LunarEngine.getFullDayInfo(parts.day, parts.month, parts.year, parts.hour);
  return {
    ...info,
    ageHarmony: normalizeAgeHarmony(info?.ageHarmony),
  };
}

/**
 * Tính nhanh Bản Mệnh Nạp Âm, Bát Tự & Dụng Thần trên client khi cần gợi ý Theme Ngũ Hành.
 */
export function buildClientDestinyPreview(birthInput) {
  return DestinyEngine.buildDestinyProfile(birthInput);
}

/**
 * Đảm bảo các JSON dữ liệu lớn (SIM, Kinh Dịch, Kỳ Môn, Phi Tinh) đã nạp sẵn khi cần tính offline.
 */
export function ensureClientEnginesReady() {
  return ensureEnginesReadyAsync();
}

export {
  LunarEngine,
  SimEngine,
  KyMonEngine,
  PhiTinhEngine,
  DestinyEngine,
  normalizeAgeHarmony,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
};
