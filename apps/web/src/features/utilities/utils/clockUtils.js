import { pad } from "./utilCore.js";

export const ALARMS_STORAGE_KEY = "feng_shui_util_alarms_v1";
export const CD_HISTORY_STORAGE_KEY = "feng_shui_util_cd_history_v1";
export const RING_CIRCUMFERENCE = 2 * Math.PI * 116; // viewBox 260, r = 116 -> ~728.85

export const ALARM_REPEAT_MODES = [
  "Hằng ngày",
  "Thứ 2 – Thứ 6",
  "Cuối tuần (T7, CN)",
  "Chỉ một lần",
];

export const DEFAULT_ALARMS = [
  {
    id: 1,
    hour: 6,
    minute: 30,
    title: "Dậy học bài & Tập thể dục",
    repeat: "Hằng ngày",
    enabled: true,
  },
];

export const COUNTDOWN_PRESETS = [
  { seconds: 60, num: "01", unit: "phút", tag: "Nhanh", desc: "Thở sâu / nghỉ mắt", wide: false },
  { seconds: 180, num: "03", unit: "phút", tag: "Pha trà", desc: "Hãm trà / thiền ngắn", wide: false },
  { seconds: 300, num: "05", unit: "phút", tag: "Mặc định", desc: "Nghỉ giải lao ngắn", wide: true },
  { seconds: 600, num: "10", unit: "phút", tag: "Thư giãn", desc: "Tái tạo năng lượng", wide: false },
  { seconds: 900, num: "15", unit: "phút", tag: "Họp nhanh", desc: "Stand-up / đọc sách", wide: false },
  { seconds: 1500, num: "25", unit: "phút", tag: "Pomodoro", desc: "Tập trung sâu 1 phiên", wide: true },
  { seconds: 1800, num: "30", unit: "phút", tag: "Ngủ trưa", desc: "Power nap tỉnh táo", wide: true },
  { seconds: 2700, num: "45", unit: "phút", tag: "Tiết học", desc: "Hoàn thành 1 đầu việc", wide: false },
  { seconds: 3600, num: "60", unit: "phút", tag: "1 Giờ", desc: "Phiên làm việc chuyên sâu", wide: false },
];

export const ALARM_QUICK_CHIPS = ["05:30", "06:00", "06:30", "07:00", "13:30", "22:00"];

export function loadStoredList(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (_err) {
    return fallback;
  }
}

export function saveStoredList(key, list) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(list));
  } catch (_err) {
    // Bỏ qua nếu bộ nhớ trình duyệt đầy
  }
}

export function formatStopwatch(ms) {
  const safeMs = Math.max(0, ms);
  const totalSec = Math.floor(safeMs / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const centi = Math.floor((safeMs % 1000) / 10);
  return {
    main: `${pad(h)}:${pad(m)}:${pad(s)}`,
    ms: `.${pad(centi)}`,
    compact: h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}.${pad(centi)}`,
  };
}

export function isAlarmScheduledOnDay(repeat, jsDayOfWeek) {
  if (repeat === "Thứ 2 – Thứ 6") return jsDayOfWeek >= 1 && jsDayOfWeek <= 5;
  if (repeat === "Cuối tuần (T7, CN)") return jsDayOfWeek === 0 || jsDayOfWeek === 6;
  return true;
}

export function getNextRepeatMode(current) {
  const idx = ALARM_REPEAT_MODES.indexOf(current);
  return ALARM_REPEAT_MODES[(idx + 1) % ALARM_REPEAT_MODES.length];
}

export function getMinutesUntilAlarm(alarm, nowDate) {
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  const targetMin = alarm.hour * 60 + alarm.minute;

  for (let dayOffset = 0; dayOffset <= 7; dayOffset += 1) {
    const candidateDow = (nowDate.getDay() + dayOffset) % 7;
    if (!isAlarmScheduledOnDay(alarm.repeat, candidateDow)) continue;
    const diff = dayOffset * 24 * 60 + (targetMin - nowMin);
    if (diff > 0) return diff;
  }
  return 24 * 60;
}

export function formatRemainMinutes(mins) {
  const days = Math.floor(mins / (24 * 60));
  const remAfterDays = mins % (24 * 60);
  const h = Math.floor(remAfterDays / 60);
  const m = remAfterDays % 60;
  if (days > 0) return `Còn ${days} ngày ${h} giờ`;
  if (h === 0) return `Còn ${m} phút`;
  if (m === 0) return `Còn ${h} giờ`;
  return `Còn ${h} giờ ${m} phút`;
}

export function getAlarmPeriodMeta(hour) {
  if (hour >= 5 && hour < 11) return { key: "morning", label: "Buổi sáng" };
  if (hour >= 11 && hour < 14) return { key: "noon", label: "Buổi trưa" };
  if (hour >= 14 && hour < 18) return { key: "afternoon", label: "Buổi chiều" };
  if (hour >= 18 && hour < 22) return { key: "evening", label: "Buổi tối" };
  return { key: "night", label: "Đêm khuya" };
}

export function computeAlarmBentoSpans(count) {
  if (count <= 0) return [];
  if (count === 1) return [12];
  if (count === 2) return [7, 5];

  const spans = [7, 5];
  const rem = count - 2;

  if (rem === 1) {
    spans.push(12);
  } else if (rem === 2) {
    spans.push(5, 7);
  } else if (rem === 4) {
    spans.push(5, 7, 7, 5);
  } else {
    const mod = rem % 3;
    const tripleCount = mod === 1 ? rem - 4 : rem - mod;
    for (let i = 0; i < tripleCount; i += 1) spans.push(4);
    if (mod === 2) spans.push(5, 7);
    else if (mod === 1) spans.push(5, 7, 7, 5);
  }
  return spans;
}
