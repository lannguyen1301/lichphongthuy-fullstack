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
import TtsReaderDock from "@/features/ai/components/TtsReaderDock.jsx";
import useTtsReader from "@/features/ai/hooks/useTtsReader.js";
import SaveReadingModal from "@/features/readings/components/SaveReadingModal.jsx";
import SavedReadingsDrawer from "@/features/readings/components/SavedReadingsDrawer.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useListFamilyMembersQuery } from "@/store/api/familyMemberApi.js";
import { useGetReadingQuery, useListReadingsQuery } from "@/store/api/readingApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import {
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";
import TuViToolbar from "../components/TuViToolbar.jsx";
import TuViReaderSection from "../components/TuViReaderSection.jsx";
import TuViChartBoard from "../components/TuViChartBoard.jsx";
import TuViPalaceModal from "../components/TuViPalaceModal.jsx";
import { TuViEngine } from "../utils/tuvi-engine.js";
import { TuViNarrator } from "../utils/tuvi-narrator.js";

const STORAGE_KEY = "lpt_tuvi_last_input_v1";
const LOCAL_SAVED_CHARTS_KEY = "lpt_tuvi_saved_charts_v1";
const MAX_LOCAL_SAVED_CHARTS = 6;
const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

const SAMPLE_TUVI_SEEDS = Object.freeze([
  {
    key: "sample-1987",
    label: "Mẫu 1 • Nguyễn Văn An",
    gender: "male",
    calendarMode: "solar",
    day: 13,
    month: 1,
    year: 1987,
    isLeap: false,
    hourChiIdx: 9,
  },
  {
    key: "sample-1992",
    label: "Mẫu 2 • Trần Minh Châu",
    gender: "female",
    calendarMode: "solar",
    day: 15,
    month: 8,
    year: 1992,
    isLeap: false,
    hourChiIdx: 3,
  },
  {
    key: "sample-1995",
    label: "Mẫu 3 • Lê Hoàng Nam",
    gender: "male",
    calendarMode: "solar",
    day: 24,
    month: 11,
    year: 1995,
    isLeap: false,
    hourChiIdx: 6,
  },
  {
    key: "sample-1998",
    label: "Mẫu 4 • Phạm Thu Hà",
    gender: "female",
    calendarMode: "solar",
    day: 8,
    month: 3,
    year: 1998,
    isLeap: false,
    hourChiIdx: 5,
  },
]);

function buildTuViChartSignature(item) {
  if (!item) return "";
  const cal = item.calendarMode === "lunar" ? "lunar" : "solar";
  const gen = item.gender === "female" ? "female" : "male";
  const leap = cal === "lunar" && item.isLeap ? "1" : "0";
  const h = Number.isInteger(item.hourChiIdx) ? item.hourChiIdx : 9;
  return `${cal}|${Number(item.year)}-${Number(item.month)}-${Number(item.day)}|${leap}|${h}|${gen}`;
}

function parseBirthDate(raw) {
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

function getMaxDays(calendarMode, month, year) {
  if (calendarMode === "lunar") return 30;
  return new Date(year, month, 0).getDate();
}

function pad2(n) {
  return String(n ?? 0).padStart(2, "0");
}

function mapHourKeyToChiIdx(rawHourKey, birthHourKnown) {
  if (birthHourKnown === false || !rawHourKey || rawHourKey === "unknown") return null;
  const normalized = String(rawHourKey).trim().toLowerCase();
  if (normalized === "ty_snake") return 5;
  const aliasMap = {
    ty: 0,
    suu: 1,
    dan: 2,
    mao: 3,
    thin: 4,
    ti: 5,
    ngo: 6,
    mui: 7,
    than: 8,
    dau: 9,
    tuat: 10,
    hoi: 11,
  };
  if (normalized in aliasMap) return aliasMap[normalized];
  return TuViEngine.normalizeHourIndex(normalized);
}

export function TuViView() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();
  const tts = useTtsReader();
  const readingIdParam = searchParams.get("readingId") || "";

  const { data: familyData } = useListFamilyMembersQuery(
    { page: 1, limit: 20, sort: "createdAt_desc" },
    { skip: !isAuthenticated }
  );

  const { data: savedReadingsData } = useListReadingsQuery(
    { feature: "tuvi", page: 1, limit: 10 },
    { skip: !isAuthenticated }
  );

  const {
    data: hydratedReading,
    error: hydrateError,
  } = useGetReadingQuery(readingIdParam, {
    skip: !readingIdParam || !isAuthenticated,
  });

  const ssrNow = useMemo(() => readSsrAnchoredVietnamParts(), []);
  const hasUrlParams = Boolean(
    searchParams.get("date") ||
      searchParams.get("name") ||
      searchParams.get("gender") ||
      searchParams.get("hour")
  );

  const [formState, setFormState] = useState(() => {
    const parsedDate = parseBirthDate(searchParams.get("date"));
    const genderParam = searchParams.get("gender");
    const modeParam = searchParams.get("mode");
    const hourParam = searchParams.get("hour");
    const viewParam = Number(searchParams.get("view"));
    const nameParam = (searchParams.get("name") || "").slice(0, 60);

    return {
      nameInput: nameParam,
      gender: genderParam === "female" ? "female" : "male",
      calendarMode: modeParam === "lunar" ? "lunar" : "solar",
      day: parsedDate?.day || 13,
      month: parsedDate?.month || 1,
      year: parsedDate?.year || 1987,
      isLeap: searchParams.get("leap") === "1",
      hourChiIdx: hourParam ? TuViEngine.normalizeHourIndex(hourParam) : 9,
      viewYear:
        Number.isFinite(viewParam) && viewParam >= MIN_YEAR && viewParam <= MAX_YEAR
          ? viewParam
          : ssrNow.year,
    };
  });

  const [formExpanded, setFormExpanded] = useState(() => !hasUrlParams && !readingIdParam);
  const [activeViewMode, setActiveViewMode] = useState("plain"); // "plain" | "board"
  const [selectedChiIdx, setSelectedChiIdx] = useState(null);
  const [activeSubjectKey, setActiveSubjectKey] = useState("");
  const [modalState, setModalState] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [localSavedCharts, setLocalSavedCharts] = useState([]);

  const modeTabsRef = useRef(null);
  const modeGliderRef = useRef(null);
  const hydratedRef = useRef(false);

  // Sau khi mount trên client: cập nhật năm hiện tại GMT+7 & khôi phục dữ liệu đã lưu (nếu không có URL params / ?readingId=)
  useEffect(() => {
    const live = getVietnamDateParts();

    // Đọc danh sách lá số ghim nhanh trên trình duyệt (localStorage)
    try {
      const rawPinned = JSON.parse(window.localStorage.getItem(LOCAL_SAVED_CHARTS_KEY) || "[]");
      if (Array.isArray(rawPinned)) {
        const sanitized = rawPinned
          .filter(
            (item) =>
              item &&
              Number.isInteger(Number(item.year)) &&
              Number.isInteger(Number(item.month)) &&
              Number.isInteger(Number(item.day))
          )
          .slice(0, MAX_LOCAL_SAVED_CHARTS)
          .map((item) => ({
            key: String(item.key || `local-${Date.now()}`),
            label: String(item.label || "Lá số đã ghim").slice(0, 48),
            subLabel: String(item.subLabel || "").slice(0, 48),
            gender: item.gender === "female" ? "female" : "male",
            calendarMode: item.calendarMode === "lunar" ? "lunar" : "solar",
            day: Number(item.day),
            month: Number(item.month),
            year: Number(item.year),
            isLeap: Boolean(item.isLeap),
            hourChiIdx: Number.isFinite(Number(item.hourChiIdx)) ? Number(item.hourChiIdx) : 9,
          }));
        setLocalSavedCharts(sanitized);
      }
    } catch {
      // Bỏ qua nếu localStorage bị chặn
    }

    if (!hasUrlParams && !readingIdParam) {
      let restored = null;
      try {
        restored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
      } catch {
        restored = null;
      }

      if (restored && typeof restored === "object") {
        setFormState((prev) => ({
          ...prev,
          nameInput:
            typeof restored.name === "string" && restored.name !== "Đương số"
              ? restored.name.slice(0, 60)
              : "",
          gender: restored.gender === "female" ? "female" : "male",
          calendarMode: restored.calendarMode === "lunar" ? "lunar" : "solar",
          day: Number(restored.day) || prev.day,
          month: Number(restored.month) || prev.month,
          year: Number(restored.year) || prev.year,
          isLeap: Boolean(restored.isLeap),
          hourChiIdx: Number.isFinite(Number(restored.hourChiIdx))
            ? Number(restored.hourChiIdx)
            : prev.hourChiIdx,
          viewYear: Number(restored.viewYear) || live.year,
        }));
        setFormExpanded(false);
      } else {
        setFormState((prev) =>
          prev.viewYear === live.year ? prev : { ...prev, viewYear: live.year }
        );
      }
    }
    hydratedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydrate trọn vẹn lá số Tử Vi khi mở lại từ lịch sử qua ?readingId=
  useEffect(() => {
    if (!hydratedReading || hydratedReading.feature !== "tuvi") return;
    const inp = hydratedReading.inputPayload || {};
    setFormState((prev) => ({
      ...prev,
      nameInput: typeof inp.fullName === "string" ? inp.fullName.slice(0, 60) : "",
      gender: inp.gender === "female" ? "female" : "male",
      calendarMode: inp.calendarType === "lunar" ? "lunar" : "solar",
      day: Number.isInteger(inp.day) ? inp.day : prev.day,
      month: Number.isInteger(inp.month) ? inp.month : prev.month,
      year:
        Number.isInteger(inp.year) && inp.year >= MIN_YEAR && inp.year <= MAX_YEAR
          ? inp.year
          : prev.year,
      isLeap: inp.calendarType === "lunar" ? Boolean(inp.isLeap) : false,
      hourChiIdx:
        Number.isInteger(inp.hourChiIdx) && inp.hourChiIdx >= 0 && inp.hourChiIdx <= 11
          ? inp.hourChiIdx
          : prev.hourChiIdx,
      viewYear:
        Number.isInteger(inp.viewYear) && inp.viewYear >= MIN_YEAR && inp.viewYear <= MAX_YEAR
          ? inp.viewYear
          : prev.viewYear,
    }));
    setSelectedChiIdx(null);
    setActiveSubjectKey("");
    setFormExpanded(false);
  }, [hydratedReading]);

  // Lưu trạng thái vào localStorage sau khi đã hydrate
  useEffect(() => {
    if (!hydratedRef.current || typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          name: formState.nameInput.trim() || "Đương số",
          gender: formState.gender,
          calendarMode: formState.calendarMode,
          day: formState.day,
          month: formState.month,
          year: formState.year,
          isLeap: formState.isLeap,
          hourChiIdx: formState.hourChiIdx,
          viewYear: formState.viewYear,
        })
      );
    } catch {
      // Bỏ qua nếu storage bị chặn
    }
  }, [formState]);

  // Hỗ trợ sự kiện nhảy ngày từ ConverterModal trên Header
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleJump = (event) => {
      const detail = event?.detail;
      if (!detail?.year || !detail?.month || !detail?.day) return;
      setFormState((prev) => ({
        ...prev,
        calendarMode: "solar",
        isLeap: false,
        year: Math.min(MAX_YEAR, Math.max(MIN_YEAR, Number(detail.year))),
        month: Math.min(12, Math.max(1, Number(detail.month))),
        day: Math.min(31, Math.max(1, Number(detail.day))),
      }));
      setActiveSubjectKey("");
    };
    window.addEventListener("converter-jump-to-date", handleJump);
    return () => window.removeEventListener("converter-jump-to-date", handleJump);
  }, []);

  // Đồng bộ glider trượt cho thanh chuyển chế độ (Tổng Quan Dễ Hiểu / Bàn Lá Số 12 Cung)
  const syncModeGlider = useCallback(() => {
    const container = modeTabsRef.current;
    const glider = modeGliderRef.current;
    if (!container || !glider) return;
    const activeBtn = container.querySelector(".is-active");
    if (!activeBtn) return;
    const w = activeBtn.offsetWidth;
    if (w <= 0) return;
    glider.style.width = `${w}px`;
    glider.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
    container.classList.add("has-glider");
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const raf = window.requestAnimationFrame(syncModeGlider);
    window.addEventListener("resize", syncModeGlider);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", syncModeGlider);
    };
  }, [activeViewMode, syncModeGlider]);

  // Hồ sơ nạp nhanh (Bản thân + Người thân) khi đã đăng nhập
  const profileSubjects = useMemo(() => {
    if (!isAuthenticated) return [];
    const list = [];
    const selfDate = parseBirthDate(user?.birthDate);
    if (selfDate) {
      list.push({
        key: "self",
        label: user.fullName || "Hồ sơ của tôi",
        tag: "Bản mệnh",
        ...selfDate,
        gender: user.gender === "female" ? "female" : "male",
        hourChiIdx: mapHourKeyToChiIdx(user.birthHourKey, user.birthHourKnown),
      });
    }
    const members = familyData?.items || [];
    for (const member of members) {
      const parsed = parseBirthDate(member?.birthDate);
      if (!parsed) continue;
      list.push({
        key: `family-${member.id}`,
        label: member.fullName || "Người thân",
        tag: member.relation || "Gia đình",
        ...parsed,
        gender: member.gender === "female" ? "female" : "male",
        hourChiIdx: mapHourKeyToChiIdx(member.birthHourKey, member.birthHourKnown),
      });
    }
    return list;
  }, [isAuthenticated, user, familyData]);

  const maxDays = useMemo(
    () => getMaxDays(formState.calendarMode, formState.month, formState.year),
    [formState.calendarMode, formState.month, formState.year]
  );

  const clampedDay = Math.min(formState.day, maxDays);

  const chart = useMemo(
    () =>
      TuViEngine.buildChart({
        name: formState.nameInput.trim() || "Đương số",
        gender: formState.gender,
        calendarMode: formState.calendarMode,
        day: clampedDay,
        month: formState.month,
        year: formState.year,
        isLeap: formState.isLeap,
        hourChiIdx: formState.hourChiIdx,
        viewYear: formState.viewYear,
      }),
    [
      formState.nameInput,
      formState.gender,
      formState.calendarMode,
      clampedDay,
      formState.month,
      formState.year,
      formState.isLeap,
      formState.hourChiIdx,
      formState.viewYear,
    ]
  );

  const plainReading = useMemo(
    () => (chart ? TuViNarrator.buildPlainReading(chart) : null),
    [chart]
  );

  const effectiveSelectedChiIdx =
    selectedChiIdx !== null && selectedChiIdx >= 0 && selectedChiIdx < 12
      ? selectedChiIdx
      : (chart?.meta?.menhPos ?? 0);

  const activeChartSignature = useMemo(
    () =>
      buildTuViChartSignature({
        calendarMode: formState.calendarMode,
        day: clampedDay,
        month: formState.month,
        year: formState.year,
        isLeap: formState.isLeap,
        hourChiIdx: formState.hourChiIdx,
        gender: formState.gender,
      }),
    [
      formState.calendarMode,
      clampedDay,
      formState.month,
      formState.year,
      formState.isLeap,
      formState.hourChiIdx,
      formState.gender,
    ]
  );

  // Danh sách Lá số mẫu tham khảo (tính Chính Tinh Mệnh xác định qua TuViEngine)
  const sampleCharts = useMemo(() => {
    return SAMPLE_TUVI_SEEDS.map((seed) => {
      const built = TuViEngine.buildChart({
        name: seed.label,
        gender: seed.gender,
        calendarMode: seed.calendarMode,
        day: seed.day,
        month: seed.month,
        year: seed.year,
        isLeap: seed.isLeap,
        hourChiIdx: seed.hourChiIdx,
        viewYear: ssrNow.year,
      });
      const stars = built?.palaces?.[built.meta.menhPos]?.chinhTinh || [];
      const starSummary = stars.length
        ? stars.map((s) => s.name).join(" – ")
        : "Vô Chính Diệu";
      return {
        ...seed,
        subLabel: `${seed.year} • ${starSummary}`,
        signature: buildTuViChartSignature(seed),
      };
    });
  }, [ssrNow.year]);

  // Danh sách lá số đã lưu trên tài khoản (từ API readings?feature=tuvi)
  const accountSavedCharts = useMemo(() => {
    if (!isAuthenticated) return [];
    const items = savedReadingsData?.items || [];
    const out = [];
    for (const item of items) {
      const inp = item?.inputPayload || {};
      if (!Number.isInteger(inp.year) || !Number.isInteger(inp.month) || !Number.isInteger(inp.day)) {
        continue;
      }
      const mapped = {
        key: `reading-${item.id}`,
        readingId: item.id,
        label: String(inp.fullName || item.title || "Lá số đã lưu").slice(0, 42),
        subLabel: `${pad2(inp.day)}/${pad2(inp.month)}/${inp.year}${
          inp.summaryPreview?.mainStars ? ` • ${inp.summaryPreview.mainStars}` : ""
        }`,
        gender: inp.gender === "female" ? "female" : "male",
        calendarMode: inp.calendarType === "lunar" ? "lunar" : "solar",
        day: inp.day,
        month: inp.month,
        year: inp.year,
        isLeap: Boolean(inp.isLeap),
        hourChiIdx: Number.isInteger(inp.hourChiIdx) ? inp.hourChiIdx : 9,
      };
      mapped.signature = buildTuViChartSignature(mapped);
      out.push(mapped);
    }
    return out;
  }, [isAuthenticated, savedReadingsData]);

  const isCurrentPinnedLocally = useMemo(
    () => localSavedCharts.some((c) => buildTuViChartSignature(c) === activeChartSignature),
    [localSavedCharts, activeChartSignature]
  );

  const handlePinCurrentLocal = useCallback(() => {
    if (!chart) return;
    const m = chart.meta;
    const stars = chart.palaces?.[m.menhPos]?.chinhTinh || [];
    const starTag = stars.length ? stars.map((s) => s.name).join(" – ") : "Vô Chính Diệu";
    const entry = {
      key: `local-${Date.now()}`,
      label: (formState.nameInput.trim() || `Lá số ${m.yearCanChi}`).slice(0, 42),
      subLabel: `${pad2(clampedDay)}/${pad2(formState.month)}/${formState.year} • ${starTag}`,
      gender: formState.gender,
      calendarMode: formState.calendarMode,
      day: clampedDay,
      month: formState.month,
      year: formState.year,
      isLeap: formState.calendarMode === "lunar" ? Boolean(formState.isLeap) : false,
      hourChiIdx: formState.hourChiIdx,
    };
    const sig = buildTuViChartSignature(entry);
    setLocalSavedCharts((prev) => {
      const next = [entry, ...prev.filter((item) => buildTuViChartSignature(item) !== sig)].slice(
        0,
        MAX_LOCAL_SAVED_CHARTS
      );
      try {
        window.localStorage.setItem(LOCAL_SAVED_CHARTS_KEY, JSON.stringify(next));
      } catch {
        // Bỏ qua nếu storage bị chặn
      }
      return next;
    });
  }, [chart, formState, clampedDay]);

  const handleRemoveLocalChart = useCallback((chartKey) => {
    setLocalSavedCharts((prev) => {
      const next = prev.filter((item) => item.key !== chartKey);
      try {
        window.localStorage.setItem(LOCAL_SAVED_CHARTS_KEY, JSON.stringify(next));
      } catch {
        // Bỏ qua nếu storage bị chặn
      }
      return next;
    });
  }, []);

  const handleSelectQuickChart = useCallback((item) => {
    if (!item) return;
    const cleanName = String(item.label || "")
      .replace(/^Mẫu \d+\s*•\s*/i, "")
      .trim()
      .slice(0, 60);
    setFormState((prev) => ({
      ...prev,
      nameInput: cleanName,
      gender: item.gender === "female" ? "female" : "male",
      calendarMode: item.calendarMode === "lunar" ? "lunar" : "solar",
      isLeap: item.calendarMode === "lunar" ? Boolean(item.isLeap) : false,
      day: Number(item.day) || prev.day,
      month: Number(item.month) || prev.month,
      year: Number(item.year) || prev.year,
      hourChiIdx:
        item.hourChiIdx !== null && item.hourChiIdx !== undefined && Number.isFinite(Number(item.hourChiIdx))
          ? Number(item.hourChiIdx)
          : prev.hourChiIdx,
    }));
    setSelectedChiIdx(null);
    setActiveSubjectKey(item.key || "");
    setFormExpanded(false);
  }, []);

  const applyProfileSubject = useCallback((subj) => {
    if (!subj) return;
    setFormState((prev) => ({
      ...prev,
      nameInput: String(subj.label || "").slice(0, 60),
      gender: subj.gender === "female" ? "female" : "male",
      calendarMode: "solar",
      isLeap: false,
      day: subj.day,
      month: subj.month,
      year: subj.year,
      hourChiIdx: subj.hourChiIdx !== null ? subj.hourChiIdx : prev.hourChiIdx,
    }));
    setSelectedChiIdx(null);
    setActiveSubjectKey(subj.key || "");
  }, []);

  const handleApplyToday = useCallback(() => {
    const live = getVietnamDateParts();
    const hourChiIdx = live.hour === 23 ? 0 : Math.floor((live.hour + 1) / 2);
    setFormState((prev) => ({
      ...prev,
      calendarMode: "solar",
      isLeap: false,
      day: live.day,
      month: live.month,
      year: live.year,
      hourChiIdx,
      viewYear: live.year,
    }));
    setSelectedChiIdx(null);
    setActiveSubjectKey("");
  }, []);

  const handleSubmitForm = useCallback(
    (e) => {
      e.preventDefault();
      setFormExpanded(false);
      if (typeof document !== "undefined") {
        const targetId = activeViewMode === "plain" ? "tuvi-view-plain" : "tuvi-board-grid";
        document.getElementById(targetId)?.scrollIntoView?.({ behavior: "smooth", block: "start" });
      }
    },
    [activeViewMode]
  );

  const buildShareUrl = useCallback(() => {
    const params = new URLSearchParams({
      name: formState.nameInput.trim() || "Đương số",
      date: `${formState.year}-${pad2(formState.month)}-${pad2(clampedDay)}`,
      hour: TuViEngine.HOUR_KEYS[formState.hourChiIdx] || "dau",
      gender: formState.gender,
      mode: formState.calendarMode,
      view: String(formState.viewYear),
    });
    if (formState.calendarMode === "lunar" && formState.isLeap) {
      params.set("leap", "1");
    }
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://lichphongthuy.vn";
    return `${origin}/tu-vi?${params.toString()}`;
  }, [formState, clampedDay]);

  const handleOpenShare = useCallback(() => {
    const nextUrl = buildShareUrl();
    if (typeof window !== "undefined") {
      try {
        const u = new URL(nextUrl);
        window.history.replaceState(null, "", `${u.pathname}${u.search}`);
      } catch {
        // Bỏ qua nếu không hỗ trợ replaceState
      }
    }
    setShareOpen(true);
  }, [buildShareUrl]);

  const handleSpeakOverview = useCallback(() => {
    if (!chart) return;
    const text =
      activeViewMode === "plain" && plainReading
        ? plainReading.fullTtsText
        : chart.overviewTtsText;
    tts.speakText(text, { title: `Lá số Tử Vi ${chart.meta.name}` });
  }, [chart, activeViewMode, plainReading, tts]);

  const handlePrint = useCallback(() => {
    if (typeof window !== "undefined") {
      window.print();
    }
  }, []);

  const summaryText = chart
    ? `${chart.meta.name} • ${chart.meta.yinYangGender} • DL ${chart.meta.solar.formatted} (ÂL ${chart.meta.lunar.formatted}) • ${chart.meta.hour.name} • Hạn ${chart.meta.viewYear}`
    : "Đương số • Dương Nam • 13/01/1987 • Giờ Dậu";

  const shareUrl = useMemo(() => buildShareUrl(), [buildShareUrl]);
  const mainStarsLabel = useMemo(() => {
    const list = chart?.palaces?.[chart.meta.menhPos]?.chinhTinh || [];
    return list.length ? list.map((s) => s.name).join(" – ") : "Vô Chính Diệu";
  }, [chart]);

  const shareBadge = chart
    ? `Tử Vi Nam Phái • ${chart.meta.yinYangGender} • Hạn ${chart.meta.viewYear}`
    : "Tử Vi Nam Phái (110 Sao)";
  const shareTitle = chart
    ? `Lá số Tử Vi ${chart.meta.name} — Tuổi ${chart.meta.yearCanChi}`
    : "Lập Lá Số Tử Vi Nam Phái";
  const shareText = chart
    ? `${chart.meta.napAm} • ${chart.meta.cuc.name} • Chủ Mệnh: ${mainStarsLabel}`
    : "An lá số Tử Vi Nam Phái 110 sao và luận giải 6 trụ cột cuộc đời tại Lịch Phong Thủy.";

  const aiContextInput = useMemo(() => {
    if (!chart) return {};
    const m = chart.meta;
    return {
      chartType: "tuvi_nam_phai",
      subjectName: m.name,
      gender: formState.gender,
      birthDate: `${m.solar.year}-${pad2(m.solar.month)}-${pad2(m.solar.day)}`,
      lunarDate: m.lunar.formatted,
      birthHour: m.hour.name,
      yearCanChi: m.yearCanChi,
      napAm: m.napAm,
      cuc: m.cuc.name,
      menhCucRelation: m.menhCucRelation.label,
      mainStarsAtMenh: mainStarsLabel,
      thanCuPalace: m.thanCuPalace,
      viewYear: m.viewYear,
      tuoiMu: m.tuoiMu,
      tuHoa: chart.tuHoa.map((t) => `${t.hoaName}: ${t.starName} (${t.palaceName})`),
      patterns: chart.patterns.map((p) => p.name),
      activeDaiVan: chart.palaces[m.activeDaiVanChi]?.name,
      activeTieuVan: chart.palaces[m.activeTieuVanChi]?.name,
    };
  }, [chart, formState.gender, mainStarsLabel]);

  const aiPageSummary = useMemo(() => {
    if (!chart) return "";
    const m = chart.meta;
    const lines = [
      `Lá số Tử Vi Nam Phái: ${m.name} (${m.yinYangGender}), DL ${m.solar.formatted} (ÂL ${m.lunar.formatted}), giờ ${m.hour.name}.`,
      `Tuổi ${m.yearCanChi} (${m.napAm}), ${m.cuc.name} (${m.menhCucRelation.label}).`,
      `Cung Mệnh: ${mainStarsLabel}; Thân cư ${m.thanCuPalace}.`,
      `Hạn năm ${m.viewYear} (${m.tuoiMu} tuổi mụ): Đại Vận tại ${chart.palaces[m.activeDaiVanChi]?.name || "—"}, Tiểu Vận tại ${chart.palaces[m.activeTieuVanChi]?.name || "—"}.`,
    ];
    if (chart.tuHoa?.length) {
      lines.push(
        `Tứ Hóa: ${chart.tuHoa.map((t) => `${t.hoaName} ${t.starName} (${t.palaceName})`).join(", ")}.`
      );
    }
    if (chart.patterns?.length) {
      lines.push(
        `Cách cục nổi bật: ${chart.patterns.slice(0, 6).map((p) => p.name).join(", ")}.`
      );
    }
    return lines.join("\n").slice(0, 1850);
  }, [chart, mainStarsLabel]);

  const handleRequestSave = useCallback(() => {
    if (!isAuthenticated) {
      const returnUrl = `${location.pathname}${location.search}`;
      navigate(`/dang-nhap?from=${encodeURIComponent(returnUrl)}`);
      return;
    }
    setSavedNotice("");
    setIsSaveOpen(true);
  }, [isAuthenticated, location.pathname, location.search, navigate]);

  const savePayload = useMemo(() => {
    const m = chart?.meta;
    const summaryPreview = m
      ? {
          menh: `Mệnh tại ${TuViEngine.DIA_CHI[m.menhPos] || ""}`,
          than: `Thân cư ${m.thanCuPalace || ""}`,
          cuc: m.cuc?.name || "",
          mainStars: mainStarsLabel,
          napAm: m.napAm || "",
        }
      : undefined;

    return {
      year: formState.year,
      month: formState.month,
      day: clampedDay,
      hourChiIdx: formState.hourChiIdx,
      gender: formState.gender,
      calendarType: formState.calendarMode,
      isLeap: formState.calendarMode === "lunar" ? Boolean(formState.isLeap) : false,
      viewYear: formState.viewYear,
      ...(formState.nameInput.trim() ? { fullName: formState.nameInput.trim() } : {}),
      ...(summaryPreview ? { summaryPreview } : {}),
    };
  }, [chart, formState, clampedDay, mainStarsLabel]);

  const defaultSaveTitle = useMemo(() => {
    if (!chart?.meta) return "";
    const m = chart.meta;
    const namePart = formState.nameInput.trim() ? ` ${formState.nameInput.trim()}` : "";
    return `Lá số Tử Vi${namePart} (${m.yearCanChi} • ${m.yinYangGender}) — Hạn ${m.viewYear}`;
  }, [chart, formState.nameInput]);

  return (
    <div className="tuvi-page" id="tuvi-page-root">
      <div className="container">
        {readingIdParam && hydratedReading?.feature === "tuvi" ? (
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

        {/* 1. BENTO CONTROL BAR + FORM AN LÁ SỐ */}
        <TuViToolbar
          formState={formState}
          maxDays={maxDays}
          summaryText={summaryText}
          formExpanded={formExpanded}
          onToggleForm={() => setFormExpanded((prev) => !prev)}
          onNameChange={(val) => {
            setFormState((prev) => ({ ...prev, nameInput: val }));
            setActiveSubjectKey("");
          }}
          onGenderChange={(gender) => {
            setFormState((prev) => ({ ...prev, gender: gender === "female" ? "female" : "male" }));
            setSelectedChiIdx(null);
            setActiveSubjectKey("");
          }}
          onCalendarModeChange={(mode) => {
            const nextMode = mode === "lunar" ? "lunar" : "solar";
            setFormState((prev) => ({
              ...prev,
              calendarMode: nextMode,
              isLeap: nextMode === "solar" ? false : prev.isLeap,
            }));
            setSelectedChiIdx(null);
            setActiveSubjectKey("");
          }}
          onDayChange={(day) => {
            setFormState((prev) => ({ ...prev, day }));
            setSelectedChiIdx(null);
            setActiveSubjectKey("");
          }}
          onMonthChange={(month) => {
            setFormState((prev) => ({ ...prev, month }));
            setSelectedChiIdx(null);
            setActiveSubjectKey("");
          }}
          onYearChange={(year) => {
            setFormState((prev) => ({ ...prev, year }));
            setSelectedChiIdx(null);
            setActiveSubjectKey("");
          }}
          onLeapChange={(isLeap) => {
            setFormState((prev) => ({ ...prev, isLeap }));
            setSelectedChiIdx(null);
          }}
          onHourChange={(hourChiIdx) => {
            setFormState((prev) => ({ ...prev, hourChiIdx }));
            setSelectedChiIdx(null);
            setActiveSubjectKey("");
          }}
          onViewYearChange={(viewYear) => {
            setFormState((prev) => ({ ...prev, viewYear }));
          }}
          onApplyToday={handleApplyToday}
          onSubmitForm={handleSubmitForm}
          onOpenGuide={() => setModalState({ type: "guide" })}
          onOpenSave={handleRequestSave}
          onOpenDrawer={() => setIsDrawerOpen(true)}
          onOpenShare={handleOpenShare}
          onOpenAi={() => setAiOpen(true)}
          onPrint={handlePrint}
          onSpeak={handleSpeakOverview}
          isAuthenticated={isAuthenticated}
          profileSubjects={profileSubjects}
          accountSavedCharts={accountSavedCharts}
          localSavedCharts={localSavedCharts}
          sampleCharts={sampleCharts}
          activeChartSignature={activeChartSignature}
          activeSubjectKey={activeSubjectKey}
          isCurrentPinnedLocally={isCurrentPinnedLocally}
          onSelectProfileSubject={applyProfileSubject}
          onSelectQuickChart={handleSelectQuickChart}
          onPinCurrentLocal={handlePinCurrentLocal}
          onRemoveLocalChart={handleRemoveLocalChart}
        />

        {/* 2. THANH CHUYỂN 2 CHẾ ĐỘ (CÓ GLIDER TRƯỢT MƯỢT) */}
        <div className="tuvi-mode-bar" role="region" aria-label="Chọn góc nhìn lá số">
          <div
            ref={modeTabsRef}
            className="tuvi-mode-bar__tabs"
            id="tuvi-mode-tabs"
            role="tablist"
            aria-label="Chế độ xem Tử Vi"
          >
            <span
              ref={modeGliderRef}
              className="tuvi-glider"
              role="presentation"
              aria-hidden="true"
            />
            <button
              type="button"
              className={`tuvi-mode-bar__tab${activeViewMode === "plain" ? " is-active" : ""}`}
              id="tuvi-tab-plain"
              role="tab"
              aria-selected={activeViewMode === "plain"}
              aria-controls="tuvi-view-plain"
              onClick={() => setActiveViewMode("plain")}
            >
              Tổng Quan Dễ Hiểu
            </button>
            <button
              type="button"
              className={`tuvi-mode-bar__tab${activeViewMode === "board" ? " is-active" : ""}`}
              id="tuvi-tab-board"
              role="tab"
              aria-selected={activeViewMode === "board"}
              aria-controls="tuvi-view-board"
              onClick={() => setActiveViewMode("board")}
            >
              Bàn Lá Số 12 Cung (110 Sao)
            </button>
          </div>

          <div className="tuvi-mode-bar__hint">
            <span>
              Xem thẻ Chính Tinh &amp; 6 mảng trọng tâm hoặc mở Bàn 12 Cung để soi chi tiết từng
              sao.
            </span>
          </div>
        </div>

        {/* CHẾ ĐỘ 1: TỔNG QUAN DỄ HIỂU + THẺ SVG + 6 TRỤ CỘT + 5 CHƯƠNG */}
        <div
          className="tuvi-view-pane"
          id="tuvi-view-plain"
          role="tabpanel"
          aria-labelledby="tuvi-tab-plain"
          hidden={activeViewMode !== "plain"}
        >
          <TuViReaderSection
            chart={chart}
            plainReading={plainReading}
            onOpenDeepPalace={(chiIdx) => setModalState({ type: "palace", chiIdx })}
            onInspectBoardPalace={(chiIdx) => {
              setSelectedChiIdx(chiIdx);
              setActiveViewMode("board");
              if (typeof window !== "undefined") {
                window.requestAnimationFrame(() => {
                  document
                    .getElementById("tuvi-board-grid")
                    ?.scrollIntoView?.({ behavior: "smooth", block: "start" });
                });
              }
            }}
            onSwitchToBoard={() => setActiveViewMode("board")}
            onOpenShare={handleOpenShare}
            onOpenAi={() => setAiOpen(true)}
            onSpeakPlain={() => {
              if (plainReading && chart) {
                tts.speakText(plainReading.fullTtsText, {
                  title: `Luận giải Tử Vi ${chart.meta.name}`,
                });
              }
            }}
          />
        </div>

        {/* CHẾ ĐỘ 2: BÀN LÁ SỐ 12 CUNG + THIÊN BÀN + DASHBOARD CHUYÊN SÂU */}
        <div
          className="tuvi-view-pane"
          id="tuvi-view-board"
          role="tabpanel"
          aria-labelledby="tuvi-tab-board"
          hidden={activeViewMode !== "board"}
        >
          <TuViChartBoard
            chart={chart}
            selectedChiIdx={effectiveSelectedChiIdx}
            onSelectPalace={(chiIdx) => setSelectedChiIdx(chiIdx)}
            onOpenStarModal={(starId, chiIdx) => setModalState({ type: "star", starId, chiIdx })}
            onOpenDeepPalace={(chiIdx) => setModalState({ type: "palace", chiIdx })}
            isVisible={activeViewMode === "board"}
          />
        </div>
      </div>

      {/* MODAL GIẢI NGHĨA SAO / HƯỚNG DẪN / PHÂN TÍCH CHUYÊN SÂU CUNG (BentoModal) */}
      <TuViPalaceModal
        modalState={modalState}
        chart={chart}
        onClose={() => setModalState(null)}
        onSpeak={(text, title) => tts.speakText(text, { title })}
        onGoPlain={() => {
          setActiveViewMode("plain");
          if (typeof document !== "undefined") {
            document
              .getElementById("tuvi-view-plain")
              ?.scrollIntoView?.({ behavior: "smooth", block: "start" });
          }
        }}
      />

      {/* MODAL CHIA SẺ ĐA KÊNH */}
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shareUrl}
        badge={shareBadge}
        title={shareTitle}
        shareText={shareText}
        description="Sao chép liên kết lá số Tử Vi hoặc chia sẻ nhanh tới bạn bè và người thân."
      />

      {/* DRAWER HỎI AI LUẬN SÂU THEO DỮ LIỆU DETERMINISTIC */}
      <AiConsultDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        feature="bazi"
        subTopic="tuvi"
        contextTitle={shareTitle}
        contextSummary={shareText}
        pageSummary={aiPageSummary}
        contextInput={aiContextInput}
      />

      {/* THANH ĐỌC GIỌNG NÓI TIẾNG VIỆT (TTS) */}
      <TtsReaderDock
        visible={tts.visible}
        status={tts.status}
        rate={tts.rate}
        title={tts.activeTitle}
        unsupportedNotice={tts.unsupportedNotice}
        onTogglePlayPause={tts.togglePlayPause}
        onCycleRate={tts.cycleRate}
        onStop={tts.stop}
        onDismiss={tts.dismiss}
      />

      {/* MODAL LƯU LÁ SỐ & DRAWER LỊCH SỬ TỬ VI ĐÃ LƯU */}
      <SaveReadingModal
        open={isSaveOpen}
        onClose={() => setIsSaveOpen(false)}
        feature="tuvi"
        defaultTitle={defaultSaveTitle}
        inputPayload={savePayload}
        onSaved={(reading, msg) => {
          setSavedNotice(msg || `Đã lưu "${reading?.title || "lá số Tử Vi"}" vào Hồ sơ.`);
        }}
      />

      <SavedReadingsDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        feature="tuvi"
        activeReadingId={readingIdParam}
        onSelectReading={(item) => {
          setSearchParams({ readingId: item.id });
        }}
      />
    </div>
  );
}

export default TuViView;
