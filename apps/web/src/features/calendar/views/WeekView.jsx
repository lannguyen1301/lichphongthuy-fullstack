"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppLink as Link, useAppNavigate } from "@/lib/navigation.jsx";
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
  HOUR_BRANCH_RELATIONS,
  HOUR_STARS_12,
  LUC_HOP_MAP,
  MAX_YEAR,
  MIN_YEAR,
  NHI_THAP_BAT_TU_GOOD,
  NHI_THAP_BAT_TU_NAMES,
  TASK_FILTER_META,
  TRUC_ACTIONS_MAP,
  WEEKDAY_SHORT,
  WEEKDAY_VN,
  WEEK_TASKS_STORAGE_KEY,
  dateToIso,
  extractUserProfileMeta,
  getIsoWeekNumber,
  getMondayOfWeek,
  getSolarTermRangeInfo,
  pad2,
} from "@/features/calendar/data/calendarSharedData.js";

function parseValidIsoDate(raw) {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const [y, m, d] = raw.split("-").map(Number);
  if (y < MIN_YEAR || y > MAX_YEAR || m < 1 || m > 12) return null;
  const maxD = new Date(y, m, 0).getDate();
  if (d < 1 || d > maxD) return null;
  return new Date(y, m - 1, d);
}

function computeDayScore(info, userProfile) {
  let score = info.fortuneStatus === "good" ? 74 : info.fortuneStatus === "bad" ? 44 : 60;

  const trucName = info.trucObj?.name || "";
  if (["Khai", "Thành", "Mãn", "Định"].includes(trucName)) score += 10;
  else if (["Kiến", "Trừ", "Bình", "Thu", "Chấp"].includes(trucName)) score += 4;
  else score -= 8;

  const mansionIdx = (((info.jd + 11) % 28) + 28) % 28;
  const mansionGood = NHI_THAP_BAT_TU_GOOD[mansionIdx] ?? true;
  const mansionName = NHI_THAP_BAT_TU_NAMES[mansionIdx] || "Giác";
  score += mansionGood ? 7 : -5;

  const personalNotes = [];
  if (userProfile) {
    const dEl = info.elementInfo?.key || "earth";
    const uEl = userProfile.elementKey;

    if (ELEMENT_GENERATES[dEl] === uEl) {
      score += 8;
      personalNotes.push(`Ngày ${ELEMENT_VN[dEl]} sinh mệnh ${userProfile.elementName}`);
    } else if (dEl === uEl) {
      score += 4;
      personalNotes.push(`Tương hợp mệnh ${userProfile.elementName}`);
    } else if (ELEMENT_CONQUERS[dEl] === uEl) {
      score -= 9;
      personalNotes.push(`Ngày ${ELEMENT_VN[dEl]} khắc mệnh ${userProfile.elementName}`);
    }

    if (userProfile.chiIdx >= 0) {
      const uChi = userProfile.chiIdx;
      const dChi = info.dayChiIdx;
      if ((uChi + 6) % 12 === dChi) {
        score -= 13;
        personalNotes.push(`Lục Xung tuổi ${userProfile.chiName}`);
      } else if (
        LUC_HOP_MAP[uChi] === dChi ||
        (uChi !== dChi && (dChi - uChi + 12) % 4 === 0)
      ) {
        score += 7;
        personalNotes.push(`Hợp tuổi ${userProfile.chiName}`);
      }
    }
  }

  return {
    score: Math.max(26, Math.min(98, score)),
    mansionName,
    mansionGood,
    personalNote: personalNotes.join(" • "),
  };
}

function buildDayEventsFromCatalog(dateObj, dayInfo, prevDayInfo) {
  const sDay = dateObj.getDate();
  const sMonth = dateObj.getMonth() + 1;
  const sYear = dateObj.getFullYear();

  const matchedCatalog = getHolidaysForDate(
    sDay,
    sMonth,
    sYear,
    dayInfo,
    LunarEngine.getFullDayInfo
  );

  const out = [];
  matchedCatalog.forEach((item) => {
    const title = item.name?.vi || item.short_label;
    if (title && !out.some((x) => x.title === title)) {
      out.push({
        title,
        tag:
          item.calendar_type === "lunar"
            ? "Lễ Âm lịch"
            : item.calendar_type === "solar_term"
              ? "Tiết khí"
              : "Ngày lễ",
      });
    }
  });

  if (dayInfo.lunarDay === 1 && !out.some((x) => x.title.toLowerCase().includes("mùng 1"))) {
    out.push({
      title: `Mùng 1 Tháng ${dayInfo.lunarMonth}${dayInfo.lunarLeap ? " Nhuận" : ""} ÂL`,
      tag: "Sóc (Mùng 1)",
    });
  } else if (dayInfo.lunarDay === 15 && !out.some((x) => x.title.toLowerCase().includes("rằm"))) {
    out.push({
      title: `Ngày Rằm Tháng ${dayInfo.lunarMonth}${dayInfo.lunarLeap ? " Nhuận" : ""} ÂL`,
      tag: "Vọng (Rằm)",
    });
  }

  if (prevDayInfo && dayInfo.solarTerm !== prevDayInfo.solarTerm) {
    if (!out.some((x) => x.title.toLowerCase().includes(dayInfo.solarTerm.toLowerCase()))) {
      out.push({
        title: `Chuyển Tiết ${dayInfo.solarTerm}`,
        tag: "Giao tiết khí",
      });
    }
  }

  return out;
}

function matchesTaskFilter(dayModel, filterKey) {
  if (!filterKey || filterKey === "all") return true;
  if (filterKey === "good") return dayModel.fortune === "good";

  const meta = TASK_FILTER_META[filterKey];
  if (!meta?.keywords?.length) return true;

  const doJoined = dayModel.doList.join(" ").toLowerCase();
  const dontJoined = dayModel.dontList.join(" ").toLowerCase();
  const hasInDo = meta.keywords.some((kw) => doJoined.includes(kw));
  const hasInDont = meta.keywords.some((kw) => dontJoined.includes(kw));

  return hasInDo && !hasInDont;
}

export function WeekView() {
  const navigate = useAppNavigate();
  const { user: authUser } = useAuth();

  const [todayParts, setTodayParts] = useState(() => readSsrAnchoredVietnamParts());
  const [isHydrated, setIsHydrated] = useState(false);

  const [currentMonday, setCurrentMonday] = useState(() => {
    const p = readSsrAnchoredVietnamParts();
    return getMondayOfWeek(new Date(p.year, p.month - 1, p.day));
  });
  const [activeIsoDate, setActiveIsoDate] = useState(
    () => readSsrAnchoredVietnamParts().isoDate
  );

  const [activeTaskFilter, setActiveTaskFilter] = useState("all");
  const [pinnedLegendFilter, setPinnedLegendFilter] = useState("");
  const [previewLegendFilter, setPreviewLegendFilter] = useState("");

  const [allTasks, setAllTasks] = useState([]);
  const [taskDayIso, setTaskDayIso] = useState(
    () => readSsrAnchoredVietnamParts().isoDate
  );
  const [taskInput, setTaskInput] = useState("");

  const [modalState, setModalState] = useState(null); // { type, hourIdx }
  const [srAnnouncement, setSrAnnouncement] = useState("");

  const gridRef = useRef(null);
  const heroRef = useRef(null);

  const syncDateToUrl = useCallback((isoStr, clear = false) => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      if (clear) url.searchParams.delete("date");
      else url.searchParams.set("date", isoStr);
      window.history.replaceState(
        { date: url.searchParams.get("date") || "" },
        "",
        `${url.pathname}${url.search}${url.hash}`
      );
    } catch (_err) {
      // Bỏ qua
    }
  }, []);

  useEffect(() => {
    setIsHydrated(true);
    const live = getVietnamDateParts();
    setTodayParts((prev) =>
      prev.isoDate === live.isoDate && prev.hour === live.hour ? prev : live
    );

    try {
      const rawTasks = window.localStorage.getItem(WEEK_TASKS_STORAGE_KEY);
      if (rawTasks) {
        const parsed = JSON.parse(rawTasks);
        if (Array.isArray(parsed)) setAllTasks(parsed);
      }
    } catch (_err) {
      // Bỏ qua
    }

    const rawUrlDate = new URLSearchParams(window.location.search).get("date");
    const parsedUrlDate = parseValidIsoDate(rawUrlDate);
    const targetDate = parsedUrlDate || new Date(live.year, live.month - 1, live.day);
    const targetIso = dateToIso(targetDate);
    setCurrentMonday(getMondayOfWeek(targetDate));
    setActiveIsoDate(targetIso);
    setTaskDayIso(targetIso);

    const handleConverterJump = (event) => {
      if (!event?.detail?.year) return;
      const jumped = new Date(
        event.detail.year,
        event.detail.month - 1,
        event.detail.day
      );
      const iso = dateToIso(jumped);
      setCurrentMonday(getMondayOfWeek(jumped));
      setActiveIsoDate(iso);
      setTaskDayIso(iso);
      syncDateToUrl(iso, iso === getVietnamDateParts().isoDate);
    };

    window.addEventListener("converter-jump-to-date", handleConverterJump);
    return () => {
      window.removeEventListener("converter-jump-to-date", handleConverterJump);
    };
  }, [syncDateToUrl]);

  useEffect(() => {
    if (!modalState || typeof document === "undefined") return undefined;
    document.documentElement.classList.add("is-week-modal-open");
    document.body.classList.add("is-week-modal-open");
    const handleKey = (e) => {
      if (e.key === "Escape") setModalState(null);
    };
    document.addEventListener("keydown", handleKey);
    return () => {
      document.documentElement.classList.remove("is-week-modal-open");
      document.body.classList.remove("is-week-modal-open");
      document.removeEventListener("keydown", handleKey);
    };
  }, [modalState]);

  const userProfile = useMemo(
    () => extractUserProfileMeta(authUser, isHydrated),
    [authUser, isHydrated]
  );

  const weekDays = useMemo(() => {
    const todayIso = todayParts.isoDate;
    const result = [];

    for (let i = 0; i < 7; i += 1) {
      const d = new Date(
        currentMonday.getFullYear(),
        currentMonday.getMonth(),
        currentMonday.getDate() + i
      );
      const prevD = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
      const iso = dateToIso(d);
      const info = LunarEngine.getFullDayInfo(
        d.getDate(),
        d.getMonth() + 1,
        d.getFullYear()
      );
      const prevInfo = LunarEngine.getFullDayInfo(
        prevD.getDate(),
        prevD.getMonth() + 1,
        prevD.getFullYear()
      );

      const actionSet = TRUC_ACTIONS_MAP[info.trucObj.name] || TRUC_ACTIONS_MAP.Bế;
      const termRange = getSolarTermRangeInfo(
        d.getDate(),
        d.getMonth() + 1,
        d.getFullYear()
      );
      const scoreObj = computeDayScore(info, userProfile);
      const events = buildDayEventsFromCatalog(d, info, prevInfo);

      const thanhLongStart = ((info.dayChiIdx % 6) * 2 + 8) % 12;
      const hoursDetailed = info.hours12.map((h) => {
        const starIdx = (h.index - thanhLongStart + 12) % 12;
        return {
          ...h,
          hourStar: HOUR_STARS_12[starIdx] || HOUR_STARS_12[0],
          branchRel: HOUR_BRANCH_RELATIONS[h.index] || HOUR_BRANCH_RELATIONS[0],
          shortLabel: `${h.vn} (${
            h.shortRange.match(/\(([^)]+)\)/)?.[1]?.replace("-", "–") || ""
          })`,
        };
      });

      const fortune =
        info.fortuneStatus === "good"
          ? "good"
          : info.fortuneStatus === "bad"
            ? "bad"
            : "normal";
      const fortuneLabel =
        fortune === "good"
          ? "Hoàng Đạo"
          : fortune === "bad"
            ? "Hắc Đạo"
            : "Ngày Bình Thường";

      result.push({
        index: i,
        dateObj: d,
        iso,
        isToday: iso === todayIso,
        isSunday: d.getDay() === 0,
        solarShort: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`,
        solarCardTitle: `${WEEKDAY_VN[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`,
        weekday: WEEKDAY_VN[d.getDay()],
        weekdayShort: WEEKDAY_SHORT[d.getDay()],
        lunarShort: `${info.lunarDay}/${info.lunarMonth}${info.lunarLeap ? "N" : ""}`,
        info,
        termRange,
        fortune,
        fortuneLabel,
        doList: actionSet.doList,
        dontList: actionSet.dontList,
        hoursDetailed,
        goodHours: hoursDetailed.filter((h) => h.isGood),
        badHours: hoursDetailed.filter((h) => !h.isGood),
        score: scoreObj.score,
        mansionName: scoreObj.mansionName,
        mansionGood: scoreObj.mansionGood,
        personalNote: scoreObj.personalNote,
        events,
      });
    }

    return result;
  }, [currentMonday, todayParts.isoDate, userProfile]);

  const activeDay = useMemo(
    () => weekDays.find((d) => d.iso === activeIsoDate) || weekDays[0],
    [weekDays, activeIsoDate]
  );

  const mon = weekDays[0];
  const sun = weekDays[6];
  const weekNum = useMemo(() => getIsoWeekNumber(mon.dateObj), [mon.dateObj]);
  const startFull = `${pad2(mon.dateObj.getDate())}/${pad2(mon.dateObj.getMonth() + 1)}/${mon.dateObj.getFullYear()}`;
  const endFull = `${pad2(sun.dateObj.getDate())}/${pad2(sun.dateObj.getMonth() + 1)}/${sun.dateObj.getFullYear()}`;

  const nowBranchIdx = useMemo(
    () => LunarEngine.getBranchIndexFromHour(todayParts.hour ?? 9),
    [todayParts.hour]
  );

  const effectiveLegendFilter = previewLegendFilter || pinnedLegendFilter;

  const taskFilterSummary = useMemo(() => {
    if (activeTaskFilter === "all") {
      return {
        matchedCount: 7,
        statusText:
          "Bấm chọn một mục việc để tự động làm sáng các ngày phù hợp nhất trên lưới 7 ngày phía trên.",
      };
    }
    const matchedDays = weekDays.filter((d) => matchesTaskFilter(d, activeTaskFilter));
    const label = TASK_FILTER_META[activeTaskFilter]?.label || "";
    const statusText =
      matchedDays.length > 0
        ? `Tìm thấy ${matchedDays.length} ngày hợp "${label}": ${matchedDays
            .map((d) => `${d.weekdayShort} (${d.solarShort})`)
            .join(", ")}.`
        : `Tuần này chưa có ngày thật sự tối ưu cho "${label}" — hãy thử xem tuần kế tiếp.`;
    return { matchedCount: matchedDays.length, statusText };
  }, [weekDays, activeTaskFilter]);

  const summaryStats = useMemo(() => {
    const goodDays = weekDays.filter((d) => d.fortune === "good");
    const badDays = weekDays.filter((d) => d.fortune === "bad");
    const normalDays = weekDays.filter((d) => d.fortune === "normal");
    const bestDay = [...weekDays].sort((a, b) => b.score - a.score)[0];
    const termsInWeek = Array.from(new Set(weekDays.map((d) => d.info.solarTerm)));

    let adviceHeadline = `Tiết ${termsInWeek[0] || "--"}`;
    let adviceText =
      weekDays[0]?.termRange?.advice ||
      "Nên sắp xếp việc quan trọng vào các ngày Hoàng Đạo và khung giờ cát lành.";

    if (termsInWeek.length > 1) {
      adviceHeadline = `Giao tiết ${termsInWeek[0]} → ${termsInWeek[1]}`;
      adviceText = `Tuần chuyển giao tiết khí. Ưu tiên khởi sự việc lớn vào ${
        bestDay ? `${bestDay.weekday} (${bestDay.solarShort})` : "ngày Hoàng Đạo"
      } và giữ nhịp điều độ khi đổi tiết.`;
    }

    const bestReasons = bestDay
      ? [
          bestDay.fortuneLabel,
          `Trực ${bestDay.info.trucObj.name}`,
          `Sao ${bestDay.mansionName}`,
          bestDay.personalNote,
        ].filter(Boolean)
      : [];

    return {
      goodCount: goodDays.length,
      badCount: badDays.length,
      normalCount: normalDays.length,
      bestDay,
      bestReasonsText: bestReasons.join(" • "),
      adviceHeadline,
      adviceText,
    };
  }, [weekDays]);

  const weekEventsAndMilestone = useMemo(() => {
    const weekEvents = [];
    weekDays.forEach((day) => {
      day.events.forEach((ev) => {
        weekEvents.push({
          iso: day.iso,
          solarShort: day.solarShort,
          weekdayShort: day.weekdayShort,
          lunarShort: day.lunarShort,
          title: ev.title,
          tag: ev.tag,
        });
      });
    });

    if (weekEvents.length > 0) {
      return { weekEvents, nextMilestone: null };
    }

    const afterDateObj = sun.dateObj;
    for (let offset = 1; offset <= 32; offset += 1) {
      const d = new Date(
        afterDateObj.getFullYear(),
        afterDateObj.getMonth(),
        afterDateObj.getDate() + offset
      );
      const prevD = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
      const info = LunarEngine.getFullDayInfo(
        d.getDate(),
        d.getMonth() + 1,
        d.getFullYear()
      );
      const prevInfo = LunarEngine.getFullDayInfo(
        prevD.getDate(),
        prevD.getMonth() + 1,
        prevD.getFullYear()
      );
      const evs = buildDayEventsFromCatalog(d, info, prevInfo);
      if (evs.length > 0) {
        return {
          weekEvents: [],
          nextMilestone: {
            iso: dateToIso(d),
            daysAway: offset,
            dateStr: `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}`,
            lunarStr: `${info.lunarDay}/${info.lunarMonth} ÂL`,
            title: evs[0].title,
            tag: evs[0].tag,
          },
        };
      }
    }

    return { weekEvents: [], nextMilestone: null };
  }, [weekDays, sun.dateObj]);

  const { pendingCountByDate, currentWeekTasks } = useMemo(() => {
    const pendingMap = new Map();
    allTasks.forEach((t) => {
      if (!t.done) {
        pendingMap.set(t.date, (pendingMap.get(t.date) || 0) + 1);
      }
    });
    const weekIsoSet = new Set(weekDays.map((d) => d.iso));
    const filtered = allTasks
      .filter((t) => weekIsoSet.has(t.date))
      .sort((a, b) => a.date.localeCompare(b.date) || Number(a.done) - Number(b.done));
    return { pendingCountByDate: pendingMap, currentWeekTasks: filtered };
  }, [allTasks, weekDays]);

  const persistTasks = (nextTasks) => {
    setAllTasks(nextTasks);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(WEEK_TASKS_STORAGE_KEY, JSON.stringify(nextTasks));
      } catch (_err) {
        // Bỏ qua
      }
    }
  };

  const selectDay = useCallback(
    (isoStr, { scrollHero = false, navigateIfAlreadySelected = false } = {}) => {
      const target = weekDays.find((d) => d.iso === isoStr);
      if (!target) return;

      if (navigateIfAlreadySelected && activeIsoDate === isoStr) {
        navigate(`/lich-ngay/${isoStr}`);
        return;
      }

      setActiveIsoDate(target.iso);
      setTaskDayIso(target.iso);
      syncDateToUrl(target.iso, target.isToday);
      setSrAnnouncement(
        `Đang xem ${target.solarCardTitle}, ngày ${target.lunarShort} Âm lịch, ${target.info.dayCanChi}, ${target.fortuneLabel}.`
      );

      if (typeof window !== "undefined" && window.innerWidth < 768 && gridRef.current) {
        const card = gridRef.current.querySelector(`.week-cal__card[data-date="${isoStr}"]`);
        if (card) {
          const left = Math.max(0, card.offsetLeft - gridRef.current.offsetLeft);
          gridRef.current.scrollTo({ left, behavior: "smooth" });
        }
      }

      if (scrollHero) {
        heroRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    },
    [weekDays, activeIsoDate, navigate, syncDateToUrl]
  );

  const shiftWeek = (step) => {
    const nextMon = new Date(
      currentMonday.getFullYear(),
      currentMonday.getMonth(),
      currentMonday.getDate() + step * 7
    );
    if (nextMon.getFullYear() < MIN_YEAR || nextMon.getFullYear() > MAX_YEAR) return;
    const nextIso = dateToIso(nextMon);
    setCurrentMonday(nextMon);
    setActiveIsoDate(nextIso);
    setTaskDayIso(nextIso);
    syncDateToUrl(nextIso, nextIso === todayParts.isoDate);
  };

  const jumpToToday = () => {
    const live = getVietnamDateParts();
    setTodayParts(live);
    const d = new Date(live.year, live.month - 1, live.day);
    setCurrentMonday(getMondayOfWeek(d));
    setActiveIsoDate(live.isoDate);
    setTaskDayIso(live.isoDate);
    syncDateToUrl(live.isoDate, true);
  };

  const handleTaskSubmit = (event) => {
    event.preventDefault();
    const trimmed = taskInput.trim();
    const date = taskDayIso || activeDay.iso;
    if (!trimmed || !date) return;

    const next = [
      ...allTasks,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        date,
        text: trimmed,
        done: false,
      },
    ];
    persistTasks(next);
    setTaskInput("");
  };

  const modalContent = useMemo(() => {
    if (!modalState || !activeDay) return null;
    const { type, hourIdx = -1 } = modalState;

    if (type === "solarterm") {
      const term = activeDay.termRange;
      return {
        category: "Nhị Thập Tứ Tiết Khí",
        title: `Tiết ${term.name}`,
        descTitle: "Ý nghĩa khí tiết",
        desc: `Tiết ${term.name}: ${term.meaning}`,
        adviceTitle: "Lời khuyên dưỡng sinh & hành sự",
        advice: term.advice,
        seoLabel: "Xem chi tiết ngày & tiết khí",
        seoHref: `/lich-ngay/${activeDay.iso}`,
        visualImg: `/assets/icons/weather/${term.icon}`,
        visualLabel: term.season,
        termAnim: term.animGroup || "wind",
        pills: [
          { text: term.season, highlight: true },
          { text: `Bắt đầu: ${term.start}` },
          { text: `Kết thúc: ${term.end}` },
        ],
      };
    }

    if (type === "truc") {
      const truc = activeDay.info.trucObj;
      return {
        category: "Thập Nhị Kiến Trừ (12 Trực)",
        title: `Trực ${truc.name} • Ngày ${activeDay.info.dayCanChi}`,
        descTitle: "Luận giải Trực trong ngày",
        desc: `Trực ${truc.name}: ${truc.desc}`,
        adviceTitle: "Việc nên làm & nên tránh",
        advice: `Nên làm: ${activeDay.doList.join(", ")}. Nên tránh: ${activeDay.dontList.join(", ")}.`,
        seoLabel: "Mở trang Chi Tiết Ngày",
        seoHref: `/lich-ngay/${activeDay.iso}`,
        visualImg: `/assets/icons/zodiac/${activeDay.info.zodiacFile}.svg`,
        visualLabel: `Trực ${truc.name}`,
        modalKind: "time",
        pills: [
          { text: truc.short, highlight: true },
          { text: activeDay.fortuneLabel },
          { text: `Sao ${activeDay.mansionName} (${activeDay.mansionGood ? "Kiết" : "Hung"})` },
        ],
      };
    }

    if (type === "dao-good" || type === "dao-bad") {
      const isGood = type === "dao-good";
      const list = isGood ? activeDay.goodHours : activeDay.badHours;
      return {
        category: "Khung Giờ Hoàng Đạo & Hắc Đạo",
        title: `${isGood ? "6 Giờ Hoàng Đạo" : "6 Giờ Hắc Đạo"} • ${activeDay.solarCardTitle}`,
        descTitle: "Ý nghĩa & Danh sách 6 canh giờ",
        desc:
          (isGood
            ? "Giờ Hoàng Đạo là 6 khung giờ có các cát tinh (Thanh Long, Minh Đường, Kim Quỹ, Bảo Quang, Ngọc Đường, Tư Mệnh) chiếu mệnh, thuận lợi để khởi sự việc quan trọng: "
            : "Giờ Hắc Đạo là 6 khung giờ có hung tinh (Thiên Hình, Chu Tước, Bạch Hổ, Thiên Lao, Huyền Vũ, Câu Trần) trực chiếu, nên hạn chế khởi công lớn hoặc ký kết gấp: ") +
          list.map((h) => `${h.canchi} (${h.shortLabel} – ${h.hourStar.name})`).join("; ") +
          ".",
        adviceTitle: "Cách vận dụng trong ngày",
        advice: isGood
          ? `Ưu tiên sắp xếp lịch ký kết, xuất hành (hướng Tài Thần ${activeDay.info.directions.tai}, Hỷ Thần ${activeDay.info.directions.hy}) vào một trong 6 khung giờ trên. Bạn có thể bấm trực tiếp vào từng chip giờ để xem chi tiết tuổi hợp – xung.`
          : "Nếu bắt buộc phải làm việc vào giờ Hắc Đạo, hãy ưu tiên xử lý công việc quen thuộc, rà soát kỹ giấy tờ và tránh tranh luận nóng vội.",
        seoLabel: "Xem bảng 12 Canh Giờ đầy đủ",
        seoHref: `/lich-ngay/${activeDay.iso}`,
        visualImg: isGood
          ? "/assets/icons/fengshui/hoang-dao.svg"
          : "/assets/icons/fengshui/hac-dao.svg",
        visualLabel: isGood ? "6 Giờ Cát Lành" : "6 Giờ Thận Trọng",
        pills: [
          { text: isGood ? "Cát Tinh Hoàng Đạo" : "Hung Tinh Hắc Đạo", highlight: true },
          { text: `Ngày ${activeDay.info.dayCanChi}` },
          { text: activeDay.info.dayNapAm },
        ],
      };
    }

    if (type === "hour" && hourIdx >= 0) {
      const h = activeDay.hoursDetailed[hourIdx];
      if (!h) return null;
      return {
        category: "Luận Giải Canh Giờ Âm Lịch",
        title: `Giờ ${h.canchi} (${h.range})`,
        descTitle: "Thần sát & Lục Diệu canh giờ",
        desc: `Giờ ${h.canchi} mang nạp âm ${h.napAm}, ứng với sao ${h.hourStar.name} (${
          h.isGood ? "Giờ Hoàng Đạo" : "Giờ Hắc Đạo"
        }) và cung ${h.lucDieuName}. ${h.hourStar.note}`,
        adviceTitle: "Tuổi hợp – xung & Lời khuyên",
        advice: `Hợp tuổi: ${h.branchRel.good} • Xung tuổi: ${h.branchRel.clash}. Cung ${h.lucDieuName}: ${h.lucDieuDesc}`,
        seoLabel: "Mở Đồng hồ theo canh giờ này",
        seoHref: `/dong-ho?branch=${h.key}`,
        visualImg: `/assets/icons/zodiac/${h.icon}`,
        visualLabel: `Giờ ${h.vn}`,
        modalKind: "time",
        pills: [
          {
            text: `Sao ${h.hourStar.name} • ${h.isGood ? "Hoàng Đạo" : "Hắc Đạo"}`,
            highlight: true,
          },
          { text: h.napAm },
          { text: `${h.lucDieuName} (${h.energyScore}%)` },
        ],
      };
    }

    return null;
  }, [modalState, activeDay]);

  const renderHourChips = (list, isGood) =>
    list.map((h) => {
      const isCur = activeDay.isToday && h.index === nowBranchIdx;
      const daoLabel = isGood ? "Hoàng Đạo" : "Hắc Đạo";
      const adviceLine = isGood
        ? `Cát chung theo ngày (${h.hourStar.note}) Riêng tuổi ${h.branchRel.clash} (Lục Xung) nên thận trọng việc đại sự.`
        : `Hung chung theo ngày (${h.hourStar.note}) Tuổi hợp (${h.branchRel.good}) vẫn có thể xử lý việc thường ngày nhẹ nhàng.`;

      return (
        <button
          key={h.index}
          type="button"
          className={`week-cal__hour-chip ${
            isGood ? "week-cal__hour-chip--good" : "week-cal__hour-chip--bad"
          }${isCur ? " is-current-hour" : ""} has-bento-tooltip`}
          data-week-modal="hour"
          data-hour-idx={h.index}
          aria-haspopup="dialog"
          aria-label={`Giờ ${h.canchi} (${h.range}), ${daoLabel} sao ${h.hourStar.name}, hợp tuổi ${h.branchRel.good}, xung tuổi ${h.branchRel.clash}`}
          onClick={() => setModalState({ type: "hour", hourIdx: h.index })}
        >
          <span>{h.shortLabel}</span>
          <span className="bento-tooltip" role="tooltip">
            <strong className="bento-tooltip__title">
              ✦ Giờ {h.canchi} ({h.range})
            </strong>
            <span className="bento-tooltip__meta">
              <b>Sao {h.hourStar.name}</b> ({daoLabel}) • {h.napAm} • Cung {h.lucDieuName}
            </span>
            <span className="bento-tooltip__desc">{adviceLine}</span>
            <span className="bento-tooltip__ages">
              <span className="bento-tooltip__age bento-tooltip__age--good">
                Hợp tuổi: <b>{h.branchRel.good}</b>
              </span>
              <span className="bento-tooltip__age bento-tooltip__age--bad">
                Xung tuổi: <b>{h.branchRel.clash}</b>
              </span>
            </span>
            <span className="bento-tooltip__tag">Bấm xem luận giải canh giờ này →</span>
          </span>
        </button>
      );
    });

  const activeDayMonthPath = `/lich-thang/${activeDay.dateObj.getFullYear()}/${pad2(
    activeDay.dateObj.getMonth() + 1
  )}`;

  return (
    <div className="container" id="week-calendar-root" aria-busy="false">
      <style
        dangerouslySetInnerHTML={{
          __html: `.container .container#week-calendar-root { max-width: 100%; padding-inline: 0; }`,
        }}
      />
      <section
        className="week-cal"
        id="week-cal-app"
        aria-label={`Lịch tuần phong thủy từ ngày ${startFull} đến ${endFull}`}
        data-week-number={String(weekNum)}
        data-week-start={mon.iso}
        data-week-end={sun.iso}
        data-active-date={activeDay.iso}
      >
        <div
          id="week-sr-announcer"
          className="clock-page__sr-only"
          aria-live="polite"
          aria-atomic="true"
        >
          {srAnnouncement}
        </div>

        {/* ==================== 1. HEADER & THANH ĐIỀU HƯỚNG TUẦN ==================== */}
        <header className="week-cal__header">
          <div className="week-cal__intro">
            <div className="week-cal__title-row">
              <span
                className="week-cal__week-badge"
                id="week-number-badge"
                title="Số thứ tự tuần trong năm"
              >
                Tuần thứ {weekNum} của năm {mon.dateObj.getFullYear()}
              </span>
              <span
                className="week-cal__lunar-badge"
                id="week-lunar-badge"
                title="Tháng Âm lịch tương ứng"
              >
                {mon.info.lunarMonth === sun.info.lunarMonth &&
                mon.info.yearCanChi === sun.info.yearCanChi ? (
                  <>
                    Tháng {mon.info.lunarMonth}
                    {mon.info.lunarLeap ? " Nhuận" : ""} <abbr title="Âm lịch">ÂL</abbr> • Năm{" "}
                    {mon.info.yearCanChi}
                  </>
                ) : mon.info.yearCanChi === sun.info.yearCanChi ? (
                  <>
                    Tháng {mon.info.lunarMonth} – {sun.info.lunarMonth}{" "}
                    <abbr title="Âm lịch">ÂL</abbr> • Năm {mon.info.yearCanChi}
                  </>
                ) : (
                  <>
                    Tháng {mon.info.lunarMonth} ({mon.info.yearCanChi}) – Tháng{" "}
                    {sun.info.lunarMonth} ({sun.info.yearCanChi})
                  </>
                )}
              </span>
            </div>

            <h1 className="week-cal__heading" id="week-main-heading">
              Tuần từ{" "}
              <time dateTime={mon.iso} id="week-start-text">
                {startFull}
              </time>{" "}
              đến{" "}
              <time dateTime={sun.iso} id="week-end-text">
                {endFull}
              </time>
            </h1>
          </div>

          <div className="week-cal__toolbar" role="group" aria-label="Điều hướng chuyển tuần">
            <button
              type="button"
              className="week-cal__nav-btn"
              id="week-prev-btn"
              data-week-step="-1"
              aria-label="Xem tuần trước"
              title="Chuyển về tuần trước"
              onClick={() => shiftWeek(-1)}
            >
              <span aria-hidden="true">
                <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
              </span>
              <span>Tuần trước</span>
            </button>

            <div className="week-cal__toolbar-center">
              <strong className="week-cal__range-label" id="week-range-short" aria-live="polite">
                Thứ Hai, {mon.solarShort} – Chủ Nhật, {sun.solarShort}
              </strong>
              <button
                type="button"
                className="btn week-cal__today-btn"
                id="week-today-btn"
                title="Quay về tuần hiện tại và chọn ngày hôm nay"
                onClick={jumpToToday}
              >
                Hôm nay
              </button>
            </div>

            <button
              type="button"
              className="week-cal__nav-btn"
              id="week-next-btn"
              data-week-step="1"
              aria-label="Xem tuần sau"
              title="Chuyển sang tuần tiếp theo"
              onClick={() => shiftWeek(1)}
            >
              <span>Tuần sau</span>
              <span aria-hidden="true">
                <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
              </span>
            </button>
          </div>
        </header>

        {/* ==================== TẦNG 1: THẺ TIÊU ĐIỂM (TRÁI) & LƯỚI 7 NGÀY (PHẢI) ==================== */}
        <div className="week-cal__body">
          <article
            ref={heroRef}
            className="week-cal__hero"
            id="week-hero-card"
            aria-label="Chi tiết ngày đang chọn trong tuần"
          >
            <span className="week-cal__hero-bg" aria-hidden="true">
              <img
                src={`/assets/icons/zodiac/${activeDay.info.zodiacFile}.svg`}
                alt=""
                className="week-cal__hero-zodiac"
                id="hero-zodiac-img"
              />
            </span>

            <div className="week-cal__hero-top">
              <div className="week-cal__hero-badges">
                <span className="week-cal__hero-pill" id="hero-day-tag">
                  {activeDay.isToday
                    ? "Hôm nay • Đang chọn"
                    : `${activeDay.weekday} • Đang chọn`}
                </span>
                <span
                  className="week-cal__hero-fortune"
                  id="hero-day-fortune"
                  data-fortune={activeDay.fortune}
                  title="Trạng thái cát hung của ngày"
                >
                  <i className="week-cal__badge-dot week-cal__badge-dot--light" aria-hidden="true" />
                  <span id="hero-day-fortune-text">{activeDay.fortuneLabel}</span>
                </span>
              </div>

              <div className="week-cal__hero-date">
                <time
                  dateTime={activeDay.iso}
                  className="week-cal__hero-solar"
                  id="hero-solar-display"
                >
                  {activeDay.solarShort}
                </time>
                <strong className="week-cal__hero-weekday" id="hero-weekday-display">
                  {activeDay.weekday}
                </strong>
              </div>

              <p className="week-cal__hero-lunar" id="hero-lunar-display">
                Ngày {activeDay.lunarShort} Âm lịch • <strong>{activeDay.info.dayCanChi}</strong> (
                {activeDay.info.dayNapAm})
              </p>

              <div
                className="week-cal__hero-meta-pills"
                aria-label="Tiết khí và Trực trong ngày (bấm để xem giải thích)"
              >
                <button
                  type="button"
                  className="week-cal__hero-meta-badge week-cal__hero-meta-badge--btn"
                  id="hero-term-badge"
                  data-week-modal="solarterm"
                  aria-haspopup="dialog"
                  aria-controls="week-term-modal"
                  title="Bấm xem giải nghĩa Tiết khí, thời gian bắt đầu – kết thúc và lời khuyên"
                  onClick={() => setModalState({ type: "solarterm" })}
                >
                  <i className="week-cal__badge-dot week-cal__badge-dot--light" aria-hidden="true" />
                  <span>
                    Tiết khí: <strong id="hero-term-val">{activeDay.info.solarTerm}</strong>
                  </span>
                  <span className="week-cal__meta-ext" aria-hidden="true">
                    <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                  </span>
                </button>

                <button
                  type="button"
                  className="week-cal__hero-meta-badge week-cal__hero-meta-badge--btn"
                  id="hero-truc-badge"
                  data-week-modal="truc"
                  aria-haspopup="dialog"
                  aria-controls="week-term-modal"
                  title="Bấm xem giải nghĩa Thập Nhị Kiến Trừ (Trực của ngày)"
                  onClick={() => setModalState({ type: "truc" })}
                >
                  <i className="week-cal__badge-dot week-cal__badge-dot--light" aria-hidden="true" />
                  <span>
                    Trực: <strong id="hero-truc-val">{activeDay.info.trucObj.name}</strong>
                  </span>
                  <span className="week-cal__meta-ext" aria-hidden="true">
                    <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                  </span>
                </button>
              </div>

              <p className="week-cal__hero-subline" id="hero-direction-line">
                Tài Thần: {activeDay.info.directions.tai} • Hỷ Thần: {activeDay.info.directions.hy}{" "}
                • Xung tuổi: {activeDay.info.ageHarmony.bad}
              </p>
            </div>

            <div
              className="week-cal__hero-hours"
              aria-label="Khung giờ Hoàng Đạo và Hắc Đạo trong ngày"
            >
              <div className="week-cal__dao-box week-cal__dao-box--good">
                <div className="week-cal__dao-head">
                  <div className="week-cal__dao-title">
                    <img
                      src="/assets/icons/fengshui/hoang-dao.svg"
                      alt=""
                      aria-hidden="true"
                      className="week-cal__dao-icon week-cal__dao-icon--sun"
                    />
                    <h2>Giờ Hoàng Đạo (Tốt)</h2>
                  </div>
                  <button
                    type="button"
                    className="week-cal__dao-help has-bento-tooltip"
                    data-week-modal="dao-good"
                    aria-haspopup="dialog"
                    aria-controls="week-term-modal"
                    aria-label="Giải thích ý nghĩa 6 Giờ Hoàng Đạo"
                    onClick={() => setModalState({ type: "dao-good" })}
                  >
                    <span>?</span>
                    <span className="bento-tooltip" role="tooltip">
                      <strong className="bento-tooltip__title">✦ Giờ Hoàng Đạo tốt cho ai?</strong>
                      <span className="bento-tooltip__desc">
                        Đây là khung giờ cát lành chung theo Thiên thời trong ngày. Tuy nhiên, người
                        có tuổi Lục Xung với Địa Chi giờ đó vẫn nên thận trọng khi làm việc đại sự.
                        Rê chuột vào từng giờ bên dưới để xem tuổi hợp &amp; tuổi xung cụ thể.
                      </span>
                      <span className="bento-tooltip__tag">
                        Bấm để mở giải thích chi tiết{" "}
                        <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                </div>
                <div className="week-cal__dao-grid" id="hero-good-hours-grid">
                  {renderHourChips(activeDay.goodHours, true)}
                </div>
              </div>

              <div className="week-cal__dao-box week-cal__dao-box--bad">
                <div className="week-cal__dao-head">
                  <div className="week-cal__dao-title">
                    <img
                      src="/assets/icons/fengshui/hac-dao.svg"
                      alt=""
                      aria-hidden="true"
                      className="week-cal__dao-icon week-cal__dao-icon--moon"
                    />
                    <h2>Giờ Hắc Đạo (Xấu)</h2>
                  </div>
                  <button
                    type="button"
                    className="week-cal__dao-help has-bento-tooltip"
                    data-week-modal="dao-bad"
                    aria-haspopup="dialog"
                    aria-controls="week-term-modal"
                    aria-label="Giải thích ý nghĩa 6 Giờ Hắc Đạo"
                    onClick={() => setModalState({ type: "dao-bad" })}
                  >
                    <span>?</span>
                    <span className="bento-tooltip" role="tooltip">
                      <strong className="bento-tooltip__title">
                        ✦ Giờ Hắc Đạo cần lưu ý gì?
                      </strong>
                      <span className="bento-tooltip__desc">
                        Đây là 6 khung giờ có hung tinh trực chiếu theo Thiên thời, nên hạn chế khởi
                        công lớn hoặc ký kết gấp. Tuy nhiên, người có tuổi Tam Hợp / Lục Hợp với Địa
                        Chi giờ vẫn có thể xử lý công việc thường ngày nhẹ nhàng.
                      </span>
                      <span className="bento-tooltip__tag">
                        Bấm để mở giải thích chi tiết{" "}
                        <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                      </span>
                    </span>
                  </button>
                </div>
                <div className="week-cal__dao-grid" id="hero-bad-hours-grid">
                  {renderHourChips(activeDay.badHours, false)}
                </div>
              </div>
            </div>

            <div className="fengshui-actions week-cal__hero-actions">
              <div className="fengshui-actions__box fengshui-actions__box--do week-cal__flat-action">
                <div className="fengshui-actions__header">
                  <h3 className="fengshui-actions__badge">Việc nên làm</h3>
                  <span className="fengshui-actions__icon" aria-hidden="true">
                    <i className="ui-ico ui-ico--check" aria-hidden="true" />
                  </span>
                </div>
                <ul
                  className="fengshui-actions__list"
                  id="hero-do-list"
                  aria-label="Danh sách việc nên làm"
                >
                  {activeDay.doList.map((item) => (
                    <li key={item} className="fengshui-actions__chip">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="fengshui-actions__box fengshui-actions__box--dont week-cal__flat-action">
                <div className="fengshui-actions__header">
                  <h3 className="fengshui-actions__badge">Việc nên tránh</h3>
                  <span className="fengshui-actions__icon" aria-hidden="true">
                    <i className="ui-ico ui-ico--close" aria-hidden="true" />
                  </span>
                </div>
                <ul
                  className="fengshui-actions__list"
                  id="hero-dont-list"
                  aria-label="Danh sách việc nên tránh"
                >
                  {activeDay.dontList.map((item) => (
                    <li key={item} className="fengshui-actions__chip">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <footer className="week-cal__hero-footer">
              <div className="week-cal__hero-links">
                <Link
                  to={activeDayMonthPath}
                  className="week-cal__hero-link"
                  id="hero-detail-link"
                  title="Mở Lịch Tháng của ngày này"
                >
                  <span>
                    <span className="week-cal__hero-link-prefix">Xem trên </span>
                    Lịch Tháng
                  </span>
                  <span aria-hidden="true">
                    <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                  </span>
                </Link>

                <Link
                  to={`/lich-ngay/${activeDay.iso}`}
                  className="week-cal__hero-link week-cal__hero-link--ghost"
                  id="hero-day-page-link"
                  title="Mở trang phân tích Chi Tiết Ngày đầy đủ 12 canh giờ"
                >
                  <span>Chi tiết ngày</span>
                  <span aria-hidden="true">
                    <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                  </span>
                </Link>
              </div>
            </footer>
          </article>

          {/* Thanh nhảy nhanh T2 - CN chỉ hiển thị trên Mobile cho slide 7 ngày */}
          <div
            className="week-cal__mobile-nav"
            id="week-mobile-day-nav"
            role="tablist"
            aria-label="Chọn nhanh ngày trong tuần trên di động"
          >
            {weekDays.map((day) => {
              const isSel = day.iso === activeDay.iso;
              return (
                <button
                  key={day.iso}
                  type="button"
                  role="tab"
                  aria-selected={isSel}
                  className={`week-cal__mobile-pill${day.isToday ? " is-today" : ""}${
                    isSel ? " is-active is-in-view" : ""
                  }`}
                  data-mobile-day={day.iso}
                  data-fortune={day.fortune}
                  onClick={() => selectDay(day.iso)}
                >
                  <strong>{day.weekdayShort}</strong>
                  <small>{pad2(day.dateObj.getDate())}</small>
                </button>
              );
            })}
          </div>

          <div
            ref={gridRef}
            className="week-cal__grid"
            id="week-days-grid"
            role="group"
            aria-label="Danh sách 7 ngày trong tuần (Dùng phím mũi tên để di chuyển)"
          >
            {weekDays.map((day, idx) => {
              const isSelected = day.iso === activeDay.iso;
              const statusTokens = [day.fortune];
              if (day.isToday) statusTokens.push("today");

              let highlightCls = "";
              if (effectiveLegendFilter) {
                const matched = statusTokens.includes(effectiveLegendFilter);
                highlightCls = matched ? "is-highlighted" : "is-dimmed";
              } else if (activeTaskFilter !== "all") {
                const matched = matchesTaskFilter(day, activeTaskFilter);
                highlightCls = matched ? "is-highlighted" : "is-dimmed";
              }

              const pendingCount = pendingCountByDate.get(day.iso) || 0;
              const goodHoursStr = day.goodHours.map((h) => h.shortLabel).join(", ");
              const badHoursStr = day.badHours.map((h) => h.shortLabel).join(", ");
              const doStr = day.doList.join(", ");
              const dontStr = day.dontList.join(", ");
              const firstEvent = day.events[0];

              const cardClasses = [
                "week-cal__card",
                "day-card",
                day.isSunday ? "day-card--full-width" : "",
                day.isToday ? "week-cal__card--today" : "",
                isSelected ? "week-cal__card--active" : "",
                highlightCls,
              ]
                .filter(Boolean)
                .join(" ");

              const handleCardKeyDown = (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  selectDay(day.iso, { navigateIfAlreadySelected: true });
                  return;
                }
                let nextIdx = -1;
                if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                  nextIdx = (idx + 1) % weekDays.length;
                } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                  nextIdx = (idx - 1 + weekDays.length) % weekDays.length;
                }
                if (nextIdx !== -1) {
                  e.preventDefault();
                  const nextIso = weekDays[nextIdx].iso;
                  selectDay(nextIso);
                  gridRef.current
                    ?.querySelector(`.week-cal__card[data-date="${nextIso}"]`)
                    ?.focus();
                }
              };

              const badgesNode = (
                <div className="week-cal__card-badges-wrap">
                  {day.isToday ? (
                    <span className="week-cal__badge week-cal__badge--today">
                      <i
                        className="week-cal__badge-dot week-cal__badge-dot--today"
                        aria-hidden="true"
                      />
                      <span>Hôm Nay</span>
                    </span>
                  ) : null}
                  {day.fortune === "good" ? (
                    <span className="week-cal__badge week-cal__badge--good">
                      <i
                        className="week-cal__badge-dot week-cal__badge-dot--good"
                        aria-hidden="true"
                      />
                      <span>Hoàng Đạo</span>
                    </span>
                  ) : day.fortune === "bad" ? (
                    <span className="week-cal__badge week-cal__badge--bad">
                      <i
                        className="week-cal__badge-dot week-cal__badge-dot--bad"
                        aria-hidden="true"
                      />
                      <span>Hắc Đạo</span>
                    </span>
                  ) : null}
                  {firstEvent && !day.isToday ? (
                    <span
                      className="week-cal__badge week-cal__badge--holiday"
                      title={firstEvent.title}
                    >
                      {firstEvent.title.length > 16 ? firstEvent.tag : firstEvent.title}
                    </span>
                  ) : null}
                </div>
              );

              const hoursTooltipNode = (
                <span className="bento-tooltip" role="tooltip">
                  <strong className="bento-tooltip__title">
                    ✦ 12 Canh Giờ • {day.solarCardTitle}
                  </strong>
                  <span className="bento-tooltip__desc">
                    <b>Hoàng Đạo:</b> {goodHoursStr}
                  </span>
                  <span className="bento-tooltip__desc">
                    <b>Hắc Đạo:</b> {badHoursStr}
                  </span>
                  <span className="bento-tooltip__tag">
                    Bấm thẻ để xem chi tiết • Bấm lần 2 mở tờ lịch ngày →
                  </span>
                </span>
              );

              if (day.isSunday) {
                return (
                  <article
                    key={day.iso}
                    className={cardClasses}
                    role="button"
                    tabIndex={isSelected ? 0 : -1}
                    aria-current={isSelected ? "date" : undefined}
                    aria-controls="week-hero-card"
                    data-date={day.iso}
                    data-status={statusTokens.join(" ")}
                    onClick={() => selectDay(day.iso, { navigateIfAlreadySelected: true })}
                    onKeyDown={handleCardKeyDown}
                  >
                    <span className="week-cal__card-bg" aria-hidden="true">
                      <img
                        src={`/assets/icons/zodiac/${day.info.zodiacFile}.svg`}
                        alt=""
                        className="week-cal__card-zodiac"
                      />
                    </span>

                    <div className="day-card__col-left">
                      <div className="week-cal__card-head">
                        <div className="week-cal__card-title-group">
                          <strong className="week-cal__card-day week-cal__card-day--sun">
                            <span>{day.solarCardTitle}</span>
                            {pendingCount > 0 ? (
                              <i
                                className="week-cal__card-note-dot"
                                title={`Có ${pendingCount} nhắc việc trong ngày này`}
                                aria-hidden="true"
                              />
                            ) : null}
                          </strong>
                          <span className="week-cal__card-sub">
                            Ngày {day.lunarShort} âm • {day.info.dayCanChi} ({day.info.dayNapAm})
                          </span>
                        </div>
                        {badgesNode}
                      </div>

                      <div className="week-cal__card-section">
                        <span className="week-cal__card-label">Giờ tốt (Hoàng Đạo)</span>
                        <div className="week-cal__card-hours-wrap has-bento-tooltip">
                          <p className="week-cal__card-hours">{goodHoursStr}</p>
                          {hoursTooltipNode}
                        </div>
                      </div>
                    </div>

                    <div className="day-card__col-right">
                      <div className="week-cal__card-meta">
                        <div className="week-cal__card-meta-group">
                          <span className="week-cal__card-meta-title">Nên làm</span>
                          <p className="week-cal__card-do">{doStr}</p>
                        </div>
                        <div className="week-cal__card-meta-group">
                          <span className="week-cal__card-meta-title">Nên tránh</span>
                          <p className="week-cal__card-dont">{dontStr}</p>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              }

              return (
                <article
                  key={day.iso}
                  className={cardClasses}
                  role="button"
                  tabIndex={isSelected ? 0 : -1}
                  aria-current={isSelected ? "date" : undefined}
                  aria-controls="week-hero-card"
                  data-date={day.iso}
                  data-status={statusTokens.join(" ")}
                  onClick={() => selectDay(day.iso, { navigateIfAlreadySelected: true })}
                  onKeyDown={handleCardKeyDown}
                >
                  <span className="week-cal__card-bg" aria-hidden="true">
                    <img
                      src={`/assets/icons/zodiac/${day.info.zodiacFile}.svg`}
                      alt=""
                      className="week-cal__card-zodiac"
                    />
                  </span>

                  <div className="week-cal__card-head">
                    <div className="week-cal__card-title-group">
                      <strong className="week-cal__card-day">
                        <span>{day.solarCardTitle}</span>
                        {pendingCount > 0 ? (
                          <i
                            className="week-cal__card-note-dot"
                            title={`Có ${pendingCount} nhắc việc trong ngày này`}
                            aria-hidden="true"
                          />
                        ) : null}
                      </strong>
                      <span className="week-cal__card-sub">
                        Ngày {day.lunarShort} âm • {day.info.dayCanChi}
                      </span>
                    </div>
                    {badgesNode}
                  </div>

                  <div className="week-cal__card-section">
                    <span className="week-cal__card-label">Giờ tốt</span>
                    <div className="week-cal__card-hours-wrap has-bento-tooltip">
                      <p className="week-cal__card-hours">{goodHoursStr}</p>
                      {hoursTooltipNode}
                    </div>
                  </div>

                  <div className="week-cal__card-meta">
                    <div className="week-cal__card-meta-group">
                      <span className="week-cal__card-meta-title">Nên làm</span>
                      <p className="week-cal__card-do">{doStr}</p>
                    </div>
                    <div className="week-cal__card-meta-group">
                      <span className="week-cal__card-meta-title">Nên tránh</span>
                      <p className="week-cal__card-dont">{dontStr}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* THANH LEGEND LỌC NHANH CƠ BẢN */}
        <footer className="week-cal__footer" aria-label="Bộ lọc nhanh và ghi chú lịch tuần">
          <div
            className="month-cal__legend week-cal__legend"
            role="group"
            aria-label="Lọc nhanh ngày trong tuần"
          >
            {[
              {
                key: "good",
                label: "Hoàng Đạo",
                title: "Làm sáng các ngày Hoàng Đạo trong tuần",
              },
              {
                key: "bad",
                label: "Hắc Đạo",
                title: "Làm sáng các ngày Hắc Đạo trong tuần",
              },
              {
                key: "today",
                label: "Hôm Nay",
                title: "Làm sáng ngày Hôm Nay",
              },
            ].map((item) => {
              const isPinned = pinnedLegendFilter === item.key;
              const isActive = effectiveLegendFilter === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  className={`month-cal__legend-pill week-cal__legend-badge week-cal__legend-badge--${item.key}${
                    isActive ? " is-active" : ""
                  }`}
                  data-filter={item.key}
                  aria-pressed={isPinned}
                  title={item.title}
                  onClick={() =>
                    setPinnedLegendFilter((prev) => (prev === item.key ? "" : item.key))
                  }
                  onMouseEnter={() => {
                    if (!pinnedLegendFilter) setPreviewLegendFilter(item.key);
                  }}
                  onMouseLeave={() => {
                    if (!pinnedLegendFilter) setPreviewLegendFilter("");
                  }}
                  onFocus={() => {
                    if (!pinnedLegendFilter) setPreviewLegendFilter(item.key);
                  }}
                  onBlur={() => {
                    if (!pinnedLegendFilter) setPreviewLegendFilter("");
                  }}
                >
                  <i
                    className={`week-cal__badge-dot week-cal__badge-dot--${item.key}`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <p className="week-cal__footnote">
            * Bấm vào thẻ ngày bên phải để xem nhanh trên thẻ Tiêu Điểm bên trái; bấm lần nữa (hoặc
            nút Chi tiết ngày) để mở trang Lịch Ngày đầy đủ.
          </p>
        </footer>

        {/* ==================== TẦNG 2: BỘ LỌC CHỌN NGÀY VÀNG & TỔNG KẾT VẬN KHÍ TUẦN ==================== */}
        <section
          className="week-tools"
          aria-label="Bộ lọc chọn ngày vàng theo việc và tổng kết vận khí tuần"
        >
          <div className="week-tools__filter-card">
            <div className="week-tools__head">
              <div>
                <h2 className="week-tools__title">Chọn Ngày Vàng Theo Việc Cần Làm</h2>
                <p className="week-tools__sub" id="week-task-filter-status">
                  {taskFilterSummary.statusText}
                </p>
              </div>
              <button
                type="button"
                className="week-tools__reset-btn"
                id="week-task-reset-btn"
                hidden={activeTaskFilter === "all"}
                onClick={() => setActiveTaskFilter("all")}
              >
                Bỏ lọc <i className="ui-ico ui-ico--close" aria-hidden="true" />
              </button>
            </div>

            <div
              className="week-tools__chips"
              id="week-task-chips"
              role="group"
              aria-label="Lọc ngày tốt theo công việc"
            >
              {[
                { key: "all", label: "Tất cả (7)" },
                { key: "good", label: "Hoàng Đạo" },
                { key: "khai-truong", label: "Khai trương" },
                { key: "ky-ket", label: "Ký kết • Giao dịch" },
                { key: "xuat-hanh", label: "Xuất hành" },
                { key: "cuoi-hoi", label: "Cưới hỏi" },
                { key: "dong-tho", label: "Động thổ • Xây dựng" },
                { key: "cau-tai", label: "Cầu tài • Cầu an" },
              ].map((chip) => {
                const isAct = activeTaskFilter === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    className={`week-tools__chip${isAct ? " is-active" : ""}`}
                    data-task-filter={chip.key}
                    aria-pressed={isAct}
                    onClick={() => {
                      setPinnedLegendFilter("");
                      setPreviewLegendFilter("");
                      setActiveTaskFilter(chip.key);
                    }}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="week-tools__summary-grid">
            <article className="week-summary-card">
              <span className="week-summary-card__eyebrow">Cân bằng cát hung trong tuần</span>
              <strong className="week-summary-card__headline" id="week-stat-ratio">
                {summaryStats.goodCount} Hoàng Đạo • {summaryStats.badCount} Hắc Đạo
              </strong>
              <div className="week-summary-card__bar" aria-hidden="true">
                <span
                  className="week-summary-card__bar-seg week-summary-card__bar-seg--good"
                  id="week-bar-good"
                  style={{ width: `${(summaryStats.goodCount / 7) * 100}%` }}
                />
                <span
                  className="week-summary-card__bar-seg week-summary-card__bar-seg--normal"
                  id="week-bar-normal"
                  style={{ width: `${(summaryStats.normalCount / 7) * 100}%` }}
                />
                <span
                  className="week-summary-card__bar-seg week-summary-card__bar-seg--bad"
                  id="week-bar-bad"
                  style={{ width: `${(summaryStats.badCount / 7) * 100}%` }}
                />
              </div>
              <p className="week-summary-card__desc" id="week-stat-breakdown">
                {summaryStats.goodCount} ngày Hoàng Đạo, {summaryStats.normalCount} ngày Bình
                Thường, {summaryStats.badCount} ngày Hắc Đạo trong tuần.
              </p>
            </article>

            <button
              type="button"
              className="week-summary-card week-summary-card--best"
              id="week-best-day-btn"
              title="Bấm để chọn ngay Ngày Vượng Nhất Tuần trên lưới lịch"
              onClick={() => {
                if (summaryStats.bestDay) {
                  selectDay(summaryStats.bestDay.iso, {
                    scrollHero: true,
                    navigateIfAlreadySelected: true,
                  });
                }
              }}
            >
              <span className="week-summary-card__eyebrow" id="week-best-eyebrow">
                {userProfile
                  ? `✦ Ngày vượng nhất cho ${userProfile.shortName}`
                  : "✦ Ngày vượng khí nhất tuần"}
              </span>
              <strong className="week-summary-card__headline" id="week-best-day-title">
                {summaryStats.bestDay
                  ? `${summaryStats.bestDay.weekday}, ${summaryStats.bestDay.solarShort} (${summaryStats.bestDay.score}%)`
                  : "---"}
              </strong>
              <p className="week-summary-card__desc" id="week-best-day-reason">
                {summaryStats.bestReasonsText}
              </p>
              <span className="week-summary-card__cta">
                Chuyển tới ngày này <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
              </span>
            </button>

            <article className="week-summary-card">
              <span className="week-summary-card__eyebrow" id="week-advice-eyebrow">
                Nhịp khí &amp; Tiết lệnh tuần
              </span>
              <strong className="week-summary-card__headline" id="week-advice-headline">
                {summaryStats.adviceHeadline}
              </strong>
              <p className="week-summary-card__desc" id="week-advice-text">
                {summaryStats.adviceText}
              </p>
            </article>
          </div>
        </section>

        {/* ==================== TẦNG 3: BIỂU ĐỒ NHỊP CÁT KHÍ 7 NGÀY ==================== */}
        <section className="week-pulse is-animated" aria-label="Biểu đồ nhịp cát khí 7 ngày trong tuần">
          <header className="week-pulse__header">
            <div>
              <h2 className="week-pulse__title">Nhịp Cát Khí &amp; Vận Trình 7 Ngày</h2>
              <p className="week-pulse__sub" id="week-pulse-sub">
                Chấm điểm tổng hợp theo Hoàng/Hắc Đạo, Thập Nhị Kiến Trừ &amp; Nhị Thập Bát Tú. Bấm
                từng cột để xem chi tiết ngày.
              </p>
            </div>
            <span className="week-pulse__mode-pill" id="week-pulse-mode-pill">
              {userProfile
                ? `Cá nhân hóa • Mệnh ${userProfile.elementName}`
                : "Chế độ Tổng quan"}
            </span>
          </header>

          <div
            className="week-pulse__chart"
            id="week-pulse-chart"
            role="group"
            aria-label="Biểu đồ cột điểm cát khí 7 ngày"
          >
            {weekDays.map((day) => {
              const isAct = day.iso === activeDay.iso;
              const levelCls =
                day.score >= 75
                  ? "week-pulse__fill--high"
                  : day.score >= 56
                    ? "week-pulse__fill--mid"
                    : "week-pulse__fill--low";

              return (
                <button
                  key={day.iso}
                  type="button"
                  className={`week-pulse__col${isAct ? " is-active" : ""}`}
                  data-pulse-date={day.iso}
                  aria-pressed={isAct}
                  title={`${day.solarCardTitle} (${day.info.dayCanChi}) — Điểm cát khí ${day.score}% • ${day.fortuneLabel} • Trực ${day.info.trucObj.name}`}
                  onClick={() => selectDay(day.iso, { navigateIfAlreadySelected: true })}
                >
                  <span className="week-pulse__score" data-target-score={day.score}>
                    {day.score}%
                  </span>
                  <span className="week-pulse__track" aria-hidden="true">
                    <span
                      className={`week-pulse__fill ${levelCls}`}
                      style={{
                        "--pulse-target": `${day.score}%`,
                        "--pulse-delay": `${day.index * 75}ms`,
                      }}
                    />
                  </span>
                  <strong className="week-pulse__day">
                    {day.weekdayShort} • {day.solarShort}
                  </strong>
                  <span className="week-pulse__meta">{day.info.dayCanChi}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ==================== TẦNG 4: SỰ KIỆN ÂM-DƯƠNG LỊCH & NHẮC VIỆC TRONG TUẦN ==================== */}
        <section
          className="week-agenda"
          aria-label="Sự kiện, ngày lễ và ghi chú nhắc việc trong tuần"
        >
          <article className="week-agenda__card">
            <header className="week-agenda__head">
              <div>
                <h2 className="week-agenda__title">Ngày Lễ &amp; Dấu Mốc Trong Tuần</h2>
                <p className="week-agenda__sub">
                  Tự động nhận diện lễ Việt Nam, Phật giáo, ngày Rằm, Mùng 1 và giao Tiết khí.
                </p>
              </div>
              <span className="week-agenda__count" id="week-events-count">
                {weekEventsAndMilestone.weekEvents.length} mốc
              </span>
            </header>

            <div className="week-agenda__list" id="week-events-list">
              {weekEventsAndMilestone.weekEvents.length > 0 ? (
                weekEventsAndMilestone.weekEvents.map((ev) => (
                  <button
                    key={`${ev.iso}-${ev.title}`}
                    type="button"
                    className="week-agenda__event-item"
                    data-jump-date={ev.iso}
                    onClick={() =>
                      selectDay(ev.iso, {
                        scrollHero: true,
                        navigateIfAlreadySelected: true,
                      })
                    }
                  >
                    <span className="week-agenda__event-left">
                      <span className="week-agenda__event-date">
                        <strong>{ev.solarShort}</strong>
                        <span>{ev.weekdayShort}</span>
                      </span>
                      <span className="week-agenda__event-info">
                        <strong>{ev.title}</strong>
                        <span>Ngày {ev.lunarShort} Âm lịch</span>
                      </span>
                    </span>
                    <span className="week-agenda__event-tag">{ev.tag}</span>
                  </button>
                ))
              ) : weekEventsAndMilestone.nextMilestone ? (
                <Link
                  to={`/lich-ngay/${weekEventsAndMilestone.nextMilestone.iso}`}
                  className="week-agenda__event-item week-agenda__event-item--static"
                >
                  <span className="week-agenda__event-left">
                    <span className="week-agenda__event-date">
                      <strong>+{weekEventsAndMilestone.nextMilestone.daysAway}d</strong>
                      <span>{weekEventsAndMilestone.nextMilestone.dateStr}</span>
                    </span>
                    <span className="week-agenda__event-info">
                      <strong>Sắp tới: {weekEventsAndMilestone.nextMilestone.title}</strong>
                      <span>
                        Tuần này không có ngày lễ lớn • Mốc kế tiếp rơi vào{" "}
                        {weekEventsAndMilestone.nextMilestone.dateStr} (
                        {weekEventsAndMilestone.nextMilestone.lunarStr})
                      </span>
                    </span>
                  </span>
                  <span className="week-agenda__event-tag">
                    {weekEventsAndMilestone.nextMilestone.tag}
                  </span>
                </Link>
              ) : (
                <p className="week-agenda__empty">
                  Tuần này chưa có ngày lễ hoặc mốc tiết khí đặc biệt.
                </p>
              )}
            </div>
          </article>

          <article className="week-agenda__card">
            <header className="week-agenda__head">
              <div>
                <h2 className="week-agenda__title">Lịch Hẹn &amp; Nhắc Việc Tuần Này</h2>
                <p className="week-agenda__sub">
                  Ghi chú nhanh lịch hẹn gắn theo từng ngày trong tuần đang xem.
                </p>
              </div>
              <span className="week-agenda__count" id="week-tasks-count">
                {currentWeekTasks.length} việc
              </span>
            </header>

            <form
              className="week-agenda__form"
              id="week-task-form"
              autoComplete="off"
              onSubmit={handleTaskSubmit}
            >
              <div className="week-agenda__day-picker">
                <span className="week-agenda__day-picker-label" id="week-task-day-label">
                  Chọn ngày gắn nhắc việc:
                </span>
                <div
                  className="week-agenda__day-chips"
                  id="week-task-day-chips"
                  role="radiogroup"
                  aria-labelledby="week-task-day-label"
                >
                  {weekDays.map((d) => {
                    const isSel = d.iso === taskDayIso;
                    const cls = [
                      "week-agenda__day-chip",
                      d.isSunday ? "week-agenda__day-chip--sun" : "",
                      d.isToday ? "week-agenda__day-chip--today" : "",
                      isSel ? "is-active" : "",
                    ]
                      .filter(Boolean)
                      .join(" ");
                    return (
                      <button
                        key={d.iso}
                        type="button"
                        role="radio"
                        aria-checked={isSel}
                        tabIndex={isSel ? 0 : -1}
                        className={cls}
                        data-task-day={d.iso}
                        onClick={() => setTaskDayIso(d.iso)}
                      >
                        <strong>{d.weekdayShort}</strong>
                        <small>{d.solarShort}</small>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="week-agenda__input-row">
                <label htmlFor="week-task-input" className="clock-page__sr-only">
                  Nội dung nhắc việc
                </label>
                <input
                  type="text"
                  id="week-task-input"
                  className="week-agenda__input"
                  maxLength={120}
                  placeholder="VD: Ký hợp đồng giờ Thìn, cúng Rằm, họp đối tác..."
                  required
                  value={taskInput}
                  onChange={(e) => setTaskInput(e.target.value)}
                />
                <button type="submit" className="week-agenda__submit-btn">
                  + Thêm
                </button>
              </div>
            </form>

            <ul
              className="week-agenda__tasks"
              id="week-tasks-list"
              aria-label="Danh sách nhắc việc trong tuần"
            >
              {currentWeekTasks.length === 0 ? (
                <li className="week-agenda__empty">
                  Chưa có ghi chú nào trong tuần này. Hãy thêm lịch hẹn ở khung phía trên để theo
                  dõi cùng ngày tốt.
                </li>
              ) : (
                currentWeekTasks.map((t) => {
                  const day = weekDays.find((d) => d.iso === t.date);
                  const dayMeta = day
                    ? `${day.weekday}, ${day.solarShort} • ${day.fortuneLabel}`
                    : t.date;
                  return (
                    <li
                      key={t.id}
                      className={`week-agenda__task-item${t.done ? " is-done" : ""}`}
                    >
                      <label className="week-agenda__task-check-wrap">
                        <input
                          type="checkbox"
                          checked={Boolean(t.done)}
                          onChange={(e) => {
                            const next = allTasks.map((item) =>
                              item.id === t.id ? { ...item, done: e.target.checked } : item
                            );
                            persistTasks(next);
                          }}
                        />
                        <span className="week-agenda__task-body">
                          <span className="week-agenda__task-text">{t.text}</span>
                          <span className="week-agenda__task-meta">{dayMeta}</span>
                        </span>
                      </label>
                      <button
                        type="button"
                        className="week-agenda__task-del"
                        aria-label="Xóa ghi chú"
                        title="Xóa ghi chú này"
                        onClick={() =>
                          persistTasks(allTasks.filter((item) => item.id !== t.id))
                        }
                      >
                        <i className="ui-ico ui-ico--close" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })
              )}
            </ul>
          </article>
        </section>

        {/* ==================== MODAL GIẢI NGHĨA TIẾT KHÍ / TRỰC / GIỜ HOÀNG-HẮC ĐẠO ==================== */}
        <div
          className="day-term-modal"
          id="week-term-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="week-term-modal-title"
          hidden={!modalContent}
        >
          <div
            className="day-term-modal__backdrop"
            id="week-term-modal-backdrop"
            aria-hidden="true"
            onClick={() => setModalState(null)}
          />

          {modalContent ? (
            <div className="day-term-modal__dialog" role="document">
              <header className="day-term-modal__header">
                <div className="day-term-modal__title-group">
                  <span className="day-term-modal__category" id="week-term-modal-category">
                    {modalContent.category}
                  </span>
                  <h3 className="day-term-modal__title" id="week-term-modal-title">
                    {modalContent.title}
                  </h3>
                </div>

                <button
                  type="button"
                  className="day-term-modal__close"
                  id="week-term-modal-close"
                  aria-label="Đóng hộp thoại giải nghĩa"
                  title="Đóng (Esc)"
                  onClick={() => setModalState(null)}
                >
                  <i className="ui-ico ui-ico--close" aria-hidden="true" />
                </button>
              </header>

              <div className="day-term-modal__body">
                <div
                  className="day-term-modal__visual is-zodiac-filtered"
                  id="week-term-modal-visual"
                  data-term-anim={modalContent.termAnim}
                  data-modal-kind={modalContent.modalKind}
                >
                  <img src={modalContent.visualImg} alt="" />
                  <strong>{modalContent.visualLabel}</strong>
                </div>

                <div className="day-term-modal__content">
                  <div className="day-term-modal__meta-pills" id="week-term-modal-pills">
                    {modalContent.pills.map((p) => (
                      <span
                        key={p.text}
                        className={`day-term-modal__pill${
                          p.highlight ? " day-term-modal__pill--highlight" : ""
                        }`}
                      >
                        {p.text}
                      </span>
                    ))}
                  </div>

                  <div className="day-term-modal__box">
                    <h4 className="day-term-modal__box-title" id="week-term-modal-desc-title">
                      {modalContent.descTitle}
                    </h4>
                    <p className="day-term-modal__desc" id="week-term-modal-desc">
                      {modalContent.desc}
                    </p>
                  </div>

                  <div className="day-term-modal__box day-term-modal__box--advice">
                    <h4 className="day-term-modal__box-title" id="week-term-modal-advice-title">
                      {modalContent.adviceTitle}
                    </h4>
                    <p className="day-term-modal__advice" id="week-term-modal-advice">
                      {modalContent.advice}
                    </p>
                  </div>
                </div>
              </div>

              <footer className="day-term-modal__footer">
                <button
                  type="button"
                  className="btn day-term-modal__btn-close"
                  id="week-term-modal-cancel"
                  onClick={() => setModalState(null)}
                >
                  Đóng lại
                </button>

                <Link
                  to={modalContent.seoHref}
                  className="btn day-term-modal__btn-seo"
                  id="week-term-modal-seo-link"
                  onClick={() => setModalState(null)}
                >
                  <span id="week-term-modal-seo-label">{modalContent.seoLabel}</span>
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

export default WeekView;
