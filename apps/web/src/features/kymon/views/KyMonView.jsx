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
import KyMonBoardTab from "@/features/kymon/components/KyMonBoardTab.jsx";
import KyMonCompassFloorTab from "@/features/kymon/components/KyMonCompassFloorTab.jsx";
import KyMonDeepReadingTab from "@/features/kymon/components/KyMonDeepReadingTab.jsx";
import KyMonGuideModal from "@/features/kymon/components/KyMonGuideModal.jsx";
import KyMonPalaceModal from "@/features/kymon/components/KyMonPalaceModal.jsx";
import KyMonPurposePhoneTab from "@/features/kymon/components/KyMonPurposePhoneTab.jsx";
import KyMonTimeToolbar from "@/features/kymon/components/KyMonTimeToolbar.jsx";
import { isRealDateOnly } from "@/features/profile/schemas/profile.schema.js";
import SaveReadingModal from "@/features/readings/components/SaveReadingModal.jsx";
import SavedReadingsDrawer from "@/features/readings/components/SavedReadingsDrawer.jsx";
import {
  getSsrSafeVietnamNowParts,
  getVietnamNowParts,
  shiftSolarDateTimeByHours,
} from "@/features/readings/schemas/reading.schema.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import {
  useGetKyMonChartQuery,
  useMatchKyMonPhoneMutation,
} from "@/store/api/kymonApi.js";
import { useGetReadingQuery } from "@/store/api/readingApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

export const KYMON_TABS = [
  { value: "board", label: "1. Lập Bàn Thời Gia" },
  { value: "purpose", label: "2. Dụng Thần & SĐT" },
  { value: "compass", label: "3. Kỳ Môn Phong Thủy" },
  { value: "reading", label: "4. Luận Giải Chuyên Sâu" },
];

const VALID_KYMON_TABS = new Set(KYMON_TABS.map((t) => t.value));

function normalizeKyMonTab(rawTab, hasPhoneParam) {
  if (rawTab === "fengshui") return "compass";
  if (rawTab && VALID_KYMON_TABS.has(rawTab)) return rawTab;
  return hasPhoneParam ? "purpose" : "board";
}

export function KyMonView() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const floorplan = useFloorplanManager({ isAuthenticated });
  const selectRemoteFloorplan = floorplan.selectRemote;

  const readingIdParam = searchParams.get("readingId") || "";
  const nowVn = useMemo(() => getSsrSafeVietnamNowParts(), []);

  const [activeTab, setActiveTab] = useState(() =>
    normalizeKyMonTab(searchParams.get("tab"), Boolean(searchParams.get("phone")))
  );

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

  // Cập nhật về đúng ngày/giờ thực của người dùng ngay sau khi hydrate nếu URL không khóa cứng date/hour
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
    // Chỉ chạy một lần sau khi mount để đồng bộ mốc giờ thực sau SSG/ISR
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [minute, setMinute] = useState(0);
  const [purposeId, setPurposeId] = useState(() => searchParams.get("purpose") || "tai_loc");
  const [density, setDensity] = useState("full");

  const [phoneInput, setPhoneInput] = useState(() => searchParams.get("phone") || "");
  const [phoneMatchResult, setPhoneMatchResult] = useState(null);
  const [phoneMatchError, setPhoneMatchError] = useState("");

  const [selectedCell, setSelectedCell] = useState(null);
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [saveContext, setSaveContext] = useState(null); // { title, payload } | null
  const [savedNotice, setSavedNotice] = useState("");

  const {
    data: hydratedReading,
    isLoading: isHydratingReading,
    error: hydrateError,
  } = useGetReadingQuery(readingIdParam, {
    skip: !readingIdParam || !isAuthenticated,
  });

  // Hydrate trạng thái khi mở lại một bản ghi `saved_readings`
  useEffect(() => {
    if (!hydratedReading || hydratedReading.feature !== "kymon") return;
    const inp = hydratedReading.inputPayload || {};
    const snap = hydratedReading.resultSnapshot || {};

    if (inp.date && isRealDateOnly(inp.date)) {
      setDate(inp.date);
    }
    if (Number.isInteger(inp.hour)) {
      setHour(inp.hour);
    }
    if (Number.isInteger(inp.minute)) {
      setMinute(inp.minute);
    }
    if (inp.purposeId) {
      setPurposeId(inp.purposeId);
    }
    if (inp.floorplanUrl) {
      selectRemoteFloorplan(inp.floorplanUrl, inp.floorplanRotation);
    }
    if (inp.mode === "match_phone") {
      setActiveTab("purpose");
      if (inp.phone) setPhoneInput(inp.phone);
      if (snap.phoneMatch) setPhoneMatchResult(snap.phoneMatch);
    } else if (inp.mode === "purpose") {
      setActiveTab("purpose");
    }
  }, [hydratedReading, selectRemoteFloorplan]);

  const chartQueryArgs = useMemo(
    () => ({
      date,
      hour,
      minute,
      purposeId,
    }),
    [date, hour, minute, purposeId]
  );

  const {
    data: liveChartData,
    isLoading: isLoadingChart,
    isFetching: isFetchingChart,
    error: chartError,
    refetch: refetchChart,
  } = useGetKyMonChartQuery(chartQueryArgs);

  const [matchKyMonPhone, { isLoading: isMatchingPhone }] = useMatchKyMonPhoneMutation();

  // Dùng dữ liệu từ liveChartData hoặc fallback sang snapshot đã lưu khi đang hydrate
  const effectiveChart =
    liveChartData?.chart || hydratedReading?.resultSnapshot?.chart || null;
  const effectivePurposeAnalysis =
    liveChartData?.purposeAnalysis ||
    hydratedReading?.resultSnapshot?.purposeAnalysis ||
    null;

  const handleSubmitMatchPhone = async (rawPhone) => {
    const clean = String(rawPhone || "").trim();
    if (!clean) {
      setPhoneMatchError("Vui lòng nhập ít nhất 4 chữ số cuối của số điện thoại.");
      return;
    }
    setPhoneMatchError("");
    try {
      const res = await matchKyMonPhone({
        date,
        hour,
        minute,
        phone: clean,
      }).unwrap();
      setPhoneMatchResult(res.phoneMatch);
    } catch (err) {
      setPhoneMatchError(resolveErrorMessage(err));
    }
  };

  // Nếu có ?phone= truyền từ trang Phong Thủy SIM sang thì tự động đối chiếu 1 lần
  useEffect(() => {
    const urlPhone = searchParams.get("phone");
    if (urlPhone && !readingIdParam && !phoneMatchResult) {
      handleSubmitMatchPhone(urlPhone);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncUrlParams = (nextPatch = {}) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("readingId");
        const nextDate = nextPatch.date ?? date;
        const nextHour = nextPatch.hour ?? hour;
        const nextTab = nextPatch.tab ?? activeTab;
        next.set("date", nextDate);
        next.set("hour", String(nextHour));
        if (nextTab && nextTab !== "board") {
          next.set("tab", nextTab);
        } else {
          next.delete("tab");
        }
        return next;
      },
      { replace: true }
    );
  };

  const handleChangeDate = (nextDate) => {
    setSavedNotice("");
    setDate(nextDate);
    setPhoneMatchResult(null);
    syncUrlParams({ date: nextDate });
  };

  const handleChangeHour = (nextHour) => {
    setSavedNotice("");
    setHour(nextHour);
    setMinute(0);
    setPhoneMatchResult(null);
    syncUrlParams({ hour: nextHour });
  };

  const handleShiftHours = (delta) => {
    setSavedNotice("");
    const shifted = shiftSolarDateTimeByHours({ date, hour, minute }, delta);
    setDate(shifted.date);
    setHour(shifted.hour);
    setMinute(shifted.minute);
    setPhoneMatchResult(null);
    syncUrlParams({ date: shifted.date, hour: shifted.hour });
  };

  const handleResetNow = () => {
    setSavedNotice("");
    const fresh = getVietnamNowParts();
    setDate(fresh.date);
    setHour(fresh.hour);
    setMinute(fresh.minute);
    setPhoneMatchResult(null);
    syncUrlParams({ date: fresh.date, hour: fresh.hour });
  };

  const openSaveDialog = (modeType) => {
    if (!isAuthenticated) {
      const returnUrl = `${location.pathname}${location.search}`;
      navigate(`/dang-nhap?from=${encodeURIComponent(returnUrl)}`);
      return;
    }

    const pad = (n) => String(n ?? 0).padStart(2, "0");
    const dtLabel = `${date} ${pad(hour)}:${pad(minute)}`;

    if (modeType === "match_phone" && phoneMatchResult?.valid) {
      setSaveContext({
        title: `Kỳ Môn SĐT *${phoneMatchResult.tail4} — ${dtLabel} (${effectiveChart?.juLabel || ""})`,
        payload: {
          mode: "match_phone",
          date,
          hour,
          minute,
          phone: phoneInput.trim(),
          ...floorplan.persistable,
        },
      });
      return;
    }

    if (modeType === "purpose" && effectivePurposeAnalysis) {
      setSaveContext({
        title: `Kỳ Môn ${dtLabel} — ${effectivePurposeAnalysis.purpose?.label || purposeId} (${
          effectiveChart?.juLabel || ""
        })`,
        payload: {
          mode: "purpose",
          date,
          hour,
          minute,
          purposeId,
          ...floorplan.persistable,
        },
      });
      return;
    }

    setSaveContext({
      title: `Bàn Kỳ Môn ${dtLabel} (${effectiveChart?.juLabel || ""})`,
      payload: {
        mode: "chart",
        date,
        hour,
        minute,
        ...floorplan.persistable,
      },
    });
  };

  const shareUrl = useMemo(() => {
    if (typeof window === "undefined") return "https://lichphongthuy.vn/ky-mon";
    return window.location.href;
  }, [location.search]);

  const heroLiveSummary = useMemo(() => {
    if (!effectiveChart) return "";
    const p = effectiveChart.pillars;
    const zf = effectiveChart.zhiFu?.star?.name || "--";
    const zs = effectiveChart.zhiShi?.gate?.name || "--";
    const term = effectiveChart.solarTerm?.name || "--";
    const dd = String(effectiveChart.solar?.day ?? "").padStart(2, "0");
    const mm = String(effectiveChart.solar?.month ?? "").padStart(2, "0");
    const yyyy = effectiveChart.solar?.year ?? "";
    const hh = String(effectiveChart.solar?.hour ?? hour).padStart(2, "0");
    const mi = String(effectiveChart.solar?.minute ?? minute).padStart(2, "0");
    return `Ngày ${dd}/${mm}/${yyyy} (${p?.day?.label || "--"}) • Giờ ${hh}:${mi} (${p?.hour?.label || "--"}) • Tiết ${term} • ${effectiveChart.juLabel} • Trực Phù: ${zf} • Trực Sử: ${zs}`;
  }, [effectiveChart, hour, minute]);

  return (
    <div className="km-page">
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
                onClick={() => syncUrlParams()}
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

        {/* HERO & 4 TAB BENTO */}
        <section className="km-hero" aria-label="Điều khiển Kỳ Môn Độn Giáp">
          <div className="km-hero__bar">
            <div className="km-hero__brand">
              <span className="km-hero__badge">
                <span className="km-sym km-sym--sparkle" aria-hidden="true" />
                <span>Thời Gia Chuyển Bàn • Sách Bổ Pháp • Ký Khôn 2</span>
              </span>
              <h1 className="km-hero__title">Kỳ Môn Độn Giáp</h1>
              <p className="km-hero__summary">
                Lập bàn Cửu Cung theo kinh độ Mặt Trời GMT+7, luận 100 Thập Can Khắc Ứng, 10 Dụng
                Thần sự việc, đối chiếu số điện thoại và chồng lưới phong thủy mặt bằng.
              </p>
              {heroLiveSummary ? (
                <p className="km-hero__live" aria-live="polite">
                  {heroLiveSummary}
                </p>
              ) : null}
            </div>

            <div className="km-hero__actions">
              <button
                type="button"
                className="km-btn km-btn--ghost"
                title="Chia sẻ bàn Kỳ Môn hiện tại"
                onClick={() => setIsShareOpen(true)}
              >
                <span className="km-sym km-sym--share" aria-hidden="true" />
                <span>Chia sẻ</span>
              </button>

              <button
                type="button"
                className="km-btn km-btn--ghost"
                aria-haspopup="dialog"
                onClick={() => setIsGuideOpen(true)}
              >
                <span className="km-sym km-sym--info" aria-hidden="true" />
                <span>Hướng dẫn</span>
              </button>
            </div>
          </div>

          <div className="km-hero__utils" role="group" aria-label="Tiện ích AI và lưu trữ Kỳ Môn">
            <button
              type="button"
              className="ai-trigger-btn"
              onClick={() => setIsAiOpen(true)}
            >
              <span className="ai-trigger-btn__dot" aria-hidden="true" />
              <span>Hỏi AI luận sâu</span>
            </button>

            <div className="km-hero__utils-group">
              <button
                type="button"
                className="km-btn km-btn--primary km-btn--sm"
                onClick={() => openSaveDialog("chart")}
              >
                <span className="km-sym km-sym--sparkle" aria-hidden="true" />
                <span>Lưu bàn</span>
              </button>

              <button
                type="button"
                className="km-btn km-btn--ghost km-btn--sm"
                onClick={() => setIsDrawerOpen(true)}
              >
                <span>Đã lưu</span>
              </button>
            </div>
          </div>

          <SlidingPills
            fullWidth
            options={KYMON_TABS}
            value={activeTab}
            onChange={(nextTab) => {
              setActiveTab(nextTab);
              syncUrlParams({ tab: nextTab });
            }}
            ariaLabel="Chọn 4 chế độ Kỳ Môn Độn Giáp"
            className="km-tabs"
          />
        </section>

        <KyMonTimeToolbar
          date={date}
          hour={hour}
          onChangeDate={handleChangeDate}
          onChangeHour={handleChangeHour}
          onShiftHours={handleShiftHours}
          onResetNow={handleResetNow}
          chart={effectiveChart}
          isFetching={isFetchingChart}
        />

        {chartError && !effectiveChart ? (
          <div className="km-card">
            <FormAlert variant="profile" type="error" message={resolveErrorMessage(chartError)} />
            <button type="button" className="km-btn km-btn--ghost" onClick={() => refetchChart()}>
              Thử tải lại bàn Kỳ Môn
            </button>
          </div>
        ) : isLoadingChart && !effectiveChart && !isHydratingReading ? (
          <div className="km-card">
            <p className="km-muted">Đang định cục Sách Bổ Pháp từ máy chủ...</p>
          </div>
        ) : effectiveChart ? (
          <>
            {activeTab === "board" ? (
              <KyMonBoardTab
                chart={effectiveChart}
                density={density}
                onChangeDensity={setDensity}
                onSelectCell={setSelectedCell}
              />
            ) : null}

            {activeTab === "purpose" ? (
              <KyMonPurposePhoneTab
                chart={effectiveChart}
                purposeId={purposeId}
                onSelectPurpose={(pid) => setPurposeId(pid)}
                purposeAnalysis={effectivePurposeAnalysis}
                phoneInput={phoneInput}
                onChangePhoneInput={setPhoneInput}
                onSubmitMatchPhone={handleSubmitMatchPhone}
                isMatchingPhone={isMatchingPhone}
                phoneMatchError={phoneMatchError}
                phoneMatch={phoneMatchResult}
                onSelectCell={setSelectedCell}
                onSavePurpose={() => openSaveDialog("purpose")}
                onSavePhoneMatch={() => openSaveDialog("match_phone")}
              />
            ) : null}

            {activeTab === "compass" ? (
              <KyMonCompassFloorTab
                chart={effectiveChart}
                onSelectCell={setSelectedCell}
                floorplan={floorplan}
              />
            ) : null}

            {activeTab === "reading" ? (
              <KyMonDeepReadingTab
                chart={effectiveChart}
                onSelectCell={setSelectedCell}
                onSaveChart={() => openSaveDialog("chart")}
              />
            ) : null}
          </>
        ) : null}
      </div>

      <KyMonPalaceModal
        open={Boolean(selectedCell)}
        onClose={() => setSelectedCell(null)}
        cell={selectedCell}
        chart={effectiveChart}
      />

      <KyMonGuideModal open={isGuideOpen} onClose={() => setIsGuideOpen(false)} />

      <ShareModal
        open={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        url={shareUrl}
        badge="Chia sẻ Bàn Kỳ Môn"
        title={
          effectiveChart
            ? `Bàn Kỳ Môn ${date} (${effectiveChart.juLabel} • ${effectiveChart.pillars?.hour?.label})`
            : "Kỳ Môn Độn Giáp Thời Gia Chuyển Bàn"
        }
      />

      <SaveReadingModal
        open={Boolean(saveContext)}
        onClose={() => setSaveContext(null)}
        feature="kymon"
        defaultTitle={saveContext?.title || ""}
        inputPayload={saveContext?.payload || null}
        onSaved={(reading, msg) => {
          setSavedNotice(msg || `Đã lưu "${reading?.title || "Bàn Kỳ Môn"}" vào Hồ sơ.`);
        }}
      />

      <SavedReadingsDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        feature="kymon"
        activeReadingId={readingIdParam}
        onSelectReading={(item) => {
          setSearchParams({ readingId: item.id });
        }}
      />

      <AiConsultDrawer
        open={isAiOpen}
        onClose={() => setIsAiOpen(false)}
        feature="kymon"
        contextTitle={
          effectiveChart
            ? `Bàn Kỳ Môn ${date} ${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")} (${effectiveChart.juLabel})`
            : `Bàn Kỳ Môn ${date}`
        }
        contextSummary={
          effectiveChart
            ? `Tiết ${effectiveChart.solarTerm?.name || effectiveChart.solarTerm || ""} • ${effectiveChart.pillars?.hour?.label || ""}`
            : "Định Cục Sách Bổ Pháp GMT+7"
        }
        contextInput={{
          date,
          hour,
          minute,
          purposeId,
          ...(phoneMatchResult?.valid && phoneInput.trim()
            ? { phone: phoneInput.trim() }
            : {}),
        }}
      />
    </div>
  );
}

export default KyMonView;
