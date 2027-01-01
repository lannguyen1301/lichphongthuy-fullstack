import {
  buildMonthPickerOptions as buildSharedMonthPickerOptions,
  buildYearPickerOptions as buildSharedYearPickerOptions,
} from "@/components/bento/bentoPickerOptions.js";
import { LunarEngine, normalizeAgeHarmony } from "@/services/enginesClient.js";
import { resolveCellHolidayDisplay } from "@/features/home/data/holidaysCatalog.js";

export const MIN_CALENDAR_YEAR = 1900;
export const MAX_CALENDAR_YEAR = 2100;

export const SOLAR_MONTH_META = Object.freeze([
  "Đông • Sửu",
  "Xuân • Dần",
  "Xuân • Mão",
  "Xuân • Thìn",
  "Hạ • Tỵ",
  "Hạ • Ngọ",
  "Hạ • Mùi",
  "Thu • Thân",
  "Thu • Dậu",
  "Thu • Tuất",
  "Đông • Hợi",
  "Đông • Tý",
]);

const CAN_FALLBACK = ["Giáp", "Ất", "Bính", "Đinh", "Mậu", "Kỷ", "Canh", "Tân", "Nhâm", "Quý"];
const CHI_FALLBACK = ["Tý", "Sửu", "Dần", "Mão", "Thìn", "Tỵ", "Ngọ", "Mùi", "Thân", "Dậu", "Tuất", "Hợi"];

// 12 Thần Sát Hoàng Đạo / Hắc Đạo theo Canh Giờ (khởi Thanh Long theo Địa Chi ngày)
export const HOUR_STARS_12 = Object.freeze([
  { name: "Thanh Long", isGood: true, note: "Cát tinh bậc nhất, rất tốt cho khởi sự, xuất hành, ký kết." },
  { name: "Minh Đường", isGood: true, note: "Quý nhân phù trợ, hợp gặp gỡ đối tác, bàn việc công danh." },
  { name: "Thiên Hình", isGood: false, note: "Dễ phát sinh tranh cãi, trở ngại; tránh kiện tụng, việc lớn." },
  { name: "Chu Tước", isGood: false, note: "Dễ gặp thị phi khẩu thiệt; nên giữ lời ăn tiếng nói cẩn trọng." },
  { name: "Kim Quỹ", isGood: true, note: "Vượng tài lộc và hôn nhân, hợp giao dịch, cầu tài, đính ước." },
  { name: "Bảo Quang", isGood: true, note: "Cát khí ôn hòa, thuận lợi cho học tập, chữa bệnh, việc gia đạo." },
  { name: "Bạch Hổ", isGood: false, note: "Sát khí mạnh, nên tránh động thổ, khởi công, đi xa mạo hiểm." },
  { name: "Ngọc Đường", isGood: true, note: "Cát tinh hanh thông, hợp khai trương, chuyển nhà, ký hợp đồng." },
  { name: "Thiên Lao", isGood: false, note: "Dễ bị ràng buộc, chậm tiến độ; chỉ hợp xử lý việc nội bộ." },
  { name: "Huyền Vũ", isGood: false, note: "Dễ hao tổn, thất thoát; cẩn trọng giấy tờ, tiền bạc khi giao dịch." },
  { name: "Tư Mệnh", isGood: true, note: "Khí vận ổn định, hợp làm việc vào buổi chiều tối, tổng kết." },
  { name: "Câu Trần", isGood: false, note: "Dễ chậm trễ, vướng mắc; nên ưu tiên nghỉ ngơi hoặc việc nhẹ." },
]);

// Tam Hợp + Lục Hợp & Lục Xung cho 12 Địa Chi canh giờ (0: Tý -> 11: Hợi)
export const HOUR_BRANCH_RELATIONS = Object.freeze([
  { good: "Thìn, Thân, Sửu", clash: "Ngọ" },
  { good: "Tỵ, Dậu, Tý", clash: "Mùi" },
  { good: "Ngọ, Tuất, Hợi", clash: "Thân" },
  { good: "Mùi, Hợi, Tuất", clash: "Dậu" },
  { good: "Tý, Thân, Dậu", clash: "Tuất" },
  { good: "Sửu, Dậu, Thân", clash: "Hợi" },
  { good: "Dần, Tuất, Mùi", clash: "Tý" },
  { good: "Mão, Hợi, Ngọ", clash: "Sửu" },
  { good: "Tý, Thìn, Tỵ", clash: "Dần" },
  { good: "Sửu, Tỵ, Thìn", clash: "Mão" },
  { good: "Dần, Ngọ, Mão", clash: "Thìn" },
  { good: "Mão, Mùi, Dần", clash: "Tỵ" },
]);

// Nhị Thập Bát Tú (28 sao theo Julian Day: (jd + 11) % 28)
export const NHI_THAP_BAT_TU_28 = Object.freeze([
  {
    title: "Sao Giác (Mộc)",
    isGood: true,
    desc: "Cát tinh thuận lợi cho cưới gả, xuất hành, xây dựng, thi cử và khởi sự công danh.",
  },
  {
    title: "Sao Cang (Kim)",
    isGood: false,
    desc: "Không hợp cưới gả, động thổ hay khởi công lớn; nên ưu tiên công việc nội bộ ổn định.",
  },
  {
    title: "Sao Đê (Thổ)",
    isGood: false,
    desc: "Kỵ cưới hỏi, khởi tạo, đi thuyền xa; hợp xử lý công việc thường nhật nhẹ nhàng.",
  },
  {
    title: "Sao Phòng (Nhật)",
    isGood: true,
    desc: "Đại cát cho khởi công, cưới gả, nhập trạch, khai trương và giao kết đối tác.",
  },
  {
    title: "Sao Tâm (Nguyệt)",
    isGood: false,
    desc: "Nên tránh khởi sự việc lớn, động thổ hay tranh chấp; hợp tu dưỡng, nghỉ ngơi.",
  },
  {
    title: "Sao Vĩ (Hỏa)",
    isGood: true,
    desc: "Rất tốt cho xây dựng, cưới hỏi, mở cửa hàng, khai trương và thu hút tài lộc.",
  },
  {
    title: "Sao Cơ (Thủy)",
    isGood: true,
    desc: "Thuận lợi cho sửa chữa, khởi công, khai trương, xuất hành và mở rộng giao thương.",
  },
  {
    title: "Sao Đẩu (Mộc)",
    isGood: true,
    desc: "Cát tinh tốt cho tạo tác, trồng trọt, ký kết, nhập học và mưu cầu công danh.",
  },
  {
    title: "Sao Ngưu (Kim)",
    isGood: false,
    desc: "Kỵ cưới gả, động thổ; nên cẩn trọng trong các quyết định đầu tư mạo hiểm.",
  },
  {
    title: "Sao Nữ (Thổ)",
    isGood: false,
    desc: "Không lợi cho cưới hỏi, tranh tụng hay khởi công lớn; hợp học tập và sắp xếp việc nhà.",
  },
  {
    title: "Sao Hư (Nhật)",
    isGood: false,
    desc: "Dễ gặp hao hụt nếu khởi tạo lớn; nên giữ ổn định, tránh mở kho hay xây dựng.",
  },
  {
    title: "Sao Nguy (Nguyệt)",
    isGood: false,
    desc: "Cẩn trọng khi đi xa, trèo cao hay khởi công; thích hợp giải quyết việc tồn đọng.",
  },
  {
    title: "Sao Thất (Hỏa)",
    isGood: true,
    desc: "Đại cát cho khởi công xây dựng, cưới gả, khai trương, nhập trạch và cầu tài.",
  },
  {
    title: "Sao Bích (Thủy)",
    isGood: true,
    desc: "Cát tinh vượng học thuật, khởi tạo, cưới gả, ký kết hợp đồng và mở rộng sự nghiệp.",
  },
  {
    title: "Sao Khuê (Mộc)",
    isGood: false,
    desc: "Hợp đọc sách, nghiên cứu, sửa sang nhỏ; kỵ khởi công lớn và khai trương.",
  },
  {
    title: "Sao Lâu (Kim)",
    isGood: true,
    desc: "Tốt cho cưới hỏi, khởi tạo, lập giao ước, trồng trọt và gặp gỡ quý nhân.",
  },
  {
    title: "Sao Vị (Thổ)",
    isGood: true,
    desc: "Đại cát cho dựng nhà, cưới gả, khai trương, cầu tài và các việc trọng đại.",
  },
  {
    title: "Sao Mão (Nhật)",
    isGood: false,
    desc: "Kỵ xây dựng, mở cửa mới hay xuất hành xa; nên ưu tiên bảo toàn nguồn lực.",
  },
  {
    title: "Sao Tất (Nguyệt)",
    isGood: true,
    desc: "Cát tinh rất tốt cho khởi công, cưới gả, mở đường, khai trương và đón tin vui.",
  },
  {
    title: "Sao Chủy (Hỏa)",
    isGood: false,
    desc: "Xây dựng, chôn cất, đi xa, cưới gả đều không tốt; nên thận trọng lời ăn tiếng nói.",
  },
  {
    title: "Sao Sâm (Thủy)",
    isGood: true,
    desc: "Khởi công tạo tác nhiều việc tốt lành: xây cất nhà, trổ cửa, nhập học, đi thuyền.",
  },
  {
    title: "Sao Tỉnh (Mộc)",
    isGood: true,
    desc: "Thuận lợi cho tế tự, xây dựng, khai trương, trồng trọt và thi cử cầu danh.",
  },
  {
    title: "Sao Quỷ (Kim)",
    isGood: false,
    desc: "Kỵ cưới hỏi, khởi công xây nhà; chỉ hợp cúng tế, làm việc thiện và rà soát sổ sách.",
  },
  {
    title: "Sao Liễu (Thổ)",
    isGood: false,
    desc: "Tránh động thổ, sửa nhà, đi xa; nên giữ tâm thái bình hòa, xử lý việc nhẹ nhàng.",
  },
  {
    title: "Sao Tinh (Nhật)",
    isGood: false,
    desc: "Hợp khởi tạo nhẹ hoặc tu sửa; tránh cưới gả và giao dịch tài chính rủi ro.",
  },
  {
    title: "Sao Trương (Nguyệt)",
    isGood: true,
    desc: "Đại cát cho khởi công, cưới hỏi, khai trương, nhập trạch và tiệc mừng sum họp.",
  },
  {
    title: "Sao Dực (Hỏa)",
    isGood: false,
    desc: "Không lợi cho xây dựng, cưới gả hay xuất hành xa; hợp học hỏi và hoạch định kế hoạch.",
  },
  {
    title: "Sao Chẩn (Thủy)",
    isGood: true,
    desc: "Tốt cho xuất hành, cưới hỏi, khởi công, nhập học và mở rộng mối quan hệ hợp tác.",
  },
]);

export const TRUC_ACTIONS_MAP = Object.freeze({
  Kiến: {
    doList: ["Xuất hành", "Khai trương", "Giá thú", "Nhậm chức"],
    dontList: ["Động thổ", "Đào đất", "Mở kho"],
  },
  Trừ: {
    doList: ["Cầu an", "Giải trừ xấu", "Dọn dẹp", "Khám chữa bệnh"],
    dontList: ["Khai trương lớn", "Đi xa", "Ký kết"],
  },
  Mãn: {
    doList: ["Tế tự", "Cầu tài", "Khai trương", "Sửa kho"],
    dontList: ["Động thổ", "Kiện tụng", "Nhậm chức"],
  },
  Bình: {
    doList: ["Tu tạo", "Nhập trạch", "Cưới gả", "Giao dịch"],
    dontList: ["Đào kênh", "Chôn cất", "Thưa kiện"],
  },
  Định: {
    doList: ["Ký kết", "Thương lượng", "Cầu danh", "Nhập học"],
    dontList: ["Thưa kiện", "Xuất hành xa", "Động thổ"],
  },
  Chấp: {
    doList: ["Xây dựng", "Tu bổ", "Tuyển dụng", "Tế tự"],
    dontList: ["Xuất hành xa", "Mở kho", "Di chuyển"],
  },
  Phá: {
    doList: ["Dỡ bỏ cũ", "Chữa bệnh", "Dọn dẹp", "Giải hạn"],
    dontList: ["Khai trương", "Cưới hỏi", "Ký hợp đồng"],
  },
  Nguy: {
    doList: ["Cầu phúc", "Tế tự", "Tu dưỡng", "Nghỉ ngơi"],
    dontList: ["Khai trương", "Xuất hành xa", "Động thổ"],
  },
  Thành: {
    doList: ["Khai trương", "Nhập học", "Cưới gả", "Nhập trạch"],
    dontList: ["Kiện tụng", "Tranh chấp", "Đập phá"],
  },
  Thu: {
    doList: ["Thu hoạch", "Cất trữ", "Mua tài sản", "Cầu tài"],
    dontList: ["An táng", "Khởi công lớn", "Xuất tiền"],
  },
  Khai: {
    doList: ["Khai trương", "Động thổ", "Cưới hỏi", "Xuất hành"],
    dontList: ["An táng", "Chôn cất", "Kiện tụng"],
  },
  Bế: {
    doList: ["Cầu phúc", "Tế tự", "Sửa kho", "Tu dưỡng"],
    dontList: ["Khai trương", "Xuất hành", "Động thổ"],
  },
});

export const LEGEND_FILTER_ITEMS = Object.freeze([
  { key: "good", label: "Hoàng Đạo", dotMod: "good" },
  { key: "bad", label: "Hắc Đạo", dotMod: "bad" },
  { key: "holiday", label: "Ngày Lễ", dotMod: "holiday" },
  { key: "today", label: "Hôm Nay", dotMod: "today" },
]);

export function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

export function formatIsoDate(year, month, day) {
  return `${String(year).padStart(4, "0")}-${pad2(month)}-${pad2(day)}`;
}

export function getUtcMonthDayCount(year, month) {
  return new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
}

export function clampSolarDayInMonth(day, month, year) {
  const maxD = getUtcMonthDayCount(year, month);
  return Math.min(Math.max(1, Number(day) || 1), maxD);
}

export function parseHomeDateQuery(rawDate) {
  if (typeof rawDate !== "string") return null;
  const trimmed = rawDate.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_CALENDAR_YEAR || year > MAX_CALENDAR_YEAR) return null;
  if (month < 1 || month > 12) return null;

  const maxD = getUtcMonthDayCount(year, month);
  if (day < 1 || day > maxD) return null;

  return {
    year,
    month,
    day,
    isoDate: formatIsoDate(year, month, day),
  };
}

export function getYearCanChi(year) {
  const can = LunarEngine?.THIEN_CAN || CAN_FALLBACK;
  const chi = LunarEngine?.DIA_CHI || CHI_FALLBACK;
  return `${can[(((year + 6) % 10) + 10) % 10]} ${chi[(((year + 8) % 12) + 12) % 12]}`;
}

export function buildMonthPickerOptions() {
  return buildSharedMonthPickerOptions({ subLabels: SOLAR_MONTH_META });
}

export function buildYearPickerOptions() {
  return buildSharedYearPickerOptions({
    minYear: MIN_CALENDAR_YEAR,
    maxYear: MAX_CALENDAR_YEAR,
  });
}

export function getSolarDaySnapshot(day, month, year, hour = 9) {
  const raw = LunarEngine.getFullDayInfo(day, month, year, hour);
  return {
    ...raw,
    ageHarmony: normalizeAgeHarmony(raw?.ageHarmony),
  };
}

export function buildDailyFengShuiDetail(dayInfo) {
  const thanhLongStart = (((dayInfo?.dayChiIdx ?? 0) % 6) * 2 + 8) % 12;
  const hours12 = Array.isArray(dayInfo?.hours12) ? dayInfo.hours12 : [];

  const enrichHour = (h) => {
    const starIdx = (h.index - thanhLongStart + 12) % 12;
    const starObj = HOUR_STARS_12[starIdx] || HOUR_STARS_12[0];
    const rel = HOUR_BRANCH_RELATIONS[h.index] || HOUR_BRANCH_RELATIONS[0];
    const daoLabel = h.isGood ? "Hoàng Đạo" : "Hắc Đạo";
    const shortTime = String(h.shortRange || "").replace(/-/g, "–");
    const adviceLine = h.isGood
      ? `Cát chung theo ngày (${starObj.note}) Riêng tuổi ${rel.clash} (Lục Xung) nên thận trọng việc đại sự.`
      : `Hung chung theo ngày (${starObj.note}) Tuổi hợp (${rel.good}) vẫn có thể xử lý việc thường ngày nhẹ nhàng.`;

    return {
      key: `${h.key}-${h.index}`,
      index: h.index,
      isGood: Boolean(h.isGood),
      canchi: h.canchi,
      range: h.range,
      shortTime,
      napAm: h.napAm,
      lucDieuName: h.lucDieuName,
      starName: starObj.name,
      daoLabel,
      goodAges: rel.good,
      clashAge: rel.clash,
      adviceLine,
      ariaLabel: `Giờ ${h.canchi} (${h.range}), ${daoLabel} sao ${starObj.name}, hợp tuổi ${rel.good}, xung tuổi ${rel.clash}`,
    };
  };

  const goodHours = hours12.filter((h) => h.isGood).map(enrichHour);
  const badHours = hours12.filter((h) => !h.isGood).map(enrichHour);

  const mansionIdx = ((((dayInfo?.jd ?? 0) + 11) % 28) + 28) % 28;
  const mansion = NHI_THAP_BAT_TU_28[mansionIdx] || NHI_THAP_BAT_TU_28[20];
  const trucName = dayInfo?.trucObj?.name || "Bế";
  const actions = TRUC_ACTIONS_MAP[trucName] || TRUC_ACTIONS_MAP.Bế;

  return {
    goodHours,
    badHours,
    mansion,
    actions,
  };
}

export function buildMonthCalendarCells({
  year,
  month,
  selectedDate,
  todayDate,
  holidaysCatalog = null,
}) {
  const safeYear = Math.min(MAX_CALENDAR_YEAR, Math.max(MIN_CALENDAR_YEAR, Number(year)));
  const safeMonth = Math.min(12, Math.max(1, Number(month)));

  // UTC day-of-week: CN = 0, T2 = 1..T7 = 6 -> quy đổi Thứ 2 (0) -> CN (6)
  const firstDayUtcDow = new Date(Date.UTC(safeYear, safeMonth - 1, 1)).getUTCDay();
  const leadingMutedCount = (firstDayUtcDow + 6) % 7;
  const daysInCurrentMonth = getUtcMonthDayCount(safeYear, safeMonth);

  const prevMonth = safeMonth === 1 ? 12 : safeMonth - 1;
  const prevYear = safeMonth === 1 ? safeYear - 1 : safeYear;
  const daysInPrevMonth = getUtcMonthDayCount(prevYear, prevMonth);

  const nextMonth = safeMonth === 12 ? 1 : safeMonth + 1;
  const nextYear = safeMonth === 12 ? safeYear + 1 : safeYear;

  const cells = [];

  for (let i = 0; i < 42; i += 1) {
    let cellDay;
    let cellMonth;
    let cellYear;
    let isMuted = false;

    if (i < leadingMutedCount) {
      cellDay = daysInPrevMonth - leadingMutedCount + 1 + i;
      cellMonth = prevMonth;
      cellYear = prevYear;
      isMuted = true;
    } else if (i < leadingMutedCount + daysInCurrentMonth) {
      cellDay = i - leadingMutedCount + 1;
      cellMonth = safeMonth;
      cellYear = safeYear;
    } else {
      cellDay = i - (leadingMutedCount + daysInCurrentMonth) + 1;
      cellMonth = nextMonth;
      cellYear = nextYear;
      isMuted = true;
    }

    const isoDate = formatIsoDate(cellYear, cellMonth, cellDay);
    const dayInfo = LunarEngine.getFullDayInfo(cellDay, cellMonth, cellYear, 9);
    const holidayDisplay = resolveCellHolidayDisplay(
      cellDay,
      cellMonth,
      cellYear,
      dayInfo,
      LunarEngine.getFullDayInfo,
      holidaysCatalog
    );

    const isToday =
      Boolean(todayDate) &&
      cellDay === todayDate.day &&
      cellMonth === todayDate.month &&
      cellYear === todayDate.year;

    const isActive =
      !isMuted &&
      Boolean(selectedDate) &&
      cellDay === selectedDate.day &&
      cellMonth === selectedDate.month &&
      cellYear === selectedDate.year;

    const statusTokens = [];
    if (dayInfo.fortuneStatus) statusTokens.push(dayInfo.fortuneStatus);
    if (holidayDisplay.isHoliday) statusTokens.push("holiday");
    if (isToday) statusTokens.push("today");

    const colIdx = i % 7;
    const rowIdx = Math.floor(i / 7);
    const tipAlignMod = colIdx <= 1 ? "left" : colIdx >= 5 ? "right" : "";
    const tipBottom = rowIdx === 0;

    const labelParts = [
      `Ngày ${pad2(cellDay)}/${pad2(cellMonth)}/${cellYear}`,
      `Âm lịch ${dayInfo.lunarDay}/${dayInfo.lunarMonth} (${dayInfo.dayCanChi})`,
    ];
    if (holidayDisplay.fullNames.length > 0) {
      labelParts.push(holidayDisplay.fullNames.join(", "));
    }
    const ariaLabel = labelParts.join(" — ");

    cells.push({
      key: `${isoDate}-${i}`,
      index: i,
      day: cellDay,
      month: cellMonth,
      year: cellYear,
      isoDate,
      isMuted,
      isToday,
      isActive,
      colIdx,
      rowIdx,
      tipAlignMod,
      tipBottom,
      statusTokens,
      statusAttr: statusTokens.join(" "),
      ariaLabel,
      dayInfo,
      holidayDisplay,
    });
  }

  return cells;
}
