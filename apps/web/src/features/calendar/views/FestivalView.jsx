"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppLink as Link, useAppNavigate } from "@/lib/navigation.jsx";
import {
  LunarEngine,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";
import {
  ALL_HOLIDAYS_CATALOG,
  toHolidaySlug,
} from "@/features/home/data/holidaysCatalog.js";
import {
  DEFAULT_FEATURED_SLUGS,
  FESTIVAL_REMINDER_STORAGE_KEY,
  HERO_SLUGS,
  HIGHLIGHT_SLUGS,
  HOLIDAY_GUIDES_MAP,
  MAX_YEAR,
  MIN_YEAR,
  WEEKDAY_VN,
  getYearCanChi,
  normalizeSearchText,
  pad2,
  resolveCatalogHolidayDateInYear,
  toIsoDate,
} from "@/features/calendar/data/calendarSharedData.js";

const BATCH_SIZE = 24;
const MOBILE_BATCH_SIZE = 8;

async function copyTextSafe(text) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_err) {
      // Fallback
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch (_err) {
    return false;
  }
}

function buildEventsForYear(year, catalog = ALL_HOLIDAYS_CATALOG) {
  const sourceCatalog = Array.isArray(catalog) && catalog.length > 0 ? catalog : ALL_HOLIDAYS_CATALOG;
  const seenSlugs = new Set();
  const built = [];

  sourceCatalog.forEach((raw, idx) => {
    const resolved = resolveCatalogHolidayDateInYear(raw, year);
    if (!resolved) return;

    const { sYear, sMonth, sDay } = resolved;
    const rawTitle = raw.name?.vi || raw.short_label || `Sự kiện ${idx + 1}`;
    const slug = raw.slug || toHolidaySlug(rawTitle);
    if (seenSlugs.has(slug)) return;
    seenSlugs.add(slug);

    const iso = toIsoDate(sYear, sMonth, sDay);
    const dateObj = new Date(sYear, sMonth - 1, sDay);
    const solarShort = `${pad2(sDay)}/${pad2(sMonth)}`;
    const weekday = WEEKDAY_VN[dateObj.getDay()];
    const info = LunarEngine.getFullDayInfo(sDay, sMonth, sYear);
    const lunarShort = `${pad2(info.lunarDay)}/${pad2(info.lunarMonth)}`;
    const calType = raw.calendar_type === "lunar" ? "lunar" : "solar";
    const isSolarTerm = raw.calendar_type === "solar_term";

    let displayName = rawTitle;
    if (slug === "tet-nguyen-dan-mung-1") {
      displayName = `${rawTitle} ${info.yearCanChi}`;
    }

    const guide = HOLIDAY_GUIDES_MAP[slug] || null;
    const customsText =
      (raw.ritualGuide && String(raw.ritualGuide).trim()) ||
      guide?.customs ||
      (raw.tradition === "buddhism"
        ? "Tĩnh tâm hướng thiện, lễ Phật hoặc tụng kinh niệm Phật tại gia, ăn chay thanh tịnh và làm việc thiện lành hồi hướng bình an."
        : "Dành thời gian sum họp gia đình, gửi lời chúc tốt đẹp đến người thân và khởi sự các dự định tích cực trong khung giờ Hoàng Đạo của ngày.");

    const defaultWishes = [
      `Nhân dịp ${displayName}, chúc bạn và gia đình luôn mạnh khỏe, bình an và gặp thật nhiều may mắn!`,
      `Chúc một ngày ${displayName} thật ý nghĩa, ấm áp yêu thương và trọn vẹn niềm vui bên người thân.`,
    ];

    const isDayOff = Boolean(raw.is_day_off);
    const isMajor = HERO_SLUGS.has(slug);
    const tier = isMajor ? "major" : HIGHLIGHT_SLUGS.has(slug) ? "highlight" : "normal";

    built.push({
      raw,
      id: slug,
      name: rawTitle,
      displayName,
      calType,
      isSolarTerm,
      tradition: raw.tradition || "vietnam",
      sYear,
      sMonth,
      sDay,
      dateObj,
      iso,
      solarShort,
      weekday,
      lunarShort,
      info,
      zodiac: info.zodiacFile || "horse",
      dayOff: isDayOff,
      major: isMajor,
      tier,
      featured: DEFAULT_FEATURED_SLUGS.has(slug),
      majorTag:
        guide?.majorTag ||
        (raw.tradition === "buddhism"
          ? "Đại Lễ Phật Giáo"
          : isDayOff
            ? "Đại Lễ Quốc Gia"
            : "Sự Kiện Tiêu Biểu"),
      shortTag: raw.short_label && raw.short_label !== rawTitle ? raw.short_label : "",
      desc:
        raw.summary ||
        `${displayName} diễn ra vào ${weekday}, ngày ${solarShort}/${sYear} Dương lịch (nhằm ngày ${lunarShort} Âm lịch).`,
      customs: customsText,
      wishes: guide?.wishes?.length ? guide.wishes : defaultWishes,
    });
  });

  built.sort(
    (a, b) =>
      a.dateObj - b.dateObj ||
      Number(b.dayOff) - Number(a.dayOff) ||
      Number(b.major) - Number(a.major)
  );

  if (built.filter((e) => e.featured).length < 10) {
    let count = 0;
    built.forEach((e) => {
      if (e.major || e.dayOff || (e.raw.show_on_grid && count < 18)) {
        e.featured = true;
        count += 1;
      }
    });
  }

  return built;
}

function resolveSmartCountdownTarget(ev, todayParts) {
  const todayStart = new Date(todayParts.year, todayParts.month - 1, todayParts.day);
  let targetDate = new Date(ev.sYear, ev.sMonth - 1, ev.sDay, 0, 0, 0);
  let isRolloverNextYear = false;

  if (targetDate < todayStart) {
    isRolloverNextYear = true;
    const curYear = todayParts.year;
    let cand = resolveCatalogHolidayDateInYear(ev.raw, curYear);
    let candDate = cand
      ? new Date(cand.sYear, cand.sMonth - 1, cand.sDay, 0, 0, 0)
      : null;
    if (!candDate || candDate < todayStart) {
      cand = resolveCatalogHolidayDateInYear(ev.raw, curYear + 1);
      candDate = cand
        ? new Date(cand.sYear, cand.sMonth - 1, cand.sDay, 0, 0, 0)
        : targetDate;
    }
    targetDate = candDate;
  }

  return {
    targetDate,
    isRolloverNextYear,
    diffDaysFromToday: Math.round((targetDate - todayStart) / 86400000),
  };
}

function simulateGrid3(items) {
  const occupied = [];
  const isFree = (r, c) => !(occupied[r] && occupied[r][c] != null);
  const mark = (r, c, rs, cs, idx) => {
    for (let dr = 0; dr < rs; dr += 1) {
      if (!occupied[r + dr]) occupied[r + dr] = [null, null, null];
      for (let dc = 0; dc < cs; dc += 1) {
        occupied[r + dr][c + dc] = idx;
      }
    }
  };

  const placements = [];
  items.forEach((item, idx) => {
    const isMajor = item.tier === "major";
    const isHighlight = item.tier === "highlight";
    const isWide = item.majorWide === true;
    const fillSpan = Number(item.fillSpan || 0);
    const rowSpan = Number(item.rowSpan || 0);

    const cs = isWide ? 3 : fillSpan > 0 ? fillSpan : isMajor || isHighlight ? 2 : 1;
    const rs = isWide ? 1 : rowSpan > 0 ? rowSpan : isMajor ? 2 : 1;
    const forceRight = isMajor && !isWide && item.majorAlign === "right";

    let placed = false;
    for (let r = 0; !placed; r += 1) {
      const colStart = forceRight ? 1 : 0;
      const colEnd = forceRight ? 1 : 3 - cs;
      for (let c = colStart; c <= colEnd; c += 1) {
        let fits = true;
        for (let dr = 0; dr < rs && fits; dr += 1) {
          for (let dc = 0; dc < cs && fits; dc += 1) {
            if (!isFree(r + dr, c + dc)) fits = false;
          }
        }
        if (fits) {
          mark(r, c, rs, cs, idx);
          placements.push({ item, idx, r, c, rs, cs, isMajor, isHighlight, isWide });
          placed = true;
          break;
        }
      }
    }
  });

  return { occupied, placements };
}

function computeBentoTileLayouts(visibleEvents, cols = 3) {
  const layoutMap = new Map();
  if (!visibleEvents.length || cols === 1) return layoutMap;

  const working = visibleEvents.map((ev) => ({
    id: ev.id,
    tier: ev.tier,
    fillSpan: 0,
    rowSpan: 0,
    majorWide: false,
    majorAlign: "",
  }));

  if (cols === 2) {
    const normals = working.filter((t) => t.tier === "normal");
    if (normals.length % 2 === 1 && normals.length > 0) {
      normals[normals.length - 1].fillSpan = 2;
    }
    working.forEach((w) => layoutMap.set(w.id, w));
    return layoutMap;
  }

  let simRowUnits = 0;
  let lastMajorSide = "left";
  working.forEach((t) => {
    if (t.tier === "major") {
      if (simRowUnits === 1) {
        t.majorAlign = "right";
        lastMajorSide = "right";
        simRowUnits = 0;
      } else {
        const useRight = simRowUnits === 0 && lastMajorSide === "left" && working.length > 25;
        t.majorAlign = useRight ? "right" : "left";
        if (useRight) lastMajorSide = "right";
        else lastMajorSide = "left";
        simRowUnits = 0;
      }
    } else {
      const span = t.tier === "highlight" ? 2 : 1;
      simRowUnits = simRowUnits + span > 3 ? span : (simRowUnits + span) % 3;
    }
  });

  for (let pass = 0; pass < 6; pass += 1) {
    const { occupied, placements } = simulateGrid3(working);
    let changed = false;
    for (let i = placements.length - 1; i >= 0; i -= 1) {
      const p = placements[i];
      if (p.isMajor && !p.isWide) {
        const sideCol = p.c === 0 ? 2 : 0;
        const topEmpty = occupied[p.r]?.[sideCol] == null;
        const botEmpty = occupied[p.r + 1]?.[sideCol] == null;
        if (topEmpty && botEmpty) {
          p.item.majorWide = true;
          p.item.majorAlign = "";
          changed = true;
          break;
        }
      }
    }
    if (!changed) break;
  }

  const simAfterWide = simulateGrid3(working);
  simAfterWide.placements.forEach((p) => {
    if (p.isMajor && !p.isWide) {
      const sideCol = p.c === 0 ? 2 : 0;
      const topIdx = simAfterWide.occupied[p.r]?.[sideCol];
      const botIdx = simAfterWide.occupied[p.r + 1]?.[sideCol];
      if (topIdx != null && botIdx == null) {
        const sideItem = working[topIdx];
        if (sideItem && sideItem.tier === "normal") {
          sideItem.rowSpan = 2;
        }
      }
    }
  });

  for (let pass = 0; pass < 8; pass += 1) {
    const { occupied, placements } = simulateGrid3(working);
    let changed = false;
    for (let r = 0; r < occupied.length; r += 1) {
      const row = occupied[r];
      const emptyCount = row.filter((cell) => cell == null).length;
      if (emptyCount === 0 || emptyCount === 3) continue;

      const uniqueIds = [...new Set(row.filter((cell) => cell != null))];
      const rowItems = uniqueIds
        .map((id) => placements[id])
        .filter((p) => p && p.rs === 1);
      if (!rowItems.length) continue;

      const target = rowItems[rowItems.length - 1];
      const nextSpan = Math.min(3, target.cs + emptyCount);
      if (nextSpan > target.cs) {
        target.item.fillSpan = nextSpan;
        changed = true;
        break;
      }
    }
    if (!changed) break;
  }

  working.forEach((w) => layoutMap.set(w.id, w));
  return layoutMap;
}

function buildHolidayPlannerPlans(year) {
  const rawTet = LunarEngine.convertLunar2Solar(1, 1, year, 0);
  const tetConv =
    rawTet && rawTet.sDay > 0 ? rawTet : { sYear: year, sMonth: 2, sDay: 1 };
  const rawHung = LunarEngine.convertLunar2Solar(10, 3, year, 0);
  const hungConv =
    rawHung && rawHung.sDay > 0 ? rawHung : { sYear: year, sMonth: 4, sDay: 18 };

  const analyzeSingle = (dObj) => {
    const w = dObj.getDay();
    if (w === 1) {
      return {
        daysOff: 3,
        tip: "Nghỉ sẵn 3 ngày liên tiếp (T7 → T2), không cần xin phép!",
      };
    }
    if (w === 5) {
      return {
        daysOff: 3,
        tip: "Nghỉ sẵn 3 ngày liên tiếp (T6 → CN), lý tưởng cho chuyến đi ngắn!",
      };
    }
    if (w === 6 || w === 0) {
      return {
        daysOff: 3,
        tip: "Rơi cuối tuần nên được nghỉ bù Thứ Hai → Nghỉ liền 3 ngày!",
      };
    }
    if (w === 2) {
      return {
        daysOff: 1,
        tip: "Xin nghỉ thêm Thứ Hai (1 ngày phép) → Nghỉ 4 ngày liên tiếp (T7 → T3).",
      };
    }
    if (w === 4) {
      return {
        daysOff: 1,
        tip: "Xin nghỉ thêm Thứ Sáu (1 ngày phép) → Nghỉ 4 ngày liên tiếp (T5 → CN).",
      };
    }
    return {
      daysOff: 1,
      tip: "Rơi Thứ Tư giữa tuần — Xin nghỉ T5–T6 (2 ngày phép) để nghỉ 5 ngày liền.",
    };
  };

  const dNewYear = new Date(year, 0, 1);
  const nyPlan = analyzeSingle(dNewYear);

  const dTet1 = new Date(tetConv.sYear, tetConv.sMonth - 1, tetConv.sDay);
  const dTetEve = new Date(tetConv.sYear, tetConv.sMonth - 1, tetConv.sDay - 1);
  const dTet5 = new Date(tetConv.sYear, tetConv.sMonth - 1, tetConv.sDay + 4);
  const tetDaysOff = dTet1.getDay() >= 1 && dTet1.getDay() <= 3 ? 9 : 7;
  const tetTip =
    tetDaysOff >= 9
      ? "Lịch rơi đẹp đầu tuần, dễ nối liền 2 cuối tuần thành kỳ nghỉ đại lễ tới 9 ngày!"
      : "Nghỉ luật định 5 ngày + cuối tuần (~7 ngày). Xin thêm 1–2 ngày phép nếu cần về quê xa.";

  const dHung = new Date(hungConv.sYear, hungConv.sMonth - 1, hungConv.sDay);
  const hungPlan = analyzeSingle(dHung);

  const d304 = new Date(year, 3, 30);
  const w304 = d304.getDay();
  let aprilDaysOff = 4;
  let aprilTip = "Nghỉ sẵn 4 ngày liên tiếp (T5 → CN), không cần dùng phép năm!";
  if (w304 === 1) {
    aprilTip = "Nghỉ sẵn 4 ngày liên tiếp (T7 → T3), không cần ghép phép!";
  } else if (w304 === 2) {
    aprilDaysOff = 2;
    aprilTip =
      "Xin nghỉ thêm Thứ Hai 29/4 (1 ngày phép) → Nghỉ 5 ngày liên tiếp (T7 → T4).";
  } else if (w304 === 3) {
    aprilDaysOff = 2;
    aprilTip =
      "Xin nghỉ thêm Thứ Sáu 02/5 (1 ngày phép) → Nghỉ 5 ngày liên tiếp (T4 → CN).";
  } else if (w304 >= 5 || w304 === 0) {
    aprilTip = "Có ngày nghỉ bù cuối tuần → Nghỉ liền 4 ngày cực thoáng!";
  }

  const d29 = new Date(year, 8, 2);
  const w29 = d29.getDay();
  let sepDaysOff = 4;
  let sepTip =
    "Nối liền cuối tuần (hoặc nghỉ bù) tạo kỳ nghỉ 4 ngày không cần xin phép!";
  if (w29 === 3) {
    sepDaysOff = 2;
    sepTip =
      "Lễ 02/9 rơi Thứ Tư — ghép thêm 2 ngày phép (T5–T6 hoặc T2–T3) để nghỉ liền 5–6 ngày.";
  } else if (w29 === 2) {
    sepTip = "Nghỉ liền 01–02/9 nối T7–CN thành kỳ nghỉ 4 ngày trọn vẹn!";
  } else if (w29 === 4) {
    sepTip = "Nghỉ liền 02–03/9 nối T7–CN thành kỳ nghỉ 4 ngày trọn vẹn!";
  }

  const plans = [
    {
      eventId: "tet-duong-lich",
      title: "Tết Dương Lịch",
      dateRange: `01/01/${year}`,
      weekday: WEEKDAY_VN[dNewYear.getDay()],
      daysBadge: `${nyPlan.daysOff} ngày`,
      tip: nyPlan.tip,
    },
    {
      eventId: "tet-nguyen-dan-mung-1",
      title: "Tết Nguyên Đán",
      dateRange: `${pad2(dTetEve.getDate())}/${pad2(
        dTetEve.getMonth() + 1
      )} – ${pad2(dTet5.getDate())}/${pad2(dTet5.getMonth() + 1)}`,
      weekday: `Mùng 1 rơi ${WEEKDAY_VN[dTet1.getDay()]}`,
      daysBadge: `${tetDaysOff} ngày`,
      tip: tetTip,
    },
    {
      eventId: "gio-to-hung-vuong",
      title: "Giỗ Tổ Hùng Vương",
      dateRange: `${pad2(dHung.getDate())}/${pad2(dHung.getMonth() + 1)}/${year}`,
      weekday: `${WEEKDAY_VN[dHung.getDay()]} • 10/3 ÂL`,
      daysBadge: `${hungPlan.daysOff} ngày`,
      tip: hungPlan.tip,
    },
    {
      eventId: "ngay-giai-phong-mien-nam",
      title: "Lễ 30/4 & 1/5",
      dateRange: `30/04 – 01/05/${year}`,
      weekday: `${WEEKDAY_VN[d304.getDay()]} – ${
        WEEKDAY_VN[new Date(year, 4, 1).getDay()]
      }`,
      daysBadge: `${aprilDaysOff} ngày`,
      tip: aprilTip,
    },
    {
      eventId: "quoc-khanh-viet-nam",
      title: "Quốc Khánh 2/9",
      dateRange: `02/09/${year}`,
      weekday: `${WEEKDAY_VN[d29.getDay()]} (+1 ngày liền kề)`,
      daysBadge: `${sepDaysOff} ngày`,
      tip: sepTip,
    },
  ];

  const totalDays =
    nyPlan.daysOff + tetDaysOff + hungPlan.daysOff + aprilDaysOff + sepDaysOff;

  return { plans, totalDaysLabel: `~${totalDays} ngày` };
}

export function FestivalView({ holidaysCatalog = null } = {}) {
  const navigate = useAppNavigate();
  const effectiveCatalog =
    Array.isArray(holidaysCatalog) && holidaysCatalog.length > 0
      ? holidaysCatalog
      : ALL_HOLIDAYS_CATALOG;

  const [todayParts, setTodayParts] = useState(() => readSsrAnchoredVietnamParts());
  const [isHydrated, setIsHydrated] = useState(false);
  const [viewportCols, setViewportCols] = useState(3);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [upcomingMobileIdx, setUpcomingMobileIdx] = useState(0);

  const [activeYear, setActiveYear] = useState(() => readSsrAnchoredVietnamParts().year);
  const [activeEventId, setActiveEventId] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [activeMonth, setActiveMonth] = useState("all");
  const [activeQuarter, setActiveQuarter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleBatch, setVisibleBatch] = useState(0);

  const [pickerTab, setPickerTab] = useState("upcoming");
  const [pickerSearch, setPickerSearch] = useState("");
  const [yearSearch, setYearSearch] = useState("");

  const [remindersMap, setRemindersMap] = useState({});
  const [timerParts, setTimerParts] = useState({
    days: "--",
    hours: "--",
    minutes: "--",
    seconds: "--",
  });
  const [shareCopied, setShareCopied] = useState(false);
  const [guideModalEvent, setGuideModalEvent] = useState(null);
  const [copiedWishIdx, setCopiedWishIdx] = useState(-1);

  const festivalRootRef = useRef(null);
  const countdownBarRef = useRef(null);
  const upcomingStripRef = useRef(null);
  const countdownDropdownRef = useRef(null);
  const yearDropdownRef = useRef(null);
  const heroCardRef = useRef(null);
  const bentoBoxRef = useRef(null);

  const syncUrlState = useCallback(
    (year, eventId) => {
      if (typeof window === "undefined") return;
      try {
        const url = new URL(window.location.href);
        if (Number(year) === todayParts.year) url.searchParams.delete("year");
        else url.searchParams.set("year", String(year));

        if (eventId) url.searchParams.set("event", eventId);
        else url.searchParams.delete("event");

        window.history.replaceState(
          { year, eventId },
          "",
          `${url.pathname}${url.search}${url.hash}`
        );
      } catch (_err) {
        // Bỏ qua
      }
    },
    [todayParts.year]
  );

  useEffect(() => {
    setIsHydrated(true);
    const live = getVietnamDateParts();
    setTodayParts((prev) => (prev.isoDate === live.isoDate ? prev : live));

    const computeCols = () => {
      const w = window.innerWidth;
      setViewportCols(w <= 575 ? 1 : w <= 991 ? 2 : 3);
      setIsMobileViewport(w < 768);
    };
    computeCols();

    // Đo chính xác chiều cao thanh đếm ngược để thẻ Hero sticky cột trái luôn có khoảng hở đẹp
    const syncCountdownHeight = () => {
      const barEl = countdownBarRef.current;
      const rootEl = festivalRootRef.current;
      if (!barEl || !rootEl) return;
      const h = Math.round(barEl.getBoundingClientRect().height);
      if (h > 40) {
        rootEl.style.setProperty("--countdown-exact-h", `${h}px`);
      }
    };
    syncCountdownHeight();
    const countdownRo =
      typeof ResizeObserver === "function" && countdownBarRef.current
        ? new ResizeObserver(syncCountdownHeight)
        : null;
    if (countdownRo && countdownBarRef.current) {
      countdownRo.observe(countdownBarRef.current);
    }

    try {
      const savedReminders = window.localStorage.getItem(FESTIVAL_REMINDER_STORAGE_KEY);
      if (savedReminders) {
        const parsed = JSON.parse(savedReminders);
        if (parsed && typeof parsed === "object") setRemindersMap(parsed);
      }
    } catch (_err) {
      // Bỏ qua
    }

    const params = new URLSearchParams(window.location.search);
    const urlYear = Number(params.get("year"));
    const urlEvent = params.get("event") || "";
    if (Number.isInteger(urlYear) && urlYear >= MIN_YEAR && urlYear <= MAX_YEAR) {
      setActiveYear(urlYear);
    } else {
      setActiveYear(live.year);
    }
    if (urlEvent) {
      setActiveEventId(urlEvent);
    }

    const handleDocClick = (e) => {
      if (
        countdownDropdownRef.current?.open &&
        !countdownDropdownRef.current.contains(e.target)
      ) {
        countdownDropdownRef.current.removeAttribute("open");
      }
      if (
        yearDropdownRef.current?.open &&
        !yearDropdownRef.current.contains(e.target)
      ) {
        yearDropdownRef.current.removeAttribute("open");
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") {
        setGuideModalEvent(null);
        countdownDropdownRef.current?.removeAttribute("open");
        yearDropdownRef.current?.removeAttribute("open");
      }
    };
    const handleConverterJump = (e) => {
      if (!e?.detail?.year) return;
      const y = Math.min(MAX_YEAR, Math.max(MIN_YEAR, Number(e.detail.year)));
      setActiveYear(y);
      setVisibleBatch(0);
    };

    window.addEventListener("resize", computeCols, { passive: true });
    document.addEventListener("click", handleDocClick);
    document.addEventListener("keydown", handleEsc);
    window.addEventListener("converter-jump-to-date", handleConverterJump);
    return () => {
      countdownRo?.disconnect();
      window.removeEventListener("resize", computeCols);
      document.removeEventListener("click", handleDocClick);
      document.removeEventListener("keydown", handleEsc);
      window.removeEventListener("converter-jump-to-date", handleConverterJump);
    };
  }, []);

  const currentYearEvents = useMemo(
    () => buildEventsForYear(activeYear, effectiveCatalog),
    [activeYear, effectiveCatalog]
  );

  const activeEvent = useMemo(() => {
    const todayIso = todayParts.isoDate;
    return (
      currentYearEvents.find((e) => e.id === activeEventId) ||
      currentYearEvents.find((e) => e.iso >= todayIso) ||
      currentYearEvents.find((e) => e.id === "tet-nguyen-dan-mung-1") ||
      currentYearEvents[0]
    );
  }, [currentYearEvents, activeEventId, todayParts.isoDate]);

  const smartCountdown = useMemo(
    () => (activeEvent ? resolveSmartCountdownTarget(activeEvent, todayParts) : null),
    [activeEvent, todayParts]
  );

  const targetIsoDateTime = useMemo(() => {
    if (!smartCountdown) return "";
    const d = smartCountdown.targetDate;
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T00:00:00+07:00`;
  }, [smartCountdown]);

  useEffect(() => {
    if (!isHydrated || !targetIsoDateTime) return undefined;

    const tick = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      const diffSec = Math.max(
        0,
        Math.floor((new Date(targetIsoDateTime).getTime() - Date.now()) / 1000)
      );
      setTimerParts({
        days: pad2(Math.floor(diffSec / 86400)),
        hours: pad2(Math.floor((diffSec % 86400) / 3600)),
        minutes: pad2(Math.floor((diffSec % 3600) / 60)),
        seconds: pad2(diffSec % 60),
      });
    };

    tick();
    const id = window.setInterval(tick, 1000);
    const onVis = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [isHydrated, targetIsoDateTime]);

  const upcomingShowcase = useMemo(() => {
    const enriched = currentYearEvents
      .map((ev) => ({ ev, smart: resolveSmartCountdownTarget(ev, todayParts) }))
      .sort((a, b) => a.smart.diffDaysFromToday - b.smart.diffDaysFromToday);

    const nearest3 = enriched.slice(0, 3);
    const seen = new Set(nearest3.map((item) => item.ev.id));
    const majorExtras = enriched
      .filter((item) => !seen.has(item.ev.id) && (item.ev.major || item.ev.dayOff || item.ev.featured))
      .slice(0, 3);

    return [...nearest3, ...majorExtras];
  }, [currentYearEvents, todayParts]);

  const handleUpcomingScroll = useCallback(() => {
    const el = upcomingStripRef.current;
    if (!el || upcomingShowcase.length <= 1) return;
    const firstCard = el.querySelector(".festival-upcoming-bar__item");
    const stepW = firstCard ? firstCard.getBoundingClientRect().width + 10 : el.clientWidth * 0.84;
    if (stepW <= 0) return;
    const idx = Math.min(
      upcomingShowcase.length - 1,
      Math.max(0, Math.round(el.scrollLeft / stepW))
    );
    setUpcomingMobileIdx(idx);
  }, [upcomingShowcase.length]);

  const scrollUpcomingBy = useCallback(
    (delta) => {
      const el = upcomingStripRef.current;
      if (!el || upcomingShowcase.length <= 1) return;
      const targetIdx = Math.min(
        upcomingShowcase.length - 1,
        Math.max(0, upcomingMobileIdx + delta)
      );
      const cards = el.querySelectorAll(".festival-upcoming-bar__item");
      if (cards[targetIdx]) {
        cards[targetIdx].scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
        setUpcomingMobileIdx(targetIdx);
      }
    },
    [upcomingMobileIdx, upcomingShowcase.length]
  );

  const pickerOptions = useMemo(() => {
    const q = normalizeSearchText(pickerSearch);
    const enriched = currentYearEvents
      .map((ev) => {
        const smart = resolveSmartCountdownTarget(ev, todayParts);
        const d = smart.targetDate;
        return {
          ev,
          smart,
          dispDate: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`,
        };
      })
      .sort((a, b) => a.smart.diffDaysFromToday - b.smart.diffDaysFromToday);

    return enriched.filter(({ ev, smart, dispDate }, idx) => {
      if (q) {
        return normalizeSearchText(
          `${ev.displayName} ${dispDate} ${ev.lunarShort}`
        ).includes(q);
      }
      if (pickerTab === "upcoming") {
        return smart.diffDaysFromToday <= 150 || ev.major || idx < 12;
      }
      if (pickerTab === "lunar") return ev.calType === "lunar";
      if (pickerTab === "solar") return ev.calType === "solar";
      return true;
    });
  }, [currentYearEvents, todayParts, pickerSearch, pickerTab]);

  const yearOptions = useMemo(() => {
    const q = normalizeSearchText(yearSearch);
    const rows = [];
    for (let y = MIN_YEAR; y <= MAX_YEAR; y += 1) {
      const canChi = getYearCanChi(y);
      if (q && !normalizeSearchText(`${y} ${canChi}`).includes(q)) continue;
      rows.push({ y, canChi });
    }
    return rows;
  }, [yearSearch]);

  const monthsWithMajorSet = useMemo(
    () =>
      new Set(
        currentYearEvents
          .filter((e) => e.major || e.dayOff)
          .map((e) => String(e.sMonth))
      ),
    [currentYearEvents]
  );

  const { counts, matchingEvents, visibleEvents, isFilteringSpecific } = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    const todayIso = todayParts.isoDate;
    const filtering =
      activeFilter !== "all" ||
      activeMonth !== "all" ||
      activeQuarter !== "all" ||
      Boolean(q);

    let cAll = 0;
    let cDayoff = 0;
    let cLunar = 0;
    let cSolar = 0;
    let cBuddhism = 0;
    let cUpcoming = 0;
    const matched = [];

    currentYearEvents.forEach((ev) => {
      const inMonth =
        activeMonth !== "all"
          ? String(ev.sMonth) === String(activeMonth)
          : activeQuarter === "all" ||
            String(Math.ceil(ev.sMonth / 3)) === String(activeQuarter);

      const matchQ =
        !q ||
        normalizeSearchText(
          `${ev.displayName} ${ev.desc} ${ev.solarShort} ${ev.lunarShort} ${
            ev.shortTag || ""
          }`
        ).includes(q);

      if (inMonth && matchQ) {
        cAll += 1;
        if (ev.dayOff) cDayoff += 1;
        if (ev.calType === "lunar") cLunar += 1;
        if (ev.calType === "solar") cSolar += 1;
        if (ev.tradition === "buddhism") cBuddhism += 1;
        if (ev.iso >= todayIso) cUpcoming += 1;
      }

      let ok = inMonth && matchQ;
      if (activeFilter === "dayoff" && !ev.dayOff) ok = false;
      if (activeFilter === "lunar" && ev.calType !== "lunar") ok = false;
      if (activeFilter === "solar" && ev.calType !== "solar") ok = false;
      if (activeFilter === "buddhism" && ev.tradition !== "buddhism") ok = false;
      if (activeFilter === "upcoming" && ev.iso < todayIso) ok = false;

      if (ok) matched.push(ev);
    });

    let visible = [];
    if (isMobileViewport) {
      const mobileLimit = MOBILE_BATCH_SIZE * (visibleBatch + 1);
      visible = matched.slice(0, mobileLimit);
    } else if (!filtering) {
      const featuredSet = new Set();
      const featured = matched.filter((e) => e.featured);
      const extras = matched.filter((e) => !e.featured);
      featured.forEach((e) => featuredSet.add(e.id));
      extras.slice(0, visibleBatch * BATCH_SIZE).forEach((e) => featuredSet.add(e.id));
      visible = matched.filter((e) => featuredSet.has(e.id));
    } else {
      visible = matched.slice(0, BATCH_SIZE * (visibleBatch + 1));
    }

    return {
      counts: {
        all: cAll,
        dayoff: cDayoff,
        lunar: cLunar,
        solar: cSolar,
        buddhism: cBuddhism,
        upcoming: cUpcoming,
      },
      matchingEvents: matched,
      visibleEvents: visible,
      isFilteringSpecific: filtering,
    };
  }, [
    currentYearEvents,
    searchQuery,
    todayParts.isoDate,
    activeFilter,
    activeMonth,
    activeQuarter,
    visibleBatch,
    isMobileViewport,
  ]);

  const tileLayoutsMap = useMemo(
    () => computeBentoTileLayouts(visibleEvents, viewportCols),
    [visibleEvents, viewportCols]
  );

  const summaryMoonInfo = useMemo(() => {
    const isCurrentYear = activeYear === todayParts.year;
    const startCursor = isCurrentYear
      ? new Date(todayParts.year, todayParts.month - 1, todayParts.day)
      : new Date(activeYear, 0, 1);

    let nextNewMoon = null;
    let nextFullMoon = null;

    for (let offset = 0; offset <= 35 && (!nextNewMoon || !nextFullMoon); offset += 1) {
      const d = new Date(
        startCursor.getFullYear(),
        startCursor.getMonth(),
        startCursor.getDate() + offset
      );
      const info = LunarEngine.getFullDayInfo(
        d.getDate(),
        d.getMonth() + 1,
        d.getFullYear()
      );
      if (!nextNewMoon && info.lunarDay === 1) {
        nextNewMoon = {
          iso: toIsoDate(d.getFullYear(), d.getMonth() + 1, d.getDate()),
          dateStr: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`,
          label: isCurrentYear ? `Mùng 1/${info.lunarMonth} ÂL` : "Mùng 1 đầu năm",
        };
      }
      if (!nextFullMoon && info.lunarDay === 15) {
        nextFullMoon = {
          iso: toIsoDate(d.getFullYear(), d.getMonth() + 1, d.getDate()),
          dateStr: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`,
          label: isCurrentYear ? `Rằm T.${info.lunarMonth} ÂL` : "Rằm đầu năm",
        };
      }
    }

    return { nextNewMoon, nextFullMoon };
  }, [activeYear, todayParts]);

  const plannerData = useMemo(() => buildHolidayPlannerPlans(activeYear), [activeYear]);

  const handleSelectEvent = (
    eventId,
    { scrollHero = false, navigateIfAlreadyActive = false } = {}
  ) => {
    const ev = currentYearEvents.find((e) => e.id === eventId);
    if (!ev) return;

    if (navigateIfAlreadyActive && activeEvent?.id === ev.id) {
      navigate(`/lich-ngay/${ev.iso}`);
      return;
    }

    setActiveEventId(ev.id);
    syncUrlState(activeYear, ev.id);
    if (scrollHero) {
      heroCardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  const handleYearChange = (nextYear) => {
    const clamped = Math.min(MAX_YEAR, Math.max(MIN_YEAR, Number(nextYear) || todayParts.year));
    setActiveYear(clamped);
    setVisibleBatch(0);
    syncUrlState(clamped, activeEventId);
    yearDropdownRef.current?.removeAttribute("open");
  };

  const reminderKey =
    activeEvent && smartCountdown
      ? `${activeEvent.id}::${smartCountdown.targetDate.getFullYear()}`
      : "";
  const isReminded = Boolean(reminderKey && remindersMap[reminderKey]);

  const toggleReminder = () => {
    if (!activeEvent || !smartCountdown || !reminderKey) return;
    const nextMap = { ...remindersMap };
    if (nextMap[reminderKey]) {
      delete nextMap[reminderKey];
    } else {
      const tDate = smartCountdown.targetDate;
      const rDate = new Date(tDate.getFullYear(), tDate.getMonth(), tDate.getDate() - 3);
      nextMap[reminderKey] = {
        eventId: activeEvent.id,
        title: activeEvent.displayName,
        eventDate: toIsoDate(tDate.getFullYear(), tDate.getMonth() + 1, tDate.getDate()),
        remindDate: toIsoDate(rDate.getFullYear(), rDate.getMonth() + 1, rDate.getDate()),
      };
    }
    setRemindersMap(nextMap);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(
          FESTIVAL_REMINDER_STORAGE_KEY,
          JSON.stringify(nextMap)
        );
      } catch (_err) {
        // Bỏ qua
      }
    }
  };

  const handleShareCountdown = async () => {
    if (typeof window === "undefined" || !activeEvent) return;
    const url = new URL(window.location.href);
    url.searchParams.set("year", String(activeYear));
    url.searchParams.set("event", activeEvent.id);
    const ok = await copyTextSafe(url.toString());
    if (ok) {
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2200);
    }
  };

  const countdownTargetInfo = useMemo(() => {
    if (!activeEvent || !smartCountdown) return null;
    const d = smartCountdown.targetDate;
    const tY = d.getFullYear();
    const tM = d.getMonth() + 1;
    const tD = d.getDate();
    const dispDate = `${pad2(tD)}/${pad2(tM)}/${tY}`;
    const lInfo = LunarEngine.getFullDayInfo(tD, tM, tY);

    const rolloverTag =
      smartCountdown.diffDaysFromToday === 0
        ? `Đang diễn ra hôm nay (${dispDate})`
        : smartCountdown.isRolloverNextYear
          ? `Kỳ lễ tiếp theo (${tY}) • Còn ${smartCountdown.diffDaysFromToday} ngày`
          : `Sắp diễn ra • Còn ${smartCountdown.diffDaysFromToday} ngày`;

    const todayStart = new Date(
      todayParts.year,
      todayParts.month - 1,
      todayParts.day
    );
    const diffInYear = Math.round((activeEvent.dateObj - todayStart) / 86400000);
    const heroCountdown =
      diffInYear > 0
        ? `Còn ${diffInYear} ngày`
        : diffInYear < 0
          ? `Kỳ tới • ${smartCountdown.diffDaysFromToday} ngày`
          : "Diễn ra hôm nay";

    return {
      dispDate,
      rolloverTag,
      heroCountdown,
      solarText: `${WEEKDAY_VN[d.getDay()]}, ngày ${pad2(tD)} tháng ${pad2(
        tM
      )} năm ${tY} Dương lịch`,
      lunarText: `Nhằm ngày ${pad2(lInfo.lunarDay)}/${pad2(
        lInfo.lunarMonth
      )} Âm lịch (Năm ${lInfo.yearCanChi} • Ngày ${lInfo.dayCanChi} – ${lInfo.dayNapAm})`,
    };
  }, [activeEvent, smartCountdown, todayParts]);

  const realCurrentQuarter = String(Math.floor((todayParts.month - 1) / 3) + 1);
  const remainingCount = matchingEvents.length - visibleEvents.length;

  return (
    <div className="container" id="festival-calendar-root" aria-busy="false">
      <style
        dangerouslySetInnerHTML={{
          __html: `.container .container#festival-calendar-root { max-width: 100%; padding-inline: 0; }`,
        }}
      />
      <section
        ref={festivalRootRef}
        className="festival-cal"
        id="festival-cal-app"
        aria-label="Không gian Sự kiện, Lễ Tết và Đồng hồ đếm ngược"
        data-active-year={String(activeYear)}
        data-active-filter={activeFilter}
        data-active-month={activeMonth}
        data-active-quarter={activeQuarter}
        data-active-event={activeEvent?.id || ""}
        data-picker-tab={pickerTab}
        data-expanded={String(visibleBatch > 0)}
      >
        {/* ==================== TẦNG 1 (STICKY): ĐỒNG HỒ ĐẾM NGƯỢC ==================== */}
        <section
          ref={countdownBarRef}
          className="festival-countdown-bar"
          id="festival-countdown-bar"
          aria-label="Đồng hồ đếm ngược thời gian thực đến sự kiện"
          itemScope
          itemType="https://schema.org/Event"
        >
          <div className="festival-countdown-bar__info">
            <div className="festival-countdown-bar__top-row">
              <span className="festival-countdown-bar__badge">
                <span className="festival-countdown-bar__pulse-dot" aria-hidden="true" />
                <span id="festival-countdown-rollover-tag">
                  {countdownTargetInfo?.rolloverTag || "Sắp diễn ra"}
                </span>
              </span>

              <div className="festival-countdown-bar__selector">
                <span className="festival-countdown-bar__select-label" id="festival-picker-label">
                  <i className="festival-svg-icon festival-svg-icon--target" aria-hidden="true" />
                  <span>Sự kiện:</span>
                </span>

                <details
                  ref={countdownDropdownRef}
                  className="festival-picker"
                  id="festival-countdown-dropdown"
                >
                  <summary
                    className="festival-picker__summary"
                    aria-labelledby="festival-picker-label festival-picker-current-name festival-picker-current-date"
                    aria-controls="festival-picker-popover"
                  >
                    <span className="festival-picker__summary-name" id="festival-picker-current-name">
                      {activeEvent?.displayName || "---"}
                    </span>
                    <span className="festival-picker__summary-date" id="festival-picker-current-date">
                      {countdownTargetInfo?.dispDate || "--/--/----"}
                    </span>
                    <img
                      src="/assets/icons/arrow-down.svg"
                      alt=""
                      aria-hidden="true"
                      className="festival-picker__arrow icon"
                    />
                  </summary>

                  <div className="festival-picker__popover" id="festival-picker-popover">
                    <div className="festival-picker__search-box">
                      <label htmlFor="festival-picker-search" className="festival-picker__sr-only">
                        Tìm sự kiện đếm ngược
                      </label>
                      <input
                        type="search"
                        id="festival-picker-search"
                        className="festival-picker__search-input"
                        placeholder="Tìm sự kiện, ngày lễ (VD: Tết, 2/9)..."
                        autoComplete="off"
                        value={pickerSearch}
                        onChange={(e) => setPickerSearch(e.target.value)}
                      />
                    </div>

                    <div
                      className="festival-picker__tabs"
                      role="tablist"
                      aria-label="Lọc danh sách sự kiện đếm ngược"
                    >
                      {[
                        { key: "upcoming", label: "Sắp tới" },
                        { key: "lunar", label: "Âm lịch" },
                        { key: "solar", label: "Dương lịch" },
                      ].map((tab) => {
                        const isSel = pickerTab === tab.key;
                        return (
                          <button
                            key={tab.key}
                            type="button"
                            role="tab"
                            aria-selected={isSel}
                            tabIndex={isSel ? 0 : -1}
                            className={`festival-picker__tab${isSel ? " is-active" : ""}`}
                            data-picker-filter={tab.key}
                            onClick={() => setPickerTab(tab.key)}
                          >
                            {tab.label}
                          </button>
                        );
                      })}
                    </div>

                    <ul
                      className="festival-picker__list"
                      id="festival-picker-list"
                      role="listbox"
                      aria-label="Danh sách sự kiện đếm ngược"
                    >
                      {pickerOptions.map(({ ev, dispDate }) => {
                        const isSel = ev.id === activeEvent?.id;
                        return (
                          <li key={ev.id} role="presentation">
                            <button
                              type="button"
                              role="option"
                              aria-selected={isSel}
                              className={`festival-picker__option${isSel ? " is-selected" : ""}`}
                              data-pick-event-id={ev.id}
                              onClick={() => {
                                handleSelectEvent(ev.id);
                                countdownDropdownRef.current?.removeAttribute("open");
                              }}
                            >
                              <span className="festival-picker__opt-name">{ev.displayName}</span>
                              <small className="festival-picker__opt-date">{dispDate}</small>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    <p className="festival-picker__foot" id="festival-picker-foot">
                      {pickerSearch
                        ? `Tìm thấy ${pickerOptions.length} sự kiện khớp từ khóa`
                        : `Hiển thị ${pickerOptions.length} sự kiện trong chu kỳ 12 tháng tới`}
                    </p>
                  </div>
                </details>
              </div>
            </div>

            <h2
              className="festival-countdown-bar__heading"
              id="festival-countdown-heading"
              aria-live="polite"
              aria-atomic="true"
            >
              Thời gian còn lại đến{" "}
              <strong itemProp="name" id="festival-countdown-event-name">
                {activeEvent?.displayName || "---"}
              </strong>
            </h2>

            <div className="festival-countdown-bar__subtitles" id="festival-countdown-date-detail">
              <p className="festival-countdown-bar__sub-line" id="festival-countdown-full-solar">
                <img
                  src="/assets/icons/calendarRange.svg"
                  alt=""
                  aria-hidden="true"
                  className="festival-countdown-bar__sub-icon icon"
                />
                <span id="festival-countdown-solar-text">
                  {countdownTargetInfo?.solarText || "---"}
                </span>
              </p>
              <p
                className="festival-countdown-bar__sub-line festival-countdown-bar__sub-line--lunar"
                id="festival-countdown-full-lunar"
              >
                <img
                  src="/assets/icons/fengshui/hac-dao.svg"
                  alt=""
                  aria-hidden="true"
                  className="festival-countdown-bar__sub-icon festival-countdown-bar__sub-icon--zodiac"
                />
                <span id="festival-countdown-lunar-text">
                  {countdownTargetInfo?.lunarText || "---"}
                </span>
              </p>
            </div>

            <div className="festival-countdown-bar__actions">
              <button
                type="button"
                className={`festival-countdown-bar__action-btn${isReminded ? " is-active" : ""}`}
                id="festival-remind-btn"
                aria-pressed={isReminded}
                onClick={toggleReminder}
              >
                <i className="festival-svg-icon festival-svg-icon--bell" aria-hidden="true" />
                <span id="festival-remind-label">
                  {isReminded ? "Đã bật nhắc trước 3 ngày" : "Nhắc trước 3 ngày"}
                </span>
              </button>

              <button
                type="button"
                className={`festival-countdown-bar__action-btn${shareCopied ? " is-copied" : ""}`}
                id="festival-share-btn"
                onClick={handleShareCountdown}
              >
                <i className="festival-svg-icon festival-svg-icon--share" aria-hidden="true" />
                <span id="festival-share-label">
                  {shareCopied ? "Đã sao chép link!" : "Chia sẻ đếm ngược"}
                </span>
              </button>
            </div>
          </div>

          <div className="festival-countdown-bar__clock-wrap">
            <time
              id="festival-master-timer"
              className="festival-countdown-bar__timer"
              itemProp="startDate"
              dateTime={targetIsoDateTime || `${activeYear}-01-01T00:00:00+07:00`}
              role="timer"
              aria-live="off"
              aria-atomic="true"
              data-target-iso={targetIsoDateTime}
            >
              <span className="festival-countdown-bar__unit">
                <strong className="festival-countdown-bar__num" data-timer-part="days">
                  {timerParts.days}
                </strong>
                <span className="festival-countdown-bar__unit-label">Ngày</span>
              </span>
              <span className="festival-countdown-bar__sep" aria-hidden="true">
                :
              </span>
              <span className="festival-countdown-bar__unit">
                <strong className="festival-countdown-bar__num" data-timer-part="hours">
                  {timerParts.hours}
                </strong>
                <span className="festival-countdown-bar__unit-label">Giờ</span>
              </span>
              <span className="festival-countdown-bar__sep" aria-hidden="true">
                :
              </span>
              <span className="festival-countdown-bar__unit">
                <strong className="festival-countdown-bar__num" data-timer-part="minutes">
                  {timerParts.minutes}
                </strong>
                <span className="festival-countdown-bar__unit-label">Phút</span>
              </span>
              <span className="festival-countdown-bar__sep" aria-hidden="true">
                :
              </span>
              <span className="festival-countdown-bar__unit festival-countdown-bar__unit--sec">
                <strong
                  className="festival-countdown-bar__num festival-countdown-bar__num--sec"
                  data-timer-part="seconds"
                >
                  {timerParts.seconds}
                </strong>
                <span className="festival-countdown-bar__unit-label">Giây</span>
              </span>
            </time>
          </div>
        </section>

        {/* ==================== TẦNG 2: DẢI ĐẠI LỄ & SỰ KIỆN SẮP TỚI NHẤT ==================== */}
        <section className="festival-upcoming-bar" aria-label="Đại lễ và sự kiện sắp diễn ra gần nhất">
          <div className="festival-upcoming-bar__head">
            <div className="festival-upcoming-bar__label">
              <img
                src="/assets/icons/fengshui/hoang-dao.svg"
                alt=""
                aria-hidden="true"
                className="festival-upcoming-bar__icon"
              />
              <span>Đại lễ sắp tới:</span>
            </div>

            {upcomingShowcase.length > 1 ? (
              <div className="festival-upcoming-bar__mobile-nav">
                <span className="festival-upcoming-bar__mobile-count">
                  {upcomingMobileIdx + 1} / {upcomingShowcase.length}
                </span>
                <button
                  type="button"
                  className="festival-upcoming-bar__arrow"
                  aria-label="Đại lễ trước"
                  disabled={upcomingMobileIdx <= 0}
                  onClick={() => scrollUpcomingBy(-1)}
                >
                  ‹
                </button>
                <button
                  type="button"
                  className="festival-upcoming-bar__arrow"
                  aria-label="Đại lễ tiếp theo"
                  disabled={upcomingMobileIdx >= upcomingShowcase.length - 1}
                  onClick={() => scrollUpcomingBy(1)}
                >
                  ›
                </button>
              </div>
            ) : null}
          </div>

          <div
            ref={upcomingStripRef}
            className="festival-upcoming-bar__list"
            id="festival-upcoming-strip"
            role="group"
            aria-label="Chọn nhanh đại lễ và sự kiện sắp diễn ra"
            onScroll={handleUpcomingScroll}
          >
            {upcomingShowcase.map(({ ev, smart }, idx) => {
              const d = smart.targetDate;
              const dateStr = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
              const daysText =
                smart.diffDaysFromToday === 0
                  ? "Hôm nay"
                  : `Còn ${smart.diffDaysFromToday} ngày`;
              const typeSub = ev.isSolarTerm
                ? "Tiết khí"
                : ev.calType === "lunar"
                  ? `${ev.lunarShort} ÂL`
                  : "Dương lịch";
              return (
                <button
                  key={ev.id}
                  type="button"
                  className={`festival-upcoming-bar__item${
                    ev.id === activeEvent?.id ? " is-active" : ""
                  }${idx >= 3 ? " festival-upcoming-bar__item--mobile-extra" : ""}`}
                  data-pick-upcoming={ev.id}
                  onClick={() => handleSelectEvent(ev.id, { navigateIfAlreadyActive: true })}
                >
                  <span className="festival-upcoming-bar__item-main">
                    <strong>{ev.displayName}</strong>
                    <small>
                      {dateStr} • {typeSub}
                    </small>
                  </span>
                  <span className="festival-upcoming-bar__days">{daysText}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ==================== TẦNG 3: HERO TIÊU ĐIỂM (TRÁI) & LƯỚI SỰ KIỆN (PHẢI) ==================== */}
        <div className="festival-cal__workspace">
          <aside
            className="festival-cal__sticky-left"
            aria-label="Khung thông tin tiêu điểm sự kiện đang chọn"
          >
            {activeEvent ? (
              <article
                ref={heroCardRef}
                className="festival-hero"
                id="festival-hero-card"
                aria-label="Chi tiết sự kiện đang chọn"
              >
                <div className="festival-hero__top">
                  <div className="festival-hero__badges">
                    <span className="festival-hero__pill" id="festival-hero-countdown">
                      {countdownTargetInfo?.heroCountdown || "---"}
                    </span>
                    <span
                      className="festival-hero__type-badge"
                      id="festival-hero-type"
                      data-calendar-type={activeEvent.calType}
                    >
                      <i
                        className={`festival-cal__dot festival-cal__dot--${
                          activeEvent.tradition === "buddhism"
                            ? "buddhism"
                            : activeEvent.calType === "lunar"
                              ? "lunar"
                              : "solar"
                        }`}
                        aria-hidden="true"
                      />
                      <span id="festival-hero-type-text">
                        {activeEvent.tradition === "buddhism"
                          ? "Lễ Phật giáo"
                          : activeEvent.isSolarTerm
                            ? "Tiết khí"
                            : activeEvent.calType === "lunar"
                              ? activeEvent.major
                                ? "Đại lễ Âm lịch"
                                : "Lễ Âm lịch"
                              : activeEvent.major
                                ? "Đại lễ Dương lịch"
                                : "Lễ Dương lịch"}
                      </span>
                    </span>
                  </div>

                  <div className="festival-hero__date-row">
                    <time
                      dateTime={activeEvent.iso}
                      className="festival-hero__solar"
                      id="festival-hero-solar"
                    >
                      {activeEvent.solarShort}
                    </time>
                    <div className="festival-hero__weekday-group">
                      <strong className="festival-hero__weekday" id="festival-hero-weekday">
                        {activeEvent.weekday}
                      </strong>
                      <span className="festival-hero__year" id="festival-hero-year">
                        Năm {activeEvent.sYear} ({activeEvent.info.yearCanChi})
                      </span>
                    </div>
                  </div>

                  <h2 className="festival-hero__title" id="festival-hero-title">
                    {activeEvent.displayName}
                  </h2>
                  <p className="festival-hero__lunar" id="festival-hero-lunar">
                    Nhằm ngày <strong>{activeEvent.lunarShort} Âm lịch</strong> (Ngày{" "}
                    {activeEvent.info.dayCanChi} • {activeEvent.info.dayNapAm})
                  </p>
                </div>

                <div className="festival-hero__detail-box">
                  <p className="festival-hero__desc" id="festival-hero-desc">
                    {activeEvent.desc}
                  </p>
                  <div className="festival-hero__hours-line">
                    <span className="festival-hero__hours-label">
                      Giờ Hoàng Đạo trong ngày:
                    </span>
                    <strong className="festival-hero__hours-val" id="festival-hero-hours">
                      {activeEvent.info.goodHoursStr}
                    </strong>
                  </div>
                </div>

                <footer className="festival-hero__footer">
                  <div className="festival-hero__actions">
                    <button
                      type="button"
                      className="festival-hero__link festival-hero__link--primary"
                      id="festival-hero-guide-btn"
                      aria-haspopup="dialog"
                      aria-controls="festival-guide-modal"
                      onClick={() => {
                        setCopiedWishIdx(-1);
                        setGuideModalEvent(activeEvent);
                      }}
                    >
                      <span>Phong tục &amp; Lời chúc</span>
                      <span aria-hidden="true">
                        <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                      </span>
                    </button>
                    <Link
                      to={`/lich-ngay/${activeEvent.iso}`}
                      className="festival-hero__link"
                      id="festival-hero-link"
                    >
                      <span>Mở tờ lịch ngày này</span>
                      <span aria-hidden="true">
                        <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                      </span>
                    </Link>
                  </div>
                  <img
                    src={`/assets/icons/zodiac/${activeEvent.zodiac}.svg`}
                    alt=""
                    aria-hidden="true"
                    className="festival-hero__zodiac"
                    id="festival-hero-zodiac"
                  />
                </footer>
              </article>
            ) : null}

            <section
              className="festival-summary-card"
              id="festival-summary-card"
              aria-label="Tổng quan lễ tết trong năm"
            >
              <header className="festival-summary-card__head">
                <h3 className="festival-summary-card__title">
                  Tổng Quan Năm <span id="festival-summary-year">{activeYear}</span>
                </h3>
                <span className="festival-summary-card__canchi" id="festival-summary-canchi">
                  {getYearCanChi(activeYear)}
                </span>
              </header>

              <div className="festival-summary-card__stats">
                <div className="festival-summary-card__stat">
                  <strong id="festival-stat-total">{currentYearEvents.length}</strong>
                  <span>Tổng sự kiện</span>
                </div>
                <div className="festival-summary-card__stat">
                  <strong id="festival-stat-dayoff">
                    {currentYearEvents.filter((e) => e.dayOff).length}
                  </strong>
                  <span>Ngày nghỉ lễ</span>
                </div>
                <div className="festival-summary-card__stat">
                  <strong id="festival-stat-lunar">
                    {currentYearEvents.filter((e) => e.calType === "lunar").length}
                  </strong>
                  <span>Lễ Âm lịch</span>
                </div>
                <div className="festival-summary-card__stat">
                  <strong id="festival-stat-buddhism">
                    {currentYearEvents.filter((e) => e.tradition === "buddhism").length}
                  </strong>
                  <span>Phật giáo</span>
                </div>
              </div>

              <div className="festival-summary-card__moon" id="festival-summary-moon">
                {summaryMoonInfo.nextNewMoon ? (
                  <Link
                    to={`/lich-ngay/${summaryMoonInfo.nextNewMoon.iso}`}
                    className="festival-summary-card__moon-link"
                    id="festival-next-newmoon"
                  >
                    <span
                      className="festival-summary-card__moon-label"
                      id="festival-next-newmoon-label"
                    >
                      {summaryMoonInfo.nextNewMoon.label}
                    </span>
                    <strong id="festival-next-newmoon-date">
                      {summaryMoonInfo.nextNewMoon.dateStr}
                    </strong>
                  </Link>
                ) : null}
                {summaryMoonInfo.nextFullMoon ? (
                  <Link
                    to={`/lich-ngay/${summaryMoonInfo.nextFullMoon.iso}`}
                    className="festival-summary-card__moon-link"
                    id="festival-next-fullmoon"
                  >
                    <span
                      className="festival-summary-card__moon-label"
                      id="festival-next-fullmoon-label"
                    >
                      {summaryMoonInfo.nextFullMoon.label}
                    </span>
                    <strong id="festival-next-fullmoon-date">
                      {summaryMoonInfo.nextFullMoon.dateStr}
                    </strong>
                  </Link>
                ) : null}
              </div>
            </section>
          </aside>

          <div className="festival-cal__main-right">
            <header
              className="festival-controls"
              aria-label="Bộ điều khiển, tìm kiếm và lọc sự kiện lễ tết"
            >
              <div className="festival-controls__head">
                <div className="festival-controls__intro">
                  <div className="festival-controls__eyebrow-row">
                    <span className="festival-controls__badge">Lịch Điểm Thời Gian</span>
                    <span
                      className="festival-controls__count-pill"
                      id="festival-total-count"
                      aria-live="polite"
                      aria-atomic="true"
                    >
                      Đang hiển thị {visibleEvents.length} / {matchingEvents.length} sự kiện
                    </span>
                  </div>
                  <h1 className="festival-controls__heading" id="festival-main-heading">
                    Sự Kiện &amp; Ngày Lễ Trong Năm{" "}
                    <time dateTime={String(activeYear)} id="festival-heading-year">
                      {activeYear}
                    </time>
                  </h1>
                </div>

                <div
                  className="festival-controls__year-toolbar"
                  role="group"
                  aria-label="Chọn năm tra cứu từ 1900 đến 2100"
                >
                  <button
                    type="button"
                    className="month-cal__nav-btn"
                    id="festival-prev-year"
                    data-year-step="-1"
                    aria-label="Xem lễ tết năm trước"
                    disabled={activeYear <= MIN_YEAR}
                    onClick={() => handleYearChange(activeYear - 1)}
                  >
                    <span aria-hidden="true">
                      <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
                    </span>
                  </button>

                  <details
                    ref={yearDropdownRef}
                    className="month-cal__dropdown festival-controls__year-dropdown"
                    id="festival-year-dropdown"
                  >
                    <summary
                      className="month-cal__summary"
                      aria-label="Chọn năm tra cứu từ 1900 đến 2100"
                      aria-controls="festival-year-popover"
                    >
                      <span className="month-cal__summary-text" id="festival-year-label">
                        Năm {activeYear}
                      </span>
                      <img
                        src="/assets/icons/arrow-down.svg"
                        alt=""
                        aria-hidden="true"
                        className="month-cal__arrow icon"
                      />
                    </summary>

                    <div className="festival-controls__year-popover" id="festival-year-popover">
                      <div className="festival-controls__year-search-wrap">
                        <label htmlFor="festival-year-search" className="festival-picker__sr-only">
                          Gõ năm cần tra cứu (1900 - 2100)
                        </label>
                        <input
                          type="search"
                          id="festival-year-search"
                          className="festival-controls__year-search"
                          inputMode="numeric"
                          placeholder="Gõ năm (VD: 1987, 2027)..."
                          autoComplete="off"
                          value={yearSearch}
                          onChange={(e) => setYearSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              if (yearOptions[0]) {
                                handleYearChange(yearOptions[0].y);
                                setYearSearch("");
                              }
                            }
                          }}
                        />
                      </div>
                      <ul
                        className="festival-controls__year-list"
                        id="festival-year-list"
                        role="listbox"
                        aria-label="Danh sách năm từ 1900 đến 2100"
                      >
                        {yearOptions.length === 0 ? (
                          <li className="festival-controls__year-empty">
                            Không tìm thấy năm &ldquo;{yearSearch}&rdquo;
                          </li>
                        ) : (
                          yearOptions.map(({ y, canChi }) => {
                            const isSel = y === activeYear;
                            return (
                              <li key={y}>
                                <button
                                  type="button"
                                  role="option"
                                  aria-selected={isSel}
                                  data-year={y}
                                  className={`festival-controls__year-opt${
                                    isSel ? " is-selected" : ""
                                  }`}
                                  onClick={() => {
                                    handleYearChange(y);
                                    setYearSearch("");
                                  }}
                                >
                                  <span>Năm {y}</span>
                                  <small>{canChi}</small>
                                </button>
                              </li>
                            );
                          })
                        )}
                      </ul>
                    </div>
                  </details>

                  <button
                    type="button"
                    className="month-cal__nav-btn"
                    id="festival-next-year"
                    data-year-step="1"
                    aria-label="Xem lễ tết năm sau"
                    disabled={activeYear >= MAX_YEAR}
                    onClick={() => handleYearChange(activeYear + 1)}
                  >
                    <span aria-hidden="true">
                      <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
                    </span>
                  </button>
                </div>
              </div>

              <div className="festival-controls__filter-row">
                <div
                  className="festival-controls__filter-bar"
                  role="group"
                  aria-label="Lọc danh sách theo loại lịch"
                >
                  {[
                    { key: "all", label: "Tất cả", dot: "" },
                    { key: "dayoff", label: "Nghỉ lễ", dot: "dayoff" },
                    { key: "lunar", label: "Lễ Âm lịch", dot: "lunar" },
                    { key: "solar", label: "Lễ Dương lịch", dot: "solar" },
                    { key: "buddhism", label: "Phật giáo", dot: "buddhism" },
                    { key: "upcoming", label: "Sắp diễn ra", icon: "/assets/icons/fengshui/hoang-dao.svg" },
                  ].map((item) => {
                    const isAct = activeFilter === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        className={`festival-controls__filter-btn${isAct ? " is-active" : ""}`}
                        data-festival-filter={item.key}
                        aria-pressed={isAct}
                        aria-controls="festival-bento-grid"
                        onClick={() => {
                          setVisibleBatch(0);
                          setActiveFilter(item.key);
                        }}
                      >
                        {item.dot ? (
                          <i
                            className={`festival-cal__dot festival-cal__dot--${item.dot}`}
                            aria-hidden="true"
                          />
                        ) : null}
                        {item.icon ? (
                          <img
                            src={item.icon}
                            alt=""
                            aria-hidden="true"
                            className="festival-controls__filter-icon"
                          />
                        ) : null}
                        <span>{item.label}</span>
                        <small>{counts[item.key] ?? 0}</small>
                      </button>
                    );
                  })}
                </div>

                <div className="festival-controls__search-group">
                  <div className="festival-controls__search-wrap">
                    <i
                      className="festival-controls__search-icon festival-svg-icon festival-svg-icon--search"
                      aria-hidden="true"
                    />
                    <label htmlFor="festival-search-input" className="festival-picker__sr-only">
                      Tìm kiếm tên ngày lễ
                    </label>
                    <input
                      type="search"
                      id="festival-search-input"
                      className="festival-controls__search-input"
                      placeholder="Tìm nhanh (VD: Thần Tài, Vu Lan)..."
                      autoComplete="off"
                      value={searchQuery}
                      onChange={(e) => {
                        setVisibleBatch(0);
                        setSearchQuery(e.target.value);
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    className="festival-controls__reset-btn"
                    id="festival-reset-btn"
                    aria-controls="festival-bento-grid"
                    hidden={!isFilteringSpecific}
                    onClick={() => {
                      setVisibleBatch(0);
                      setActiveFilter("all");
                      setActiveMonth("all");
                      setActiveQuarter("all");
                      setSearchQuery("");
                    }}
                  >
                    <i className="festival-svg-icon festival-svg-icon--reset" aria-hidden="true" />
                    <span>Xem cả năm</span>
                  </button>
                </div>
              </div>

              <div
                className="festival-seasons-bento"
                id="festival-jump-grid"
                role="tablist"
                data-current-quarter={realCurrentQuarter}
                aria-label="Lọc sự kiện theo 4 quý Xuân Hạ Thu Đông"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeQuarter === "all" && activeMonth === "all"}
                  aria-controls="festival-bento-grid"
                  className={`festival-seasons-bento__master festival-controls__jump-btn${
                    activeQuarter === "all" && activeMonth === "all" ? " is-active" : ""
                  }`}
                  tabIndex={activeQuarter === "all" && activeMonth === "all" ? 0 : -1}
                  data-month-filter="all"
                  data-quarter="all"
                  onClick={() => {
                    setVisibleBatch(0);
                    setActiveMonth("all");
                    setActiveQuarter("all");
                  }}
                >
                  <img
                    src="/assets/icons/calendarRange.svg"
                    alt=""
                    aria-hidden="true"
                    className="festival-seasons-bento__master-icon icon"
                  />
                  <span className="festival-seasons-bento__master-text">Cả năm</span>
                </button>

                {[
                  { q: "1", title: "Quý I • Mùa Xuân", range: "Thg 1 – 3", months: ["1", "2", "3"] },
                  { q: "2", title: "Quý II • Mùa Hạ", range: "Thg 4 – 6", months: ["4", "5", "6"] },
                  { q: "3", title: "Quý III • Mùa Thu", range: "Thg 7 – 9", months: ["7", "8", "9"] },
                  { q: "4", title: "Quý IV • Mùa Đông", range: "Thg 10 – 12", months: ["10", "11", "12"] },
                ].map((qObj) => {
                  const isQActive = activeQuarter === qObj.q;
                  const isCurQ = realCurrentQuarter === qObj.q;
                  return (
                    <div
                      key={qObj.q}
                      className={`festival-seasons-bento__quarter${
                        isCurQ ? " is-current-quarter" : ""
                      }${isQActive ? " is-quarter-active" : ""}`}
                      role="presentation"
                      data-quarter={qObj.q}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isQActive && activeMonth === "all"}
                        aria-controls="festival-bento-grid"
                        className={`festival-seasons-bento__q-label${isQActive ? " is-active" : ""}`}
                        id={`festival-q${qObj.q}-label`}
                        data-quarter-filter={qObj.q}
                        data-quarter={qObj.q}
                        onClick={() => {
                          setVisibleBatch(0);
                          setActiveQuarter(qObj.q);
                          setActiveMonth("all");
                        }}
                      >
                        <span className="festival-seasons-bento__q-title">{qObj.title}</span>
                        <span className="festival-seasons-bento__q-meta">
                          <small className="festival-seasons-bento__q-months">{qObj.range}</small>
                          <span className="festival-seasons-bento__q-now" hidden={!isCurQ}>
                            Hiện tại
                          </span>
                        </span>
                      </button>

                      <div className="festival-seasons-bento__q-grid" role="presentation">
                        {qObj.months.map((m) => {
                          const isMAct = activeMonth === m;
                          const hasMajor = monthsWithMajorSet.has(m);
                          return (
                            <button
                              key={m}
                              type="button"
                              role="tab"
                              aria-selected={isMAct}
                              aria-controls="festival-bento-grid"
                              className={`festival-seasons-bento__btn festival-controls__jump-btn${
                                isMAct ? " is-active" : ""
                              }`}
                              data-month-filter={m}
                              data-quarter={qObj.q}
                              data-has-major={hasMajor ? "true" : undefined}
                              onClick={() => {
                                setVisibleBatch(0);
                                setActiveMonth(m);
                                setActiveQuarter(qObj.q);
                              }}
                            >
                              T{m}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {activeQuarter !== "all" ? (
                  <div
                    className="festival-seasons-bento__mobile-months"
                    id="festival-mobile-months"
                    role="group"
                    aria-label="Chọn nhanh tháng trong quý đang xem"
                  >
                    <button
                      type="button"
                      className={`festival-seasons-bento__m-btn${
                        activeMonth === "all" ? " is-active" : ""
                      }`}
                      aria-pressed={activeMonth === "all"}
                      onClick={() => {
                        setVisibleBatch(0);
                        setActiveMonth("all");
                      }}
                    >
                      Cả Q{activeQuarter}
                    </button>
                    {[1, 2, 3].map((offset) => {
                      const mStr = String((Number(activeQuarter) - 1) * 3 + offset);
                      const isSel = activeMonth === mStr;
                      const hasMajor = monthsWithMajorSet.has(mStr);
                      return (
                        <button
                          key={mStr}
                          type="button"
                          className={`festival-seasons-bento__m-btn${isSel ? " is-active" : ""}`}
                          data-has-major={hasMajor ? "true" : undefined}
                          aria-pressed={isSel}
                          onClick={() => {
                            setVisibleBatch(0);
                            setActiveMonth(mStr);
                          }}
                        >
                          T{mStr}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </header>

            <div
              ref={bentoBoxRef}
              className="festival-bento-box"
              role="region"
              aria-label="Danh sách các ngày lễ trong năm"
              itemScope
              itemType="https://schema.org/ItemList"
            >
              <div className="festival-bento-box__bar">
                <span className="festival-bento-box__hint">
                  <i className="festival-svg-icon festival-svg-icon--info" aria-hidden="true" />
                  <span>
                    Bấm vào thẻ lễ để đồng bộ xem chi tiết bên trái &amp; ghim đếm ngược; bấm lần 2
                    để mở trang Lịch Ngày.
                  </span>
                </span>
              </div>

              <div className="festival-bento-grid" id="festival-bento-grid">
                {visibleEvents.map((ev) => {
                  const isSel = ev.id === activeEvent?.id;
                  const lay = tileLayoutsMap.get(ev.id);
                  const typeLabel = ev.isSolarTerm
                    ? "Tiết khí"
                    : ev.calType === "lunar"
                      ? `${ev.lunarShort} ÂL`
                      : "Dương lịch";

                  const dataProps = {
                    "data-event-id": ev.id,
                    "data-tier": ev.tier,
                    "data-major": String(ev.tier === "major"),
                    "data-extra": String(!ev.featured),
                    "data-dayoff": String(ev.dayOff),
                    "data-date": ev.iso,
                    "data-month": String(ev.sMonth),
                    "data-calendar-type": ev.calType,
                    "data-tradition": ev.tradition,
                    "data-fill-span": lay?.fillSpan > 0 ? String(lay.fillSpan) : undefined,
                    "data-row-span": lay?.rowSpan > 0 ? String(lay.rowSpan) : undefined,
                    "data-major-wide": lay?.majorWide ? "true" : undefined,
                    "data-major-align": lay?.majorAlign || undefined,
                  };

                  if (ev.tier === "major") {
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        className={`festival-tile festival-tile--major${isSel ? " is-active" : ""}`}
                        tabIndex={isSel ? 0 : -1}
                        aria-pressed={isSel}
                        aria-controls="festival-hero-card festival-countdown-bar"
                        itemProp="itemListElement"
                        itemScope
                        itemType="https://schema.org/Event"
                        {...dataProps}
                        onClick={() =>
                          handleSelectEvent(ev.id, { navigateIfAlreadyActive: true })
                        }
                      >
                        <link itemProp="url" href={`/lich-ngay/${ev.iso}`} />
                        <div className="festival-tile__head">
                          <span className="festival-tile__major-tag">{ev.majorTag}</span>
                          <span className="festival-tile__type-pill">
                            {ev.calType === "lunar" ? `${ev.lunarShort} Âm lịch` : "Dương lịch"}
                          </span>
                        </div>
                        <div className="festival-tile__main">
                          <h3 className="festival-tile__title" itemProp="name">
                            {ev.displayName}
                          </h3>
                          <p className="festival-tile__desc" itemProp="description">
                            {ev.desc}
                          </p>
                        </div>
                        <div className="festival-tile__foot">
                          <div className="festival-tile__big-date">
                            <time
                              itemProp="startDate"
                              dateTime={ev.iso}
                              className="festival-tile__big-num"
                            >
                              {ev.solarShort}
                            </time>
                            <span className="festival-tile__big-sub">
                              {ev.weekday} • {ev.shortTag || `${ev.lunarShort} Âm lịch`}
                            </span>
                          </div>
                          <span className="festival-tile__cta" aria-hidden="true">
                            <i
                              className="ui-ico ui-ico--arrow-up-right festival-svg-icon"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                        <img
                          src={`/assets/icons/zodiac/${ev.zodiac}.svg`}
                          alt=""
                          aria-hidden="true"
                          className="festival-tile__zodiac"
                        />
                      </button>
                    );
                  }

                  if (ev.tier === "highlight") {
                    return (
                      <button
                        key={ev.id}
                        type="button"
                        className={`festival-tile festival-tile--highlight${
                          isSel ? " is-active" : ""
                        }`}
                        tabIndex={isSel ? 0 : -1}
                        aria-pressed={isSel}
                        aria-controls="festival-hero-card festival-countdown-bar"
                        itemProp="itemListElement"
                        itemScope
                        itemType="https://schema.org/Event"
                        {...dataProps}
                        onClick={() =>
                          handleSelectEvent(ev.id, { navigateIfAlreadyActive: true })
                        }
                      >
                        <link itemProp="url" href={`/lich-ngay/${ev.iso}`} />
                        <div className="festival-tile__head">
                          <span
                            className={`festival-tile__day-badge${
                              ev.calType === "lunar" ? " festival-tile__day-badge--lunar" : ""
                            }`}
                          >
                            {ev.solarShort}
                          </span>
                          <div className="festival-tile__head-badges">
                            {ev.dayOff ? (
                              <span className="festival-tile__badge festival-tile__badge--dayoff">
                                Nghỉ lễ
                              </span>
                            ) : (
                              <span className="festival-tile__badge festival-tile__badge--highlight">
                                Lễ nổi bật
                              </span>
                            )}
                            <span
                              className={`festival-tile__badge festival-tile__badge--${
                                ev.calType === "lunar" ? "lunar" : "solar"
                              }`}
                            >
                              {typeLabel}
                            </span>
                          </div>
                        </div>
                        <div className="festival-tile__body">
                          <strong className="festival-tile__name" itemProp="name">
                            {ev.displayName}
                          </strong>
                          <p className="festival-tile__summary" itemProp="description">
                            {ev.desc}
                          </p>
                          <span className="festival-tile__meta">
                            <time itemProp="startDate" dateTime={ev.iso}>
                              {ev.weekday}
                            </time>{" "}
                            • {ev.shortTag || `${ev.lunarShort} ÂL`}
                          </span>
                        </div>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={ev.id}
                      type="button"
                      className={`festival-tile${isSel ? " is-active" : ""}`}
                      tabIndex={isSel ? 0 : -1}
                      aria-pressed={isSel}
                      aria-controls="festival-hero-card festival-countdown-bar"
                      itemProp="itemListElement"
                      itemScope
                      itemType="https://schema.org/Event"
                      {...dataProps}
                      onClick={() =>
                        handleSelectEvent(ev.id, { navigateIfAlreadyActive: true })
                      }
                    >
                      <link itemProp="url" href={`/lich-ngay/${ev.iso}`} />
                      <div className="festival-tile__head">
                        <span
                          className={`festival-tile__day-badge${
                            ev.calType === "lunar" ? " festival-tile__day-badge--lunar" : ""
                          }`}
                        >
                          {ev.solarShort}
                        </span>
                        <div className="festival-tile__head-badges">
                          {ev.dayOff ? (
                            <span className="festival-tile__badge festival-tile__badge--dayoff">
                              Nghỉ lễ
                            </span>
                          ) : null}
                          <span
                            className={`festival-tile__badge festival-tile__badge--${
                              ev.calType === "lunar" ? "lunar" : "solar"
                            }`}
                          >
                            {typeLabel}
                          </span>
                        </div>
                      </div>
                      <div className="festival-tile__body">
                        <strong className="festival-tile__name" itemProp="name">
                          {ev.displayName}
                        </strong>
                        <span className="festival-tile__meta">
                          <time itemProp="startDate" dateTime={ev.iso}>
                            {ev.weekday}
                          </time>{" "}
                          • {ev.shortTag || `${ev.lunarShort} ÂL`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div
                className="festival-bento-box__empty"
                id="festival-empty-state"
                role="status"
                aria-live="polite"
                hidden={visibleEvents.length > 0}
              >
                <p className="festival-bento-box__empty-text">
                  Không có sự kiện nào khớp với từ khóa hoặc bộ lọc hiện tại.
                </p>
              </div>

              <footer className="festival-bento-box__footer">
                <div className="festival-bento-box__footer-actions">
                  {remainingCount > 0 ? (
                    <button
                      type="button"
                      className="festival-bento-box__more-btn"
                      id="festival-more-btn"
                      aria-expanded={visibleBatch > 0}
                      aria-controls="festival-bento-grid"
                      onClick={() => setVisibleBatch((prev) => prev + 1)}
                    >
                      <span id="festival-more-label">
                        + Xem thêm {Math.min(isMobileViewport ? MOBILE_BATCH_SIZE : BATCH_SIZE, remainingCount)} sự kiện (còn{" "}
                        {remainingCount})
                      </span>
                      <img
                        src="/assets/icons/arrow-down.svg"
                        alt=""
                        aria-hidden="true"
                        className="festival-bento-box__more-arrow icon"
                      />
                    </button>
                  ) : null}

                  {visibleBatch > 0 ? (
                    <button
                      type="button"
                      className="festival-bento-box__collapse-btn"
                      id="festival-collapse-btn"
                      aria-controls="festival-bento-grid"
                      onClick={() => {
                        setVisibleBatch(0);
                        bentoBoxRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }}
                    >
                      <span>Thu gọn</span>
                    </button>
                  ) : null}
                </div>

                <div className="festival-bento-box__subnote">
                  <span>
                    * Dữ liệu quy đổi Âm – Dương tự động từ kho 93 ngày lễ Việt Nam &amp; Phật giáo
                    theo từng năm (1900 – 2100).
                  </span>
                  <a
                    href="https://vi.wikipedia.org/wiki/Danh_s%C3%A1ch_ng%C3%A0y_l%E1%BB%85_%E1%BB%9F_Vi%E1%BB%87t_Nam"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="festival-bento-box__ext-link"
                  >
                    <span>Tư liệu Lễ Tết Việt Nam</span>
                    <span aria-hidden="true">
                      <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                    </span>
                  </a>
                </div>
              </footer>
            </div>
          </div>
        </div>

        {/* ==================== TẦNG 4: LỊCH NGHỈ LỄ & MẸO GHÉP PHÉP ==================== */}
        <section
          className="festival-planner"
          id="festival-planner"
          aria-label="Lịch nghỉ lễ chính thức và gợi ý ghép phép trong năm"
        >
          <header className="festival-planner__head">
            <div>
              <span className="festival-planner__eyebrow">Kế hoạch nghỉ dưỡng &amp; du lịch</span>
              <h2 className="festival-planner__title">
                Lịch Nghỉ Lễ &amp; Mẹo Ghép Phép Năm{" "}
                <span id="festival-planner-year">{activeYear}</span>
              </h2>
              <p className="festival-planner__sub">
                Tự động tính số ngày nghỉ liên tiếp theo luật lao động Việt Nam (gồm cuối tuần
                &amp; ngày nghỉ bù) và gợi ý tối ưu ngày phép năm.
              </p>
            </div>
            <div className="festival-planner__stat-pill">
              <span>Tổng nghỉ lễ tiêu chuẩn</span>
              <strong id="festival-planner-total-days">{plannerData.totalDaysLabel}</strong>
            </div>
          </header>

          <div className="festival-planner__grid" id="festival-planner-grid">
            {plannerData.plans.map((p) => (
              <button
                key={p.eventId}
                type="button"
                className="festival-plan-card"
                data-planner-event={p.eventId}
                onClick={() => handleSelectEvent(p.eventId, { scrollHero: true })}
              >
                <div className="festival-plan-card__top">
                  <span className="festival-plan-card__date">{p.dateRange}</span>
                  <span className="festival-plan-card__days-badge">{p.daysBadge}</span>
                </div>
                <div>
                  <h3 className="festival-plan-card__title">{p.title}</h3>
                  <p className="festival-plan-card__weekday">{p.weekday}</p>
                </div>
                <div className="festival-plan-card__tip">
                  <strong>Mẹo ghép phép</strong>
                  <span>{p.tip}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* ==================== MODAL CẨM NANG LỄ TẾT & KHO LỜI CHÚC ==================== */}
        <div
          className="day-term-modal"
          id="festival-guide-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="festival-guide-title"
          hidden={!guideModalEvent}
        >
          <div
            className="day-term-modal__backdrop"
            id="festival-guide-backdrop"
            aria-hidden="true"
            onClick={() => setGuideModalEvent(null)}
          />

          {guideModalEvent ? (
            <div className="day-term-modal__dialog" role="document">
              <header className="day-term-modal__header">
                <div className="day-term-modal__title-group">
                  <span className="day-term-modal__category" id="festival-guide-category">
                    {guideModalEvent.tradition === "buddhism"
                      ? "Cẩm Nang Lễ Phật Giáo"
                      : guideModalEvent.calType === "lunar"
                        ? "Cẩm Nang Lễ Tết Âm Lịch"
                        : "Cẩm Nang Sự Kiện & Ngày Lễ"}
                  </span>
                  <h3 className="day-term-modal__title" id="festival-guide-title">
                    {guideModalEvent.displayName}
                  </h3>
                </div>
                <button
                  type="button"
                  className="day-term-modal__close"
                  id="festival-guide-close"
                  aria-label="Đóng hộp thoại cẩm nang lễ tết"
                  title="Đóng (Esc)"
                  onClick={() => setGuideModalEvent(null)}
                >
                  <i className="ui-ico ui-ico--close" aria-hidden="true" />
                </button>
              </header>

              <div className="day-term-modal__body">
                <div className="day-term-modal__visual is-zodiac-filtered" id="festival-guide-visual">
                  <img src={`/assets/icons/zodiac/${guideModalEvent.zodiac}.svg`} alt="" />
                  <strong>
                    {guideModalEvent.solarShort}/{guideModalEvent.sYear}
                  </strong>
                </div>

                <div className="day-term-modal__content">
                  <div className="day-term-modal__meta-pills" id="festival-guide-pills">
                    <span className="day-term-modal__pill day-term-modal__pill--highlight">
                      {guideModalEvent.weekday}, {guideModalEvent.solarShort}/
                      {guideModalEvent.sYear}
                    </span>
                    <span className="day-term-modal__pill">
                      Âm lịch: {guideModalEvent.lunarShort}
                    </span>
                    {guideModalEvent.dayOff ? (
                      <span className="day-term-modal__pill">Nghỉ lễ chính thức</span>
                    ) : null}
                    <span className="day-term-modal__pill">
                      Ngày {guideModalEvent.info.dayCanChi}
                    </span>
                  </div>

                  <div className="day-term-modal__box">
                    <h4 className="day-term-modal__box-title">Nguồn gốc &amp; Ý nghĩa</h4>
                    <p className="day-term-modal__desc" id="festival-guide-origin">
                      {guideModalEvent.desc}
                    </p>
                  </div>

                  <div className="day-term-modal__box day-term-modal__box--advice">
                    <h4 className="day-term-modal__box-title">
                      Phong tục &amp; Việc nên làm ngày lễ
                    </h4>
                    <p className="day-term-modal__advice" id="festival-guide-customs">
                      {guideModalEvent.customs}
                    </p>
                  </div>

                  <div className="day-term-modal__box festival-wishes-box">
                    <h4 className="day-term-modal__box-title">
                      Mẫu lời chúc hay (Bấm sao chép gửi ngay)
                    </h4>
                    <ul className="festival-wishes-list" id="festival-guide-wishes">
                      {guideModalEvent.wishes.map((wish, idx) => {
                        const isCopied = copiedWishIdx === idx;
                        return (
                          <li key={wish} className="festival-wish-item">
                            <p className="festival-wish-item__text">&ldquo;{wish}&rdquo;</p>
                            <button
                              type="button"
                              className={`festival-wish-item__copy${isCopied ? " is-copied" : ""}`}
                              onClick={async () => {
                                const ok = await copyTextSafe(wish);
                                if (ok) {
                                  setCopiedWishIdx(idx);
                                  setTimeout(() => setCopiedWishIdx(-1), 1800);
                                }
                              }}
                            >
                              <span>{isCopied ? "✓ Đã chép" : "Sao chép"}</span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              </div>

              <footer className="day-term-modal__footer">
                <button
                  type="button"
                  className="btn day-term-modal__btn-close"
                  id="festival-guide-cancel"
                  onClick={() => setGuideModalEvent(null)}
                >
                  Đóng lại
                </button>
                <Link
                  to={`/lich-ngay/${guideModalEvent.iso}`}
                  className="btn day-term-modal__btn-seo"
                  id="festival-guide-day-link"
                  onClick={() => setGuideModalEvent(null)}
                >
                  <span>Xem chi tiết ngày &amp; 12 canh giờ</span>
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

export default FestivalView;
