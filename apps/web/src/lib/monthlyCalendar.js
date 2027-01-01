import { LunarEngine } from "@lichphongthuy/shared-engines";
import { resolveCellHolidayDisplay } from "@/features/home/data/holidaysCatalog.js";
import {
  buildAbsoluteUrl,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
  getVietnamTodayIso,
  parseMonthlyCalendarParams,
  shiftYearMonth,
} from "@/lib/seo.js";

export const WEEKDAY_HEADERS = Object.freeze([
  { key: "mon", short: "T2", full: "Thứ 2", isWeekend: false, isSaturday: false, isSunday: false },
  { key: "tue", short: "T3", full: "Thứ 3", isWeekend: false, isSaturday: false, isSunday: false },
  { key: "wed", short: "T4", full: "Thứ 4", isWeekend: false, isSaturday: false, isSunday: false },
  { key: "thu", short: "T5", full: "Thứ 5", isWeekend: false, isSaturday: false, isSunday: false },
  { key: "fri", short: "T6", full: "Thứ 6", isWeekend: false, isSaturday: false, isSunday: false },
  { key: "sat", short: "T7", full: "Thứ 7", isWeekend: true, isSaturday: true, isSunday: false },
  { key: "sun", short: "CN", full: "Chủ Nhật", isWeekend: true, isSaturday: false, isSunday: true },
]);

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

export function getSolarMonthDayCount(year, month) {
  return new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
}

/**
 * Xây dựng dữ liệu đầy đủ cho trang Lịch Tháng `/lich-thang/[year]/[month]` (SSR 0ms, chuẩn UTC+7).
 */
export function buildMonthlyCalendarData(year, month, options = {}) {
  const parsed = parseMonthlyCalendarParams(
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0")
  );
  if (!parsed) {
    return null;
  }

  const todayIso = options.todayIso || getVietnamTodayIso();
  const { year: sYear, month: sMonth, yearStr, monthStr, canonicalPath } = parsed;
  const daysInMonth = getSolarMonthDayCount(sYear, sMonth);

  // JS getUTCDay(): CN = 0, T2 = 1 .. T7 = 6 -> quy đổi sang lưới Thứ 2 (0) -> Chủ Nhật (6)
  const firstDayUtcDow = new Date(Date.UTC(sYear, sMonth - 1, 1)).getUTCDay();
  const leadingEmptyCount = (firstDayUtcDow + 6) % 7;
  const totalOccupied = leadingEmptyCount + daysInMonth;
  const trailingEmptyCount = (7 - (totalOccupied % 7)) % 7;

  // Tra bảng ngày giao 24 Tiết Khí chính xác trong năm Dương lịch (UTC+7)
  const yearTermTable = LunarEngine.getSolarTermDatesForYear(sYear, 7) || {};
  const solarTermStartByDay = new Map();
  for (const [termName, info] of Object.entries(yearTermTable)) {
    if (info && info.y1 === sYear && info.m1 === sMonth) {
      solarTermStartByDay.set(info.d1, {
        name: termName,
        day: info.d1,
        month: info.m1,
        year: info.y1,
        startStr: info.startStr,
        endStr: info.endStr,
      });
    }
  }

  const days = [];
  const auspiciousDays = [];
  const lunarMilestones = [];
  const solarTermsInMonth = [];
  const lunarMonthLabelsSet = new Set();

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dayStr = pad2(day);
    const iso = `${yearStr}-${monthStr}-${dayStr}`;
    const detailHref = `/lich-ngay/${iso}`;
    const weekdayIndex = (leadingEmptyCount + day - 1) % 7;
    const weekdayMeta = WEEKDAY_HEADERS[weekdayIndex];

    const snap = LunarEngine.getFullDayInfo(day, sMonth, sYear, 9);
    const holidayDisplay = resolveCellHolidayDisplay(
      day,
      sMonth,
      sYear,
      snap,
      LunarEngine.getFullDayInfo,
      options.holidaysCatalog
    );
    const isHoangDao = snap.fortuneStatus === "good";
    const isFirstSolarDay = day === 1;
    const isLunarFirst = snap.lunarDay === 1;
    const isLunarFull = snap.lunarDay === 15;
    const isLunarLeap = Boolean(snap.lunarLeap);
    const showLunarMonthSuffix = isFirstSolarDay || isLunarFirst;

    const lunarBaseLabel = showLunarMonthSuffix
      ? `${snap.lunarDay}/${snap.lunarMonth}`
      : String(snap.lunarDay);
    const lunarDisplayLabel =
      showLunarMonthSuffix && isLunarLeap ? `${lunarBaseLabel} (Nhuận)` : lunarBaseLabel;
    const lunarFullLabel = `${pad2(snap.lunarDay)}/${pad2(snap.lunarMonth)}${
      isLunarLeap ? " (Nhuận)" : ""
    }`;

    lunarMonthLabelsSet.add(
      `Tháng ${snap.lunarMonth}${isLunarLeap ? " Nhuận" : ""} (${snap.yearCanChi})`
    );

    const termStartInfo = solarTermStartByDay.get(day) || null;
    const isToday = iso === todayIso;
    const resolvedBadgeText = holidayDisplay.badgeText || snap.badgeText || "";
    const resolvedIsHoliday = Boolean(holidayDisplay.isHoliday || snap.isHoliday);
    const resolvedHolidayName = holidayDisplay.primaryName || resolvedBadgeText || "";

    const dayRecord = {
      day,
      dayStr,
      month: sMonth,
      monthStr,
      year: sYear,
      yearStr,
      iso,
      solarStr: `${dayStr}/${monthStr}/${yearStr}`,
      solarShortStr: `${dayStr}/${monthStr}`,
      detailHref,
      weekdayIndex,
      weekdayShort: weekdayMeta.short,
      weekdayFull: weekdayMeta.full,
      isWeekend: weekdayMeta.isWeekend,
      isSaturday: weekdayMeta.isSaturday,
      isSunday: weekdayMeta.isSunday,
      isToday,
      lunarDay: snap.lunarDay,
      lunarMonth: snap.lunarMonth,
      lunarYear: snap.lunarYear,
      lunarLeap: isLunarLeap,
      showLunarMonthSuffix,
      lunarBaseLabel,
      lunarDisplayLabel,
      lunarFullLabel,
      yearCanChi: snap.yearCanChi,
      monthCanChi: snap.monthCanChi,
      dayCanChi: snap.dayCanChi,
      dayNapAm: snap.dayNapAm,
      zodiacFile: snap.zodiacFile || "",
      fortuneStatus: snap.fortuneStatus,
      isHoangDao,
      hoangDaoStar: snap.hoangDaoStar,
      fortuneLabel: snap.fortuneLabel,
      trucName: snap.trucObj?.name || "",
      solarTermOngoing: snap.solarTerm,
      solarTermOnDay: termStartInfo ? termStartInfo.name : null,
      badgeText: resolvedBadgeText,
      holidayName: resolvedHolidayName,
      isHoliday: resolvedIsHoliday,
      goodHoursStr: snap.goodHoursStr,
      directions: snap.directions,
    };

    days.push(dayRecord);

    if (isHoangDao) {
      auspiciousDays.push(dayRecord);
    }

    if (isLunarFirst || isLunarFull || (resolvedIsHoliday && resolvedBadgeText)) {
      let milestoneKind = "holiday";
      let milestoneTitle = resolvedHolidayName || resolvedBadgeText || "Ngày lễ";
      if (isLunarFirst) {
        milestoneKind = "mung-1";
        milestoneTitle =
          resolvedHolidayName && resolvedHolidayName !== "Mùng 1"
            ? `Mùng 1 (${resolvedHolidayName})`
            : `Mùng 1 Tháng ${snap.lunarMonth}${isLunarLeap ? " (Nhuận)" : ""}`;
      } else if (isLunarFull) {
        milestoneKind = "ram";
        milestoneTitle =
          resolvedHolidayName && resolvedHolidayName !== "Rằm"
            ? `Ngày Rằm (${resolvedHolidayName})`
            : `Rằm Tháng ${snap.lunarMonth}${isLunarLeap ? " (Nhuận)" : ""}`;
      }

      lunarMilestones.push({
        ...dayRecord,
        milestoneKind,
        milestoneTitle,
      });
    }

    if (termStartInfo) {
      solarTermsInMonth.push({
        ...termStartInfo,
        iso,
        detailHref,
        weekdayFull: weekdayMeta.full,
        lunarFullLabel,
        dayCanChi: snap.dayCanChi,
        trucName: snap.trucObj?.name || "",
      });
    }
  }

  const cells = [
    ...Array.from({ length: leadingEmptyCount }, (_, idx) => ({
      key: `empty-lead-${idx}`,
      isEmpty: true,
    })),
    ...days.map((d) => ({
      ...d,
      key: d.iso,
      isEmpty: false,
    })),
    ...Array.from({ length: trailingEmptyCount }, (_, idx) => ({
      key: `empty-trail-${idx}`,
      isEmpty: true,
    })),
  ];

  const prevMonth = shiftYearMonth(sYear, sMonth, -1);
  const nextMonth = shiftYearMonth(sYear, sMonth, 1);
  const prevYear = sYear > 1900 ? shiftYearMonth(sYear - 1, sMonth, 0) : null;
  const nextYear = sYear < 2100 ? shiftYearMonth(sYear + 1, sMonth, 0) : null;
  const yearMonths = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const mStr = pad2(m);
    return {
      month: m,
      monthStr: mStr,
      shortLabel: `T${mStr}`,
      fullLabel: `Tháng ${mStr}`,
      path: `/lich-thang/${yearStr}/${mStr}`,
      isActive: m === sMonth,
    };
  });

  const lunarSpanText = Array.from(lunarMonthLabelsSet).join(" → ");
  const termNamesText =
    solarTermsInMonth.length > 0
      ? solarTermsInMonth.map((t) => t.name).join(" & ")
      : days[0]?.solarTermOngoing || "";

  return {
    year: sYear,
    month: sMonth,
    yearStr,
    monthStr,
    canonicalPath,
    todayIso,
    isCurrentVnMonth: todayIso.startsWith(`${yearStr}-${monthStr}-`),
    daysInMonth,
    leadingEmptyCount,
    trailingEmptyCount,
    weekCount: cells.length / 7,
    days,
    cells,
    auspiciousDays,
    lunarMilestones,
    solarTermsInMonth,
    lunarSpanText,
    termNamesText,
    navigation: {
      prevMonth,
      nextMonth,
      prevYear,
      nextYear,
      yearMonths,
    },
  };
}

export function buildMonthlyCalendarMetadata(monthData) {
  if (!monthData) {
    return buildPageMetadata({
      title: "Tháng tra cứu không hợp lệ",
      description:
        "Tháng Dương lịch cần tra cứu phải nằm trong khoảng năm 1900–2100 và tháng 01–12.",
      path: "/lich-thang",
      noIndex: true,
    });
  }

  const { monthStr, year, canonicalPath, lunarSpanText, auspiciousDays, termNamesText } = monthData;
  const title = `Lịch Tháng ${monthStr}/${year} Âm Dương — Ngày Hoàng Đạo & Tiết Khí`;
  const description = `Xem Lịch Âm Dương tháng ${monthStr} năm ${year} (${lunarSpanText}) chuẩn GMT+7: trọn bộ ${monthData.daysInMonth} ngày, ${auspiciousDays.length} ngày Hoàng Đạo đẹp, lịch Mùng 1 & Rằm, Tiết ${termNamesText} và Can Chi từng ngày.`;

  return buildPageMetadata({
    title,
    description,
    path: canonicalPath,
    ogType: "website",
    keywords: [
      `lịch tháng ${monthStr}/${year}`,
      `lịch âm tháng ${monthStr} năm ${year}`,
      `lịch vạn niên tháng ${monthStr}/${year}`,
      `ngày tốt tháng ${monthStr}/${year}`,
      `ngày hoàng đạo tháng ${monthStr}/${year}`,
    ],
  });
}

export function buildMonthlyCalendarJsonLd(monthData) {
  const { monthStr, year, canonicalPath, lunarSpanText, auspiciousDays, termNamesText, todayIso } =
    monthData;

  const headline = `Lịch Âm Dương Tháng ${monthStr}/${year} — Lịch Vạn Niên GMT+7`;
  const description = `Bảng tra cứu Lịch Âm Dương tháng ${monthStr}/${year} (${lunarSpanText}) gồm ${monthData.daysInMonth} ngày Dương lịch, ${auspiciousDays.length} ngày Hoàng Đạo và Tiết ${termNamesText}.`;

  return [
    buildWebPageJsonLd({
      type: "CollectionPage",
      name: headline,
      description,
      path: canonicalPath,
      dateModified: todayIso,
      mainEntity: {
        "@type": "ItemList",
        name: `Danh sách ngày trong tháng ${monthStr}/${year}`,
        numberOfItems: monthData.daysInMonth,
        itemListElement: monthData.days.map((d, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: `Ngày ${d.solarStr} (Âm lịch ${d.lunarFullLabel} • ${d.dayCanChi} • ${d.fortuneLabel})`,
          url: buildAbsoluteUrl(d.detailHref),
        })),
      },
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: `Lịch Tháng ${monthStr}/${year}`, path: canonicalPath },
    ]),
  ];
}
