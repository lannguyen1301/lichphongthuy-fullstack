"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import ShareModal from "@/components/bento/ShareModal.jsx";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import HomeBlocCard from "@/features/home/components/HomeBlocCard.jsx";
import HomeFengShuiStack from "@/features/home/components/HomeFengShuiStack.jsx";
import HomeMonthCalendar from "@/features/home/components/HomeMonthCalendar.jsx";
import {
  resolveBlocDayStatus,
  resolveCellHolidayDisplay,
} from "@/features/home/data/holidaysCatalog.js";
import {
  MAX_CALENDAR_YEAR,
  MIN_CALENDAR_YEAR,
  buildDailyFengShuiDetail,
  buildMonthCalendarCells,
  clampSolarDayInMonth,
  formatIsoDate,
  getSolarDaySnapshot,
  pad2,
  parseHomeDateQuery,
} from "@/features/home/utils/homeCalendarUtils.js";
import { buildClientFallbackHistoryPayload } from "@/features/home/utils/homeHistoryFallback.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import {
  LunarEngine,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";

function syncDateToBrowserUrl(isoDate, { clear = false } = {}) {
  if (typeof window === "undefined") return;
  try {
    const url = new URL(window.location.href);
    if (clear) {
      url.searchParams.delete("date");
    } else {
      url.searchParams.set("date", isoDate);
    }
    window.history.replaceState(
      { isoDate },
      "",
      `${url.pathname}${url.search}${url.hash}`
    );
  } catch {
    // Bỏ qua nếu môi trường test hạn chế History API
  }
}

function resolveDefaultScope(payload) {
  if (payload?.vnEvents?.length > 0) return "vn";
  if (payload?.intlEvents?.length > 0) return "intl";
  return "vn";
}

export function HomeView({ initialHistory = null, holidaysCatalog = null }) {
  const { isAuthenticated, user } = useAuth();

  const [calendarState, setCalendarState] = useState(() => {
    const anchored = readSsrAnchoredVietnamParts();
    return {
      today: {
        year: anchored.year,
        month: anchored.month,
        day: anchored.day,
        isoDate: anchored.isoDate,
      },
      selected: {
        year: anchored.year,
        month: anchored.month,
        day: anchored.day,
        isoDate: anchored.isoDate,
      },
      viewYear: anchored.year,
      viewMonth: anchored.month,
    };
  });

  const historyCacheRef = useRef(new Map());
  if (initialHistory?.iso && !historyCacheRef.current.has(initialHistory.iso)) {
    historyCacheRef.current.set(initialHistory.iso, initialHistory);
  }

  const [historyPayload, setHistoryPayload] = useState(() => {
    const anchored = readSsrAnchoredVietnamParts();
    if (initialHistory && initialHistory.iso === anchored.isoDate) {
      return initialHistory;
    }
    return buildClientFallbackHistoryPayload(
      anchored.year,
      anchored.month,
      anchored.day
    );
  });

  const [activeScope, setActiveScope] = useState(() =>
    resolveDefaultScope(initialHistory)
  );
  const [vnIndex, setVnIndex] = useState(0);
  const [intlIndex, setIntlIndex] = useState(0);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [isSwapping, setIsSwapping] = useState(false);

  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);

  const requestTokenRef = useRef(0);
  const abortCtrlRef = useRef(null);
  const loadingTimerRef = useRef(null);
  const swapTimerRef = useRef(null);

  const clearPendingTimers = useCallback(() => {
    if (loadingTimerRef.current) {
      clearTimeout(loadingTimerRef.current);
      loadingTimerRef.current = null;
    }
    if (swapTimerRef.current) {
      clearTimeout(swapTimerRef.current);
      swapTimerRef.current = null;
    }
  }, []);

  const triggerSwapFeedback = useCallback(() => {
    if (swapTimerRef.current) {
      clearTimeout(swapTimerRef.current);
    }
    setIsSwapping(true);
    swapTimerRef.current = setTimeout(() => {
      setIsSwapping(false);
      swapTimerRef.current = null;
    }, 420);
  }, []);

  const applyHistoryPayload = useCallback(
    (payload, animate = true) => {
      setHistoryPayload(payload);
      setVnIndex(0);
      setIntlIndex(0);
      setActiveScope(resolveDefaultScope(payload));
      setIsHistoryLoading(false);
      if (animate) {
        triggerSwapFeedback();
      }
    },
    [triggerSwapFeedback]
  );

  const loadHistoryForDate = useCallback(
    async ({ year, month, day, isoDate }, { animate = true } = {}) => {
      const targetIso = isoDate || formatIsoDate(year, month, day);

      if (abortCtrlRef.current) {
        abortCtrlRef.current.abort();
        abortCtrlRef.current = null;
      }
      if (loadingTimerRef.current) {
        clearTimeout(loadingTimerRef.current);
        loadingTimerRef.current = null;
      }

      const cached = historyCacheRef.current.get(targetIso);
      if (cached) {
        applyHistoryPayload(cached, animate);
        return;
      }

      const reqId = requestTokenRef.current + 1;
      requestTokenRef.current = reqId;

      if (typeof window === "undefined" || typeof window.fetch !== "function") {
        applyHistoryPayload(
          buildClientFallbackHistoryPayload(year, month, day),
          false
        );
        return;
      }

      const controller = new AbortController();
      abortCtrlRef.current = controller;
      let timedOut = false;
      const fetchTimeoutId = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 8000);

      loadingTimerRef.current = setTimeout(() => {
        if (requestTokenRef.current === reqId) {
          setIsHistoryLoading(true);
        }
      }, 220);

      try {
        const res = await window.fetch(
          `/api/history-day?date=${encodeURIComponent(targetIso)}`,
          {
            method: "GET",
            signal: controller.signal,
            headers: { Accept: "application/json" },
          }
        );

        if (requestTokenRef.current !== reqId) return;

        if (res.ok) {
          const json = await res.json();
          if (json?.success && json?.data) {
            historyCacheRef.current.set(targetIso, json.data);
            if (loadingTimerRef.current) {
              clearTimeout(loadingTimerRef.current);
              loadingTimerRef.current = null;
            }
            applyHistoryPayload(json.data, animate);
            return;
          }
        }
      } catch (err) {
        if (err?.name === "AbortError" && !timedOut) {
          return;
        }
      } finally {
        clearTimeout(fetchTimeoutId);
      }

      if (requestTokenRef.current === reqId) {
        if (loadingTimerRef.current) {
          clearTimeout(loadingTimerRef.current);
          loadingTimerRef.current = null;
        }
        const fallbackPayload = buildClientFallbackHistoryPayload(year, month, day);
        applyHistoryPayload(fallbackPayload, animate);
      }
    },
    [applyHistoryPayload]
  );

  // Sau khi hydrate xong: đồng bộ ?date=YYYY-MM-DD trên URL (nếu có) và mốc ngày thực GMT+7
  useEffect(() => {
    const liveParts = getVietnamDateParts();
    const liveToday = {
      year: liveParts.year,
      month: liveParts.month,
      day: liveParts.day,
      isoDate: liveParts.isoDate,
    };

    const urlDate =
      typeof window !== "undefined"
        ? parseHomeDateQuery(new URLSearchParams(window.location.search).get("date"))
        : null;

    if (urlDate) {
      setCalendarState({
        today: liveToday,
        selected: urlDate,
        viewYear: urlDate.year,
        viewMonth: urlDate.month,
      });
      loadHistoryForDate(urlDate, { animate: false });
    } else {
      setCalendarState((prev) => {
        const dayChanged = prev.today.isoDate !== liveToday.isoDate;
        if (!dayChanged) return prev;
        return {
          today: liveToday,
          selected: liveToday,
          viewYear: liveToday.year,
          viewMonth: liveToday.month,
        };
      });

      if (!historyCacheRef.current.has(liveToday.isoDate)) {
        loadHistoryForDate(liveToday, { animate: false });
      } else if (historyPayload.iso !== liveToday.isoDate) {
        applyHistoryPayload(historyCacheRef.current.get(liveToday.isoDate), false);
      }
    }

    const handlePopState = () => {
      const latestTodayParts = getVietnamDateParts();
      const latestToday = {
        year: latestTodayParts.year,
        month: latestTodayParts.month,
        day: latestTodayParts.day,
        isoDate: latestTodayParts.isoDate,
      };
      const nextUrlDate = parseHomeDateQuery(
        new URLSearchParams(window.location.search).get("date")
      );
      const target = nextUrlDate || latestToday;

      setCalendarState({
        today: latestToday,
        selected: target,
        viewYear: target.year,
        viewMonth: target.month,
      });
      loadHistoryForDate(target, { animate: true });
    };

    const handleConverterJump = (event) => {
      const detail = event?.detail;
      if (!detail) return;
      const year = Math.min(
        MAX_CALENDAR_YEAR,
        Math.max(MIN_CALENDAR_YEAR, Number(detail.year) || liveToday.year)
      );
      const month = Math.min(12, Math.max(1, Number(detail.month) || liveToday.month));
      const day = clampSolarDayInMonth(detail.day, month, year);
      const target = {
        year,
        month,
        day,
        isoDate: formatIsoDate(year, month, day),
      };

      setCalendarState((prev) => ({
        ...prev,
        selected: target,
        viewYear: year,
        viewMonth: month,
      }));
      syncDateToBrowserUrl(target.isoDate);
      loadHistoryForDate(target, { animate: true });
    };

    window.addEventListener("popstate", handlePopState);
    window.addEventListener("converter-jump-to-date", handleConverterJump);

    return () => {
      window.removeEventListener("popstate", handlePopState);
      window.removeEventListener("converter-jump-to-date", handleConverterJump);
      if (abortCtrlRef.current) {
        abortCtrlRef.current.abort();
      }
      clearPendingTimers();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { today, selected, viewYear, viewMonth } = calendarState;

  const dayInfo = useMemo(
    () => getSolarDaySnapshot(selected.day, selected.month, selected.year, 9),
    [selected.day, selected.month, selected.year]
  );

  const selectedHolidayDisplay = useMemo(
    () =>
      resolveCellHolidayDisplay(
        selected.day,
        selected.month,
        selected.year,
        dayInfo,
        LunarEngine.getFullDayInfo,
        holidaysCatalog
      ),
    [selected.day, selected.month, selected.year, dayInfo, holidaysCatalog]
  );

  const dayStatus = useMemo(
    () => resolveBlocDayStatus(dayInfo, selectedHolidayDisplay),
    [dayInfo, selectedHolidayDisplay]
  );

  const fengShuiDetail = useMemo(
    () => buildDailyFengShuiDetail(dayInfo),
    [dayInfo]
  );

  const monthCells = useMemo(
    () =>
      buildMonthCalendarCells({
        year: viewYear,
        month: viewMonth,
        selectedDate: selected,
        todayDate: today,
        holidaysCatalog,
      }),
    [viewYear, viewMonth, selected, today, holidaysCatalog]
  );

  const vnEvents = historyPayload?.vnEvents || [];
  const intlEvents = historyPayload?.intlEvents || [];

  const activeHistoryItem = useMemo(() => {
    if (activeScope === "intl" && intlEvents.length > 0) {
      return intlEvents[intlIndex % intlEvents.length];
    }
    if (vnEvents.length > 0) {
      return vnEvents[vnIndex % vnEvents.length];
    }
    if (intlEvents.length > 0) {
      return intlEvents[intlIndex % intlEvents.length];
    }
    return (
      historyPayload?.fallbackItem ||
      buildClientFallbackHistoryPayload(
        selected.year,
        selected.month,
        selected.day
      ).fallbackItem
    );
  }, [
    activeScope,
    intlEvents,
    intlIndex,
    vnEvents,
    vnIndex,
    historyPayload,
    selected.year,
    selected.month,
    selected.day,
  ]);

  const selectMonthAndPreferredDay = useCallback(
    (nextYear, nextMonth, preferredDay = null, { clearUrl = false } = {}) => {
      const clampedYear = Math.min(
        MAX_CALENDAR_YEAR,
        Math.max(MIN_CALENDAR_YEAR, Number(nextYear))
      );
      const clampedMonth = Math.min(12, Math.max(1, Number(nextMonth)));

      const fallbackDay =
        clampedYear === today.year && clampedMonth === today.month ? today.day : 1;
      const targetDay = clampSolarDayInMonth(
        preferredDay ?? fallbackDay,
        clampedMonth,
        clampedYear
      );
      const targetIso = formatIsoDate(clampedYear, clampedMonth, targetDay);
      const nextSelected = {
        year: clampedYear,
        month: clampedMonth,
        day: targetDay,
        isoDate: targetIso,
      };

      setCalendarState((prev) => ({
        ...prev,
        selected: nextSelected,
        viewYear: clampedYear,
        viewMonth: clampedMonth,
      }));

      syncDateToBrowserUrl(targetIso, { clear: clearUrl });
      loadHistoryForDate(nextSelected, { animate: true });
    },
    [today.year, today.month, today.day, loadHistoryForDate]
  );

  const handlePrevMonth = useCallback(() => {
    if (viewYear <= MIN_CALENDAR_YEAR && viewMonth <= 1) return;
    const targetMonth = viewMonth === 1 ? 12 : viewMonth - 1;
    const targetYear = viewMonth === 1 ? viewYear - 1 : viewYear;
    selectMonthAndPreferredDay(targetYear, targetMonth, null);
  }, [viewYear, viewMonth, selectMonthAndPreferredDay]);

  const handleNextMonth = useCallback(() => {
    if (viewYear >= MAX_CALENDAR_YEAR && viewMonth >= 12) return;
    const targetMonth = viewMonth === 12 ? 1 : viewMonth + 1;
    const targetYear = viewMonth === 12 ? viewYear + 1 : viewYear;
    selectMonthAndPreferredDay(targetYear, targetMonth, null);
  }, [viewYear, viewMonth, selectMonthAndPreferredDay]);

  const handleSelectToday = useCallback(() => {
    const liveParts = getVietnamDateParts();
    const liveToday = {
      year: liveParts.year,
      month: liveParts.month,
      day: liveParts.day,
      isoDate: liveParts.isoDate,
    };

    setCalendarState({
      today: liveToday,
      selected: liveToday,
      viewYear: liveToday.year,
      viewMonth: liveToday.month,
    });
    syncDateToBrowserUrl(liveToday.isoDate, { clear: true });
    loadHistoryForDate(liveToday, { animate: true });
  }, [loadHistoryForDate]);

  const handleSelectMonth = useCallback(
    (nextMonth) => {
      selectMonthAndPreferredDay(viewYear, nextMonth, null);
    },
    [viewYear, selectMonthAndPreferredDay]
  );

  const handleSelectYear = useCallback(
    (nextYear) => {
      selectMonthAndPreferredDay(nextYear, viewMonth, null);
    },
    [viewMonth, selectMonthAndPreferredDay]
  );

  const handleSelectCell = useCallback(
    (cell) => {
      if (cell.year < MIN_CALENDAR_YEAR || cell.year > MAX_CALENDAR_YEAR) return;
      if (cell.isMuted) {
        selectMonthAndPreferredDay(cell.year, cell.month, cell.day);
        return;
      }

      const nextSelected = {
        year: cell.year,
        month: cell.month,
        day: cell.day,
        isoDate: cell.isoDate,
      };
      setCalendarState((prev) => ({
        ...prev,
        selected: nextSelected,
      }));
      syncDateToBrowserUrl(cell.isoDate);
      loadHistoryForDate(nextSelected, { animate: true });
    },
    [selectMonthAndPreferredDay, loadHistoryForDate]
  );

  const handleSelectVnEvent = useCallback(() => {
    if (!vnEvents.length) return;
    if (activeScope === "vn" && vnEvents.length > 1) {
      setVnIndex((prev) => (prev + 1) % vnEvents.length);
    }
    setActiveScope("vn");
    triggerSwapFeedback();
  }, [vnEvents.length, activeScope, triggerSwapFeedback]);

  const handleSelectIntlEvent = useCallback(() => {
    if (!intlEvents.length) return;
    if (activeScope === "intl" && intlEvents.length > 1) {
      setIntlIndex((prev) => (prev + 1) % intlEvents.length);
    }
    setActiveScope("intl");
    triggerSwapFeedback();
  }, [intlEvents.length, activeScope, triggerSwapFeedback]);

  const sharePayload = useMemo(() => {
    const dd = pad2(selected.day);
    const mm = pad2(selected.month);
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://lichphongthuy.vn";
    const url = `${origin}/?date=${selected.isoDate}`;
    const title = `Lịch Vạn Niên ngày ${dd}/${mm}/${selected.year}`;
    const metaParts = [
      `ÂL ${dayInfo.lunarDay} ${dayInfo.lunarMonthFullLabel}`,
      `Ngày ${dayInfo.dayCanChi}`,
      dayStatus.text,
    ]
      .filter(Boolean)
      .join(" • ");

    return {
      badge: `Lịch Vạn Niên • ${dd}/${mm}`,
      url,
      title,
      shareText: metaParts ? `${title} (${metaParts})` : title,
    };
  }, [selected, dayInfo, dayStatus.text]);

  return (
    <div className="main home-page">
      <h1 className="sr-only">
        Lịch Vạn Niên Hôm Nay — Lịch Âm Dương, Giờ Hoàng Đạo &amp; Phong Thủy
      </h1>
      <div className="container">
        <div className="row home-page__row">
          <div className="col-5 col-lg-12 home-page__left">
            <HomeBlocCard
              dayInfo={dayInfo}
              dayStatus={dayStatus}
              activeItem={activeHistoryItem}
              vnCount={vnEvents.length}
              intlCount={intlEvents.length}
              activeScope={activeScope}
              isHistoryLoading={isHistoryLoading}
              isSwapping={isSwapping}
              onSelectVnEvent={handleSelectVnEvent}
              onSelectIntlEvent={handleSelectIntlEvent}
              onOpenShare={() => setIsShareOpen(true)}
            />

            <HomeFengShuiStack
              dayInfo={dayInfo}
              isoDate={selected.isoDate}
              fengShuiDetail={fengShuiDetail}
              quoteText={activeHistoryItem?.quote}
              quoteAuthor={activeHistoryItem?.quoteAuthor}
              footerActions={
                <>
                  <button
                    type="button"
                    className="ai-trigger-btn"
                    onClick={() => setIsAiOpen(true)}
                  >
                    <span className="ai-trigger-btn__dot" aria-hidden="true" />
                    <span>Hỏi AI luận sâu</span>
                  </button>
                  <Link to="/lich-thang" className="fengshui-card__seo-link">
                    <span>Xem Lịch Tháng chi tiết</span>
                    <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                  </Link>
                </>
              }
            />
          </div>

          <div className="col-7 col-lg-12 home-page__right">
            <HomeMonthCalendar
              viewYear={viewYear}
              viewMonth={viewMonth}
              cells={monthCells}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              onSelectToday={handleSelectToday}
              onSelectMonth={handleSelectMonth}
              onSelectYear={handleSelectYear}
              onSelectCell={handleSelectCell}
            />
          </div>
        </div>
      </div>

      <ShareModal
        open={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        badge={sharePayload.badge}
        url={sharePayload.url}
        title={sharePayload.title}
        shareText={sharePayload.shareText}
      />

      <AiConsultDrawer
        open={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        feature="bazi"
        contextTitle={`Thời vận ngày ${pad2(dayInfo.sDay)}/${pad2(dayInfo.sMonth)}/${dayInfo.sYear} (${dayInfo.dayCanChi})`}
        contextSummary={`Âm lịch ${pad2(dayInfo.lunarDay)}/${pad2(dayInfo.lunarMonth)} • Tiết ${dayInfo.solarTerm} • Trực ${dayInfo.trucObj?.name || ""}`}
        contextInput={{
          targetDate: selected.isoDate,
          ...(isAuthenticated && user?.birthDate ? { useMyProfile: true } : {}),
        }}
      />
    </div>
  );
}

export default HomeView;
