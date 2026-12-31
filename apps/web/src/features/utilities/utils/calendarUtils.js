import { LunarEngine } from "@/services/enginesClient.js";
import { SOLAR_TERMS_24 } from "@/features/calendar/data/calendarSharedData.js";
import {
  formatViLongDate,
  formatViShortDate,
  getElementKey,
  getFortuneBadgeLabel,
  getYearCanChi,
  pad,
  toIsoDate,
  toSlug,
} from "./utilCore.js";

export const MIN_YEAR = 1900;
export const MAX_YEAR = 2100;
export const SHORT_WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

export const SEASON_FILTER_OPTIONS = [
  { value: "all", label: "Tất cả 24 Tiết khí" },
  { value: "spring", label: "Mùa Xuân • Hành Mộc (6)" },
  { value: "summer", label: "Mùa Hạ • Hành Hỏa (6)" },
  { value: "autumn", label: "Mùa Thu • Hành Kim (6)" },
  { value: "winter", label: "Mùa Đông • Hành Thủy (6)" },
];

export const SOLAR_CULTURAL_EVENTS = [
  { d: 14, m: 2, name: "Lễ Tình nhân (Valentine)", tag: "Sự kiện" },
  { d: 8, m: 3, name: "Quốc tế Phụ nữ (08/03)", tag: "Sự kiện" },
  { d: 1, m: 6, name: "Quốc tế Thiếu nhi (01/06)", tag: "Sự kiện" },
  { d: 20, m: 10, name: "Ngày Phụ nữ Việt Nam", tag: "Sự kiện" },
  { d: 20, m: 11, name: "Ngày Nhà giáo Việt Nam", tag: "Sự kiện" },
  { d: 22, m: 12, name: "Ngày thành lập QĐND VN", tag: "Sự kiện" },
  { d: 24, m: 12, name: "Lễ Giáng sinh (Noel)", tag: "Sự kiện" },
];

export const LUNAR_CULTURAL_EVENTS = [
  { d: 15, m: 1, name: "Rằm Tháng Giêng (Nguyên Tiêu)", tag: "Âm lịch" },
  { d: 3, m: 3, name: "Tết Hàn Thực (03/03 ÂL)", tag: "Cổ truyền" },
  { d: 15, m: 4, name: "Lễ Phật Đản (15/04 ÂL)", tag: "Cổ truyền" },
  { d: 5, m: 5, name: "Tết Đoan Ngọ (05/05 ÂL)", tag: "Cổ truyền" },
  { d: 15, m: 7, name: "Lễ Vu Lan (15/07 ÂL)", tag: "Cổ truyền" },
  { d: 15, m: 8, name: "Tết Trung Thu (15/08 ÂL)", tag: "Cổ truyền" },
  { d: 23, m: 12, name: "Ông Công Ông Táo (23/12 ÂL)", tag: "Cổ truyền" },
];

export const ADD_SUB_PRESETS = [
  { label: "1 tuần", y: 0, m: 0, w: 1, d: 0 },
  { label: "15 ngày", y: 0, m: 0, w: 0, d: 15 },
  { label: "30 ngày (NET 30)", y: 0, m: 0, w: 0, d: 30 },
  { label: "45 ngày (Báo nghỉ)", y: 0, m: 0, w: 0, d: 45 },
  { label: "49 ngày (Chung thất)", y: 0, m: 0, w: 0, d: 49 },
  { label: "60 ngày (Thử việc)", y: 0, m: 0, w: 0, d: 60 },
  { label: "100 ngày (Bách nhật)", y: 0, m: 0, w: 0, d: 100 },
  { label: "1 năm (Thôi nôi / Kỷ niệm)", y: 1, m: 0, w: 0, d: 0 },
];

/**
 * Lấy danh sách 24 Tiết khí với ngày khởi/kết thúc tính chuẩn kinh độ Mặt Trời UTC+7 cho năm `year`.
 */
export function getTermsForYear(year) {
  const safeYear = Math.min(MAX_YEAR, Math.max(MIN_YEAR, Number(year) || 2026));
  const exactMap =
    typeof LunarEngine?.getSolarTermDatesForYear === "function"
      ? LunarEngine.getSolarTermDatesForYear(safeYear)
      : null;

  return SOLAR_TERMS_24.map((term) => {
    const exact = exactMap?.[term.name];
    const slug = toSlug(term.name);
    if (exact) {
      return {
        ...term,
        slug,
        d1: exact.d1,
        m1: exact.m1,
        y1: exact.y1,
        d2: exact.d2,
        m2: exact.m2,
        y2: exact.y2,
        start: exact.startStr,
        end: exact.endStr,
      };
    }
    const endYear = term.m2 < term.m1 ? safeYear + 1 : safeYear;
    return {
      ...term,
      slug,
      y1: safeYear,
      y2: endYear,
      start: `${pad(term.d1)}/${pad(term.m1)}/${safeYear}`,
      end: `${pad(term.d2)}/${pad(term.m2)}/${endYear}`,
    };
  });
}

export function getTermRangeForDate(day, month, year) {
  const terms = getTermsForYear(year);
  const targetMs = new Date(year, month - 1, day).getTime();

  for (const term of terms) {
    const startMs = new Date(term.y1 || year, term.m1 - 1, term.d1).getTime();
    const endMs = new Date(term.y2 || year, term.m2 - 1, term.d2).getTime();
    if (targetMs >= startMs && targetMs <= endMs) {
      return term;
    }
  }

  // Fallback bằng tên Tiết khí chuẩn thiên văn từ LunarEngine
  const exactInfo = LunarEngine?.getSolarTermInfo?.(day, month, year);
  if (exactInfo?.name) {
    const matched = terms.find((t) => t.name === exactInfo.name);
    if (matched) return matched;
  }
  return terms[0] || null;
}

export function buildSolarTermCountdownNote(viewingYear, termsList, anchorParts) {
  const currentYear = anchorParts.year;
  const todayStart = new Date(currentYear, anchorParts.month - 1, anchorParts.day);
  const yearCC = getYearCanChi(viewingYear);

  if (viewingYear !== currentYear) {
    return yearCC
      ? `Năm ${viewingYear} (${yearCC}) • Ngày khởi tiết tính chuẩn thiên văn UTC+7 — bấm từng thẻ để mở luận giải dưỡng sinh`
      : "Rê chuột vào từng thẻ xem nhanh hoặc bấm để mở luận giải dưỡng sinh & hành sự";
  }

  const activeRange = getTermRangeForDate(anchorParts.day, anchorParts.month, currentYear);
  const nextYearTerms = getTermsForYear(currentYear + 1);
  const candidates = [];

  termsList.forEach((t) => {
    const startObj = new Date(t.y1 || currentYear, t.m1 - 1, t.d1);
    if (startObj > todayStart) {
      candidates.push({
        term: t,
        startObj,
        diffDays: Math.round((startObj - todayStart) / 86400000),
      });
    }
  });
  nextYearTerms.forEach((t) => {
    const startObj = new Date(t.y1 || currentYear + 1, t.m1 - 1, t.d1);
    if (startObj > todayStart) {
      candidates.push({
        term: t,
        startObj,
        diffDays: Math.round((startObj - todayStart) / 86400000),
      });
    }
  });

  candidates.sort((a, b) => a.diffDays - b.diffDays);
  const upcoming = candidates[0];

  if (activeRange && upcoming) {
    return `Đang trong Tiết ${activeRange.name} (${activeRange.start} – ${activeRange.end}) • Còn ${upcoming.diffDays} ngày tới Tiết ${upcoming.term.name} (${formatViShortDate(upcoming.startObj)})`;
  }

  return "Rê chuột vào từng thẻ xem nhanh hoặc bấm để mở luận giải dưỡng sinh & hành sự";
}

/**
 * Mục 2: Quy đổi ngày Dương ↔ Âm + sinh trọn bộ 6 thẻ Bento & 6 Modal chi tiết
 */
export function convertInlineDate({ day, month, year, mode = "solar2lunar", isLeap = false }) {
  const rawDay = Number(day);
  const rawMonth = Number(month);
  const rawYear = Number(year);
  let sDay = Number.isFinite(rawDay) ? Math.trunc(rawDay) : 1;
  let sMonth = Number.isFinite(rawMonth) ? Math.min(12, Math.max(1, Math.trunc(rawMonth))) : 1;
  let sYear = Number.isFinite(rawYear) ? Math.trunc(rawYear) : 2026;
  let warningMsg = "";

  if (sYear < MIN_YEAR || sYear > MAX_YEAR) {
    const clampedYear = Math.min(MAX_YEAR, Math.max(MIN_YEAR, sYear));
    warningMsg = `Năm ${sYear} nằm ngoài phạm vi hỗ trợ (${MIN_YEAR}–${MAX_YEAR}) — đã tự động điều chỉnh về năm ${clampedYear}.`;
    sYear = clampedYear;
  }

  if (mode === "solar2lunar") {
    const maxSolarDays = new Date(Date.UTC(sYear, sMonth, 0)).getUTCDate();
    if (sDay < 1 || sDay > maxSolarDays) {
      const clampedDay = Math.min(maxSolarDays, Math.max(1, sDay));
      const solarWarn = `Tháng ${pad(sMonth)}/${sYear} Dương lịch chỉ có ${maxSolarDays} ngày — đã tự động điều chỉnh về ngày ${pad(clampedDay)}/${pad(sMonth)}/${sYear}.`;
      warningMsg = warningMsg ? `${warningMsg} ${solarWarn}` : solarWarn;
      sDay = clampedDay;
    }
  } else if (mode === "lunar2solar") {
    const safeLunarDay = Math.min(30, Math.max(1, sDay));
    const conv = LunarEngine.convertLunar2Solar(safeLunarDay, sMonth, sYear, isLeap ? 1 : 0);
    const isValid = conv && conv.sDay > 0 && conv.sMonth > 0 && conv.sYear > 0;

    if (isValid) {
      const verify = LunarEngine.getFullDayInfo(conv.sDay, conv.sMonth, conv.sYear, 12);
      if (isLeap && (!verify.lunarLeap || verify.lunarMonth !== sMonth)) {
        warningMsg = `Năm Âm lịch ${sYear} không có tháng ${pad(sMonth)} nhuận — đang hiển thị kết quả tháng ${pad(sMonth)} thường.`;
        const normalConv = LunarEngine.convertLunar2Solar(safeLunarDay, sMonth, sYear, 0);
        if (normalConv && normalConv.sDay > 0) {
          sDay = normalConv.sDay;
          sMonth = normalConv.sMonth;
          sYear = normalConv.sYear;
        }
      } else {
        sDay = conv.sDay;
        sMonth = conv.sMonth;
        sYear = conv.sYear;
      }
    } else if (isLeap) {
      warningMsg = `Năm Âm lịch ${sYear} không có tháng ${pad(sMonth)} nhuận — đang hiển thị kết quả tháng ${pad(sMonth)} thường.`;
      const normalConv = LunarEngine.convertLunar2Solar(safeLunarDay, sMonth, sYear, 0);
      if (normalConv && normalConv.sDay > 0) {
        sDay = normalConv.sDay;
        sMonth = normalConv.sMonth;
        sYear = normalConv.sYear;
      }
    }
  }

  const info = LunarEngine.getFullDayInfo(sDay, sMonth, sYear, 12);
  if (!warningMsg && mode === "lunar2solar" && day === 30 && info.lunarDay !== 30) {
    warningMsg = `Tháng ${pad(month)}/${year} Âm lịch là tháng thiếu (29 ngày) — ngày 30 tự động chuyển sang ngày ${pad(info.lunarDay)}/${pad(info.lunarMonth)} Âm lịch.`;
  }

  const isoDate = `${sYear}-${pad(sMonth)}-${pad(sDay)}`;
  const elemKey = getElementKey(info.elementInfo);
  const lunarLeapTag = info.lunarLeap ? " (Nhuận)" : "";
  const fortuneFull = getFortuneBadgeLabel(info);
  const solarStr = `${pad(sDay)}/${pad(sMonth)}/${sYear}`;
  const lunarStr = `${pad(info.lunarDay)}/${pad(info.lunarMonth)}/${info.lunarYear}${lunarLeapTag}`;

  const cards = [
    {
      key: "solar",
      badge: "Dương Lịch",
      icon: "/assets/icons/calendar.svg",
      filtered: false,
      elementKey: "",
      title: solarStr,
      sub: info.bilingualWeekday,
      desc: `Tiết khí: ${info.solarTerm} • Trực: ${info.trucObj.name} (${info.trucObj.short}).`,
      foot: "Xem chi tiết Dương lịch",
    },
    {
      key: "lunar",
      badge: `Âm Lịch • ${info.isFullMonth ? "Tháng Đủ" : "Tháng Thiếu"}`,
      icon: `/assets/icons/zodiac/${info.yearZodiacFile}.svg`,
      filtered: true,
      elementKey: "",
      title: lunarStr,
      sub: `Năm ${info.yearCanChi} (${info.yearNapAm})`,
      desc: `Tháng ${info.monthCanChi} • Ngày ${info.dayCanChi} • Giờ đầu ngày: ${info.ratHourCanChi}.`,
      foot: "Xem giải nghĩa Âm lịch",
    },
    {
      key: "canchi",
      badge: fortuneFull,
      icon: `/assets/icons/zodiac/${info.zodiacFile}.svg`,
      filtered: true,
      elementKey: "",
      title: `Ngày ${info.dayCanChi}`,
      sub: `Tuổi hợp: ${info.ageHarmony.good}`,
      desc: `Tuổi xung cần lưu ý: ${info.ageHarmony.bad}. ${info.trucObj.desc}`,
      foot: "Xem xung hợp 12 Con Giáp",
    },
    {
      key: "napam",
      badge: info.elementInfo.label,
      icon: `/assets/icons/${info.elementInfo.icon}`,
      filtered: false,
      elementKey: elemKey,
      title: info.dayNapAm,
      sub: `Nạp âm tháng: ${info.monthNapAm}`,
      desc: `Năng lượng Ngũ Hành chủ đạo của ngày ${info.dayCanChi} thuộc ${info.elementInfo.label}.`,
      foot: "Xem chi tiết Nạp Âm",
    },
    {
      key: "direction",
      badge: "Hướng Xuất Hành",
      icon: "/assets/icons/fengshui/tai-than.svg",
      filtered: true,
      elementKey: "",
      title: `Tài Thần: ${info.directions.tai}`,
      sub: `Hỷ Thần: ${info.directions.hy}`,
      desc: "Xuất hành theo hướng Tài Thần hoặc Hỷ Thần giúp công việc, giao thương và nhân duyên hanh thông.",
      foot: "Xem hướng tốt trong ngày",
    },
    {
      key: "hours",
      badge: "6 Giờ Hoàng Đạo",
      icon: "/assets/icons/fengshui/hoang-dao.svg",
      filtered: true,
      elementKey: "",
      title: "Khung Giờ Tốt",
      sub: "Chọn giờ lành khởi sự",
      desc: info.goodHoursStr,
      foot: "Xem bảng 12 canh giờ",
    },
  ];

  const modalMap = {
    solar: {
      category: "Đổi Ngày • Dương Lịch",
      title: `Dương lịch ${solarStr} (${info.bilingualWeekday})`,
      visual: {
        iconSrc: "/assets/icons/calendar.svg",
        label: solarStr,
        isZodiacFiltered: true,
      },
      pills: [info.bilingualWeekday, `Tiết ${info.solarTerm}`, `Trực ${info.trucObj.name}`],
      box1Title: "Thông tin lịch Dương & Tiết khí",
      desc: `Ngày ${solarStr} Dương lịch tương ứng ngày ${lunarStr} Âm lịch, nằm trong tiết khí ${info.solarTerm}. Trực ${info.trucObj.name} (${info.trucObj.short}): ${info.trucObj.desc}`,
      box2Title: "Gợi ý hành sự trong ngày",
      advice: `6 Giờ Hoàng Đạo thuận lợi: ${info.goodHoursStr}.`,
      actionTo: `/lich-ngay/${isoDate}`,
      actionLabel: `Mở tờ lịch ngày ${solarStr}`,
    },
    lunar: {
      category: "Đổi Ngày • Âm Lịch & Tứ Trụ",
      title: `Âm lịch ${lunarStr} • Năm ${info.yearCanChi}`,
      visual: {
        iconSrc: `/assets/icons/zodiac/${info.yearZodiacFile}.svg`,
        label: `Năm ${info.yearCanChi}`,
        isZodiacFiltered: true,
      },
      pills: [
        info.isFullMonth ? "Tháng Đủ (30 ngày)" : "Tháng Thiếu (29 ngày)",
        `Năm ${info.yearCanChi}`,
        info.yearNapAm,
      ],
      box1Title: "Hệ thống Can Chi theo ngày quy đổi",
      desc: `Năm ${info.yearCanChi} (${info.yearNapAm}) • Tháng ${info.monthCanChi} (${info.monthNapAm}) • Ngày ${info.dayCanChi} (${info.dayNapAm}) • Giờ đầu ngày: ${info.ratHourCanChi}.`,
      box2Title: "Ứng dụng tra cứu âm lịch",
      advice: `Bạn có thể mở thẳng trang Lịch Ngày để xem đủ Sao Nhị Thập Bát Tú, Lục Diệu và 12 canh giờ của ngày ${lunarStr} Âm lịch.`,
      actionTo: `/lich-ngay/${isoDate}`,
      actionLabel: "Xem chi tiết Lịch Ngày",
    },
    canchi: {
      category: "Can Chi & Xung Hợp 12 Con Giáp",
      title: `Ngày ${info.dayCanChi} (${fortuneFull})`,
      visual: {
        iconSrc: `/assets/icons/zodiac/${info.zodiacFile}.svg`,
        label: `Ngày ${info.dayCanChi}`,
        isZodiacFiltered: true,
      },
      pills: [
        fortuneFull,
        `Trực ${info.trucObj.name}`,
        `Hợp: ${info.ageHarmony.good}`,
        `Xung: ${info.ageHarmony.bad}`,
      ],
      box1Title: "Tuổi Hợp & Tuổi Xung trong ngày",
      desc: `Ngày ${info.dayCanChi} trực sao ${fortuneFull}, hòa hợp với các tuổi ${info.ageHarmony.good}. Những người thuộc tuổi ${info.ageHarmony.bad} nên cân nhắc kỹ trước khi khởi sự việc trọng đại.`,
      box2Title: "Luận giải Trực trong ngày",
      advice: `Trực ${info.trucObj.name} (${info.trucObj.short}): ${info.trucObj.desc}`,
      actionTo: "/bat-tu",
      actionLabel: "Đối chiếu thêm trên Bàn Bát Tự",
    },
    napam: {
      category: "Ngũ Hành Nạp Âm Ngày",
      title: `${info.dayNapAm} • ${info.elementInfo.label}`,
      visual: {
        iconSrc: `/assets/icons/${info.elementInfo.icon}`,
        label: info.elementInfo.label,
        isZodiacFiltered: false,
        isElementIcon: true,
        elementKey: elemKey,
      },
      pills: [info.elementInfo.label, `Ngày ${info.dayCanChi}`, `Tháng ${info.monthNapAm}`],
      box1Title: "Bản chất Nạp Âm của ngày",
      desc: `Ngày ${info.dayCanChi} mang nạp âm ${info.dayNapAm} (${info.elementInfo.label}), phối cùng tháng ${info.monthCanChi} (${info.monthNapAm}) và năm ${info.yearCanChi} (${info.yearNapAm}).`,
      box2Title: "Gợi ý tra cứu Ngũ Hành",
      advice:
        "Bạn có thể mở Từ điển Cổ học để tra chi tiết tương sinh, tương khắc, màu sắc và phương vị cát lợi của nạp âm này.",
      actionTo: `/tien-ich?tab=fengshui&napam=${encodeURIComponent(toSlug(info.dayNapAm))}`,
      actionLabel: "Tra Nạp Âm trong Từ điển",
    },
    direction: {
      category: "Hướng Xuất Hành Cát Lợi",
      title: `Tài Thần: ${info.directions.tai} • Hỷ Thần: ${info.directions.hy}`,
      visual: {
        iconSrc: "/assets/icons/fengshui/tai-than.svg",
        label: `Tài Thần: ${info.directions.tai}`,
        isZodiacFiltered: true,
      },
      pills: [`Tài Thần: ${info.directions.tai}`, `Hỷ Thần: ${info.directions.hy}`, `Ngày ${info.dayCanChi}`],
      box1Title: "Ý nghĩa 2 phương vị cát thần",
      desc: `Hướng Tài Thần (${info.directions.tai}) chủ về cầu tài lộc, giao dịch, ký kết và công việc. Hướng Hỷ Thần (${info.directions.hy}) chủ về hỷ sự, gặp gỡ đối tác, nhân duyên và tin vui.`,
      box2Title: "Cách kết hợp giờ đẹp xuất hành",
      advice: `Nên xuất hành theo hướng tốt kết hợp trong 6 khung giờ Hoàng Đạo: ${info.goodHoursStr}.`,
      actionTo: `/lich-ngay/${isoDate}`,
      actionLabel: "Xem hướng xuất hành đầy đủ",
    },
    hours: {
      category: "12 Canh Giờ • Giờ Hoàng Đạo",
      title: `6 Khung Giờ Tốt Ngày ${solarStr}`,
      visual: {
        iconSrc: "/assets/icons/fengshui/hoang-dao.svg",
        label: "Giờ Hoàng Đạo",
        isZodiacFiltered: true,
      },
      pills: [`Ngày ${info.dayCanChi}`, `Giờ đầu ngày: ${info.ratHourCanChi}`],
      box1Title: "Danh sách 6 giờ Hoàng Đạo trong ngày",
      desc: info.goodHoursStr,
      box2Title: "Khuyên dùng theo canh giờ",
      advice:
        "Ưu tiên bố trí các đầu việc quan trọng như khai trương, ký kết, xuất hành hoặc gặp gỡ trong các khung giờ Hoàng Đạo kể trên.",
      actionTo: "/dong-ho",
      actionLabel: "Mở Đồng Hồ 12 Canh Giờ",
    },
  };

  return {
    info,
    sDay,
    sMonth,
    sYear,
    isoDate,
    elemKey,
    lunarLeapTag,
    fortuneFull,
    warningMsg,
    cards,
    modalMap,
  };
}

// ==================== MỤC 7: TÍNH THỜI GIAN & NGÀY CÔNG VĂN PHÒNG ====================
export function isOffDay(dateObj, workweek, excludeHolidays) {
  const dow = dateObj.getDay();
  if (dow === 0) return { off: true, reason: "Chủ Nhật" };
  if (dow === 6 && workweek === "mon-fri") return { off: true, reason: "Thứ Bảy" };
  if (excludeHolidays && LunarEngine?.getVietnamPublicHolidays) {
    const holidays = LunarEngine.getVietnamPublicHolidays(dateObj.getFullYear());
    const holName = holidays.get(toIsoDate(dateObj));
    if (holName) return { off: true, reason: holName };
  }
  return { off: false, reason: "" };
}

export function calcCalendarBreakdown(startDate, endDate) {
  let a = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  let b = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  let direction = 0;

  if (b > a) {
    direction = 1;
  } else if (b < a) {
    direction = -1;
    [a, b] = [b, a];
  }

  let years = b.getFullYear() - a.getFullYear();
  let months = b.getMonth() - a.getMonth();
  if (b.getDate() < a.getDate()) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const anchorYear = a.getFullYear() + years;
  const anchorMonth = a.getMonth() + months;
  const anchorMaxDay = new Date(anchorYear, anchorMonth + 1, 0).getDate();
  const anchorDate = new Date(anchorYear, anchorMonth, Math.min(a.getDate(), anchorMaxDay));
  const days = Math.max(0, Math.round((b - anchorDate) / 86400000));

  return { years, months, days, direction };
}

export function addCalendarOffset(baseDate, dir, yOff, mOff, wOff, dOff) {
  const totalMonths = baseDate.getFullYear() * 12 + baseDate.getMonth() + dir * (yOff * 12 + mOff);
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDayInMonth = new Date(targetYear, targetMonth + 1, 0).getDate();
  const clampedDay = Math.min(baseDate.getDate(), maxDayInMonth);
  return new Date(targetYear, targetMonth, clampedDay + dir * (wOff * 7 + dOff));
}

export function addWorkdaysOffset(baseDate, dir, workdaysCount, workweek) {
  const current = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  let remaining = Math.max(0, Number(workdaysCount) || 0);
  let skippedWeekends = 0;
  let skippedHolidays = 0;
  let guard = 0;

  while (remaining > 0 && guard < 40000) {
    guard += 1;
    current.setDate(current.getDate() + dir);
    const dow = current.getDay();
    const isWknd = dow === 0 || (dow === 6 && workweek === "mon-fri");
    if (isWknd) {
      skippedWeekends += 1;
      continue;
    }
    const holidays = LunarEngine?.getVietnamPublicHolidays?.(current.getFullYear());
    if (holidays && holidays.has(toIsoDate(current))) {
      skippedHolidays += 1;
      continue;
    }
    remaining -= 1;
  }

  return { target: current, skippedWeekends, skippedHolidays };
}

export function findNearestWorkingDay(dateObj, dir, workweek) {
  const step = dir < 0 ? -1 : 1;
  const cursor = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
  for (let i = 0; i < 30; i += 1) {
    cursor.setDate(cursor.getDate() + step);
    if (!isOffDay(cursor, workweek, true).off) return cursor;
  }
  return cursor;
}

export function collectImportantMilestones(startDate, endDate, publicHolidayList) {
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();
  const byIso = new Map();

  publicHolidayList.forEach((h) => {
    byIso.set(h.iso, {
      iso: h.iso,
      time: h.time,
      dateStr: h.dateStr,
      weekday: h.weekday,
      fullDateStr: h.fullDateStr,
      name: h.name,
      kind: "holiday",
      tag: "Nghỉ lễ",
    });
  });

  const yMin = startDate.getFullYear();
  const yMax = Math.min(endDate.getFullYear(), yMin + 10);

  const pushIfInRange = (dt, name, kind, tag) => {
    const ms = dt.getTime();
    if (ms < startMs || ms > endMs) return;
    const iso = toIsoDate(dt);
    if (byIso.has(iso)) return;
    byIso.set(iso, {
      iso,
      time: ms,
      dateStr: `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}`,
      weekday: SHORT_WEEKDAYS[dt.getDay()],
      fullDateStr: formatViShortDate(dt),
      name,
      kind,
      tag,
    });
  };

  for (let y = yMin; y <= yMax; y += 1) {
    SOLAR_CULTURAL_EVENTS.forEach((ev) => {
      pushIfInRange(new Date(y, ev.m - 1, ev.d), ev.name, "cultural", ev.tag);
    });

    if (LunarEngine?.convertLunar2Solar) {
      LUNAR_CULTURAL_EVENTS.forEach((ev) => {
        const s = LunarEngine.convertLunar2Solar(ev.d, ev.m, y, 0);
        if (s && s.sDay) {
          pushIfInRange(new Date(s.sYear, s.sMonth - 1, s.sDay), ev.name, "lunar", ev.tag);
        }
      });
    }
  }

  const spanDays = Math.round((endMs - startMs) / 86400000);
  if (spanDays >= 0 && spanDays <= 70 && byIso.size < 4 && LunarEngine?.convertSolar2Lunar) {
    const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    for (let i = 0; i <= spanDays; i += 1) {
      const l = LunarEngine.convertSolar2Lunar(
        cursor.getDate(),
        cursor.getMonth() + 1,
        cursor.getFullYear()
      );
      if (l.lunarDay === 1) {
        pushIfInRange(
          new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()),
          `Mùng 1 Tháng ${pad(l.lunarMonth)} Âm lịch`,
          "lunar",
          "Mùng 1"
        );
      } else if (l.lunarDay === 15) {
        pushIfInRange(
          new Date(cursor.getFullYear(), cursor.getMonth(), cursor.getDate()),
          `Ngày Rằm Tháng ${pad(l.lunarMonth)} Âm lịch`,
          "lunar",
          "Ngày Rằm"
        );
      }
      cursor.setDate(cursor.getDate() + 1);
    }
  }

  return Array.from(byIso.values()).sort((a, b) => a.time - b.time);
}

export function analyzeOfficePeriod(startDate, endDate, includeEnd, workweek, excludeHolidays) {
  let a = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  let b = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  if (b < a) [a, b] = [b, a];

  const endLimit = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  if (!includeEnd) {
    endLimit.setDate(endLimit.getDate() - 1);
  }

  let workdays = 0;
  let saturdays = 0;
  let sundays = 0;
  let holidaysOffOnWorkday = 0;
  const holidaysHit = [];

  if (endLimit >= a) {
    const totalSpan = Math.round((endLimit - a) / 86400000) + 1;
    const cappedSpan = Math.min(totalSpan, 40000);
    const cursor = new Date(a.getFullYear(), a.getMonth(), a.getDate());

    for (let i = 0; i < cappedSpan; i += 1) {
      const dow = cursor.getDay();
      const isSat = dow === 6;
      const isSun = dow === 0;
      const isWeekendOff = isSun || (isSat && workweek === "mon-fri");

      if (isSat) saturdays += 1;
      if (isSun) sundays += 1;

      const iso = toIsoDate(cursor);
      const holMap = LunarEngine?.getVietnamPublicHolidays?.(cursor.getFullYear());
      const holName = holMap?.get(iso) || "";
      if (holName) {
        holidaysHit.push({
          iso,
          time: cursor.getTime(),
          dateStr: `${pad(cursor.getDate())}/${pad(cursor.getMonth() + 1)}`,
          weekday: SHORT_WEEKDAYS[dow],
          fullDateStr: formatViShortDate(cursor),
          name: holName,
          onWeekend: isWeekendOff,
        });
      }

      if (!isWeekendOff) {
        if (excludeHolidays && holName) holidaysOffOnWorkday += 1;
        else workdays += 1;
      }

      cursor.setDate(cursor.getDate() + 1);
    }
  }

  const weekendOffCount = workweek === "mon-fri" ? saturdays + sundays : sundays;
  const milestones = endLimit >= a ? collectImportantMilestones(a, endLimit, holidaysHit) : [];
  return {
    workdays,
    workHours: workdays * 8,
    saturdays,
    sundays,
    weekendOffCount,
    holidaysOffOnWorkday,
    holidaysHit,
    milestones,
  };
}

export function resolveQuickDate(kind, anchorParts) {
  const y = anchorParts.year;
  const m = anchorParts.month;
  const d = anchorParts.day;

  if (kind === "today") return { day: d, month: m, year: y };
  if (kind === "month-start") return { day: 1, month: m, year: y };
  if (kind === "month-end") return { day: new Date(y, m, 0).getDate(), month: m, year: y };
  if (kind === "year-start") return { day: 1, month: 1, year: y };
  if (kind === "year-end") return { day: 31, month: 12, year: y };
  if (kind === "quarter-end") {
    const qEndMonth = Math.ceil(m / 3) * 3;
    return { day: new Date(y, qEndMonth, 0).getDate(), month: qEndMonth, year: y };
  }
  if (kind === "next-tet") {
    const refDate = new Date(y, m - 1, d);
    const tet = LunarEngine?.getNextTetDate?.(refDate);
    return tet ? { day: tet.day, month: tet.month, year: tet.year } : { day: 6, month: 2, year: 2027 };
  }
  return { day: d, month: m, year: y };
}

export function computeDateDiffReport({
  start,
  end,
  includeEnd = false,
  workweek = "mon-fri",
  excludeHolidays = true,
}) {
  const d1 = new Date(start.year, start.month - 1, start.day);
  const d2 = new Date(end.year, end.month - 1, end.day);
  const rawDays = Math.round(Math.abs(d2 - d1) / 86400000);
  const totalDays = includeEnd ? rawDays + 1 : rawDays;
  const totalHours = totalDays * 24;
  const totalMins = totalHours * 60;
  const weeks = Math.floor(totalDays / 7);

  const d2Eff = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate());
  if (includeEnd) {
    if (d2Eff >= d1) d2Eff.setDate(d2Eff.getDate() + 1);
    else d2Eff.setDate(d2Eff.getDate() - 1);
  }
  const bd = calcCalendarBreakdown(d1, d2Eff);
  const exactTotalMonths = bd.years * 12 + bd.months;

  const parts = [];
  if (bd.years > 0) parts.push(`${bd.years} năm`);
  if (bd.months > 0) parts.push(`${bd.months} tháng`);
  if (bd.days > 0 || !parts.length) parts.push(`${bd.days} ngày`);

  const baseDir = d2 > d1 ? 1 : d2 < d1 ? -1 : 0;
  const dirTag =
    baseDir > 0
      ? includeEnd
        ? "Khoảng tới • Đã tính 2 đầu"
        : "Mốc kết thúc sau mốc đầu"
      : baseDir < 0
        ? includeEnd
          ? "Khoảng lùi • Đã tính 2 đầu"
          : "Mốc kết thúc trước mốc đầu"
        : includeEnd
          ? "Trùng mốc (tính 1 ngày)"
          : "Hai mốc trùng nhau";

  const office = analyzeOfficePeriod(d1, d2, includeEnd, workweek, excludeHolidays);
  const workPct = totalDays > 0 ? Math.min(100, Math.round((office.workdays / totalDays) * 100)) : 0;
  const wkndPct =
    totalDays > 0 ? Math.min(100, Math.round((office.weekendOffCount / totalDays) * 100)) : 0;
  const holPct = totalDays > 0 ? Math.max(0, 100 - workPct - wkndPct) : 0;

  const l1 = LunarEngine.getFullDayInfo(start.day, start.month, start.year, 12);
  const l2 = LunarEngine.getFullDayInfo(end.day, end.month, end.year, 12);
  const startLunarText = `${pad(l1.lunarDay)}/${pad(l1.lunarMonth)}/${l1.lunarYear}${l1.lunarLeap ? " (Nhuận)" : ""} • Ngày ${l1.dayCanChi} (${l1.dayNapAm})`;
  const endLunarText = `${pad(l2.lunarDay)}/${pad(l2.lunarMonth)}/${l2.lunarYear}${l2.lunarLeap ? " (Nhuận)" : ""} • Ngày ${l2.dayCanChi} (${l2.dayNapAm})`;

  const otherCount = Math.max(0, office.milestones.length - office.holidaysHit.length);
  const milestoneSub = office.milestones.length
    ? `Gồm ${office.holidaysHit.length} Lễ Quốc gia & ${otherCount} dịp đáng chú ý (bấm xem tờ lịch):`
    : "Không có ngày lễ hay dịp đặc biệt nào rơi trong khoảng này.";

  const summaryText = [
    `Khoảng thời gian: ${formatViShortDate(d1)} → ${formatViShortDate(d2)}${includeEnd ? " (tính cả 2 đầu)" : ""}`,
    `• Tổng cộng: ${totalDays.toLocaleString("vi-VN")} ngày (${parts.join(" ")})`,
    `• Ngày làm việc (${workweek === "mon-fri" ? "T2–T6" : "T2–T7"}${excludeHolidays ? ", đã trừ Lễ VN" : ""}): ${office.workdays.toLocaleString("vi-VN")} ngày (${office.workHours.toLocaleString("vi-VN")} giờ công)`,
    `• Nghỉ cuối tuần: ${office.weekendOffCount} ngày | Lễ Quốc gia VN: ${office.holidaysHit.length} ngày`,
    `• Âm lịch mốc đầu: ${startLunarText}`,
    `• Âm lịch mốc cuối: ${endLunarText}`,
  ].join("\n");

  return {
    totalDays,
    totalHours,
    totalMins,
    weeks,
    years: bd.years,
    exactTotalMonths,
    breakdownText: parts.join(" "),
    dirTag,
    rangeDatesText: `${formatViShortDate(d1)} → ${formatViShortDate(d2)}`,
    office,
    workPct,
    wkndPct,
    holPct,
    startLunarText,
    endLunarText,
    milestoneSub,
    summaryText,
  };
}

export function computeDateAddSubReport({
  base,
  mode = "add",
  unitMode = "calendar",
  workweek = "mon-fri",
  years = 0,
  months = 0,
  weeks = 0,
  days = 100,
}) {
  const dir = mode === "sub" ? -1 : 1;
  const baseDate = new Date(base.year, base.month - 1, base.day);
  let target = baseDate;
  let workMetaText = "";

  if (unitMode === "workdays") {
    const daysPerWeek = workweek === "mon-sat" ? 6 : 5;
    const totalWorkdays = weeks * daysPerWeek + days;
    const res = addWorkdaysOffset(baseDate, dir, totalWorkdays, workweek);
    target = res.target;
    workMetaText = ` (${totalWorkdays} ngày làm việc • bỏ qua ${res.skippedWeekends} ngày cuối tuần & ${res.skippedHolidays} ngày lễ VN)`;
  } else {
    target = addCalendarOffset(baseDate, dir, years, months, weeks, days);
  }

  const ty = target.getFullYear();
  const tm = target.getMonth() + 1;
  const td = target.getDate();
  const isoDate = `${ty}-${pad(tm)}-${pad(td)}`;
  const fullVi = formatViLongDate(target);

  const modeTag =
    (mode === "sub" ? "Kết quả sau khi trừ thời gian" : "Kết quả sau khi cộng thêm thời gian") +
    workMetaText;

  const offCheck = isOffDay(target, workweek, true);
  let officeAlert = "";
  if (unitMode === "calendar" && offCheck.off) {
    const nearest = findNearestWorkingDay(target, dir, workweek);
    officeAlert = `Lưu ý văn phòng: Ngày đích rơi vào ${offCheck.reason} — ngày làm việc ${dir < 0 ? "liền trước" : "kế tiếp"} là ${formatViLongDate(nearest)}.`;
  }

  const baseInfo = LunarEngine.getFullDayInfo(base.day, base.month, base.year, 12);
  const baseLunarHint = `Âm lịch mốc bắt đầu: ${pad(baseInfo.lunarDay)}/${pad(baseInfo.lunarMonth)}/${baseInfo.lunarYear}${baseInfo.lunarLeap ? " (Nhuận)" : ""} • Ngày ${baseInfo.dayCanChi} (${getFortuneBadgeLabel(baseInfo)})`;

  const targetInfo = LunarEngine.getFullDayInfo(td, tm, ty, 12);
  const resLunarLine = `Nhằm ngày ${pad(targetInfo.lunarDay)}/${pad(targetInfo.lunarMonth)}/${targetInfo.lunarYear}${targetInfo.lunarLeap ? " (Nhuận)" : ""} Âm lịch • Năm ${targetInfo.yearCanChi} • Ngày ${targetInfo.dayCanChi} (${targetInfo.dayNapAm}) • ${getFortuneBadgeLabel(targetInfo)}`;

  const summaryText = [
    `Mốc gốc: ${formatViShortDate(baseDate)}`,
    `Kết quả: ${fullVi} Dương lịch${workMetaText}`,
    resLunarLine,
  ].join("\n");

  return {
    targetDate: target,
    isoDate,
    modeTag,
    solarText: `${fullVi} Dương lịch`,
    lunarText: resLunarLine,
    baseLunarHint,
    officeAlert,
    summaryText,
  };
}
