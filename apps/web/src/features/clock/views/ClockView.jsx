"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AppLink as Link } from "@/lib/navigation.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { LunarEngine, readSsrAnchoredVietnamParts } from "@/services/enginesClient.js";
import ClockWorldMapCanvas from "../components/ClockWorldMapCanvas.jsx";
import {
  ANIMAL_VN_NAMES,
  BRANCH_KEYS,
  DEFAULT_CITIES_FALLBACK,
  DEFAULT_CITY_QUOTE,
  FALLBACK_PIN_ICON,
  buildGoogleMapsUrl,
  buildHourGuidance,
  buildPillarModalData,
  computeNextBranchCountdown,
  computeSolarArcGeometry,
  formatCoordLabel,
  formatHourDiffFromBase,
  formatUtcOffset,
  formatVietnameseSolarDate,
  getPeriodMeta,
  getSeasonByLunarMonth,
  getTimezoneOffsetMinutes,
  getZonedDateParts,
  normalizeSearch,
  pad,
  resolveAuthUserProfileMeta,
  syncClockUrl,
} from "../utils/clockUtils.js";

const CLOCK_WX_CACHE_TTL_MS = 15 * 60 * 1000;
const clockWeatherCache = new Map();

function ClockAdviceTooltipContent({ hourObj, guidance, footerTag }) {
  if (!hourObj || !guidance) return null;
  return (
    <>
      <strong className="bento-tooltip__title">
        ✦ Giờ {hourObj.canchi} ({hourObj.range})
      </strong>
      <span className={`clock-tooltip-verdict clock-tooltip-verdict--${guidance.verdictType}`}>
        {guidance.verdictLabel}
      </span>
      <span className="bento-tooltip__desc">{guidance.summaryLine}</span>
      <span className="clock-tooltip-actions">
        <span className="clock-tooltip-actions__row clock-tooltip-actions__row--do">
          <b>Nên:</b> {guidance.doText}
        </span>
        <span className="clock-tooltip-actions__row clock-tooltip-actions__row--dont">
          <b>Tránh:</b> {guidance.dontText}
        </span>
        <span className="clock-tooltip-actions__row">
          <b>Hướng:</b> {guidance.directionShort}
        </span>
      </span>
      <span className="bento-tooltip__tag">{footerTag}</span>
    </>
  );
}

/**
 * ClockView — Giao diện 3 tầng + Modal Đồng Hồ Phong Thủy & 12 Canh Giờ (`/dong-ho`),
 * port 1:1 từ `E:\lichphongthuy2\templates\clock-calendar.html` & `assets/js/clock.js`.
 */
export function ClockView({ initialCities = [] }) {
  const { user, isAuthenticated } = useAuth();

  const cities = useMemo(
    () => (Array.isArray(initialCities) && initialCities.length ? initialCities : DEFAULT_CITIES_FALLBACK),
    [initialCities]
  );

  // Khởi tạo ngày/giờ ban đầu từ readSsrAnchoredVietnamParts() để khớp 100% SSR & Client ở frame đầu
  const [ssrAnchor] = useState(() => readSsrAnchoredVietnamParts());
  const [hasMounted, setHasMounted] = useState(false);

  const [activeCityId, setActiveCityId] = useState(() => {
    const hasHcm = cities.some((c) => c.id === "hcm");
    return hasHcm ? "hcm" : cities[0]?.id || "hcm";
  });
  const [timeFormat, setTimeFormat] = useState("24");
  const [hourFilter, setHourFilter] = useState("all");
  const [selectedBranchIndex, setSelectedBranchIndex] = useState(-1);

  const [clockParts, setClockParts] = useState(() => ({
    year: ssrAnchor.year,
    month: ssrAnchor.month,
    day: ssrAnchor.day,
    hour: ssrAnchor.hour,
    minute: 0,
    second: 0,
  }));
  const [nowDate, setNowDate] = useState(
    () => new Date(Date.UTC(ssrAnchor.year, ssrAnchor.month - 1, ssrAnchor.day, ssrAnchor.hour - 7, 0, 0))
  );

  const [solarState, setSolarState] = useState({
    sunrise: "06:00",
    sunset: "18:00",
    sunTimesLabel: "05:57 - 17:29 (11h 32m)",
  });
  const [weatherState, setWeatherState] = useState({
    tempLabel: "29°C",
    isDay: true,
  });

  // Dropdown 24 thành phố & Bottom Sheet Mobile
  const [isLocOpen, setIsLocOpen] = useState(false);
  const [isLocHovered, setIsLocHovered] = useState(false);
  const [citySearchQuery, setCitySearchQuery] = useState("");
  const [isMobileViewport, setIsMobileViewport] = useState(false);

  // Modal giải thích 4 Trụ & Hành sự canh giờ
  const [modalState, setModalState] = useState({
    open: false,
    pillarKey: "hour",
    customBranchIdx: null,
  });

  // Theo dõi các thẻ canh giờ bị sát Header cần lật tooltip xuống dưới
  const [bottomTooltipMap, setBottomTooltipMap] = useState({});

  const locDropdownRef = useRef(null);
  const locSummaryRef = useRef(null);
  const locSearchInputRef = useRef(null);
  const worldStripRef = useRef(null);
  const zodiacGridRef = useRef(null);
  const modalCloseBtnRef = useRef(null);
  const lastFocusedBeforeModalRef = useRef(null);

  const activeCity = useMemo(
    () => cities.find((c) => c.id === activeCityId) || cities[0] || DEFAULT_CITIES_FALLBACK[0],
    [cities, activeCityId]
  );

  // Chỉ bật cá nhân hóa sau khi mount để đảm bảo HTML SSR & Client frame đầu tiên khớp tuyệt đối
  const effectiveIsAuthenticated = hasMounted && Boolean(isAuthenticated);
  const userProfile = useMemo(
    () => (hasMounted ? resolveAuthUserProfileMeta(user, isAuthenticated) : null),
    [hasMounted, user, isAuthenticated]
  );

  // Sau khi mount: đọc query ?city=&branch= (nếu có) và kích hoạt đồng hồ chạy giây theo múi giờ thành phố đang chọn
  useEffect(() => {
    setHasMounted(true);

    if (typeof window !== "undefined") {
      const checkMobile = () => {
        const mobile =
          window.matchMedia?.("(max-width: 767.98px)")?.matches ?? window.innerWidth < 768;
        setIsMobileViewport(mobile);
      };
      checkMobile();
      window.addEventListener("resize", checkMobile);

      const params = new URLSearchParams(window.location.search);
      const cityParam = params.get("city");
      const branchParam = params.get("branch");

      if (cityParam && cities.some((c) => c.id === cityParam)) {
        setActiveCityId(cityParam);
      }
      if (branchParam) {
        const foundBranchIdx = BRANCH_KEYS.indexOf(branchParam);
        if (foundBranchIdx !== -1) {
          setSelectedBranchIndex(foundBranchIdx);
        }
      }

      return () => {
        window.removeEventListener("resize", checkMobile);
      };
    }
    return undefined;
  }, [cities]);

  useEffect(() => {
    if (!hasMounted) return undefined;

    const tz = activeCity?.tz || "Asia/Ho_Chi_Minh";
    const tick = () => {
      const liveNow = new Date();
      setNowDate(liveNow);
      setClockParts(getZonedDateParts(tz, liveNow));
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [hasMounted, activeCity?.tz]);

  // Nạp thời tiết & giờ Mặt Trời mọc/lặn từ Open-Meteo sau khi mount / khi đổi thành phố (có cache 15p + timeout 7s)
  useEffect(() => {
    if (!hasMounted || !activeCity) return undefined;

    const { lat, lon, tz, id: cityId } = activeCity;
    const cacheKey = `${cityId}:${Number(lat).toFixed(2)},${Number(lon).toFixed(2)}`;
    const cached = clockWeatherCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt <= CLOCK_WX_CACHE_TTL_MS) {
      if (cached.weather) setWeatherState(cached.weather);
      if (cached.solar) setSolarState(cached.solar);
      return undefined;
    }

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort("timeout"), 7000);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&daily=sunrise,sunset&timezone=${encodeURIComponent(tz)}`;

    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || controller.signal.aborted) return;

        let nextWeather = null;
        let nextSolar = null;

        if (data.current_weather) {
          const temp = Math.round(Number(data.current_weather.temperature) || 0);
          const isDay = data.current_weather.is_day === 1;
          nextWeather = {
            tempLabel: `${temp}°C`,
            isDay,
          };
          setWeatherState(nextWeather);
        }

        if (data.daily?.sunrise?.[0] && data.daily?.sunset?.[0]) {
          const rise = String(data.daily.sunrise[0]).split("T")[1] || "06:00";
          const set = String(data.daily.sunset[0]).split("T")[1] || "18:00";
          const [rH, rM] = rise.split(":").map(Number);
          const [sH, sM] = set.split(":").map(Number);
          const totalMins = ((sH * 60 + sM - (rH * 60 + rM)) + 1440) % 1440;
          const dH = Math.floor(totalMins / 60);
          const dM = totalMins % 60;
          nextSolar = {
            sunrise: rise,
            sunset: set,
            sunTimesLabel: `${rise} - ${set} (${dH}h ${pad(dM)}m)`,
          };
          setSolarState(nextSolar);
        }

        if (nextWeather || nextSolar) {
          clockWeatherCache.set(cacheKey, {
            weather: nextWeather,
            solar: nextSolar,
            fetchedAt: Date.now(),
          });
        }
      })
      .catch(() => {
        // Giữ giá trị mặc định nếu không có kết nối mạng, timeout hoặc bị hủy khi đổi thành phố nhanh
      })
      .finally(() => {
        window.clearTimeout(timeoutId);
      });

    return () => {
      window.clearTimeout(timeoutId);
      controller.abort(`${cityId}-changed`);
    };
  }, [hasMounted, activeCity]);

  // Đồng bộ đóng mở Dropdown thành phố, phím Esc, click ngoài và khóa cuộn Bottom Sheet Mobile
  const isMobileSheetOpen = hasMounted && isLocOpen && isMobileViewport;

  useEffect(() => {
    if (!hasMounted) return undefined;

    const shouldLockOverlay = isMobileSheetOpen || modalState.open;
    document.documentElement.classList.toggle("is-clock-overlay-open", shouldLockOverlay);
    document.body.classList.toggle("is-clock-overlay-open", shouldLockOverlay);

    return () => {
      document.documentElement.classList.remove("is-clock-overlay-open");
      document.body.classList.remove("is-clock-overlay-open");
    };
  }, [hasMounted, isMobileSheetOpen, modalState.open]);

  useEffect(() => {
    if (!isLocOpen) return undefined;

    window.dispatchEvent(
      new CustomEvent("ui:close-overlays", {
        detail: { except: "clock-loc", source: locDropdownRef.current },
      })
    );

    let focusTimer = null;
    if (!isMobileViewport) {
      focusTimer = window.setTimeout(() => {
        locSearchInputRef.current?.focus();
      }, 40);
    }

    const handleOutsideClick = (event) => {
      const dropdownEl = locDropdownRef.current;
      if (!dropdownEl) return;
      const clickPath = typeof event.composedPath === "function" ? event.composedPath() : [];
      if (!dropdownEl.contains(event.target) && !clickPath.includes(dropdownEl)) {
        setIsLocOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsLocOpen(false);
        locSummaryRef.current?.focus();
      }
    };

    const handleCloseOverlays = (event) => {
      if (event.detail?.except !== "clock-loc") {
        setIsLocOpen(false);
      }
    };

    document.addEventListener("click", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("ui:close-overlays", handleCloseOverlays);

    return () => {
      if (focusTimer) window.clearTimeout(focusTimer);
      document.removeEventListener("click", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("ui:close-overlays", handleCloseOverlays);
    };
  }, [isLocOpen, isMobileViewport]);

  // Tính toán toàn bộ dữ liệu Can Chi, 12 Canh Giờ, Tứ Trụ qua LunarEngine (Deterministic First)
  const dayInfo = useMemo(
    () =>
      LunarEngine.getFullDayInfo(
        clockParts.day,
        clockParts.month,
        clockParts.year,
        clockParts.hour
      ),
    [clockParts.year, clockParts.month, clockParts.day, clockParts.hour]
  );

  const currentBranchIdx = dayInfo.currentBranchIdx;
  const currentHourInfo = dayInfo.hours12[currentBranchIdx] || dayInfo.hours12[0];
  const focusTargetIdx = selectedBranchIndex !== -1 ? selectedBranchIndex : currentBranchIdx;
  const selectedHourObj = dayInfo.hours12[focusTargetIdx] || currentHourInfo;

  const currentHourGuidance = useMemo(
    () => buildHourGuidance(currentHourInfo, dayInfo, userProfile),
    [currentHourInfo, dayInfo, userProfile]
  );

  const selectedHourGuidance = useMemo(
    () => buildHourGuidance(selectedHourObj, dayInfo, userProfile),
    [selectedHourObj, dayInfo, userProfile]
  );

  const countdownLabel = useMemo(
    () =>
      hasMounted
        ? computeNextBranchCountdown(clockParts, dayInfo)
        : "Còn --p --s sang giờ kế tiếp",
    [hasMounted, clockParts, dayInfo]
  );

  const solarArc = useMemo(
    () =>
      computeSolarArcGeometry(
        solarState.sunrise,
        solarState.sunset,
        clockParts.hour,
        clockParts.minute
      ),
    [solarState.sunrise, solarState.sunset, clockParts.hour, clockParts.minute]
  );

  const activeUtcOffsetMin = useMemo(
    () => (hasMounted ? getTimezoneOffsetMinutes(activeCity.tz, nowDate) : 420),
    [hasMounted, activeCity.tz, nowDate]
  );
  const activeUtcLabel = useMemo(() => formatUtcOffset(activeUtcOffsetMin), [activeUtcOffsetMin]);

  const filteredCities = useMemo(() => {
    const q = normalizeSearch(citySearchQuery);
    return cities.filter((c) => {
      if (!q) return true;
      const hay = normalizeSearch(
        `${c.name} ${c.country} ${c.region || ""} ${(c.landmarks || []).join(" ")}`
      );
      return hay.includes(q);
    });
  }, [cities, citySearchQuery]);

  const worldStripCities = useMemo(() => {
    const featured = cities.filter((c) => c.featured).slice(0, 6);
    const list = featured.length ? [...featured] : cities.slice(0, 6);
    if (activeCity && !list.some((c) => c.id === activeCity.id) && list.length > 0) {
      list[list.length - 1] = activeCity;
    }
    return list;
  }, [cities, activeCity]);

  const handleSelectCity = useCallback((cityObj) => {
    if (!cityObj) return;
    setActiveCityId(cityObj.id);
    setSelectedBranchIndex(-1);
    setCitySearchQuery("");
    setIsLocOpen(false);
    setSolarState((prev) => ({
      ...prev,
      sunrise: "06:00",
      sunset: "18:00",
    }));
    const liveNow = new Date();
    setNowDate(liveNow);
    setClockParts(getZonedDateParts(cityObj.tz, liveNow));
    syncClockUrl(cityObj.id, "");
  }, []);

  const handleSelectBranch = useCallback(
    (branchIdx) => {
      setSelectedBranchIndex(branchIdx);
      const chosen = dayInfo.hours12[branchIdx];
      syncClockUrl(
        activeCity?.id || "hcm",
        branchIdx === dayInfo.currentBranchIdx ? "" : chosen?.key || ""
      );
    },
    [activeCity?.id, dayInfo.currentBranchIdx, dayInfo.hours12]
  );

  const handleWorldStripKeyDown = useCallback(
    (event, idx) => {
      let nextIdx = -1;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIdx = (idx + 1) % worldStripCities.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIdx = (idx - 1 + worldStripCities.length) % worldStripCities.length;
      }
      if (nextIdx !== -1) {
        event.preventDefault();
        const targetCity = worldStripCities[nextIdx];
        if (targetCity) {
          handleSelectCity(targetCity);
          window.requestAnimationFrame(() => {
            worldStripRef.current
              ?.querySelector(`[data-city-id="${targetCity.id}"]`)
              ?.focus();
          });
        }
      }
    },
    [worldStripCities, handleSelectCity]
  );

  const handleZodiacCardKeyDown = useCallback(
    (event, idx) => {
      const total = dayInfo.hours12.length;
      let nextIdx = -1;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIdx = (idx + 1) % total;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIdx = (idx - 1 + total) % total;
      }
      if (nextIdx !== -1) {
        event.preventDefault();
        const nextHour = dayInfo.hours12[nextIdx];
        if (nextHour) {
          handleSelectBranch(nextHour.index);
          window.requestAnimationFrame(() => {
            zodiacGridRef.current
              ?.querySelector(`[data-branch-index="${nextHour.index}"]`)
              ?.focus();
          });
        }
      }
    },
    [dayInfo.hours12, handleSelectBranch]
  );

  const syncCardTooltipPlacement = useCallback((branchIdx, cardEl) => {
    if (!cardEl || typeof window === "undefined") return;
    const headerEl = document.getElementById("header");
    const headerBottom = headerEl ? headerEl.getBoundingClientRect().bottom : 84;
    const rect = cardEl.getBoundingClientRect();
    const shouldFlipBottom = rect.top - headerBottom < 250;
    setBottomTooltipMap((prev) => {
      if (Boolean(prev[branchIdx]) === shouldFlipBottom) return prev;
      return { ...prev, [branchIdx]: shouldFlipBottom };
    });
  }, []);

  const handleCloseModal = useCallback(() => {
    setModalState((prev) => (prev.open ? { ...prev, open: false } : prev));
    const restoreEl = lastFocusedBeforeModalRef.current;
    lastFocusedBeforeModalRef.current = null;
    if (restoreEl && typeof restoreEl.focus === "function") {
      window.requestAnimationFrame(() => restoreEl.focus());
    }
  }, []);

  const handleOpenModal = useCallback((pillarKey, customBranchIdx = null) => {
    if (typeof document !== "undefined") {
      lastFocusedBeforeModalRef.current = document.activeElement;
    }
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("ui:close-overlays", { detail: { except: "clock-pillar-modal" } })
      );
    }
    setModalState({
      open: true,
      pillarKey,
      customBranchIdx,
    });
    window.requestAnimationFrame(() => {
      modalCloseBtnRef.current?.focus();
    });
  }, []);

  useEffect(() => {
    if (!modalState.open) return undefined;

    const handleModalKeyDown = (event) => {
      if (event.key === "Escape") {
        handleCloseModal();
      }
    };
    const handleCloseOverlays = (event) => {
      if (event.detail?.except !== "clock-pillar-modal") {
        handleCloseModal();
      }
    };

    document.addEventListener("keydown", handleModalKeyDown);
    window.addEventListener("ui:close-overlays", handleCloseOverlays);
    return () => {
      document.removeEventListener("keydown", handleModalKeyDown);
      window.removeEventListener("ui:close-overlays", handleCloseOverlays);
    };
  }, [modalState.open, handleCloseModal]);

  const modalData = useMemo(() => {
    const targetHour =
      modalState.customBranchIdx !== null && dayInfo.hours12[modalState.customBranchIdx]
        ? dayInfo.hours12[modalState.customBranchIdx]
        : currentHourInfo;
    return buildPillarModalData({
      pillarKey: modalState.pillarKey,
      parts: clockParts,
      dayInfo,
      targetHour,
      userProfile,
      isAuthenticated: effectiveIsAuthenticated,
    });
  }, [
    modalState.customBranchIdx,
    modalState.pillarKey,
    dayInfo,
    currentHourInfo,
    clockParts,
    userProfile,
    effectiveIsAuthenticated,
  ]);

  const displayHour =
    timeFormat === "12" ? clockParts.hour % 12 || 12 : clockParts.hour;
  const ampmSuffix = clockParts.hour >= 12 ? "PM" : "AM";
  const isoDate = `${clockParts.year}-${pad(clockParts.month)}-${pad(clockParts.day)}`;
  const cityMapsUrl = buildGoogleMapsUrl(activeCity);
  const yearAnimalName = ANIMAL_VN_NAMES[dayInfo.yearChiIdx] || "Con Ngựa";
  const vnBaseOffset = hasMounted ? getTimezoneOffsetMinutes("Asia/Ho_Chi_Minh", nowDate) : 420;

  const srAnnouncement = hasMounted
    ? `Đang xem giờ ${activeCity.name}, Giờ ${currentHourInfo.canchi}, ${
        currentHourInfo.isGood ? "Giờ Hoàng Đạo" : "Giờ Hắc Đạo"
      }`
    : "";

  const wrapperClassName = [
    "clock-page__wrapper",
    isLocOpen ? "has-open-loc-dropdown" : "",
    isLocHovered ? "is-loc-hovered" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div id="main" className="main clock-page">
      <div className="container">
        <section
          className={wrapperClassName}
          id="clock-bento-app"
          aria-label="Không gian Đồng hồ Phong thủy thời gian thực"
          data-active-format={timeFormat}
          data-active-city={activeCity.id}
          data-timezone={activeCity.tz}
        >
          {/* Vùng thông báo ẩn dành riêng cho Screen Reader */}
          <div
            id="clock-sr-announcer"
            className="clock-page__sr-only"
            aria-live="polite"
            aria-atomic="true"
          >
            {srAnnouncement}
          </div>

          {/* ==================== TẦNG 1: HERO CLOCK BENTO, BẢN ĐỒ THẾ GIỚI ĐỘNG & DẢI GIỜ QUỐC TẾ ==================== */}
          <section
            className={`clock-hero${isMobileSheetOpen ? " has-open-clock-sheet" : ""}`}
            aria-label="Đồng hồ thời gian thực và Giờ quốc tế"
          >
            {/* 1.1. Header: Trạng thái Giờ Âm lịch + Đếm ngược | Dropdown 24 Thành phố | 12h/24h */}
            <header className="clock-hero__header">
              <div className="clock-hero__status-group">
                <button
                  type="button"
                  className="clock-hero__status-pill has-bento-tooltip"
                  id="clock-branch-pill"
                  data-fortune={currentHourInfo.isGood ? "good" : "bad"}
                  aria-haspopup="dialog"
                  aria-controls="clock-pillar-modal"
                  title="Rê chuột xem gợi ý hành sự lúc này hoặc bấm để mở luận giải chi tiết"
                  onClick={() => handleOpenModal("advice", currentHourInfo.index)}
                >
                  <img
                    src={
                      currentHourInfo.isGood
                        ? "/assets/icons/fengshui/hoang-dao.svg"
                        : "/assets/icons/fengshui/hac-dao.svg"
                    }
                    alt=""
                    aria-hidden="true"
                    className="clock-hero__status-icon"
                    id="clock-branch-status-icon"
                  />
                  <span id="clock-branch-status-text">
                    Đang là Giờ {currentHourInfo.canchi} •{" "}
                    {currentHourInfo.isGood ? "Hoàng Đạo" : "Hắc Đạo"}
                  </span>
                  <span
                    className="bento-tooltip clock-advice-tooltip"
                    id="clock-branch-tooltip"
                    role="tooltip"
                  >
                    <ClockAdviceTooltipContent
                      hourObj={currentHourInfo}
                      guidance={currentHourGuidance}
                      footerTag="Bấm để mở hộp thoại luận giải đầy đủ →"
                    />
                  </span>
                </button>

                <span
                  className="clock-hero__next-pill"
                  id="clock-next-branch-pill"
                  title="Thời gian còn lại trước khi bước sang canh giờ kế tiếp"
                >
                  <img
                    src="/assets/icons/clock.svg"
                    alt=""
                    aria-hidden="true"
                    className="clock-hero__next-icon icon"
                  />
                  <span id="clock-next-branch-countdown">{countdownLabel}</span>
                </span>
              </div>

              {/* Bộ chọn 24 Thành phố toàn cầu */}
              <details
                className="clock-hero__loc-dropdown"
                id="clock-loc-dropdown"
                ref={locDropdownRef}
                open={isLocOpen}
                onMouseEnter={() => setIsLocHovered(true)}
                onMouseLeave={() => setIsLocHovered(false)}
                onFocus={() => setIsLocHovered(true)}
                onBlur={(event) => {
                  if (!locDropdownRef.current?.contains(event.relatedTarget)) {
                    setIsLocHovered(false);
                  }
                }}
              >
                <summary
                  className="clock-hero__loc-summary"
                  ref={locSummaryRef}
                  aria-label="Chọn khu vực xem giờ và thời tiết"
                  aria-expanded={isLocOpen}
                  aria-controls="clock-loc-popover"
                  title="Đổi thành phố hoặc múi giờ quốc tế"
                  onClick={(event) => {
                    event.preventDefault();
                    setIsLocOpen((prev) => !prev);
                  }}
                >
                  <img
                    src="/assets/icons/weather/location-pin.svg"
                    alt=""
                    aria-hidden="true"
                    className="clock-hero__loc-pin"
                  />
                  <span className="clock-hero__loc-summary-text" id="clock-loc-label">
                    {activeCity.name}, {activeCity.country}
                  </span>
                  <img
                    src="/assets/icons/arrow-down.svg"
                    alt=""
                    aria-hidden="true"
                    className="clock-hero__loc-arrow icon"
                  />
                </summary>

                <div className="clock-hero__loc-popover" id="clock-loc-popover">
                  <div className="clock-hero__loc-search-wrap">
                    <label htmlFor="clock-loc-search" className="clock-page__sr-only">
                      Tìm thành phố hoặc quốc gia
                    </label>
                    <input
                      ref={locSearchInputRef}
                      type="search"
                      id="clock-loc-search"
                      className="clock-hero__loc-search"
                      placeholder="Tìm thành phố, quốc gia (VD: Tokyo, Đức, Úc)..."
                      autoComplete="off"
                      value={citySearchQuery}
                      onChange={(event) => setCitySearchQuery(event.target.value)}
                    />
                  </div>
                  <ul
                    className="clock-hero__loc-menu"
                    id="clock-loc-menu"
                    role="listbox"
                    aria-label="Danh sách thành phố và múi giờ quốc tế"
                  >
                    {filteredCities.length === 0 ? (
                      <li className="clock-hero__loc-empty">
                        Không tìm thấy thành phố khớp &quot;{citySearchQuery}&quot;
                      </li>
                    ) : (
                      filteredCities.map((c) => {
                        const isSel = c.id === activeCity.id;
                        const utcLabel = hasMounted
                          ? formatUtcOffset(getTimezoneOffsetMinutes(c.tz, nowDate))
                          : c.tz === "Asia/Ho_Chi_Minh"
                            ? "UTC+7"
                            : formatUtcOffset(getTimezoneOffsetMinutes(c.tz, nowDate));
                        return (
                          <li key={c.id}>
                            <button
                              type="button"
                              role="option"
                              aria-selected={isSel}
                              className={`clock-hero__loc-option${isSel ? " is-selected" : ""}`}
                              data-city-id={c.id}
                              title={`${c.name}, ${c.country} (${utcLabel})`}
                              onClick={() => handleSelectCity(c)}
                            >
                              <span className="clock-hero__loc-opt-main">
                                <strong>{c.name}</strong>
                                <em>{c.country}</em>
                              </span>
                              <small>{utcLabel}</small>
                            </button>
                          </li>
                        );
                      })
                    )}
                  </ul>
                </div>
              </details>

              {/* Nút chuyển đổi 12h / 24h */}
              <div
                className="clock-hero__format-switch"
                role="group"
                aria-label="Định dạng hiển thị đồng hồ 12 giờ hoặc 24 giờ"
              >
                <button
                  type="button"
                  className={`clock-hero__format-btn${timeFormat === "12" ? " is-active" : ""}`}
                  data-time-format="12"
                  aria-pressed={timeFormat === "12"}
                  title="Chuyển sang định dạng 12 giờ (AM/PM)"
                  onClick={() => setTimeFormat("12")}
                >
                  12h
                </button>
                <button
                  type="button"
                  className={`clock-hero__format-btn${timeFormat === "24" ? " is-active" : ""}`}
                  data-time-format="24"
                  aria-pressed={timeFormat === "24"}
                  title="Chuyển sang định dạng 24 giờ"
                  onClick={() => setTimeFormat("24")}
                >
                  24h
                </button>
              </div>
            </header>

            {/* 1.2. Khung sân khấu: Bản đồ thế giới SVG + Vignette + Vòng cung Mặt Trời/Mặt Trăng + Cụm số đồng hồ */}
            <div className="clock-hero__stage">
              <ClockWorldMapCanvas activeCity={activeCity} />

              <div className="clock-hero__vignette" aria-hidden="true" />

              <div
                className={`clock-hero__solar${solarArc.isDay ? "" : " is-night"}`}
                id="clock-solar-wrap"
                aria-hidden="true"
              >
                <svg
                  className="clock-hero__solar-svg"
                  viewBox="0 0 1040 340"
                  preserveAspectRatio="xMidYMid meet"
                >
                  <path
                    className="clock-hero__solar-track"
                    d="M 90 296 A 430 258 0 0 1 950 296"
                  />
                  <path
                    className="clock-hero__solar-progress"
                    id="clock-solar-progress"
                    d={solarArc.progressD}
                  />

                  <circle className="clock-hero__solar-anchor" cx="90" cy="296" r="3.5" />
                  <circle className="clock-hero__solar-anchor" cx="950" cy="296" r="3.5" />

                  <text
                    className="clock-hero__solar-time"
                    id="clock-solar-start"
                    x="90"
                    y="328"
                    textAnchor="middle"
                  >
                    {solarArc.startLabel}
                  </text>
                  <text
                    className="clock-hero__solar-time"
                    id="clock-solar-end"
                    x="950"
                    y="328"
                    textAnchor="middle"
                  >
                    {solarArc.endLabel}
                  </text>

                  <g
                    className="clock-hero__solar-orb"
                    id="clock-solar-orb"
                    transform={solarArc.orbTransform}
                  >
                    <circle className="clock-hero__solar-halo" cx="0" cy="0" r="20" />
                    <circle className="clock-hero__solar-orb-bg" cx="0" cy="0" r="14" />

                    <g className="clock-hero__solar-sun">
                      <circle cx="0" cy="0" r="5.8" />
                      <line x1="0" y1="-10.5" x2="0" y2="-8.2" />
                      <line x1="0" y1="8.2" x2="0" y2="10.5" />
                      <line x1="-10.5" y1="0" x2="-8.2" y2="0" />
                      <line x1="8.2" y1="0" x2="10.5" y2="0" />
                      <line x1="-7.4" y1="-7.4" x2="-5.8" y2="-5.8" />
                      <line x1="5.8" y1="5.8" x2="7.4" y2="7.4" />
                      <line x1="7.4" y1="-7.4" x2="5.8" y2="-5.8" />
                      <line x1="-5.8" y1="5.8" x2="-7.4" y2="7.4" />
                    </g>

                    <g className="clock-hero__solar-moon">
                      <path d="M 3.5 -7.2 A 8 8 0 1 0 6.5 4.7 A 6.5 6.5 0 0 1 3.5 -7.2 Z" />
                    </g>
                  </g>
                </svg>
              </div>

              <div className="clock-hero__stage-fg">
                <div className="clock-hero__digits-row">
                  <time
                    id="hero-clock-time"
                    className="clock-hero__digits"
                    dateTime={`${pad(clockParts.hour)}:${pad(clockParts.minute)}:${pad(clockParts.second)}`}
                    role="timer"
                    aria-live="off"
                    aria-atomic="true"
                    title="Giờ thực tế theo múi giờ khu vực đang chọn"
                  >
                    <span className="clock-hero__digit-group" data-clock-part="hours">
                      {pad(displayHour)}
                    </span>
                    <span className="clock-hero__colon" aria-hidden="true">
                      :
                    </span>
                    <span className="clock-hero__digit-group" data-clock-part="minutes">
                      {pad(clockParts.minute)}
                    </span>
                    <span className="clock-hero__colon" aria-hidden="true">
                      :
                    </span>
                    <span
                      className="clock-hero__digit-group clock-hero__digit-group--sec"
                      data-clock-part="seconds"
                    >
                      {pad(clockParts.second)}
                    </span>
                  </time>
                  <span
                    className="clock-hero__ampm"
                    id="hero-clock-ampm"
                    hidden={timeFormat !== "12"}
                  >
                    {ampmSuffix}
                  </span>
                </div>

                <a
                  href={cityMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="clock-hero__coord-badge"
                  id="clock-coord-badge"
                  title="Mở vị trí thành phố này trên Google Maps (Tab mới)"
                >
                  <img
                    src={FALLBACK_PIN_ICON}
                    alt=""
                    aria-hidden="true"
                    className="clock-hero__coord-icon"
                    id="clock-coord-icon"
                  />
                  <span id="clock-coord-text">
                    {formatCoordLabel(activeCity.lat, activeCity.lon, activeCity.name)}
                  </span>
                  <span className="clock-hero__coord-ext" aria-hidden="true">
                    <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                  </span>
                </a>
              </div>
            </div>

            {/* 1.3. Thanh Meta 3 góc dưới chân đồng hồ */}
            <div className="clock-hero__meta">
              <div className="clock-hero__meta-col clock-hero__meta-col--left">
                <span className="clock-hero__meta-label">Múi giờ</span>
                <abbr
                  title="Giờ Phối hợp Quốc tế (Coordinated Universal Time)"
                  className="clock-hero__utc-badge"
                  id="clock-meta-utc"
                >
                  {activeUtcLabel}
                </abbr>
                <a
                  href="https://open-meteo.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="clock-hero__weather-chip"
                  id="clock-meta-weather"
                  aria-label="Nhiệt độ thời tiết thực tế từ Open-Meteo (Mở trong tab mới)"
                  title="Nhiệt độ và trạng thái thời tiết thực tế tại khu vực (Mở trong tab mới)"
                >
                  <img
                    src={
                      weatherState.isDay
                        ? "/assets/icons/fengshui/hoang-dao.svg"
                        : "/assets/icons/fengshui/hac-dao.svg"
                    }
                    alt=""
                    aria-hidden="true"
                    className="clock-hero__meta-icon"
                    id="clock-weather-icon"
                  />
                  <strong id="clock-weather-temp">{weatherState.tempLabel}</strong>
                </a>
              </div>

              <div className="clock-hero__meta-col clock-hero__meta-col--center">
                <p
                  className="clock-hero__sun-line"
                  title="Giờ Mặt trời mọc, Mặt trời lặn và tổng thời lượng ban ngày"
                >
                  <img
                    src="/assets/icons/weather/sun-rise.svg"
                    alt=""
                    aria-hidden="true"
                    className="clock-hero__meta-icon"
                  />
                  <span>Mặt trời:</span>
                  <strong id="clock-sun-times">{solarState.sunTimesLabel}</strong>
                </p>
                <p className="clock-hero__date-line">
                  <time dateTime={isoDate} id="clock-meta-solar-date">
                    {formatVietnameseSolarDate(
                      clockParts.year,
                      clockParts.month,
                      clockParts.day
                    )}
                  </time>
                </p>
              </div>

              <div className="clock-hero__meta-col clock-hero__meta-col--right">
                <span
                  className="clock-hero__lunar-pill"
                  id="clock-meta-lunar-date"
                  title="Ngày Âm lịch tương ứng"
                >
                  Âm lịch: {pad(dayInfo.lunarDay)}/{pad(dayInfo.lunarMonth)} {dayInfo.yearCanChi}
                </span>
              </div>
            </div>

            {/* 1.4. DẢI 6 THẺ BENTO GIỜ QUỐC TẾ */}
            <div
              className="clock-world-strip"
              id="clock-world-grid"
              ref={worldStripRef}
              role="group"
              aria-label="Giờ quốc tế tại các thành phố lớn (Bấm để chuyển đồng hồ chính)"
            >
              {worldStripCities.map((c, idx) => {
                const isCardActive = c.id === activeCity.id;
                const offsetMin = getTimezoneOffsetMinutes(c.tz, nowDate);
                const utcStr = formatUtcOffset(offsetMin);
                const diffStr = formatHourDiffFromBase(offsetMin, vnBaseOffset);
                const metaLabel = diffStr ? `${diffStr} • ${utcStr}` : utcStr;

                let cardTimeText = "--:--";
                let cardDateTime = "00:00";
                let period = { label: "Sáng", isDay: true };

                if (hasMounted) {
                  const zoned = getZonedDateParts(c.tz, nowDate);
                  period = getPeriodMeta(zoned.hour);
                  let dispH = zoned.hour;
                  let suffix = "";
                  if (timeFormat === "12") {
                    suffix = zoned.hour >= 12 ? " PM" : " AM";
                    dispH = zoned.hour % 12 || 12;
                  }
                  cardTimeText = `${pad(dispH)}:${pad(zoned.minute)}${suffix}`;
                  cardDateTime = `${pad(zoned.hour)}:${pad(zoned.minute)}`;
                }

                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`clock-world-card${isCardActive ? " is-active" : ""}`}
                    tabIndex={isCardActive ? 0 : -1}
                    aria-pressed={isCardActive}
                    aria-controls="hero-clock-time"
                    data-city-id={c.id}
                    data-tz={c.tz}
                    title={`Xem giờ ${c.name}, ${c.country} (${metaLabel})`}
                    onClick={() => handleSelectCity(c)}
                    onKeyDown={(event) => handleWorldStripKeyDown(event, idx)}
                  >
                    <div className="clock-world-card__top">
                      <span className="clock-world-card__city">{c.name}</span>
                      <span className="clock-world-card__utc">{metaLabel}</span>
                    </div>
                    <div className="clock-world-card__bottom">
                      <time
                        className="clock-world-card__time"
                        dateTime={cardDateTime}
                        data-world-tz={c.tz}
                      >
                        {cardTimeText}
                      </time>
                      <span className="clock-world-card__tag" data-world-period={c.tz}>
                        <img
                          src={
                            period.isDay
                              ? "/assets/icons/fengshui/hoang-dao.svg"
                              : "/assets/icons/fengshui/hac-dao.svg"
                          }
                          alt=""
                          aria-hidden="true"
                          className="clock-world-card__period-icon"
                        />
                        <span>{period.label}</span>
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ==================== TẦNG 2: ĐỊA DANH + NĂNG LƯỢNG + GỢI Ý HÀNH SỰ (TRÁI) & TỨ TRỤ TỨC THỜI (PHẢI) ==================== */}
          <div className="row clock-page__mid-row">
            {/* Cột Trái (5 cột) */}
            <div className="col-5 col-lg-12">
              <article
                className="clock-location-card"
                aria-label="Thông tin địa danh, năng lượng và gợi ý hành sự theo giờ"
                itemScope
                itemType="https://schema.org/Place"
              >
                <div
                  itemProp="geo"
                  itemScope
                  itemType="https://schema.org/GeoCoordinates"
                >
                  <meta itemProp="latitude" id="schema-lat" content={String(activeCity.lat)} />
                  <meta itemProp="longitude" id="schema-lon" content={String(activeCity.lon)} />
                </div>

                <div className="clock-location-card__top">
                  <div className="clock-location-card__eyebrow-row">
                    <span className="clock-location-card__eyebrow">
                      Địa danh &amp; Thời vận hiện tại
                    </span>
                    <a
                      href={cityMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="clock-location-card__map-link"
                      id="clock-city-map-link"
                      title="Mở bản đồ khu vực trung tâm trên Google Maps (Tab mới)"
                    >
                      <img
                        src="/assets/icons/weather/location-pin.svg"
                        alt=""
                        aria-hidden="true"
                        className="clock-location-card__map-icon"
                      />
                      <span>Bản đồ</span>
                      <span aria-hidden="true">
                        <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                      </span>
                    </a>
                  </div>

                  <h1
                    className="clock-location-card__city"
                    itemProp="name"
                    id="clock-city-heading"
                  >
                    {activeCity.name},
                    <br />
                    {activeCity.country}
                  </h1>

                  <p className="clock-location-card__quote" id="clock-city-advice">
                    &quot;{activeCity.quote || DEFAULT_CITY_QUOTE}&quot;
                  </p>
                </div>

                {/* KHỐI ĐO NĂNG LƯỢNG CANH GIỜ */}
                <div
                  className="clock-energy"
                  id="clock-energy-card"
                  data-element={selectedHourObj.elementKey}
                  title="Chỉ số năng lượng Ngũ Hành và cung Khổng Minh Lục Diệu của canh giờ đang chọn"
                >
                  <div className="clock-energy__head">
                    <div className="clock-energy__title-wrap">
                      <img
                        src={`/assets/icons/${selectedHourObj.elementIcon}`}
                        alt=""
                        aria-hidden="true"
                        className="clock-energy__icon"
                        id="clock-energy-icon"
                      />
                      <label
                        htmlFor="clock-energy-meter"
                        className="clock-energy__label"
                        id="clock-energy-label"
                      >
                        Năng lượng Giờ {selectedHourObj.canchi}
                      </label>
                    </div>
                    <span
                      className="clock-energy__badge"
                      id="clock-energy-lucdieu"
                      data-fortune={selectedHourObj.lucDieuGood ? "good" : "bad"}
                    >
                      {selectedHourObj.lucDieuName} • {selectedHourObj.energyScore}%
                    </span>
                  </div>

                  <meter
                    id="clock-energy-meter"
                    className="clock-energy__meter"
                    min={0}
                    max={100}
                    low={45}
                    high={75}
                    optimum={90}
                    value={selectedHourObj.energyScore}
                  >
                    {selectedHourObj.energyScore}%
                  </meter>

                  <p className="clock-energy__desc" id="clock-energy-desc">
                    Hành {selectedHourObj.napAm} • Cung {selectedHourObj.lucDieuName}:{" "}
                    {selectedHourObj.lucDieuDesc}
                  </p>
                </div>

                {/* KHỐI GỢI Ý HÀNH SỰ CÁ NHÂN HÓA */}
                <div
                  className="clock-advice-box"
                  id="clock-advice-box"
                  data-verdict={selectedHourGuidance.verdictType}
                >
                  <div className="clock-advice-box__head">
                    <span className="clock-advice-box__title" id="clock-advice-title">
                      {selectedHourGuidance.isPersonalized
                        ? `Gợi ý riêng • Giờ ${selectedHourObj.canchi}`
                        : `Gợi ý hành sự • Giờ ${selectedHourObj.canchi}`}
                    </span>
                    <span className="clock-advice-box__verdict" id="clock-advice-verdict">
                      {selectedHourGuidance.verdictLabel}
                    </span>
                  </div>

                  <p className="clock-advice-box__personal" id="clock-advice-personal">
                    {selectedHourGuidance.summaryLine}
                  </p>

                  <div className="clock-advice-box__rows">
                    <p className="clock-advice-box__line clock-advice-box__line--do">
                      <strong>Nên làm:</strong>{" "}
                      <span id="clock-advice-do">{selectedHourGuidance.doText}</span>
                    </p>
                    <p className="clock-advice-box__line clock-advice-box__line--dont">
                      <strong>Nên tránh:</strong>{" "}
                      <span id="clock-advice-dont">{selectedHourGuidance.dontText}</span>
                    </p>
                    <p className="clock-advice-box__line">
                      <strong>Phương vị giờ:</strong>{" "}
                      <span id="clock-advice-dir">{selectedHourGuidance.directionLine}</span>
                    </p>
                  </div>

                  <div className="clock-advice-box__foot">
                    <Link
                      to={effectiveIsAuthenticated ? "/ho-so" : "/dang-nhap"}
                      className="clock-advice-box__cta"
                      id="clock-advice-guest-cta"
                      hidden={selectedHourGuidance.isPersonalized}
                    >
                      {effectiveIsAuthenticated
                        ? "Cập nhật ngày sinh tại Hồ sơ để xem lời khuyên theo tuổi & mệnh "
                        : "Đăng nhập để xem lời khuyên riêng theo tuổi & mệnh "}
                      <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                    </Link>

                    <button
                      type="button"
                      className="clock-advice-box__detail-btn"
                      id="clock-advice-modal-btn"
                      aria-haspopup="dialog"
                      aria-controls="clock-pillar-modal"
                      onClick={() => handleOpenModal("advice", selectedHourObj.index)}
                    >
                      Luận giải đầy đủ{" "}
                      <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="clock-location-card__stats">
                  <div
                    className="clock-location-card__stat-box"
                    title="Canh giờ đang chọn xem chi tiết"
                  >
                    <span className="clock-location-card__stat-label">Canh giờ đang xem</span>
                    <strong
                      className="clock-location-card__stat-val"
                      id="detail-selected-hour-name"
                    >
                      Giờ {selectedHourObj.canchi} ({selectedHourObj.range})
                    </strong>
                  </div>
                  <div
                    className="clock-location-card__stat-box"
                    title="Nạp âm Ngũ hành của canh giờ"
                  >
                    <span className="clock-location-card__stat-label">Nạp âm giờ</span>
                    <strong
                      className="clock-location-card__stat-val"
                      id="detail-selected-hour-napam"
                    >
                      {selectedHourObj.napAm}
                    </strong>
                  </div>
                  <div
                    className="clock-location-card__stat-box"
                    title="Hướng xuất hành tốt theo Thiên Can ngày"
                  >
                    <span className="clock-location-card__stat-label">
                      Hướng Tài Thần / Hỷ Thần
                    </span>
                    <strong
                      className="clock-location-card__stat-val"
                      id="detail-selected-directions"
                    >
                      {dayInfo.directions.tai} • {dayInfo.directions.hy}
                    </strong>
                  </div>
                  <div
                    className="clock-location-card__stat-box"
                    title="Tiết khí và Trực trong ngày"
                  >
                    <span className="clock-location-card__stat-label">Tiết khí &amp; Trực</span>
                    <strong
                      className="clock-location-card__stat-val"
                      id="detail-selected-solarterm"
                    >
                      {dayInfo.solarTerm} • Trực {dayInfo.trucObj.name}
                    </strong>
                  </div>
                </div>
              </article>
            </div>

            {/* Cột Phải (7 cột): 4 Ô BENTO TỨ TRỤ TỨC THỜI */}
            <div className="col-7 col-lg-12">
              <section
                className="clock-pillars"
                aria-label="Bát tự Tứ trụ thời gian thực (bấm từng trụ để xem giải thích)"
              >
                <div className="clock-pillars__grid">
                  {/* 1. Trụ Giờ */}
                  <article
                    className="clock-pillar-card clock-pillar-card--highlight"
                    data-pillar="hour"
                    data-pillar-modal="hour"
                    role="button"
                    tabIndex={0}
                    aria-haspopup="dialog"
                    aria-controls="clock-pillar-modal"
                    title="Bấm để xem giải thích Trụ Giờ tức thời & gợi ý hành sự"
                    onClick={() => handleOpenModal("hour", currentHourInfo.index)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleOpenModal("hour", currentHourInfo.index);
                      }
                    }}
                  >
                    <header className="clock-pillar-card__head">
                      <span className="clock-pillar-card__tag">Trụ Giờ</span>
                      <span className="clock-pillar-card__range" id="pillar-hour-range">
                        {currentHourInfo.range}
                      </span>
                    </header>

                    <div className="clock-pillar-card__body">
                      <div className="clock-pillar-card__icon-box" aria-hidden="true">
                        <img
                          src={`/assets/icons/zodiac/${currentHourInfo.icon}`}
                          alt=""
                          className="clock-pillar-card__zodiac"
                          id="pillar-hour-icon"
                        />
                      </div>
                      <div className="clock-pillar-card__title-group">
                        <strong className="clock-pillar-card__canchi" id="pillar-hour-canchi">
                          {currentHourInfo.canchi}
                        </strong>
                        <span className="clock-pillar-card__sub" id="pillar-hour-lucdieu">
                          Cung: {currentHourInfo.lucDieuName} ({currentHourInfo.energyScore}%)
                        </span>
                      </div>
                    </div>

                    <footer className="clock-pillar-card__foot">
                      <span className="clock-pillar-card__napam" id="pillar-hour-napam">
                        Hành: {currentHourInfo.napAm}
                      </span>
                      <div className="clock-pillar-card__foot-right">
                        <span className="clock-pillar-card__badge" id="pillar-hour-fortune">
                          {currentHourInfo.isGood ? "Hoàng Đạo" : "Hắc Đạo"}
                        </span>
                        <span className="clock-pillar-card__hint" aria-hidden="true">
                          Chi tiết{" "}
                          <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                        </span>
                      </div>
                    </footer>

                    <img
                      src={`/assets/icons/zodiac/${currentHourInfo.icon}`}
                      alt=""
                      aria-hidden="true"
                      className="clock-pillar-card__bg-zodiac"
                      id="pillar-hour-bg"
                    />
                  </article>

                  {/* 2. Trụ Ngày */}
                  <article
                    className="clock-pillar-card"
                    data-pillar="day"
                    data-pillar-modal="day"
                    role="button"
                    tabIndex={0}
                    aria-haspopup="dialog"
                    aria-controls="clock-pillar-modal"
                    title="Bấm để xem giải thích Trụ Ngày tức thời trong Bát Tự"
                    onClick={() => handleOpenModal("day")}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleOpenModal("day");
                      }
                    }}
                  >
                    <header className="clock-pillar-card__head">
                      <span className="clock-pillar-card__tag">Trụ Ngày</span>
                      <span className="clock-pillar-card__range" id="pillar-day-truc">
                        Trực: {dayInfo.trucObj.name}
                      </span>
                    </header>

                    <div className="clock-pillar-card__body">
                      <div className="clock-pillar-card__icon-box" aria-hidden="true">
                        <img
                          src={`/assets/icons/zodiac/${dayInfo.zodiacFile}.svg`}
                          alt=""
                          className="clock-pillar-card__zodiac"
                          id="pillar-day-icon"
                        />
                      </div>
                      <div className="clock-pillar-card__title-group">
                        <strong className="clock-pillar-card__canchi" id="pillar-day-canchi">
                          {dayInfo.dayCanChi}
                        </strong>
                        <span className="clock-pillar-card__sub" id="pillar-day-element-sub">
                          {dayInfo.elementInfo.label}
                        </span>
                      </div>
                    </div>

                    <footer className="clock-pillar-card__foot">
                      <span className="clock-pillar-card__napam" id="pillar-day-napam">
                        Hành: {dayInfo.dayNapAm}
                      </span>
                      <div className="clock-pillar-card__foot-right">
                        <span className="clock-pillar-card__badge" id="pillar-day-lunar">
                          Ngày {pad(dayInfo.lunarDay)}/{pad(dayInfo.lunarMonth)} ÂL
                        </span>
                        <span className="clock-pillar-card__hint" aria-hidden="true">
                          Chi tiết{" "}
                          <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                        </span>
                      </div>
                    </footer>

                    <img
                      src={`/assets/icons/zodiac/${dayInfo.zodiacFile}.svg`}
                      alt=""
                      aria-hidden="true"
                      className="clock-pillar-card__bg-zodiac"
                      id="pillar-day-bg"
                    />
                  </article>

                  {/* 3. Trụ Tháng */}
                  <article
                    className="clock-pillar-card"
                    data-pillar="month"
                    data-pillar-modal="month"
                    role="button"
                    tabIndex={0}
                    aria-haspopup="dialog"
                    aria-controls="clock-pillar-modal"
                    title="Bấm để xem giải thích Trụ Tháng tức thời trong Bát Tự"
                    onClick={() => handleOpenModal("month")}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleOpenModal("month");
                      }
                    }}
                  >
                    <header className="clock-pillar-card__head">
                      <span className="clock-pillar-card__tag">Trụ Tháng</span>
                      <span className="clock-pillar-card__range" id="pillar-month-num">
                        Tháng {dayInfo.lunarMonth} ÂL ({dayInfo.isFullMonth ? "Đủ" : "Thiếu"})
                      </span>
                    </header>

                    <div className="clock-pillar-card__body">
                      <div className="clock-pillar-card__icon-box" aria-hidden="true">
                        <img
                          src={`/assets/icons/zodiac/${dayInfo.monthZodiacFile}.svg`}
                          alt=""
                          className="clock-pillar-card__zodiac"
                          id="pillar-month-icon"
                        />
                      </div>
                      <div className="clock-pillar-card__title-group">
                        <strong className="clock-pillar-card__canchi" id="pillar-month-canchi">
                          {dayInfo.monthCanChi}
                        </strong>
                        <span className="clock-pillar-card__sub" id="pillar-month-term-sub">
                          Tiết {dayInfo.solarTerm}
                        </span>
                      </div>
                    </div>

                    <footer className="clock-pillar-card__foot">
                      <span className="clock-pillar-card__napam" id="pillar-month-napam">
                        Hành: {dayInfo.monthNapAm}
                      </span>
                      <div className="clock-pillar-card__foot-right">
                        <span className="clock-pillar-card__badge" id="pillar-month-season">
                          {getSeasonByLunarMonth(dayInfo.lunarMonth)}
                        </span>
                        <span className="clock-pillar-card__hint" aria-hidden="true">
                          Chi tiết{" "}
                          <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                        </span>
                      </div>
                    </footer>

                    <img
                      src={`/assets/icons/zodiac/${dayInfo.monthZodiacFile}.svg`}
                      alt=""
                      aria-hidden="true"
                      className="clock-pillar-card__bg-zodiac"
                      id="pillar-month-bg"
                    />
                  </article>

                  {/* 4. Trụ Năm */}
                  <article
                    className="clock-pillar-card"
                    data-pillar="year"
                    data-pillar-modal="year"
                    role="button"
                    tabIndex={0}
                    aria-haspopup="dialog"
                    aria-controls="clock-pillar-modal"
                    title="Bấm để xem giải thích Trụ Năm tức thời trong Bát Tự"
                    onClick={() => handleOpenModal("year")}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        handleOpenModal("year");
                      }
                    }}
                  >
                    <header className="clock-pillar-card__head">
                      <span className="clock-pillar-card__tag">Trụ Năm</span>
                      <span className="clock-pillar-card__range" id="pillar-year-solar">
                        Năm {dayInfo.lunarYear}
                      </span>
                    </header>

                    <div className="clock-pillar-card__body">
                      <div className="clock-pillar-card__icon-box" aria-hidden="true">
                        <img
                          src={`/assets/icons/zodiac/${dayInfo.yearZodiacFile}.svg`}
                          alt=""
                          className="clock-pillar-card__zodiac"
                          id="pillar-year-icon"
                        />
                      </div>
                      <div className="clock-pillar-card__title-group">
                        <strong className="clock-pillar-card__canchi" id="pillar-year-canchi">
                          {dayInfo.yearCanChi}
                        </strong>
                        <span className="clock-pillar-card__sub" id="pillar-year-animal-sub">
                          Sinh tiêu: {yearAnimalName}
                        </span>
                      </div>
                    </div>

                    <footer className="clock-pillar-card__foot">
                      <span className="clock-pillar-card__napam" id="pillar-year-napam">
                        Hành: {dayInfo.yearNapAm}
                      </span>
                      <div className="clock-pillar-card__foot-right">
                        <span className="clock-pillar-card__badge" id="pillar-year-badge">
                          {yearAnimalName}
                        </span>
                        <span className="clock-pillar-card__hint" aria-hidden="true">
                          Chi tiết{" "}
                          <i className="ui-ico ui-ico--arrow-up-right" aria-hidden="true" />
                        </span>
                      </div>
                    </footer>

                    <img
                      src={`/assets/icons/zodiac/${dayInfo.yearZodiacFile}.svg`}
                      alt=""
                      aria-hidden="true"
                      className="clock-pillar-card__bg-zodiac"
                      id="pillar-year-bg"
                    />
                  </article>
                </div>
              </section>
            </div>
          </div>

          {/* ==================== TẦNG 3: DẢI 12 THẺ BENTO CANH GIỜ ÂM LỊCH (TÝ -> HỢI) ==================== */}
          <section
            className="clock-zodiac-section"
            aria-label="Danh sách 12 Canh giờ Âm lịch trong ngày"
          >
            <header className="clock-zodiac-section__header">
              <div>
                <h2 className="clock-zodiac-section__title">
                  12 Canh Giờ Trong Ngày (Tý{" "}
                  <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" /> Hợi)
                </h2>
                <p className="clock-zodiac-section__sub">
                  Rê chuột vào từng canh giờ để xem nhanh việc nên/tránh &amp; hướng tốt; bấm để chọn
                  soi chi tiết ở tầng trên.
                </p>
              </div>

              <div
                className="clock-zodiac-section__filters"
                role="group"
                aria-label="Lọc 12 canh giờ theo Hoàng Đạo hoặc Hắc Đạo"
              >
                <button
                  type="button"
                  className={`clock-zodiac-section__filter-btn${
                    hourFilter === "all" ? " is-active" : ""
                  }`}
                  data-hour-filter="all"
                  aria-pressed={hourFilter === "all"}
                  aria-controls="clock-zodiac-grid"
                  title="Hiển thị toàn bộ 12 canh giờ"
                  onClick={() => setHourFilter("all")}
                >
                  <span>Tất cả (12)</span>
                </button>
                <button
                  type="button"
                  className={`clock-zodiac-section__filter-btn${
                    hourFilter === "good" ? " is-active" : ""
                  }`}
                  data-hour-filter="good"
                  aria-pressed={hourFilter === "good"}
                  aria-controls="clock-zodiac-grid"
                  title="Chỉ làm sáng 6 giờ Hoàng Đạo (Tốt)"
                  onClick={() => setHourFilter("good")}
                >
                  <img
                    src="/assets/icons/fengshui/hoang-dao.svg"
                    alt=""
                    aria-hidden="true"
                    className="clock-zodiac-section__dao-icon"
                    data-dao-type="good"
                  />
                  <span>Hoàng Đạo (6)</span>
                </button>
                <button
                  type="button"
                  className={`clock-zodiac-section__filter-btn${
                    hourFilter === "bad" ? " is-active" : ""
                  }`}
                  data-hour-filter="bad"
                  aria-pressed={hourFilter === "bad"}
                  aria-controls="clock-zodiac-grid"
                  title="Chỉ làm sáng 6 giờ Hắc Đạo (Xấu)"
                  onClick={() => setHourFilter("bad")}
                >
                  <img
                    src="/assets/icons/fengshui/hac-dao.svg"
                    alt=""
                    aria-hidden="true"
                    className="clock-zodiac-section__dao-icon"
                    data-dao-type="bad"
                  />
                  <span>Hắc Đạo (6)</span>
                </button>
              </div>
            </header>

            <div
              className="clock-zodiac-grid"
              id="clock-zodiac-grid"
              ref={zodiacGridRef}
              role="group"
              aria-label="Lưới 12 Canh Giờ Âm Lịch"
            >
              {dayInfo.hours12.map((h, idx) => {
                const isCurrent = h.index === currentBranchIdx;
                const isSelected = h.index === focusTargetIdx;
                const fortuneKey = h.isGood ? "good" : "bad";
                const fortuneLabel = h.isGood ? "Hoàng Đạo" : "Hắc Đạo";
                const fortuneIconPath = h.isGood
                  ? "/assets/icons/fengshui/hoang-dao.svg"
                  : "/assets/icons/fengshui/hac-dao.svg";
                const isDimmed = hourFilter !== "all" && hourFilter !== fortuneKey;
                const guidance = buildHourGuidance(h, dayInfo, userProfile);
                const tooltipTag = guidance.isPersonalized
                  ? "Bấm để soi chi tiết ở tầng trên →"
                  : "Bấm để chọn • Đăng nhập để cá nhân hóa →";

                const cardClasses = [
                  "clock-zodiac-card",
                  "has-bento-tooltip",
                  isCurrent ? "is-current" : "",
                  isSelected ? "is-selected" : "",
                  isDimmed ? "is-dimmed" : "",
                  bottomTooltipMap[h.index] ? "is-tooltip-bottom" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    key={h.key}
                    type="button"
                    className={cardClasses}
                    tabIndex={isSelected ? 0 : -1}
                    aria-current={isCurrent ? "time" : undefined}
                    aria-controls="clock-energy-card"
                    aria-label={`Giờ ${h.canchi}, từ ${h.range}, ${fortuneLabel}, ${guidance.verdictLabel}`}
                    data-branch-index={h.index}
                    data-branch={h.key}
                    data-fortune={fortuneKey}
                    onMouseEnter={(event) => syncCardTooltipPlacement(h.index, event.currentTarget)}
                    onFocus={(event) => syncCardTooltipPlacement(h.index, event.currentTarget)}
                    onClick={() => handleSelectBranch(h.index)}
                    onKeyDown={(event) => handleZodiacCardKeyDown(event, idx)}
                  >
                    <span className="clock-zodiac-card__bg" aria-hidden="true">
                      <img
                        src={`/assets/icons/zodiac/${h.icon}`}
                        alt=""
                        className="clock-zodiac-card__img"
                      />
                    </span>

                    <div className="clock-zodiac-card__top" aria-hidden="true">
                      <span className="clock-zodiac-card__name-wrap">
                        <span className="clock-zodiac-card__name">Giờ {h.vn}</span>
                        {isCurrent ? (
                          <span className="clock-zodiac-card__state-pill clock-zodiac-card__state-pill--live">
                            Đang diễn ra
                          </span>
                        ) : isSelected ? (
                          <span className="clock-zodiac-card__state-pill clock-zodiac-card__state-pill--view">
                            Đang xem
                          </span>
                        ) : null}
                      </span>
                      <span className="clock-zodiac-card__utc">{h.range}</span>
                    </div>

                    <div className="clock-zodiac-card__mid" aria-hidden="true">
                      <strong className="clock-zodiac-card__canchi">{h.canchi}</strong>
                      <span className="clock-zodiac-card__element-tag">
                        {h.napAm} • {h.energyScore}%
                      </span>
                    </div>

                    <div className="clock-zodiac-card__bottom" aria-hidden="true">
                      <span className="clock-zodiac-card__lucdieu">{h.lucDieuName}</span>
                      <span
                        className={`clock-zodiac-card__fortune clock-zodiac-card__fortune--${fortuneKey}`}
                      >
                        <img
                          src={fortuneIconPath}
                          alt=""
                          className="clock-zodiac-card__dao-icon"
                          data-dao-type={fortuneKey}
                        />
                        <span>{fortuneLabel}</span>
                      </span>
                    </div>

                    <span className="bento-tooltip clock-advice-tooltip" role="tooltip">
                      <ClockAdviceTooltipContent
                        hourObj={h}
                        guidance={guidance}
                        footerTag={tooltipTag}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ==================== MODAL GIẢI THÍCH 4 TRỤ & HÀNH SỰ CANH GIỜ ==================== */}
          <div
            className="day-term-modal"
            id="clock-pillar-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="clock-pillar-modal-title"
            hidden={!modalState.open}
          >
            <div
              className="day-term-modal__backdrop"
              id="clock-pillar-modal-backdrop"
              aria-hidden="true"
              onClick={handleCloseModal}
            />

            <div className="day-term-modal__dialog" role="document">
              <header className="day-term-modal__header">
                <div className="day-term-modal__title-group">
                  <span className="day-term-modal__category" id="clock-pillar-modal-category">
                    {modalData?.category || "Bát Tự Tứ Trụ Tức Thời"}
                  </span>
                  <h3 className="day-term-modal__title" id="clock-pillar-modal-title">
                    {modalData?.title || `Trụ Giờ • ${currentHourInfo.canchi}`}
                  </h3>
                </div>

                <button
                  ref={modalCloseBtnRef}
                  type="button"
                  className="day-term-modal__close"
                  id="clock-pillar-modal-close"
                  aria-label="Đóng hộp thoại giải thích"
                  title="Đóng (Esc)"
                  onClick={handleCloseModal}
                >
                  <i className="ui-ico ui-ico--close" aria-hidden="true" />
                </button>
              </header>

              <div className="day-term-modal__body">
                <div
                  className="day-term-modal__visual is-zodiac-filtered"
                  id="clock-pillar-modal-visual"
                  data-modal-kind="time"
                >
                  {modalData ? (
                    <>
                      <img src={modalData.iconPath} alt="" />
                      <strong>{modalData.iconCaption}</strong>
                    </>
                  ) : null}
                </div>

                <div className="day-term-modal__content">
                  <div className="day-term-modal__meta-pills" id="clock-pillar-modal-pills">
                    {(modalData?.pills || []).map((pillText, i) => (
                      <span
                        key={`${pillText}-${i}`}
                        className={`day-term-modal__pill${
                          i === 0 ? " day-term-modal__pill--highlight" : ""
                        }`}
                      >
                        {pillText}
                      </span>
                    ))}
                  </div>

                  <div className="day-term-modal__box">
                    <h4 className="day-term-modal__box-title">
                      Ý nghĩa &amp; Việc nên / không nên làm
                    </h4>
                    <p className="day-term-modal__desc" id="clock-pillar-modal-desc">
                      {modalData?.desc || ""}
                    </p>
                  </div>

                  <div className="day-term-modal__box day-term-modal__box--advice">
                    <h4 className="day-term-modal__box-title" id="clock-pillar-modal-advice-title">
                      {modalData?.adviceTitle || "Gợi ý ứng dụng & Hướng xuất hành"}
                    </h4>
                    <p className="day-term-modal__advice" id="clock-pillar-modal-advice">
                      {modalData?.advice || ""}
                    </p>
                  </div>
                </div>
              </div>

              <footer className="day-term-modal__footer">
                <button
                  type="button"
                  className="btn day-term-modal__btn-close"
                  id="clock-pillar-modal-cancel"
                  onClick={handleCloseModal}
                >
                  Đóng lại
                </button>

                <Link
                  to={modalData?.ctaHref || `/lich-ngay/${isoDate}`}
                  className="btn day-term-modal__btn-seo"
                  id="clock-pillar-modal-link"
                  onClick={handleCloseModal}
                >
                  <span id="clock-pillar-modal-link-label">
                    {modalData?.ctaLabel || "Xem đầy đủ 12 canh giờ ngày hôm nay"}
                  </span>
                  <span aria-hidden="true">
                    <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                  </span>
                </Link>
              </footer>
            </div>
          </div>
        </section>
      </div>

      {/* Backdrop Bottom Sheet cho bộ chọn 24 thành phố trên Mobile (< 768px) */}
      {hasMounted && typeof document !== "undefined"
        ? createPortal(
            <div
              id="clock-sheet-backdrop"
              className={`clock-sheet-backdrop${isMobileSheetOpen ? " is-active" : ""}`}
              aria-hidden="true"
              onClick={() => setIsLocOpen(false)}
            />,
            document.body
          )
        : null}
    </div>
  );
}

export default ClockView;
