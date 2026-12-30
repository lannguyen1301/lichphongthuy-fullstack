"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  useAppLocation as useLocation,
  useAppNavigate as useNavigate,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import { ShareModal } from "@/components/bento/index.js";
import { FormAlert } from "@/components/forms/index.js";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import SaveReadingModal from "@/features/readings/components/SaveReadingModal.jsx";
import SavedReadingsDrawer from "@/features/readings/components/SavedReadingsDrawer.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useListFamilyMembersQuery } from "@/store/api/familyMemberApi.js";
import { useGetReadingQuery } from "@/store/api/readingApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import {
  LunarEngine,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";
import BaziToolbar from "../components/BaziToolbar.jsx";
import BaziMasterCard from "../components/BaziMasterCard.jsx";
import BaziPillarsBoard from "../components/BaziPillarsBoard.jsx";
import BaziWuXingSection from "../components/BaziWuXingSection.jsx";
import BaziYongShenSection from "../components/BaziYongShenSection.jsx";
import BaziLuckCyclesSection from "../components/BaziLuckCyclesSection.jsx";
import BaziDetailModal from "../components/BaziDetailModal.jsx";
import {
  BRANCH_META,
  ELEMENT_INFO_MAP,
  MAX_YEAR,
  MIN_YEAR,
  REGIONS_LIST,
} from "../utils/baziConstants.js";
import {
  calculateBaziChart,
  getBranchKeyFromHour24,
  getMaxDaysForSelection,
  pad2,
  resolveEffectiveSolarDate,
} from "../utils/baziCalculator.js";

function parseIsoDateString(raw) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (year >= MIN_YEAR && year <= MAX_YEAR && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }
  const vnMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (vnMatch) {
    const day = Number(vnMatch[1]);
    const month = Number(vnMatch[2]);
    const year = Number(vnMatch[3]);
    if (year >= MIN_YEAR && year <= MAX_YEAR && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return { year, month, day };
    }
  }
  return null;
}

function resolveBirthHourKey(rawHourKey, birthHourKnown) {
  if (birthHourKnown === false) return "unknown";
  if (rawHourKey === "unknown") return "unknown";
  if (rawHourKey && BRANCH_META.some((b) => b.key === rawHourKey)) return rawHourKey;
  return "";
}

export function BaziView() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();
  const readingIdParam = searchParams.get("readingId") || "";

  const { data: familyData } = useListFamilyMembersQuery(
    { page: 1, limit: 20, sort: "createdAt_desc" },
    { skip: !isAuthenticated }
  );

  const {
    data: hydratedReading,
    error: hydrateError,
  } = useGetReadingQuery(readingIdParam, {
    skip: !readingIdParam || !isAuthenticated,
  });

  const ssrNow = useMemo(() => readSsrAnchoredVietnamParts(), []);
  const hasDateParam = Boolean(parseIsoDateString(searchParams.get("date") || searchParams.get("dob")));
  const hasHourParam = Boolean(searchParams.get("hour"));

  const [referenceYear, setReferenceYear] = useState(ssrNow.year);
  const [calendarMode, setCalendarMode] = useState(() =>
    searchParams.get("cal") === "lunar" ? "lunar" : "solar"
  );

  const initialParsedDate = useMemo(() => {
    const parsed = parseIsoDateString(searchParams.get("date") || searchParams.get("dob"));
    if (parsed) return parsed;
    return { year: ssrNow.year, month: ssrNow.month, day: ssrNow.day };
  }, [searchParams, ssrNow]);

  const [selectedYear, setSelectedYear] = useState(initialParsedDate.year);
  const [selectedMonth, setSelectedMonth] = useState(initialParsedDate.month);
  const [selectedDay, setSelectedDay] = useState(initialParsedDate.day);

  const [selectedHourKey, setSelectedHourKey] = useState(() => {
    const hourParam = searchParams.get("hour");
    if (hourParam === "unknown" || (hourParam && BRANCH_META.some((b) => b.key === hourParam))) {
      return hourParam;
    }
    return getBranchKeyFromHour24(ssrNow.hour);
  });

  const [selectedGender, setSelectedGender] = useState(() =>
    searchParams.get("gender") === "female" ? "female" : "male"
  );

  const [selectedLongitude, setSelectedLongitude] = useState(() => {
    const lonParam = Number(searchParams.get("lon"));
    return REGIONS_LIST.some((r) => r.lon === lonParam) ? lonParam : 106.6;
  });

  const [subjectName, setSubjectName] = useState(() => (searchParams.get("name") || "").slice(0, 80));
  const [activeSubjectKey, setActiveSubjectKey] = useState("");
  const [modalState, setModalState] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [profileFeedback, setProfileFeedback] = useState({ label: "Điền từ Hồ sơ", filled: false });
  const feedbackTimerRef = useRef(null);

  // Sau khi mount trên client, cập nhật giờ/ngày hiện tại nếu người dùng không truyền ?date= hay ?readingId= (tránh Hydration #418)
  useEffect(() => {
    const live = getVietnamDateParts();
    setReferenceYear((prev) => (prev === live.year ? prev : live.year));
    if (!hasDateParam && !readingIdParam) {
      setSelectedYear(live.year);
      setSelectedMonth(live.month);
      setSelectedDay(live.day);
    }
    if (!hasHourParam && !readingIdParam) {
      setSelectedHourKey(getBranchKeyFromHour24(live.hour));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydrate đúng ngày/giờ/giới tính/lịch khi mở lại bản lưu qua ?readingId=
  useEffect(() => {
    if (!hydratedReading || hydratedReading.feature !== "bazi") return;
    const inp = hydratedReading.inputPayload || {};
    if (inp.calendarType === "lunar" || inp.calendarType === "solar") {
      setCalendarMode(inp.calendarType);
    }
    if (Number.isInteger(inp.year) && inp.year >= MIN_YEAR && inp.year <= MAX_YEAR) {
      setSelectedYear(inp.year);
    }
    if (Number.isInteger(inp.month) && inp.month >= 1 && inp.month <= 12) {
      setSelectedMonth(inp.month);
    }
    if (Number.isInteger(inp.day) && inp.day >= 1 && inp.day <= 31) {
      setSelectedDay(inp.day);
    }
    if (
      inp.hourKey === "unknown" ||
      (inp.hourKey && BRANCH_META.some((b) => b.key === inp.hourKey))
    ) {
      setSelectedHourKey(inp.hourKey);
    } else if (Number.isInteger(inp.hour)) {
      setSelectedHourKey(getBranchKeyFromHour24(inp.hour));
    }
    if (inp.gender === "female" || inp.gender === "male") {
      setSelectedGender(inp.gender);
    }
    if (
      Number.isFinite(Number(inp.longitude)) &&
      REGIONS_LIST.some((r) => r.lon === Number(inp.longitude))
    ) {
      setSelectedLongitude(Number(inp.longitude));
    }
    setSubjectName(typeof inp.fullName === "string" ? inp.fullName.slice(0, 80) : "");
    setActiveSubjectKey("");
  }, [hydratedReading]);

  // Hỗ trợ sự kiện nhảy ngày từ ConverterModal dùng chung trên Header
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleJump = (event) => {
      const detail = event?.detail;
      if (!detail?.year || !detail?.month || !detail?.day) return;
      setCalendarMode("solar");
      setSelectedYear(Math.min(MAX_YEAR, Math.max(MIN_YEAR, Number(detail.year))));
      setSelectedMonth(Math.min(12, Math.max(1, Number(detail.month))));
      setSelectedDay(Math.min(31, Math.max(1, Number(detail.day))));
      setActiveSubjectKey("");
    };
    window.addEventListener("converter-jump-to-date", handleJump);
    return () => window.removeEventListener("converter-jump-to-date", handleJump);
  }, []);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  // Danh sách Hồ sơ nạp nhanh (Bản thân + Người thân) chỉ hiện khi đã đăng nhập
  const profileSubjects = useMemo(() => {
    if (!isAuthenticated) return [];
    const list = [];
    const selfDate = parseIsoDateString(user?.birthDate);
    if (selfDate) {
      list.push({
        key: "self",
        label: user.fullName || "Hồ sơ của tôi",
        tag: "Bản mệnh",
        ...selfDate,
        gender: user.gender === "female" ? "female" : "male",
        hourKey: resolveBirthHourKey(user.birthHourKey, user.birthHourKnown),
      });
    }
    const members = familyData?.items || [];
    for (const m of members) {
      const parsed = parseIsoDateString(m?.birthDate);
      if (!parsed) continue;
      list.push({
        key: `family-${m.id}`,
        label: m.fullName || "Người thân",
        tag: m.relation || "Gia đình",
        ...parsed,
        gender: m.gender === "female" ? "female" : "male",
        hourKey: resolveBirthHourKey(m.birthHourKey, m.birthHourKnown),
      });
    }
    return list;
  }, [isAuthenticated, user, familyData]);

  const maxDays = useMemo(
    () => getMaxDaysForSelection(calendarMode, selectedMonth, selectedYear),
    [calendarMode, selectedMonth, selectedYear]
  );

  const clampedDay = Math.min(selectedDay, maxDays);

  const chart = useMemo(
    () =>
      calculateBaziChart({
        calendarMode,
        selectedDay: clampedDay,
        selectedMonth,
        selectedYear,
        selectedHourKey,
        selectedGender,
        selectedLongitude,
        referenceYear,
        subjectName,
      }),
    [
      calendarMode,
      clampedDay,
      selectedMonth,
      selectedYear,
      selectedHourKey,
      selectedGender,
      selectedLongitude,
      referenceYear,
      subjectName,
    ]
  );

  const showProfileToast = useCallback((label, filled) => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    setProfileFeedback({ label, filled });
    feedbackTimerRef.current = setTimeout(() => {
      setProfileFeedback({ label: "Điền từ Hồ sơ", filled: false });
    }, 2200);
  }, []);

  const applyProfileSubject = useCallback(
    (subj) => {
      if (!subj) return;
      setCalendarMode("solar");
      setSelectedYear(subj.year);
      setSelectedMonth(subj.month);
      setSelectedDay(subj.day);
      setSelectedGender(subj.gender === "female" ? "female" : "male");
      if (subj.hourKey) setSelectedHourKey(subj.hourKey);
      setSubjectName(subj.label || "");
      setActiveSubjectKey(subj.key || "");
      showProfileToast("Đã điền từ Hồ sơ", true);
    },
    [showProfileToast]
  );

  const handleFillSelfProfile = useCallback(() => {
    if (profileSubjects.length > 0) {
      applyProfileSubject(profileSubjects[0]);
      return;
    }
    showProfileToast("Chưa có ngày sinh Hồ sơ", false);
  }, [profileSubjects, applyProfileSubject, showProfileToast]);

  const handleCalendarModeChange = useCallback(
    (nextMode) => {
      const normalized = nextMode === "lunar" ? "lunar" : "solar";
      if (normalized === calendarMode) return;

      if (normalized === "lunar") {
        const info = LunarEngine?.getFullDayInfo?.(clampedDay, selectedMonth, selectedYear);
        if (info) {
          setSelectedYear(info.lunarYear);
          setSelectedMonth(info.lunarMonth);
          setSelectedDay(info.lunarDay);
        }
      } else {
        const solar = resolveEffectiveSolarDate("lunar", clampedDay, selectedMonth, selectedYear);
        setSelectedYear(solar.sYear);
        setSelectedMonth(solar.sMonth);
        setSelectedDay(solar.sDay);
      }

      setCalendarMode(normalized);
      setActiveSubjectKey("");
    },
    [calendarMode, clampedDay, selectedMonth, selectedYear]
  );

  const handleApplyNow = useCallback(() => {
    const live = getVietnamDateParts();
    setCalendarMode("solar");
    setSelectedYear(live.year);
    setSelectedMonth(live.month);
    setSelectedDay(live.day);
    setSelectedHourKey(getBranchKeyFromHour24(live.hour));
    setReferenceYear(live.year);
    setActiveSubjectKey("");
  }, []);

  const handleOpenShare = useCallback(() => {
    if (typeof window !== "undefined" && chart) {
      const params = new URLSearchParams({
        date: chart.isoDate,
        hour: selectedHourKey,
        gender: selectedGender,
        lon: String(selectedLongitude),
      });
      if (subjectName.trim()) params.set("name", subjectName.trim());
      const nextUrl = `${window.location.pathname}?${params.toString()}`;
      try {
        window.history.replaceState(null, "", nextUrl);
      } catch {
        // Bỏ qua nếu môi trường không cho replaceState
      }
    }
    setShareOpen(true);
  }, [chart, selectedHourKey, selectedGender, selectedLongitude, subjectName]);

  const shareUrl = useMemo(() => {
    if (!chart) return "https://lichphongthuy.vn/bat-tu";
    const params = new URLSearchParams({
      date: chart.isoDate,
      hour: selectedHourKey,
      gender: selectedGender,
      lon: String(selectedLongitude),
    });
    if (subjectName.trim()) params.set("name", subjectName.trim());
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://lichphongthuy.vn";
    return `${origin}/bat-tu?${params.toString()}`;
  }, [chart, selectedHourKey, selectedGender, selectedLongitude, subjectName]);

  const shareBadge = chart
    ? `Bát Tự Tử Bình • ${pad2(chart.solarDate.sDay)}/${pad2(chart.solarDate.sMonth)}/${chart.solarDate.sYear}`
    : "Bát Tự Tử Bình";

  const shareTitle = chart
    ? `Lá số Bát Tự${chart.subjectName ? ` (${chart.subjectName})` : ""} — Nhật Chủ ${chart.dayMasterProfile.title}`
    : "Lập Lá Số Bát Tự Tử Bình";

  const shareText = chart
    ? `${chart.strengthState} • Dụng Thần: ${ELEMENT_INFO_MAP[chart.yongShinKey].name} • Hỷ Thần: ${ELEMENT_INFO_MAP[chart.xiShinKey].name}`
    : "Phân tích Tứ Trụ, Ngũ Hành, Dụng Thần và 8 Đại Vận tại Lịch Phong Thủy.";

  const aiContextInput = useMemo(() => {
    if (!chart) return {};
    return {
      birthDate: chart.isoDate,
      gender: selectedGender,
      birthHourKnown: !chart.isUnknownHour,
      birthHourKey: chart.isUnknownHour ? null : selectedHourKey,
      subjectName: chart.subjectName || undefined,
      dayMaster: chart.dayMasterProfile.title,
      strengthState: chart.strengthState,
      supportPct: chart.supportPct,
      dungThan: ELEMENT_INFO_MAP[chart.yongShinKey].short,
      hyThan: ELEMENT_INFO_MAP[chart.xiShinKey].short,
      kyThan: ELEMENT_INFO_MAP[chart.jiShinKey].short,
      pillars: chart.pillars.map((p) => ({
        id: p.id,
        canchi: p.canchi,
        tenGod: p.tenGod,
        napAm: p.napAm,
        lifeStage: p.lifeStage,
        shenSha: p.shenSha,
      })),
      elementPercentages: chart.elementPercentages,
      cungPhi: chart.cungPhi?.cungName || null,
    };
  }, [chart, selectedGender, selectedHourKey]);

  const handleRequestSave = useCallback(() => {
    if (!isAuthenticated) {
      const returnUrl = `${location.pathname}${location.search}`;
      navigate(`/dang-nhap?from=${encodeURIComponent(returnUrl)}`);
      return;
    }
    setSavedNotice("");
    setIsSaveOpen(true);
  }, [isAuthenticated, location.pathname, location.search, navigate]);

  const savePayload = useMemo(
    () => ({
      year: selectedYear,
      month: selectedMonth,
      day: clampedDay,
      hourKey: selectedHourKey,
      gender: selectedGender,
      calendarType: calendarMode,
      longitude: selectedLongitude,
      ...(subjectName.trim() ? { fullName: subjectName.trim() } : {}),
    }),
    [
      selectedYear,
      selectedMonth,
      clampedDay,
      selectedHourKey,
      selectedGender,
      calendarMode,
      selectedLongitude,
      subjectName,
    ]
  );

  const defaultSaveTitle = useMemo(() => {
    if (!chart) return "";
    const dateTag = `${pad2(clampedDay)}/${pad2(selectedMonth)}/${selectedYear}${
      calendarMode === "lunar" ? " ÂL" : ""
    }`;
    const namePart = chart.subjectName ? ` ${chart.subjectName}` : "";
    return `Bát Tự${namePart} (${dateTag}) — Nhật Chủ ${chart.dayMasterProfile.title}`;
  }, [chart, clampedDay, selectedMonth, selectedYear, calendarMode]);

  const calPreviewPrefix =
    calendarMode === "solar" ? "Âm lịch tương ứng:" : "Dương lịch quy đổi:";
  const calPreviewValue = chart
    ? calendarMode === "solar"
      ? `${pad2(chart.dayInfo.lunarDay)}/${pad2(chart.dayInfo.lunarMonth)}/${chart.dayInfo.lunarYear} (${chart.dayInfo.yearCanChi})`
      : `${pad2(chart.solarDate.sDay)}/${pad2(chart.solarDate.sMonth)}/${chart.solarDate.sYear}`
    : "--/--/----";

  return (
    <div className="bazi-page" id="bazi-page-root">
      <div className="container">
        {readingIdParam && hydratedReading?.feature === "bazi" ? (
          <div className="reading-hydrate-banner" role="status">
            <span>
              Đang mở bản lưu: <strong>{hydratedReading.title}</strong>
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
                onClick={() => {
                  setSearchParams(
                    (prev) => {
                      const next = new URLSearchParams(prev);
                      next.delete("readingId");
                      return next;
                    },
                    { replace: true }
                  );
                }}
              >
                Thoát chế độ xem bản lưu
              </button>
            </div>
          </div>
        ) : null}

        {readingIdParam && hydrateError ? (
          <FormAlert variant="profile" type="error" message={resolveErrorMessage(hydrateError)} />
        ) : null}

        {savedNotice ? <FormAlert variant="profile" type="success" message={savedNotice} /> : null}

        {/* TẦNG 1: BỘ ĐIỀU KHIỂN LẬP LÁ SỐ */}
        <BaziToolbar
          calendarMode={calendarMode}
          onCalendarModeChange={handleCalendarModeChange}
          selectedDay={clampedDay}
          onDayChange={(d) => {
            setSelectedDay(d);
            setActiveSubjectKey("");
          }}
          maxDays={maxDays}
          selectedMonth={selectedMonth}
          onMonthChange={(m) => {
            setSelectedMonth(m);
            setActiveSubjectKey("");
          }}
          selectedYear={selectedYear}
          onYearChange={(y) => {
            setSelectedYear(y);
            setActiveSubjectKey("");
          }}
          selectedHourKey={selectedHourKey}
          onHourChange={(h) => {
            setSelectedHourKey(h);
            setActiveSubjectKey("");
          }}
          selectedGender={selectedGender}
          onGenderChange={(g) => {
            setSelectedGender(g);
            setActiveSubjectKey("");
          }}
          selectedLongitude={selectedLongitude}
          onLongitudeChange={setSelectedLongitude}
          subjectName={subjectName}
          onSubjectNameChange={(val) => {
            setSubjectName(val);
            setActiveSubjectKey("");
          }}
          calPreviewPrefix={calPreviewPrefix}
          calPreviewValue={calPreviewValue}
          boundaryNotices={chart?.boundaryNotices || []}
          onApplyNow={handleApplyNow}
          onOpenSave={handleRequestSave}
          onOpenDrawer={() => setIsDrawerOpen(true)}
          onOpenShare={handleOpenShare}
          onOpenAi={() => setAiOpen(true)}
          onFillSelfProfile={handleFillSelfProfile}
          profileFeedback={profileFeedback}
          isAuthenticated={isAuthenticated}
          profileSubjects={profileSubjects}
          activeSubjectKey={activeSubjectKey}
          onSelectProfileSubject={applyProfileSubject}
        />

        {/* HỆ THỐNG CẶP HÀNG NGANG KHÓA CHẶT NGÃ TƯ */}
        <div className="bazi-page__pairs-wrapper" id="bazi-interactive-root">
          {/* CẶP NGANG 1: HỒ SƠ NHẬT CHỦ (4 CỘT) <-> BÀN TỨ TRỤ 4 CỘT (8 CỘT) */}
          <div className="row bazi-page__pair-row">
            <div className="col-4 col-lg-12 bazi-page__pair-col">
              <BaziMasterCard chart={chart} />
            </div>
            <div className="col-8 col-lg-12 bazi-page__pair-col">
              <BaziPillarsBoard
                chart={chart}
                onOpenPillar={(index) => setModalState({ type: "pillar", index })}
              />
            </div>
          </div>

          {/* CẶP NGANG 2: BIỂU ĐỒ NGŨ HÀNH & THẬP THẦN (5 CỘT) <-> DỤNG THẦN & CẢI VẬN (7 CỘT) */}
          <div className="row bazi-page__pair-row">
            <div className="col-5 col-lg-12 bazi-page__pair-col">
              <BaziWuXingSection chart={chart} />
            </div>
            <div className="col-7 col-lg-12 bazi-page__pair-col">
              <BaziYongShenSection
                chart={chart}
                onOpenGod={(role, elementKey) =>
                  setModalState({ type: "god", role, elementKey })
                }
                onOpenRemedy={(index) => setModalState({ type: "remedy", index })}
              />
            </div>
          </div>
        </div>

        {/* TẦNG 4: CHU KỲ 8 ĐẠI VẬN (BENTO SOLE 3 - 4 - 1) */}
        <BaziLuckCyclesSection
          chart={chart}
          onOpenLuck={(index) => setModalState({ type: "luck", index })}
        />
      </div>

      {/* MODAL CHI TIẾT TỨ TRỤ / DỤNG THẦN / CẢI VẬN / ĐẠI VẬN */}
      <BaziDetailModal
        modalState={modalState}
        chart={chart}
        onClose={() => setModalState(null)}
      />

      {/* MODAL CHIA SẺ ĐA KÊNH */}
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shareUrl}
        badge={shareBadge}
        title={shareTitle}
        shareText={shareText}
        description="Sao chép liên kết lá số Bát Tự hoặc chia sẻ nhanh tới bạn bè và người thân."
      />

      {/* DRAWER HỎI AI LUẬN SÂU THEO DỮ LIỆU DETERMINISTIC */}
      <AiConsultDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        feature="bazi"
        contextTitle={shareTitle}
        contextSummary={shareText}
        contextInput={aiContextInput}
      />

      {/* MODAL LƯU LÁ SỐ & DRAWER LỊCH SỬ BÁT TỰ ĐÃ LƯU */}
      <SaveReadingModal
        open={isSaveOpen}
        onClose={() => setIsSaveOpen(false)}
        feature="bazi"
        defaultTitle={defaultSaveTitle}
        inputPayload={savePayload}
        onSaved={(reading, msg) => {
          setSavedNotice(msg || `Đã lưu "${reading?.title || "lá số Bát Tự"}" vào Hồ sơ.`);
        }}
      />

      <SavedReadingsDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        feature="bazi"
        activeReadingId={readingIdParam}
        onSelectReading={(item) => {
          setSearchParams({ readingId: item.id });
        }}
      />
    </div>
  );
}

export default BaziView;
