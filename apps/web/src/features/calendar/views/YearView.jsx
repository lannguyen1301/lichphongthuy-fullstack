"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import {
  LunarEngine,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";
import { getHolidaysForDate } from "@/features/home/data/holidaysCatalog.js";
import {
  ELEMENT_CONQUERS,
  ELEMENT_GENERATES,
  ELEMENT_VN,
  LUC_HOP_MAP,
  MAX_YEAR,
  MIN_YEAR,
  SEASONS_4,
  SOLAR_TERMS_24,
  WEEKDAY_SHORT,
  WEEKDAY_VN,
  extractUserProfileMeta,
  getElementFromNapAm,
  getSolarTermMeta,
  getTamTaiYears,
  getYearCanChi,
  isSolarLeapYear,
  normalizeSearchText,
  pad2,
  toIsoDate,
} from "@/features/calendar/data/calendarSharedData.js";

function buildYearModel(year, todayIso) {
  const [todayY, todayM] = todayIso.split("-").map(Number);
  const midYearInfo = LunarEngine.getFullDayInfo(1, 6, year);
  let prevTermName = LunarEngine.getFullDayInfo(31, 12, year - 1).solarTerm;

  const months = [];
  const allDaysFlat = [];
  const allHolidays = [];
  const termsInYear = new Map();

  let goodDayCount = 0;
  let lunarLeapMonthNum = 0;
  let tetIso = "";

  for (let m = 1; m <= 12; m += 1) {
    const daysInMonth = new Date(year, m, 0).getDate();
    const firstWeekdayMon0 = (new Date(year, m - 1, 1).getDay() + 6) % 7;
    const monthDays = [];
    let hasLeapInMonth = false;

    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateObj = new Date(year, m - 1, d);
      const weekday = dateObj.getDay();
      const colMon0 = (weekday + 6) % 7;
      const iso = toIsoDate(year, m, d);
      const info = LunarEngine.getFullDayInfo(d, m, year);

      if (info.lunarLeap) {
        lunarLeapMonthNum = info.lunarMonth;
        hasLeapInMonth = true;
      }
      if (info.lunarMonth === 1 && info.lunarDay === 1 && !info.lunarLeap && !tetIso) {
        tetIso = iso;
      }

      const fortune =
        info.fortuneStatus === "good"
          ? "good"
          : info.fortuneStatus === "bad"
            ? "bad"
            : "normal";
      if (fortune === "good") goodDayCount += 1;

      const isTermStart = info.solarTerm !== prevTermName;
      prevTermName = info.solarTerm;

      if (isTermStart && !termsInYear.has(info.solarTerm)) {
        termsInYear.set(info.solarTerm, {
          name: info.solarTerm,
          iso,
          dateStr: `${pad2(d)}/${pad2(m)}`,
          fullDateStr: `${pad2(d)}/${pad2(m)}/${year}`,
          meta: getSolarTermMeta(info.solarTerm),
        });
      }

      const matchedCatalog = getHolidaysForDate(
        d,
        m,
        year,
        info,
        LunarEngine.getFullDayInfo
      ).filter((item) => item.calendar_type !== "solar_term");

      const dayHolidays = [];
      matchedCatalog.forEach((item) => {
        const title = item.name?.vi || item.short_label;
        if (title && !dayHolidays.some((x) => x.title === title)) {
          dayHolidays.push({
            title,
            calType: item.calendar_type === "lunar" ? "lunar" : "solar",
            isDayOff: Boolean(item.is_day_off),
            isMajor: Boolean(item.is_major || item.is_day_off),
          });
        }
      });

      const isLunarKey = info.lunarDay === 1 || info.lunarDay === 15;
      const isDayOff = dayHolidays.some((h) => h.isDayOff);

      const dayRec = {
        year,
        month: m,
        day: d,
        iso,
        dateObj,
        weekday,
        colMon0,
        isToday: iso === todayIso,
        isSunday: weekday === 0,
        isSaturday: weekday === 6,
        lunarDay: info.lunarDay,
        lunarMonth: info.lunarMonth,
        lunarLeap: info.lunarLeap,
        lunarShort: `${info.lunarDay}/${info.lunarMonth}${info.lunarLeap ? "N" : ""}`,
        dayCanChi: info.dayCanChi,
        dayNapAm: info.dayNapAm,
        trucName: info.trucObj.name,
        solarTerm: info.solarTerm,
        fortune,
        isLunarKey,
        isTermStart,
        holidays: dayHolidays,
        isHoliday: dayHolidays.length > 0,
        isDayOff,
        isLongWeekend: false,
      };

      dayHolidays.forEach((h) => {
        allHolidays.push({
          iso,
          dateObj,
          dateStr: `${pad2(d)}/${pad2(m)}`,
          weekdayShort: WEEKDAY_SHORT[weekday],
          lunarShort: dayRec.lunarShort,
          title: h.title,
          calType: h.calType,
          isDayOff: h.isDayOff,
        });
      });

      monthDays.push(dayRec);
      allDaysFlat.push(dayRec);
    }

    const firstLunarM = monthDays[0].lunarMonth;
    const lastLunarM = monthDays[monthDays.length - 1].lunarMonth;
    const fmtLunarM = (lm) => (lm === 1 ? "Giêng" : lm === 12 ? "Chạp" : String(lm));
    const lunarRangeLabel =
      firstLunarM === lastLunarM
        ? `Tháng ${fmtLunarM(firstLunarM)} ÂL`
        : `Tháng ${fmtLunarM(firstLunarM)} – ${fmtLunarM(lastLunarM)} ÂL`;

    months.push({
      month: m,
      quarter: Math.ceil(m / 3),
      firstWeekdayMon0,
      daysInMonth,
      lunarRangeLabel,
      hasLeapInMonth,
      isCurrentMonth: year === todayY && m === todayM,
      days: monthDays,
    });
  }

  let longWeekendClusters = 0;
  let runStart = -1;
  const markCluster = (startIdx, endIdx) => {
    if (endIdx - startIdx + 1 < 3) return;
    let hasHolidayOff = false;
    for (let k = startIdx; k <= endIdx; k += 1) {
      if (allDaysFlat[k].isDayOff) {
        hasHolidayOff = true;
        break;
      }
    }
    if (hasHolidayOff) {
      longWeekendClusters += 1;
      for (let k = startIdx; k <= endIdx; k += 1) {
        allDaysFlat[k].isLongWeekend = true;
      }
    }
  };

  allDaysFlat.forEach((rec, idx) => {
    const isOff = rec.isDayOff || rec.isSaturday || rec.isSunday;
    if (isOff) {
      if (runStart === -1) runStart = idx;
    } else if (runStart !== -1) {
      markCluster(runStart, idx - 1);
      runStart = -1;
    }
  });
  if (runStart !== -1) markCluster(runStart, allDaysFlat.length - 1);

  const elInfo = getElementFromNapAm(midYearInfo.yearNapAm);

  return {
    year,
    isSolarLeap: isSolarLeapYear(year),
    totalDays: isSolarLeapYear(year) ? 366 : 365,
    yearCanChi: midYearInfo.yearCanChi,
    yearNapAm: midYearInfo.yearNapAm,
    yearChiIdx: midYearInfo.yearChiIdx,
    yearZodiacFile: midYearInfo.yearZodiacFile,
    yearElementKey: elInfo.key,
    yearElementName: elInfo.name,
    lunarLeapMonthNum,
    tetIso,
    goodDayCount,
    holidayCount: allHolidays.length,
    longWeekendClusters,
    months,
    allHolidays,
    termsInYear,
  };
}

function getDayStatusTokens(day) {
  const tokens = [day.fortune];
  if (day.isToday) tokens.push("today");
  if (day.isHoliday) tokens.push("holiday");
  if (day.isLunarKey) tokens.push("lunar-key");
  if (day.isTermStart) tokens.push("term");
  if (day.isLongWeekend) tokens.push("long-weekend");
  return tokens;
}

const QUARTER_ROMAN = ["", "Quý I", "Quý II", "Quý III", "Quý IV"];

const SPOTLIGHT_LABELS = {
  holiday: "Ngày Lễ & Tết",
  "lunar-key": "Mùng 1 & Rằm",
  good: "Ngày Hoàng Đạo",
  bad: "Ngày Hắc Đạo",
  term: "Ngày giao Tiết khí",
  "long-weekend": "Ngày thuộc Kỳ nghỉ lễ dài",
};

export function YearView() {
  const { user: authUser } = useAuth();

  const [todayParts, setTodayParts] = useState(() => readSsrAnchoredVietnamParts());
  const [isHydrated, setIsHydrated] = useState(false);

  const [activeYear, setActiveYear] = useState(() => readSsrAnchoredVietnamParts().year);
  const [yearGridStart, setYearGridStart] = useState(() => {
    const y = readSsrAnchoredVietnamParts().year;
    return Math.floor((y - MIN_YEAR) / 12) * 12 + MIN_YEAR;
  });
  const [yearSearchQuery, setYearSearchQuery] = useState("");

  const [activeSpotlight, setActiveSpotlight] = useState("all");
  const [layoutMode, setLayoutMode] = useState("4col");
  const [activeSlideMonth, setActiveSlideMonth] = useState(
    () => readSsrAnchoredVietnamParts().month
  );
  const [activeHolidayTab, setActiveHolidayTab] = useState("all");
  const [flashedDateIso, setFlashedDateIso] = useState("");
  const [selectedTermModal, setSelectedTermModal] = useState(null);
  const [srAnnouncement, setSrAnnouncement] = useState("");

  const yearDropdownRef = useRef(null);
  const monthsGridRef = useRef(null);
  const flashTimerRef = useRef(null);

  const syncYearToUrl = useCallback((year, clear = false) => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      if (clear) url.searchParams.delete("year");
      else url.searchParams.set("year", String(year));
      window.history.replaceState(
        { year },
        "",
        `${url.pathname}${url.search}${url.hash}`
      );
    } catch (_err) {
      // Bỏ qua
    }
  }, []);

  const changeYear = useCallback(
    (targetYear, { syncUrl = true } = {}) => {
      const clamped = Math.min(
        MAX_YEAR,
        Math.max(MIN_YEAR, Number(targetYear) || todayParts.year)
      );
      setActiveYear(clamped);
      setYearGridStart(Math.floor((clamped - MIN_YEAR) / 12) * 12 + MIN_YEAR);
      setActiveSlideMonth(clamped === todayParts.year ? todayParts.month : 1);
      if (syncUrl) {
        syncYearToUrl(clamped, clamped === todayParts.year);
      }
      if (yearDropdownRef.current?.open) {
        yearDropdownRef.current.removeAttribute("open");
      }
    },
    [todayParts.year, todayParts.month, syncYearToUrl]
  );

  const locateAndFlashDateCell = useCallback((isoStr) => {
    if (!isoStr || typeof document === "undefined") return;
    const gridEl = monthsGridRef.current;
    const cell = gridEl?.querySelector(`.month-cal__cell[data-date="${isoStr}"]`);
    if (!cell) return;

    const monthCard = cell.closest(".month-cal--mini");
    if (window.innerWidth < 768 && monthCard?.dataset.month) {
      const mNum = Number(monthCard.dataset.month);
      setActiveSlideMonth(mNum);
      const left = Math.max(0, monthCard.offsetLeft - gridEl.offsetLeft);
      gridEl.scrollTo({ left, behavior: "smooth" });
      document
        .getElementById("year-mobile-months-bar")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      cell.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    setFlashedDateIso(isoStr);
    flashTimerRef.current = setTimeout(() => {
      setFlashedDateIso("");
    }, 2600);
  }, []);

  useEffect(() => {
    setIsHydrated(true);
    const live = getVietnamDateParts();
    setTodayParts((prev) => (prev.isoDate === live.isoDate ? prev : live));

    const rawYear = Number(new URLSearchParams(window.location.search).get("year"));
    const initY =
      Number.isInteger(rawYear) && rawYear >= MIN_YEAR && rawYear <= MAX_YEAR
        ? rawYear
        : live.year;
    setActiveYear(initY);
    setYearGridStart(Math.floor((initY - MIN_YEAR) / 12) * 12 + MIN_YEAR);
    setActiveSlideMonth(initY === live.year ? live.month : 1);

    const handleDocClick = (e) => {
      if (
        yearDropdownRef.current?.open &&
        !yearDropdownRef.current.contains(e.target)
      ) {
        yearDropdownRef.current.removeAttribute("open");
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        if (yearDropdownRef.current?.open) {
          yearDropdownRef.current.removeAttribute("open");
        }
        setSelectedTermModal(null);
      }
    };
    const handleConverterJump = (e) => {
      if (!e?.detail?.year) return;
      const y = Number(e.detail.year);
      changeYear(y, { syncUrl: true });
      const iso = toIsoDate(y, e.detail.month, e.detail.day);
      setTimeout(() => locateAndFlashDateCell(iso), 120);
    };

    document.addEventListener("click", handleDocClick);
    document.addEventListener("keydown", handleEsc);
    window.addEventListener("converter-jump-to-date", handleConverterJump);
    return () => {
      document.removeEventListener("click", handleDocClick);
      document.removeEventListener("keydown", handleEsc);
      window.removeEventListener("converter-jump-to-date", handleConverterJump);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, [changeYear, locateAndFlashDateCell]);

  const model = useMemo(
    () => buildYearModel(activeYear, todayParts.isoDate),
    [activeYear, todayParts.isoDate]
  );

  useEffect(() => {
    setSrAnnouncement(
      `Đã tải lịch năm ${model.year}, năm ${model.yearCanChi}, nạp âm ${model.yearNapAm}.`
    );
  }, [model.year, model.yearCanChi, model.yearNapAm]);

  const userProfile = useMemo(
    () => extractUserProfileMeta(authUser, isHydrated),
    [authUser, isHydrated]
  );

  const personalVerdict = useMemo(() => {
    if (!userProfile) return null;

    let score = 0;
    const tags = [];
    const notes = [];

    const yEl = model.yearElementKey;
    const uEl = userProfile.elementKey;
    if (ELEMENT_GENERATES[yEl] === uEl) {
      score += 2;
      tags.push({
        text: `Năm ${ELEMENT_VN[yEl]} sinh ${userProfile.elementName}`,
        tone: "good",
      });
      notes.push(
        `Thiên khí năm ${model.yearCanChi} tương sinh nuôi dưỡng bản mệnh ${userProfile.elementName}`
      );
    } else if (yEl === uEl) {
      score += 1;
      tags.push({ text: `Tương hợp mệnh ${userProfile.elementName}`, tone: "good" });
      notes.push(`Ngũ hành năm đồng khí với mệnh ${userProfile.elementName}`);
    } else if (ELEMENT_CONQUERS[yEl] === uEl) {
      score -= 2;
      tags.push({
        text: `Năm ${ELEMENT_VN[yEl]} khắc ${userProfile.elementName}`,
        tone: "warn",
      });
      notes.push(
        `Năm thuộc hành ${ELEMENT_VN[yEl]} có phần khắc chế mệnh ${userProfile.elementName}`
      );
    } else {
      tags.push({ text: `Mệnh ${userProfile.elementName} bình hòa`, tone: "neutral" });
      notes.push(
        `Ngũ hành năm và bản mệnh ${userProfile.elementName} ở trạng thái cân bằng`
      );
    }

    if (userProfile.chiIdx >= 0) {
      const uChi = userProfile.chiIdx;
      const yChi = model.yearChiIdx;

      if (uChi === yChi) {
        score -= 1;
        tags.push({ text: "Năm Tuổi (Trực Thái Tuế)", tone: "warn" });
        notes.push("gặp năm tuổi Trực Thái Tuế nên đi chậm chắc và giữ ổn định");
      } else if ((uChi + 6) % 12 === yChi) {
        score -= 2;
        tags.push({ text: "Xung Thái Tuế (Lục Xung)", tone: "warn" });
        notes.push(
          "phạm Lục Xung Thái Tuế nên cẩn trọng thay đổi lớn và đầu tư mạo hiểm"
        );
      } else if (LUC_HOP_MAP[uChi] === yChi) {
        score += 2;
        tags.push({ text: `Lục Hợp tuổi ${userProfile.chiName}`, tone: "good" });
        notes.push("được Lục Hợp trợ lực, thuận lợi mở rộng quan hệ và hợp tác");
      } else if ((yChi - uChi + 12) % 4 === 0) {
        score += 2;
        tags.push({ text: `Tam Hợp tuổi ${userProfile.chiName}`, tone: "good" });
        notes.push("rơi vào năm Tam Hợp quý nhân hỗ trợ hanh thông");
      }

      const tamTaiList = getTamTaiYears(uChi);
      const ttIdx = tamTaiList.indexOf(yChi);
      if (ttIdx !== -1) {
        score -= 1;
        tags.push({ text: `Tam Tai năm thứ ${ttIdx + 1}`, tone: "warn" });
      } else {
        tags.push({ text: "Không phạm Tam Tai", tone: "good" });
      }
    }

    const verdict = score >= 2 ? "good" : score <= -2 ? "bad" : "neutral";
    const badgeText =
      verdict === "good"
        ? "Vận khí thuận lợi"
        : verdict === "bad"
          ? "Cần thận trọng"
          : "Vận khí bình hòa";

    return {
      verdict,
      badgeText,
      eyebrow: `Vận niên ${model.year} cho ${userProfile.shortName}${
        userProfile.yearCanChi ? ` (${userProfile.yearCanChi})` : ""
      }`,
      desc: `${notes.join("; ")}.`,
      tags,
    };
  }, [userProfile, model]);

  const yearPickerItems = useMemo(() => {
    const q = normalizeSearchText(yearSearchQuery);
    if (q) {
      const matches = [];
      for (let y = MIN_YEAR; y <= MAX_YEAR; y += 1) {
        const cc = getYearCanChi(y);
        if (normalizeSearchText(`${y} ${cc}`).includes(q)) {
          matches.push({ y, canChi: cc });
        }
        if (matches.length >= 24) break;
      }
      return matches;
    }

    const clampedStart = Math.max(MIN_YEAR, Math.min(MAX_YEAR - 11, yearGridStart));
    const end = Math.min(MAX_YEAR, clampedStart + 11);
    const items = [];
    for (let y = clampedStart; y <= end; y += 1) {
      items.push({ y, canChi: getYearCanChi(y) });
    }
    return items;
  }, [yearGridStart, yearSearchQuery]);

  const spotlightStats = useMemo(() => {
    if (activeSpotlight === "all") {
      return {
        matchCount: 0,
        monthHasMatch: new Set(Array.from({ length: 12 }, (_, i) => i + 1)),
        hint: "Rê chuột vào từng ô ngày để xem Âm lịch & Can Chi; bấm vào ngày để mở trang Chi Tiết Ngày.",
      };
    }

    let matchCount = 0;
    const monthHasMatch = new Set();
    model.months.forEach((mObj) => {
      mObj.days.forEach((d) => {
        if (getDayStatusTokens(d).includes(activeSpotlight)) {
          matchCount += 1;
          monthHasMatch.add(mObj.month);
        }
      });
    });

    return {
      matchCount,
      monthHasMatch,
      hint: `Đang làm nổi bật ${matchCount} ${
        SPOTLIGHT_LABELS[activeSpotlight] || "ngày phù hợp"
      } trong năm ${activeYear}.`,
    };
  }, [model, activeSpotlight, activeYear]);

  const filteredHolidays = useMemo(() => {
    return model.allHolidays.filter((h) => {
      if (activeHolidayTab === "dayoff") return h.isDayOff;
      if (activeHolidayTab === "lunar") return h.calType === "lunar";
      if (activeHolidayTab === "solar") return h.calType === "solar";
      return true;
    });
  }, [model.allHolidays, activeHolidayTab]);

  const currentSolarTermName = useMemo(() => {
    if (model.year !== todayParts.year) return "";
    return LunarEngine.getFullDayInfo(
      todayParts.day,
      todayParts.month,
      todayParts.year
    ).solarTerm;
  }, [model.year, todayParts]);

  const todayMidnight = useMemo(
    () => new Date(todayParts.year, todayParts.month - 1, todayParts.day),
    [todayParts]
  );

  const scrollSlideToMonth = (mNum) => {
    const safe = Math.min(12, Math.max(1, Number(mNum) || 1));
    setActiveSlideMonth(safe);
    if (typeof window !== "undefined" && window.innerWidth < 768 && monthsGridRef.current) {
      const card = monthsGridRef.current.querySelector(
        `.month-cal--mini[data-month="${safe}"]`
      );
      if (card) {
        const left = Math.max(0, card.offsetLeft - monthsGridRef.current.offsetLeft);
        monthsGridRef.current.scrollTo({ left, behavior: "smooth" });
      }
    }
  };

  const clampedRangeStart = Math.max(MIN_YEAR, Math.min(MAX_YEAR - 11, yearGridStart));
  const clampedRangeEnd = Math.min(MAX_YEAR, clampedRangeStart + 11);
  const tetFormatted = model.tetIso
    ? model.tetIso.split("-").reverse().join("/")
    : "--/--/----";

  return (
    <div className="container" id="year-calendar-root" aria-busy="false">
      <style
        dangerouslySetInnerHTML={{
          __html: `.container .container#year-calendar-root { max-width: 100%; padding-inline: 0; }`,
        }}
      />
      <section
        className="year-cal-app"
        id="year-cal-app"
        aria-label={`Lịch tổng hợp 12 tháng năm ${model.year} (${model.yearCanChi})`}
        data-active-year={String(model.year)}
        data-layout={layoutMode}
      >
        <div
          id="year-sr-announcer"
          className="clock-page__sr-only"
          aria-live="polite"
          aria-atomic="true"
        >
          {srAnnouncement}
        </div>

        {/* ==================== THANH ĐIỀU KHIỂN NĂM (1900 - 2100) ==================== */}
        <header className="month-cal year-cal-app__toolbar-card">
          <div className="month-cal__toolbar year-cal-app__toolbar">
            <div className="year-cal-app__side year-cal-app__side--left">
              <button
                type="button"
                className="month-cal__nav-btn"
                id="cal-prev-year"
                data-year-step="-1"
                aria-label="Xem năm trước"
                title={`Chuyển sang năm ${model.year - 1}`}
                disabled={model.year <= MIN_YEAR}
                onClick={() => changeYear(model.year - 1)}
              >
                <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
              </button>
              <button
                type="button"
                className="btn month-cal__today-btn"
                id="cal-current-year-btn"
                title="Quay về năm hiện tại"
                disabled={model.year === todayParts.year}
                aria-disabled={model.year === todayParts.year}
                onClick={() => {
                  const live = getVietnamDateParts();
                  setTodayParts(live);
                  changeYear(live.year);
                }}
              >
                Về Năm Nay
              </button>
            </div>

            <div className="year-cal-app__heading-group">
              <h1 className="year-cal-app__heading" id="year-main-heading" aria-live="polite">
                Năm{" "}
                <time dateTime={String(model.year)} id="year-main-number">
                  {model.year}
                </time>
              </h1>
              <span className="year-cal-app__sub-canchi" id="year-main-canchi">
                Năm {model.yearCanChi} • {model.yearNapAm}
              </span>
            </div>

            <div className="year-cal-app__side year-cal-app__side--right">
              <details
                ref={yearDropdownRef}
                className="bento-picker bento-picker--sm js-cal-dropdown year-cal-app__dropdown"
                id="cal-year-dropdown"
                onToggle={(e) => {
                  if (e.currentTarget.open) {
                    setYearSearchQuery("");
                    setYearGridStart(
                      Math.floor((activeYear - MIN_YEAR) / 12) * 12 + MIN_YEAR
                    );
                  }
                }}
              >
                <summary
                  className="bento-picker__summary"
                  aria-label="Chọn năm tra cứu từ 1900 đến 2100"
                  aria-controls="year-dropdown-popover"
                  title="Mở bảng chọn năm (1900 – 2100)"
                >
                  <span className="bento-picker__summary-text" id="cal-year-label">
                    Năm {model.year}
                  </span>
                  <img
                    src="/assets/icons/arrow-down.svg"
                    alt=""
                    aria-hidden="true"
                    className="bento-picker__arrow icon"
                  />
                </summary>

                <div
                  className="bento-picker__popover bento-picker__popover--years bento-picker__popover--align-right"
                  id="year-dropdown-popover"
                >
                  <div className="bento-picker__search-wrap">
                    <label htmlFor="year-search-input" className="clock-page__sr-only">
                      Nhập năm từ 1900 đến 2100
                    </label>
                    <input
                      type="search"
                      id="year-search-input"
                      className="bento-picker__search"
                      inputMode="numeric"
                      placeholder="Gõ năm (VD: 1987, 2026)..."
                      autoComplete="off"
                      value={yearSearchQuery}
                      onChange={(e) => setYearSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (yearPickerItems[0]) {
                            changeYear(yearPickerItems[0].y);
                            setYearSearchQuery("");
                          }
                        }
                      }}
                    />
                  </div>
                  <div className="bento-picker__nav" hidden={Boolean(yearSearchQuery.trim())}>
                    <button
                      type="button"
                      className="bento-picker__step"
                      id="year-prev-range"
                      aria-label="Lùi 12 năm"
                      title="Lùi 12 năm"
                      disabled={clampedRangeStart <= MIN_YEAR}
                      onClick={(e) => {
                        e.stopPropagation();
                        setYearGridStart((prev) => Math.max(MIN_YEAR, prev - 12));
                      }}
                    >
                      <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
                    </button>
                    <span className="bento-picker__range" id="year-range-label">
                      {clampedRangeStart} – {clampedRangeEnd}
                    </span>
                    <button
                      type="button"
                      className="bento-picker__step"
                      id="year-next-range"
                      aria-label="Tiến 12 năm"
                      title="Tiến 12 năm"
                      disabled={clampedRangeStart >= MAX_YEAR - 11}
                      onClick={(e) => {
                        e.stopPropagation();
                        setYearGridStart((prev) => Math.min(MAX_YEAR - 11, prev + 12));
                      }}
                    >
                      <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
                    </button>
                  </div>
                  <ul
                    className="bento-picker__grid bento-picker__grid--years"
                    id="year-dropdown-list"
                    role="listbox"
                    aria-label="Danh sách năm theo cụm 12 năm"
                  >
                    {yearPickerItems.map(({ y, canChi }) => {
                      const isSel = y === model.year;
                      return (
                        <li key={y} role="presentation">
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSel}
                            data-year={y}
                            className={`bento-picker__option bento-picker__item${
                              isSel ? " is-selected is-active" : ""
                            }`}
                            onClick={() => {
                              changeYear(y);
                              setYearSearchQuery("");
                            }}
                          >
                            <strong className="bento-picker__opt-main">{y}</strong>
                            <small className="bento-picker__opt-sub">{canChi}</small>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </details>

              <button
                type="button"
                className="month-cal__nav-btn"
                id="cal-next-year"
                data-year-step="1"
                aria-label="Xem năm sau"
                title={`Chuyển sang năm ${model.year + 1}`}
                disabled={model.year >= MAX_YEAR}
                onClick={() => changeYear(model.year + 1)}
              >
                <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {/* ==================== TẦNG 1: HERO TỔNG QUAN VẬN NIÊN ==================== */}
        <section
          className="year-hero"
          id="year-hero-section"
          aria-label="Tổng quan vận niên và thống kê năm"
        >
          <article className="year-hero__primary">
            <span className="year-hero__bg" aria-hidden="true">
              <img
                src={`/assets/icons/zodiac/${model.yearZodiacFile}.svg`}
                alt=""
                width={240}
                height={240}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                className="year-hero__watermark"
                id="year-hero-zodiac-bg"
              />
            </span>

            <div className="year-hero__top">
              <div className="year-hero__badges">
                <span className="year-hero__pill" id="year-hero-element-pill">
                  Mệnh {model.yearElementName}
                </span>
                <span className="year-hero__pill year-hero__pill--soft" id="year-hero-leap-pill">
                  {model.isSolarLeap
                    ? "Năm nhuận Dương lịch (366 ngày)"
                    : "Năm thường Dương lịch"}
                </span>
              </div>

              <div className="year-hero__title-wrap">
                <div className="year-hero__zodiac-box" aria-hidden="true">
                  <img
                    src={`/assets/icons/zodiac/${model.yearZodiacFile}.svg`}
                    alt=""
                    width={56}
                    height={56}
                    loading="eager"
                    decoding="async"
                    id="year-hero-zodiac-icon"
                  />
                </div>
                <div>
                  <p className="year-hero__eyebrow">Niên Trụ &amp; Bản Mệnh Năm</p>
                  <h2 className="year-hero__canchi" id="year-hero-canchi">
                    {model.year} • {model.yearCanChi}
                  </h2>
                  <p className="year-hero__napam" id="year-hero-napam">
                    Nạp âm: {model.yearNapAm}
                  </p>
                </div>
              </div>
            </div>

            <div className="year-hero__meta-strip">
              <div className="year-hero__meta-item">
                <span>Mùng 1 Tết ÂL</span>
                <strong id="year-hero-tet">{tetFormatted}</strong>
              </div>
              <div className="year-hero__meta-item">
                <span>Tổng số ngày</span>
                <strong id="year-hero-days">{model.totalDays} ngày</strong>
              </div>
              <div className="year-hero__meta-item">
                <span>Tháng nhuận ÂL</span>
                <strong id="year-hero-lunar-leap">
                  {model.lunarLeapMonthNum
                    ? `Nhuận Tháng ${model.lunarLeapMonthNum} ÂL`
                    : "Không có tháng nhuận"}
                </strong>
              </div>
            </div>
          </article>

          <div className="year-hero__side">
            <div className="year-hero__stats-row">
              <article className="year-stat-card">
                <div className="year-stat-card__copy">
                  <span className="year-stat-card__label">Ngày Hoàng Đạo</span>
                  <span className="year-stat-card__sub" id="year-stat-good-sub">
                    ~{Math.round((model.goodDayCount / model.totalDays) * 100)}% số ngày trong năm
                  </span>
                </div>
                <strong
                  className="year-stat-card__val year-stat-card__val--good"
                  id="year-stat-good"
                >
                  {model.goodDayCount}
                </strong>
              </article>

              <article className="year-stat-card">
                <div className="year-stat-card__copy">
                  <span className="year-stat-card__label">Lễ &amp; Dấu mốc</span>
                  <span className="year-stat-card__sub" id="year-stat-holidays-sub">
                    Lễ Dương &amp; Âm lịch
                  </span>
                </div>
                <strong className="year-stat-card__val" id="year-stat-holidays">
                  {model.holidayCount}
                </strong>
              </article>

              <article className="year-stat-card">
                <div className="year-stat-card__copy">
                  <span className="year-stat-card__label">Kỳ nghỉ dài</span>
                  <span className="year-stat-card__sub">Đợt nghỉ ≥ 3 ngày</span>
                </div>
                <strong className="year-stat-card__val" id="year-stat-longwknd">
                  {model.longWeekendClusters}
                </strong>
              </article>
            </div>

            <article
              className="year-personal-card"
              id="year-personal-card"
              data-verdict={personalVerdict ? personalVerdict.verdict : "neutral"}
            >
              <div className="year-personal-card__head">
                <span className="year-personal-card__eyebrow" id="year-personal-eyebrow">
                  {personalVerdict
                    ? personalVerdict.eyebrow
                    : "✦ Đánh giá vận niên theo tuổi & mệnh"}
                </span>
                <span className="year-personal-card__badge" id="year-personal-badge">
                  {personalVerdict ? personalVerdict.badgeText : "Tổng quan"}
                </span>
              </div>
              <p className="year-personal-card__desc" id="year-personal-desc">
                {personalVerdict
                  ? personalVerdict.desc
                  : `Cập nhật ngày sinh tại Hồ sơ Bản mệnh để hệ thống tự đối chiếu năm ${model.yearCanChi} (${model.yearNapAm}) với Ngũ hành, Thái Tuế và hạn Tam Tai của riêng bạn.`}
              </p>
              <div className="year-personal-card__foot">
                <div className="year-personal-card__tags" id="year-personal-tags">
                  {personalVerdict
                    ? personalVerdict.tags.map((t) => (
                        <span
                          key={t.text}
                          className={`year-personal-card__tag${
                            t.tone !== "neutral" ? ` year-personal-card__tag--${t.tone}` : ""
                          }`}
                        >
                          {t.text}
                        </span>
                      ))
                    : null}
                </div>
                <Link to="/ho-so" className="year-personal-card__cta" id="year-personal-cta">
                  <span>{personalVerdict ? "Hồ sơ Bản mệnh" : "Cá nhân hóa ngay"}</span>{" "}
                  <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                </Link>
              </div>
            </article>
          </div>
        </section>

        {/* ==================== TẦNG 2: THANH LỌC SPOTLIGHT 12 THÁNG & ĐỔI BỐ CỤC ==================== */}
        <section
          className="month-cal year-spotlight"
          aria-label="Bộ lọc nổi bật 12 tháng và chuyển bố cục hiển thị"
        >
          <div className="year-spotlight__left">
            <div
              className="year-spotlight__filters"
              id="year-spotlight-filters"
              role="group"
              aria-label="Lọc ngày nổi bật"
            >
              {[
                { key: "all", label: "Tất cả", dot: "" },
                {
                  key: "holiday",
                  label: "Lễ & Tết",
                  dot: "holiday",
                  title: "Làm sáng tất cả Ngày Lễ, Tết Dương & Âm lịch",
                },
                {
                  key: "lunar-key",
                  label: "Mùng 1 & Rằm",
                  dot: "lunar",
                  title: "Làm sáng toàn bộ 24 ngày Mùng 1 và Rằm trong năm",
                },
                {
                  key: "good",
                  label: "Hoàng Đạo",
                  dot: "good",
                  title: "Làm sáng tất cả ngày Hoàng Đạo trong 12 tháng",
                },
                {
                  key: "bad",
                  label: "Hắc Đạo",
                  dot: "bad",
                  title: "Làm sáng tất cả ngày Hắc Đạo trong 12 tháng",
                },
                {
                  key: "term",
                  label: "24 Tiết khí",
                  dot: "term",
                  title: "Làm sáng đúng 24 ngày giao Tiết khí trong năm",
                },
                {
                  key: "long-weekend",
                  label: "Nghỉ lễ dài",
                  dot: "weekend",
                  title: "Làm sáng các ngày lễ quốc gia kết nối cuối tuần thành kỳ nghỉ dài",
                },
              ].map((f) => {
                const isAct = activeSpotlight === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    className={`year-spotlight__pill${isAct ? " is-active" : ""}`}
                    data-filter={f.key}
                    aria-pressed={isAct}
                    title={f.title}
                    onClick={() => setActiveSpotlight(f.key)}
                  >
                    {f.dot ? (
                      <i className={`year-dot year-dot--${f.dot}`} aria-hidden="true" />
                    ) : null}
                    <span>{f.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="year-spotlight__hint" id="year-spotlight-status">
              {spotlightStats.hint}
            </p>
          </div>

          <div
            className="segmented-control segmented-control--sm segmented-control--pill year-spotlight__layout-switch"
            id="year-layout-switch"
            role="group"
            aria-label="Chuyển kiểu hiển thị lưới 12 tháng"
            style={{
              "--seg-count": 2,
              "--seg-index": layoutMode === "quarter" ? 1 : 0,
            }}
          >
            <button
              type="button"
              className={`segmented-control__item${layoutMode === "4col" ? " is-active" : ""}`}
              data-layout-mode="4col"
              aria-pressed={layoutMode === "4col"}
              title="Hiển thị 4 cột gọn gàng"
              onClick={() => setLayoutMode("4col")}
            >
              <span>4 cột</span>
            </button>
            <button
              type="button"
              className={`segmented-control__item${
                layoutMode === "quarter" ? " is-active" : ""
              }`}
              data-layout-mode="quarter"
              aria-pressed={layoutMode === "quarter"}
              title="Hiển thị 3 cột chia theo 4 Quý (Quý I – IV)"
              onClick={() => setLayoutMode("quarter")}
            >
              <span>Theo 4 Quý</span>
            </button>
          </div>
        </section>

        {/* ==================== TẦNG 3: LƯỚI BENTO 12 THÁNG TƯƠNG TÁC ==================== */}
        <div
          className="year-mobile-months-bar"
          id="year-mobile-months-bar"
          aria-label="Chọn nhanh tháng trong năm trên di động"
        >
          <div className="year-mobile-months-bar__head">
            <button
              type="button"
              className="year-mobile-months-bar__step"
              id="year-slide-prev"
              aria-label="Xem tháng trước"
              disabled={activeSlideMonth <= 1}
              onClick={() => scrollSlideToMonth(activeSlideMonth - 1)}
            >
              <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
            </button>
            <strong
              className="year-mobile-months-bar__current"
              id="year-slide-current-label"
              aria-live="polite"
            >
              Tháng {activeSlideMonth} / 12
            </strong>
            <button
              type="button"
              className="year-mobile-months-bar__step"
              id="year-slide-next"
              aria-label="Xem tháng sau"
              disabled={activeSlideMonth >= 12}
              onClick={() => scrollSlideToMonth(activeSlideMonth + 1)}
            >
              <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
            </button>
          </div>
          <div
            className="year-mobile-months-bar__pills"
            id="year-mobile-months-pills"
            role="tablist"
            aria-label="Danh sách 12 tháng"
          >
            {model.months.map((mObj) => {
              const isSel = mObj.month === activeSlideMonth;
              const hasMatch = spotlightStats.monthHasMatch.has(mObj.month);
              const isMuted = activeSpotlight !== "all" && !hasMatch;
              return (
                <button
                  key={mObj.month}
                  type="button"
                  role="tab"
                  aria-selected={isSel}
                  data-slide-month={mObj.month}
                  data-has-match={activeSpotlight !== "all" ? String(hasMatch) : undefined}
                  className={`year-mobile-months-bar__pill${
                    mObj.isCurrentMonth ? " is-current-real" : ""
                  }${isSel ? " is-active" : ""}${isMuted ? " is-muted" : ""}`}
                  onClick={() => scrollSlideToMonth(mObj.month)}
                >
                  T{mObj.month}
                </button>
              );
            })}
          </div>
        </div>

        <div
          ref={monthsGridRef}
          className="year-cal-app__grid is-animating"
          id="year-months-grid"
          role="group"
          aria-label="12 tháng trong năm"
        >
          {model.months.map((mObj) => (
            <article
              key={mObj.month}
              className={`month-cal month-cal--mini${
                mObj.isCurrentMonth ? " is-current-month" : ""
              }`}
              style={{ "--month-idx": mObj.month - 1 }}
              data-month={mObj.month}
              data-year={model.year}
              aria-label={`Tháng ${mObj.month} năm ${model.year}`}
            >
              <header className="month-cal__mini-head">
                <Link
                  to={`/lich-thang/${model.year}/${pad2(mObj.month)}`}
                  className="month-cal__mini-title-link"
                  title={`Mở Lịch Tháng ${mObj.month}/${model.year} chi tiết`}
                >
                  <h2 className="month-cal__mini-title">Tháng {mObj.month}</h2>
                  <span className="month-cal__mini-lunar">{mObj.lunarRangeLabel}</span>
                </Link>

                <div className="month-cal__mini-tags">
                  <span className="month-cal__quarter-tag">{QUARTER_ROMAN[mObj.quarter]}</span>
                  {mObj.isCurrentMonth ? (
                    <span className="month-cal__now-tag">Tháng này</span>
                  ) : null}
                  {mObj.hasLeapInMonth ? (
                    <span className="month-cal__leap-tag">Nhuận</span>
                  ) : null}
                </div>
              </header>

              <div className="month-cal__weekdays" role="row">
                <span className="month-cal__weekday" role="columnheader" title="Thứ Hai">
                  Hai
                </span>
                <span className="month-cal__weekday" role="columnheader" title="Thứ Ba">
                  Ba
                </span>
                <span className="month-cal__weekday" role="columnheader" title="Thứ Tư">
                  Tư
                </span>
                <span className="month-cal__weekday" role="columnheader" title="Thứ Năm">
                  Năm
                </span>
                <span className="month-cal__weekday" role="columnheader" title="Thứ Sáu">
                  Sáu
                </span>
                <span
                  className="month-cal__weekday month-cal__weekday--sat"
                  role="columnheader"
                  title="Thứ Bảy"
                >
                  Bảy
                </span>
                <span
                  className="month-cal__weekday month-cal__weekday--sun"
                  role="columnheader"
                  title="Chủ Nhật"
                >
                  CN
                </span>
              </div>

              <div
                className="month-cal__grid"
                role="group"
                aria-label={`Các ngày trong Tháng ${mObj.month}`}
              >
                {Array.from({ length: mObj.firstWeekdayMon0 }, (_, idx) => (
                  <span
                    key={`empty-${idx}`}
                    className="month-cal__cell month-cal__cell--empty"
                    aria-hidden="true"
                  />
                ))}

                {mObj.days.map((day) => {
                  const tokens = getDayStatusTokens(day);
                  const tipAlign =
                    day.colMon0 <= 1
                      ? "year-tip--left"
                      : day.colMon0 >= 5
                        ? "year-tip--right"
                        : "";

                  const fortuneLabel =
                    day.fortune === "good"
                      ? "Hoàng Đạo"
                      : day.fortune === "bad"
                        ? "Hắc Đạo"
                        : "Bình Thường";

                  const extraLines = [];
                  if (day.holidays.length > 0) {
                    extraLines.push(
                      `Lễ: ${day.holidays.map((h) => h.title).join(", ")}`
                    );
                  }
                  if (day.isTermStart) {
                    extraLines.push(`Khởi tiết: ${day.solarTerm}`);
                  }

                  let spotlightCls = "";
                  if (activeSpotlight !== "all") {
                    spotlightCls = tokens.includes(activeSpotlight)
                      ? "is-spotlight-match"
                      : "is-spotlight-dimmed";
                  }

                  const cellCls = [
                    "month-cal__cell",
                    "has-bento-tooltip",
                    tipAlign,
                    day.isToday ? "month-cal__cell--today" : "",
                    day.isSunday ? "month-cal__cell--sun" : "",
                    spotlightCls,
                    flashedDateIso === day.iso ? "is-flash-focus" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");

                  const hasDots =
                    day.isHoliday ||
                    day.isLunarKey ||
                    day.fortune === "good" ||
                    day.isTermStart;

                  return (
                    <Link
                      key={day.iso}
                      to={`/lich-ngay/${day.iso}`}
                      className={cellCls}
                      data-date={day.iso}
                      data-status={tokens.join(" ")}
                      aria-current={day.isToday ? "date" : undefined}
                      aria-label={`${WEEKDAY_VN[day.weekday]} ${pad2(day.day)}/${pad2(
                        day.month
                      )}/${day.year}, Âm lịch ${day.lunarShort}, ngày ${
                        day.dayCanChi
                      }, ${fortuneLabel}`}
                    >
                      <span className="month-cal__solar">{day.day}</span>
                      {hasDots ? (
                        <span className="month-cal__dots" aria-hidden="true">
                          {day.isHoliday ? (
                            <i className="month-cal__dot month-cal__dot--holiday" />
                          ) : day.isLunarKey ? (
                            <i className="month-cal__dot month-cal__dot--lunar" />
                          ) : null}
                          {day.fortune === "good" ? (
                            <i className="month-cal__dot month-cal__dot--good" />
                          ) : null}
                          {day.isTermStart ? (
                            <i className="month-cal__dot month-cal__dot--term" />
                          ) : null}
                        </span>
                      ) : null}
                      <span className="bento-tooltip" role="tooltip">
                        <strong className="bento-tooltip__title">
                          ✦ {WEEKDAY_VN[day.weekday]}, {pad2(day.day)}/{pad2(day.month)}/{day.year}
                        </strong>
                        <span className="bento-tooltip__desc">
                          Âm lịch: <b>{day.lunarShort}</b> • Ngày <b>{day.dayCanChi}</b> (
                          {fortuneLabel} • Trực {day.trucName})
                        </span>
                        {extraLines.length > 0 ? (
                          <span className="bento-tooltip__desc">
                            {extraLines.join(" • ")}
                          </span>
                        ) : null}
                        <span className="bento-tooltip__tag">Bấm xem Chi Tiết Ngày →</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </article>
          ))}
        </div>

        {/* ==================== TẦNG 4: NGÀY LỄ – TẾT & BẢNG 24 TIẾT KHÍ ==================== */}
        <section className="year-milestones" aria-label="Ngày lễ tết và bảng 24 tiết khí trong năm">
          <article className="year-milestone-card">
            <header className="year-milestone-card__head">
              <div>
                <h2 className="year-milestone-card__title">Ngày Lễ, Tết &amp; Đếm Ngược</h2>
                <p className="year-milestone-card__sub">
                  Bấm vào bất kỳ sự kiện nào để tự động định vị và nháy sáng đúng ngày trên lưới 12
                  tháng.
                </p>
              </div>
              <span className="year-milestone-card__count" id="year-holidays-count">
                {filteredHolidays.length} sự kiện
              </span>
            </header>

            <div
              className="year-milestone-card__tabs"
              id="year-holiday-tabs"
              role="group"
              aria-label="Lọc danh sách ngày lễ"
            >
              {[
                { key: "all", label: "Tất cả" },
                { key: "dayoff", label: "Nghỉ lễ" },
                { key: "lunar", label: "Lễ Âm lịch" },
                { key: "solar", label: "Lễ Dương lịch" },
              ].map((tab) => {
                const isAct = activeHolidayTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    className={`year-milestone-card__tab${isAct ? " is-active" : ""}`}
                    data-hol-tab={tab.key}
                    aria-pressed={isAct}
                    onClick={() => setActiveHolidayTab(tab.key)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="year-holidays-list-wrap">
              <div className="year-holidays-list" id="year-holidays-list">
                {filteredHolidays.length === 0 ? (
                  <p className="year-holidays-list__empty">
                    Không có sự kiện nào thuộc nhóm lọc này.
                  </p>
                ) : (
                  filteredHolidays.map((h) => {
                    const diffDays = Math.round((h.dateObj - todayMidnight) / 86400000);
                    const isPast = diffDays < 0;
                    const countdownLabel =
                      diffDays === 0
                        ? "Hôm nay"
                        : diffDays > 0
                          ? `Còn ${diffDays} ngày`
                          : "Đã qua";

                    return (
                      <button
                        key={`${h.iso}-${h.title}`}
                        type="button"
                        className={`year-holiday-item${isPast ? " is-past" : ""}`}
                        data-locate-date={h.iso}
                        title={`Bấm để định vị ngày ${h.dateStr} trên lưới 12 tháng`}
                        onClick={() => locateAndFlashDateCell(h.iso)}
                      >
                        <span className="year-holiday-item__left">
                          <span className="year-holiday-item__date">
                            <strong>{h.dateStr}</strong>
                            <span>{h.weekdayShort}</span>
                          </span>
                          <span className="year-holiday-item__info">
                            <strong>{h.title}</strong>
                            <span>Ngày {h.lunarShort} Âm lịch</span>
                          </span>
                        </span>

                        <span className="year-holiday-item__right">
                          <span
                            className={`year-holiday-item__countdown${
                              isPast ? " year-holiday-item__countdown--past" : ""
                            }`}
                          >
                            {countdownLabel}
                          </span>
                          <span
                            className={`year-holiday-item__badge${
                              h.isDayOff ? " year-holiday-item__badge--dayoff" : ""
                            }`}
                          >
                            {h.isDayOff
                              ? "Nghỉ lễ"
                              : h.calType === "lunar"
                                ? "Âm lịch"
                                : "Dương lịch"}
                          </span>
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </article>

          <article
            className="year-milestone-card year-milestone-card--terms"
            id="year-terms-section"
          >
            <header className="year-milestone-card__head">
              <div>
                <h2 className="year-milestone-card__title">Bảng 24 Tiết Khí Trong Năm</h2>
                <p className="year-milestone-card__sub">
                  Chia theo 4 mùa Xuân – Hạ – Thu – Đông. Bấm từng tiết khí để mở hộp thoại giải
                  nghĩa chi tiết.
                </p>
              </div>
              <span className="year-milestone-card__count">24 tiết</span>
            </header>

            <div className="year-terms-seasons" id="year-terms-seasons">
              {SEASONS_4.map((season) => {
                const seasonTerms = SOLAR_TERMS_24.filter((t) => t.seasonKey === season.key);
                return (
                  <div key={season.key} className="year-season-box">
                    <div className="year-season-box__head">
                      <h3>{season.title}</h3>
                      <span>{season.elementLabel}</span>
                    </div>
                    <div className="year-season-box__grid">
                      {seasonTerms.map((t, idx) => {
                        const found = model.termsInYear.get(t.name);
                        const dateStr = found
                          ? found.dateStr
                          : `${pad2(t.d1)}/${pad2(t.m1)}`;
                        const fullDateStr = found
                          ? found.fullDateStr
                          : `${pad2(t.d1)}/${pad2(t.m1)}/${model.year}`;
                        const iso = found
                          ? found.iso
                          : toIsoDate(model.year, t.m1, t.d1);
                        const isCurrent = t.name === currentSolarTermName;
                        const tipAlign =
                          idx % 2 === 0
                            ? "has-bento-tooltip--left"
                            : "has-bento-tooltip--right";

                        return (
                          <button
                            key={t.name}
                            type="button"
                            className={`year-term-chip has-bento-tooltip ${tipAlign}${
                              isCurrent ? " is-current-term" : ""
                            }`}
                            data-open-term={t.name}
                            data-term-anim={t.animGroup || "wind"}
                            aria-haspopup="dialog"
                            aria-label={`Tiết ${t.name}, khởi tiết ngày ${fullDateStr}, bấm để mở thẻ giải nghĩa chi tiết`}
                            onClick={() =>
                              setSelectedTermModal({
                                ...t,
                                fullDateStr,
                                iso,
                                year: model.year,
                                yearCanChi: model.yearCanChi,
                              })
                            }
                          >
                            <img
                              src={`/assets/icons/weather/${t.icon}`}
                              alt=""
                              aria-hidden="true"
                            />
                            <span className="year-term-chip__text">
                              <strong>{t.name}</strong>
                              <small>{dateStr}</small>
                            </span>
                            <span className="bento-tooltip" role="tooltip">
                              <strong className="bento-tooltip__title">
                                ✦ Tiết {t.name} ({fullDateStr})
                              </strong>
                              <span className="bento-tooltip__desc">
                                {t.meaning} {t.advice}
                              </span>
                              <span className="bento-tooltip__tag">
                                ✦ Bấm để mở thẻ giải nghĩa Tiết {t.name}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        </section>

        {/* MODAL GIẢI NGHĨA 24 TIẾT KHÍ */}
        <div
          className="day-term-modal"
          id="year-term-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="year-term-modal-title"
          hidden={!selectedTermModal}
        >
          <div
            className="day-term-modal__backdrop"
            aria-hidden="true"
            onClick={() => setSelectedTermModal(null)}
          />
          {selectedTermModal ? (
            <div className="day-term-modal__dialog" role="document">
              <header className="day-term-modal__header">
                <div className="day-term-modal__title-group">
                  <span className="day-term-modal__category">Nhị Thập Tứ Tiết Khí</span>
                  <h3 className="day-term-modal__title" id="year-term-modal-title">
                    Tiết {selectedTermModal.name} • Năm {selectedTermModal.year}
                  </h3>
                </div>
                <button
                  type="button"
                  className="day-term-modal__close"
                  aria-label="Đóng hộp thoại giải nghĩa tiết khí"
                  title="Đóng (Esc)"
                  onClick={() => setSelectedTermModal(null)}
                >
                  <i className="ui-ico ui-ico--close" aria-hidden="true" />
                </button>
              </header>

              <div className="day-term-modal__body">
                <div
                  className="day-term-modal__visual is-zodiac-filtered"
                  data-term-anim={selectedTermModal.animGroup || "wind"}
                >
                  <img
                    src={`/assets/icons/weather/${selectedTermModal.icon}`}
                    alt=""
                  />
                  <strong>{selectedTermModal.season}</strong>
                </div>

                <div className="day-term-modal__content">
                  <div className="day-term-modal__meta-pills">
                    <span className="day-term-modal__pill day-term-modal__pill--highlight">
                      {selectedTermModal.season}
                    </span>
                    <span className="day-term-modal__pill">
                      Khởi tiết: {selectedTermModal.fullDateStr}
                    </span>
                    <span className="day-term-modal__pill">
                      Năm {selectedTermModal.yearCanChi}
                    </span>
                  </div>

                  <div className="day-term-modal__box">
                    <h4 className="day-term-modal__box-title">Ý nghĩa khí tiết</h4>
                    <p className="day-term-modal__desc">{selectedTermModal.meaning}</p>
                  </div>

                  <div className="day-term-modal__box day-term-modal__box--advice">
                    <h4 className="day-term-modal__box-title">
                      Lời khuyên dưỡng sinh &amp; hành sự
                    </h4>
                    <p className="day-term-modal__advice">{selectedTermModal.advice}</p>
                  </div>
                </div>
              </div>

              <footer className="day-term-modal__footer">
                <button
                  type="button"
                  className="btn day-term-modal__btn-close"
                  onClick={() => setSelectedTermModal(null)}
                >
                  Đóng lại
                </button>
                <Link
                  to={`/lich-ngay/${selectedTermModal.iso}`}
                  className="btn day-term-modal__btn-seo"
                  onClick={() => setSelectedTermModal(null)}
                >
                  <span>Xem ngày khởi tiết ({selectedTermModal.fullDateStr})</span>
                  <span aria-hidden="true">
                    <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                  </span>
                </Link>
              </footer>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

export default YearView;
