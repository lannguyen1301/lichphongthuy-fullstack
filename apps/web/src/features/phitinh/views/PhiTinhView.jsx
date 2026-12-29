"use client";

import { useEffect, useMemo, useState } from "react";
import {
  useAppLocation as useLocation,
  useAppNavigate as useNavigate,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import { ShareModal, SlidingPills } from "@/components/bento/index.js";
import { FormAlert } from "@/components/forms/index.js";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import { useFloorplanManager } from "@/features/floorplan/index.js";
import PhiTinhGuideModal from "@/features/phitinh/components/PhiTinhGuideModal.jsx";
import PhiTinhHousePanel from "@/features/phitinh/components/PhiTinhHousePanel.jsx";
import PhiTinhPalaceModal from "@/features/phitinh/components/PhiTinhPalaceModal.jsx";
import PhiTinhStarCatalog from "@/features/phitinh/components/PhiTinhStarCatalog.jsx";
import PhiTinhTimePanel from "@/features/phitinh/components/PhiTinhTimePanel.jsx";
import { isRealDateOnly } from "@/features/profile/schemas/profile.schema.js";
import PersonalizationBar, {
  createInitialPersonalizationState,
} from "@/features/readings/components/PersonalizationBar.jsx";
import SaveReadingModal from "@/features/readings/components/SaveReadingModal.jsx";
import SavedReadingsDrawer from "@/features/readings/components/SavedReadingsDrawer.jsx";
import {
  getSsrSafeVietnamNowParts,
  getVietnamNowParts,
  resolvePersonalizationSelection,
  shiftSolarDateTimeByHours,
} from "@/features/readings/schemas/reading.schema.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useDebounce } from "@/hooks/useDebounce.js";
import {
  useGetPhiTinhHouseChartQuery,
  useGetPhiTinhTimeChartQuery,
} from "@/store/api/phitinhApi.js";
import { useGetReadingQuery } from "@/store/api/readingApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

const PHITINH_MODE_OPTIONS = [
  {
    value: "time",
    label: "Thời Không (Ngày/Giờ)",
    icon: <span className="pt-ico pt-ico--luoshu" aria-hidden="true" />,
  },
  {
    value: "house",
    label: "Tinh Bàn Nhà Ở (24 Sơn)",
    icon: <span className="pt-ico pt-ico--luopan" aria-hidden="true" />,
  },
];

export function PhiTinhView() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();
  const floorplan = useFloorplanManager({ isAuthenticated });
  const selectRemoteFloorplan = floorplan.selectRemote;

  const readingIdParam = searchParams.get("readingId") || "";
  const nowVn = useMemo(() => getSsrSafeVietnamNowParts(), []);

  const [mode, setMode] = useState(() =>
    searchParams.get("mode") === "house" ? "house" : "time"
  );

  // State Chế độ 1: Thời Không Phi Tinh
  const [date, setDate] = useState(() => {
    const d = searchParams.get("date");
    return isRealDateOnly(d) ? d : nowVn.date;
  });
  const [hour, setHour] = useState(() => {
    const rawHour = searchParams.get("hour");
    if (rawHour === null || rawHour.trim() === "") return nowVn.hour;
    const h = Number(rawHour);
    return Number.isInteger(h) && h >= 0 && h <= 23 ? h : nowVn.hour;
  });

  useEffect(() => {
    if (readingIdParam) return;
    const liveVn = getVietnamNowParts();
    if (!isRealDateOnly(searchParams.get("date"))) {
      setDate((prev) => (prev === liveVn.date ? prev : liveVn.date));
    }
    const rawHour = searchParams.get("hour");
    if (rawHour === null || rawHour.trim() === "") {
      setHour((prev) => (prev === liveVn.hour ? prev : liveVn.hour));
    }
    setHouseState((prev) =>
      prev.annualYear === liveVn.year ? prev : { ...prev, annualYear: liveVn.year }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [minute, setMinute] = useState(0);
  const [activeLayers, setActiveLayers] = useState({
    year: true,
    month: true,
    day: true,
    hour: true,
  });

  // State Chế độ 2: Tinh Bàn Nhà Ở 24 Sơn
  const [houseState, setHouseState] = useState(() => {
    const rawDeg = searchParams.get("deg");
    const degParam = rawDeg !== null && rawDeg.trim() !== "" ? Number(rawDeg) : NaN;
    return {
      degree: Number.isFinite(degParam) && degParam >= 0 && degParam <= 360 ? degParam : 180,
      periodMode: "period",
      period: 9,
      buildYear: 2025,
      useSubstitute: "auto",
      annualYear: nowVn.year,
    };
  });

  const debouncedDegree = useDebounce(houseState.degree, 180);

  const [personalization, setPersonalization] = useState(() =>
    createInitialPersonalizationState({ isAuthenticated, user })
  );

  const [selectedCell, setSelectedCell] = useState(null);
  const [selectedStarNum, setSelectedStarNum] = useState(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  const {
    data: hydratedReading,
    isLoading: isHydratingReading,
    error: hydrateError,
  } = useGetReadingQuery(readingIdParam, {
    skip: !readingIdParam || !isAuthenticated,
  });

  // Hydrate dữ liệu từ bản ghi đã lưu
  useEffect(() => {
    if (!hydratedReading || hydratedReading.feature !== "phitinh") return;
    const inp = hydratedReading.inputPayload || {};

    if (inp.mode === "house" || "degree" in inp) {
      setMode("house");
      if (inp.floorplanUrl) {
        selectRemoteFloorplan(inp.floorplanUrl, inp.floorplanRotation);
      }
      setHouseState((prev) => ({
        ...prev,
        degree: inp.degree ?? prev.degree,
        periodMode: inp.buildYear ? "buildYear" : "period",
        period: inp.period ?? prev.period,
        buildYear: inp.buildYear ?? prev.buildYear,
        useSubstitute: inp.useSubstitute ?? "auto",
        annualYear: inp.annualYear ?? prev.annualYear,
      }));
    } else {
      setMode("time");
      if (inp.date && isRealDateOnly(inp.date)) setDate(inp.date);
      if (Number.isInteger(inp.hour)) setHour(inp.hour);
      if (Number.isInteger(inp.minute)) setMinute(inp.minute);
      if (inp.activeLayers && typeof inp.activeLayers === "object") {
        setActiveLayers({
          year: inp.activeLayers.year !== false,
          month: inp.activeLayers.month !== false,
          day: inp.activeLayers.day !== false,
          hour: inp.activeLayers.hour !== false,
        });
      }
    }
  }, [hydratedReading, selectRemoteFloorplan]);

  const resolvedPersona = useMemo(
    () => resolvePersonalizationSelection(personalization, { isAuthenticated, user }),
    [personalization, isAuthenticated, user]
  );

  const timeQueryArgs = useMemo(
    () => ({
      date,
      hour,
      minute,
      activeLayers,
      ...resolvedPersona.payloadFields,
      _userScope: user?.id || "guest",
    }),
    [date, hour, minute, activeLayers, resolvedPersona.payloadFields, user?.id]
  );

  const houseQueryArgs = useMemo(
    () => ({
      degree: debouncedDegree,
      periodMode: houseState.periodMode,
      period: houseState.periodMode === "period" ? houseState.period : undefined,
      buildYear: houseState.periodMode === "buildYear" ? houseState.buildYear : undefined,
      useSubstitute: houseState.useSubstitute,
      annualYear: houseState.annualYear,
      ...resolvedPersona.payloadFields,
      _userScope: user?.id || "guest",
    }),
    [
      debouncedDegree,
      houseState.periodMode,
      houseState.period,
      houseState.buildYear,
      houseState.useSubstitute,
      houseState.annualYear,
      resolvedPersona.payloadFields,
      user?.id,
    ]
  );

  const {
    data: timeData,
    isLoading: isLoadingTime,
    isFetching: isFetchingTime,
    error: timeError,
    refetch: refetchTime,
  } = useGetPhiTinhTimeChartQuery(timeQueryArgs, {
    skip: mode !== "time",
  });

  const {
    data: houseData,
    isLoading: isLoadingHouse,
    isFetching: isFetchingHouse,
    error: houseError,
    refetch: refetchHouse,
  } = useGetPhiTinhHouseChartQuery(houseQueryArgs, {
    skip: mode !== "house",
  });

  const hydratedSnapChart =
    hydratedReading?.feature === "phitinh" ? hydratedReading?.resultSnapshot?.chart || null : null;

  const effectiveTimeChart =
    timeData?.chart || (mode === "time" ? hydratedSnapChart : null);
  const effectiveHouseChart =
    houseData?.chart || (mode === "house" ? hydratedSnapChart : null);

  const handleToggleLayer = (layerKey) => {
    setActiveLayers((prev) => {
      const nextVal = !prev[layerKey];
      const nextObj = { ...prev, [layerKey]: nextVal };
      if (!nextObj.year && !nextObj.month && !nextObj.day && !nextObj.hour) {
        return prev;
      }
      return nextObj;
    });
  };

  const handleShiftHours = (delta) => {
    setSavedNotice("");
    const shifted = shiftSolarDateTimeByHours({ date, hour, minute }, delta);
    setDate(shifted.date);
    setHour(shifted.hour);
    setMinute(shifted.minute);
  };

  const handleResetNow = () => {
    setSavedNotice("");
    const fresh = getVietnamNowParts();
    setDate(fresh.date);
    setHour(fresh.hour);
    setMinute(fresh.minute);
  };

  const handleSwitchMode = (nextMode) => {
    setSavedNotice("");
    setMode(nextMode);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("readingId");
        if (nextMode === "house") next.set("mode", "house");
        else next.delete("mode");
        return next;
      },
      { replace: true }
    );
  };

  const handleRequestSave = () => {
    if (!isAuthenticated) {
      const returnUrl = `${location.pathname}${location.search}`;
      navigate(`/dang-nhap?from=${encodeURIComponent(returnUrl)}`);
      return;
    }
    setIsSaveOpen(true);
  };

  const defaultSaveTitle = useMemo(() => {
    if (mode === "house" && effectiveHouseChart) {
      const { period, resolved } = effectiveHouseChart;
      return `Tinh Bàn Nhà Vận ${period} — Tọa ${resolved?.sitting?.name} Hướng ${resolved?.facing?.name} (${resolved?.degree}°)`;
    }
    if (effectiveTimeChart) {
      const pad = (n) => String(n ?? 0).padStart(2, "0");
      return `Thời Không Phi Tinh ${date} ${pad(hour)}:${pad(minute)} (${effectiveTimeChart.dunLabel})`;
    }
    return "";
  }, [mode, effectiveHouseChart, effectiveTimeChart, date, hour, minute]);

  const aiContextInput = useMemo(() => {
    if (mode === "house") {
      return {
        mode: "house",
        degree: houseState.degree,
        periodMode: houseState.periodMode,
        period: houseState.periodMode === "period" ? houseState.period : undefined,
        buildYear: houseState.periodMode === "buildYear" ? houseState.buildYear : undefined,
        useSubstitute: houseState.useSubstitute,
        annualYear: houseState.annualYear,
        ...resolvedPersona.payloadFields,
      };
    }
    return {
      mode: "time",
      date,
      hour,
      minute,
      activeLayers,
      ...resolvedPersona.payloadFields,
    };
  }, [
    mode,
    houseState,
    date,
    hour,
    minute,
    activeLayers,
    resolvedPersona.payloadFields,
  ]);

  const saveInputPayload = useMemo(
    () => (mode === "house" ? { ...aiContextInput, ...floorplan.persistable } : aiContextInput),
    [mode, aiContextInput, floorplan.persistable]
  );

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "https://lichphongthuy.vn/phi-tinh";
    return window.location.href;
  }, [location.search]);

  const activeError = mode === "house" ? houseError : timeError;
  const activeChart = mode === "house" ? effectiveHouseChart : effectiveTimeChart;
  const isInitialLoading =
    (mode === "house" ? isLoadingHouse : isLoadingTime) && !activeChart && !isHydratingReading;

  const headerSummary = useMemo(() => {
    const pad = (n) => String(n ?? 0).padStart(2, "0");
    if (mode === "house" && effectiveHouseChart?.resolved) {
      const { periodLabel, resolved, chartTypeLabel, annualYear } = effectiveHouseChart;
      return `${periodLabel} • Tọa ${resolved.sitting?.name} Hướng ${resolved.facing?.name} (${resolved.degree}°) — ${chartTypeLabel} • Chồng Lưu Niên ${annualYear}.`;
    }
    if (mode === "time" && effectiveTimeChart?.solar) {
      const s = effectiveTimeChart.solar;
      return `Thời Không ${pad(s.day)}/${pad(s.month)}/${s.year} • ${pad(s.hour)}:${pad(s.minute)} (GMT+7) — Tiết ${effectiveTimeChart.currentTietName} • ${effectiveTimeChart.dunLabel}.`;
    }
    return "Tinh bàn năng lượng Niên – Nguyệt – Nhật – Thời chuẩn tiết khí & Trạch Bàn 24 Sơn nhà ở.";
  }, [mode, effectiveHouseChart, effectiveTimeChart]);

  return (
    <div className="phitinh-page">
      <div className="container">
        {readingIdParam && hydratedReading ? (
          <div className="reading-hydrate-banner" role="status">
            <span>
              Đang xem bản lưu: <strong>{hydratedReading.title}</strong>
            </span>
            <div className="reading-hydrate-banner__actions">
              <button
                type="button"
                className="saved-reading-card__btn"
                onClick={() => setIsDrawerOpen(true)}
              >
                Đổi bản lưu khác
              </button>
              <button
                type="button"
                className="saved-reading-card__btn"
                onClick={() => handleSwitchMode(mode)}
              >
                Thoát chế độ bản lưu
              </button>
            </div>
          </div>
        ) : null}

        {readingIdParam && hydrateError ? (
          <FormAlert variant="profile" type="error" message={resolveErrorMessage(hydrateError)} />
        ) : null}

        {savedNotice ? <FormAlert variant="profile" type="success" message={savedNotice} /> : null}

        {/* THANH ĐIỀU KHIỂN ĐẦU TRANG & CHUYỂN 2 CHẾ ĐỘ */}
        <section
          className="pt-control pt-control--allow-overflow"
          aria-label="Điều khiển Huyền Không Phi Tinh"
        >
          <div className="pt-control__bar">
            <div className="pt-control__brand">
              <span className="pt-control__badge">
                <span className="pt-ico pt-ico--luoshu" aria-hidden="true" />
                <span>Vận 9 • Cửu Cung Lạc Thư</span>
              </span>
              <div className="pt-control__headline">
                <h1 className="pt-control__title">Huyền Không Phi Tinh</h1>
                <p className="pt-control__summary" aria-live="polite">
                  {headerSummary}
                </p>
              </div>
            </div>

            <div className="pt-control__right">
              <SlidingPills
                className="pt-mode-tabs"
                roleMode="tablist"
                ariaLabel="Chọn chế độ lập Tinh Bàn"
                value={mode}
                onChange={handleSwitchMode}
                options={PHITINH_MODE_OPTIONS}
              />

              <button
                type="button"
                className="pt-btn pt-btn--ghost"
                onClick={() => setIsGuideOpen(true)}
                aria-haspopup="dialog"
              >
                <span className="pt-sym pt-sym--info" aria-hidden="true" />
                <span>Hướng dẫn đọc</span>
              </button>
            </div>
          </div>

          <div className="pt-control__tools" aria-label="Tiện ích lưu trữ, chia sẻ và luận giải AI">
            <button
              type="button"
              className="ai-trigger-btn pt-control__tool-ai"
              onClick={() => setIsAiOpen(true)}
            >
              <span className="ai-trigger-btn__dot" aria-hidden="true" />
              <span>Hỏi AI luận sâu</span>
            </button>

            <div className="pt-control__tools-group">
              <button
                type="button"
                className="pt-btn pt-btn--primary pt-btn--sm"
                onClick={handleRequestSave}
              >
                <span className="pt-sym pt-sym--sparkle" aria-hidden="true" />
                <span>Lưu bàn</span>
              </button>

              <button
                type="button"
                className="pt-btn pt-btn--ghost pt-btn--sm"
                onClick={() => setIsDrawerOpen(true)}
              >
                <span>Đã lưu</span>
              </button>

              <button
                type="button"
                className="pt-btn pt-btn--ghost pt-btn--sm"
                onClick={() => setIsShareOpen(true)}
              >
                <span>Chia sẻ</span>
              </button>
            </div>
          </div>

          <PersonalizationBar
            value={personalization}
            onChange={setPersonalization}
            purposeLabel="Cung Phi Bát Trạch (Đại Cát Kép)"
          />
        </section>

        {activeError && !activeChart ? (
          <div className="pt-toolbar">
            <FormAlert variant="profile" type="error" message={resolveErrorMessage(activeError)} />
            <div>
              <button
                type="button"
                className="pt-btn pt-btn--ghost"
                onClick={() => (mode === "house" ? refetchHouse() : refetchTime())}
              >
                Thử tải lại Tinh Bàn
              </button>
            </div>
          </div>
        ) : isInitialLoading ? (
          <div className="pt-toolbar">
            <p className="profile-form__hint">Đang lập Tinh Bàn Huyền Không từ máy chủ...</p>
          </div>
        ) : mode === "house" ? (
          <PhiTinhHousePanel
            houseState={houseState}
            onChangeHouseState={(patch) => {
              setSavedNotice("");
              setHouseState((prev) => ({ ...prev, ...patch }));
            }}
            chart={effectiveHouseChart}
            onSelectCell={setSelectedCell}
            floorplan={floorplan}
          />
        ) : (
          <PhiTinhTimePanel
            date={date}
            hour={hour}
            activeLayers={activeLayers}
            onChangeDate={(d) => {
              setSavedNotice("");
              setDate(d);
            }}
            onChangeHour={(h) => {
              setSavedNotice("");
              setHour(h);
              setMinute(0);
            }}
            onShiftHours={handleShiftHours}
            onResetNow={handleResetNow}
            onToggleLayer={handleToggleLayer}
            chart={effectiveTimeChart}
            isFetching={isFetchingTime}
            onSelectCell={setSelectedCell}
          />
        )}

        {/* KHO 9 THẺ BÀI CỬU TINH ĐỘNG & 81 TỔ HỢP NHỊ TINH */}
        <PhiTinhStarCatalog
          selectedStarNum={selectedStarNum}
          onOpenStarNum={(num) => setSelectedStarNum(num)}
          onCloseStarModal={() => setSelectedStarNum(null)}
        />
      </div>

      <PhiTinhPalaceModal
        open={Boolean(selectedCell)}
        onClose={() => setSelectedCell(null)}
        mode={mode}
        cell={selectedCell}
        onInspectStar={(num) => setSelectedStarNum(num)}
      />

      <PhiTinhGuideModal open={isGuideOpen} onClose={() => setIsGuideOpen(false)} />

      <ShareModal
        open={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        url={shareUrl}
        badge="Chia sẻ Tinh Bàn Phi Tinh"
        title={defaultSaveTitle || "Huyền Không Phi Tinh & Trạch Bàn 24 Sơn"}
      />

      <SaveReadingModal
        open={isSaveOpen}
        onClose={() => setIsSaveOpen(false)}
        feature="phitinh"
        defaultTitle={defaultSaveTitle}
        inputPayload={saveInputPayload}
        onSaved={(reading, msg) => {
          setSavedNotice(msg || `Đã lưu "${reading?.title || "Tinh Bàn Phi Tinh"}" vào Hồ sơ.`);
        }}
      />

      <SavedReadingsDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        feature="phitinh"
        activeReadingId={readingIdParam}
        onSelectReading={(item) => {
          setSearchParams({ readingId: item.id });
        }}
      />

      <AiConsultDrawer
        open={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        feature="phitinh"
        contextMode={mode}
        contextTitle={defaultSaveTitle || "Tinh Bàn Huyền Không Phi Tinh"}
        contextSummary={
          mode === "house"
            ? "Trạch Bàn Nhà Ở 24 Sơn • Thẩm Thị Huyền Không"
            : "Thời Không 4 Lớp (Niên • Nguyệt • Nhật • Thời)"
        }
        contextInput={aiContextInput}
      />
    </div>
  );
}

export default PhiTinhView;
