"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAppSearchParams as useSearchParams } from "@/lib/navigation.jsx";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  ShareModal,
  SlidingPills,
  buildDayPickerOptions,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import AiConsultDrawer from "@/features/ai/components/AiConsultDrawer.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useListFamilyMembersQuery } from "@/store/api/familyMemberApi.js";
import {
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";
import DungSuDetailModal from "../components/DungSuDetailModal.jsx";
import TrungTangPanel from "../components/TrungTangPanel.jsx";
import {
  BRANCHES,
  HOUR_RANGES,
  PURPOSES,
  calculateTrungTang,
  parseHostBirth,
  scanDateRange,
} from "../utils/dungsu-engine.js";

const ELEMENT_CLASS_MAP = {
  metal: "is-kim",
  wood: "is-moc",
  water: "is-thuy",
  fire: "is-hoa",
  earth: "is-tho",
};

const PURPOSE_ICON_MAP = {
  khaitruong: "p-store",
  cuoihoi: "p-rings",
  dongtho: "p-build",
  nhaptrach: "p-home",
  xuathanh: "p-compass",
  muaxe: "p-car",
  kyket: "p-contract",
  antang: "p-lotus",
};

const MODE_OPTIONS = [
  { value: "picker", label: "Lọc Ngày Tốt" },
  { value: "trungtang", label: "Tính Trùng Tang" },
];

const SORT_OPTIONS = [
  { value: "date", label: "Theo ngày" },
  { value: "score", label: "Điểm cao nhất" },
];

const RANGE_OPTIONS = [
  { value: 30, label: "30 ngày tới", subLabel: "1 tháng" },
  { value: 45, label: "45 ngày tới", subLabel: "Khuyên dùng" },
  { value: 60, label: "60 ngày tới", subLabel: "2 tháng" },
  { value: 90, label: "90 ngày tới", subLabel: "1 quý" },
];

const MONTH_OPTIONS = buildMonthPickerOptions();

const YEAR_OPTIONS = buildYearPickerOptions({ minYear: 1920, maxYear: 2100 });

function pad2(n) {
  return String(n).padStart(2, "0");
}

function getDaysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function parseStrictStartIso(raw) {
  const match = String(raw || "")
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1920 || year > 2100 || month < 1 || month > 12) return null;
  const maxDay = getDaysInMonth(year, month);
  if (day < 1 || day > maxDay) return null;
  return { year, month, day };
}

function formatBirthInputFromIso(rawBirth) {
  const str = String(rawBirth || "").trim();
  if (!str) return "";
  const ymd = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (ymd) {
    return `${ymd[3]}/${ymd[2]}/${ymd[1]}`;
  }
  return str;
}

export function DungSuView() {
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();

  const { data: familyData } = useListFamilyMembersQuery(
    { page: 1, limit: 30, sort: "createdAt_desc" },
    { skip: !isAuthenticated }
  );

  // Neo ngày/tháng/năm mặc định từ SSR để đảm bảo 0 lỗi React Hydration #418
  const ssrNow = useMemo(() => readSsrAnchoredVietnamParts(), []);

  const queryDateParam = searchParams.get("date");
  const queryPurposeParam = searchParams.get("purpose");
  const queryDaysParam = searchParams.get("days");
  const queryHostParam = searchParams.get("host");
  const queryModeParam = searchParams.get("mode");

  const initialDateParts = useMemo(() => {
    const parsed = parseStrictStartIso(queryDateParam);
    if (parsed) return parsed;
    return { year: ssrNow.year, month: ssrNow.month, day: ssrNow.day };
  }, [queryDateParam, ssrNow.year, ssrNow.month, ssrNow.day]);

  const initialPurpose = useMemo(() => {
    if (queryPurposeParam && PURPOSES[queryPurposeParam]) {
      return queryPurposeParam;
    }
    return "khaitruong";
  }, [queryPurposeParam]);

  const initialRangeDays = useMemo(() => {
    const num = Number(queryDaysParam);
    if ([30, 45, 60, 90].includes(num)) return num;
    return 45;
  }, [queryDaysParam]);

  const [activeMode, setActiveMode] = useState(
    queryModeParam === "trungtang" ? "trungtang" : "picker"
  );
  const [activePurpose, setActivePurpose] = useState(initialPurpose);
  const [startYear, setStartYear] = useState(initialDateParts.year);
  const [startMonth, setStartMonth] = useState(initialDateParts.month);
  const [startDay, setStartDay] = useState(initialDateParts.day);
  const [rangeDays, setRangeDays] = useState(initialRangeDays);
  const [hostInput, setHostInput] = useState(() => (queryHostParam || "").trim());
  const [hideBadDays, setHideBadDays] = useState(true);
  const [sortMode, setSortMode] = useState("date");

  // State chế độ 2: Tính Trùng Tang
  const [ttGender, setTtGender] = useState("male");
  const [ttAge, setTtAge] = useState("75");
  const [ttMonth, setTtMonth] = useState("11");
  const [ttDay, setTtDay] = useState("15");
  const [ttHourIdx, setTtHourIdx] = useState(0);

  // Modals & Drawers
  const [selectedDay, setSelectedDay] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const hasUserEditedHostRef = useRef(Boolean(queryHostParam));
  const resultsHeadingRef = useRef(null);

  // Đồng bộ ngày Việt Nam thực tế sau mount (nếu URL không ghim ?date=) + hỗ trợ #trungtang & Bộ Đổi Ngày
  useEffect(() => {
    if (!queryDateParam) {
      const live = getVietnamDateParts();
      setStartYear(live.year);
      setStartMonth(live.month);
      setStartDay(live.day);
    }

    if (typeof window !== "undefined" && window.location.hash === "#trungtang") {
      setActiveMode("trungtang");
    }

    const handleJumpDate = (e) => {
      if (!e.detail?.year) return;
      setStartYear(Number(e.detail.year));
      setStartMonth(Number(e.detail.month));
      setStartDay(Number(e.detail.day));
    };

    window.addEventListener("converter-jump-to-date", handleJumpDate);
    return () => window.removeEventListener("converter-jump-to-date", handleJumpDate);
  }, [queryDateParam]);

  // Danh sách nạp nhanh Hồ sơ bản mệnh & Người thân cho thành viên đã đăng nhập
  const profileHosts = useMemo(() => {
    if (!isAuthenticated) return [];
    const list = [];
    if (user?.birthDate) {
      const formatted = formatBirthInputFromIso(user.birthDate);
      const parsed = parseHostBirth(formatted);
      if (parsed) {
        list.push({
          id: "self",
          label: user.fullName || "Bản thân",
          sub: `${parsed.meta.canChi} (${parsed.lunarYear})`,
          value: formatted,
        });
      }
    }
    const familyItems = familyData?.items || [];
    for (const fm of familyItems) {
      if (!fm?.birthDate) continue;
      const formatted = formatBirthInputFromIso(fm.birthDate);
      const parsed = parseHostBirth(formatted);
      if (!parsed) continue;
      list.push({
        id: `fam-${fm.id}`,
        label: fm.fullName || "Người thân",
        sub: `${fm.relation || "Gia đình"} • ${parsed.lunarYear}`,
        value: formatted,
      });
    }
    return list;
  }, [isAuthenticated, user, familyData]);

  // Tự động nạp tuổi Bản thân từ Hồ sơ khi đã đăng nhập (nếu URL không truyền ?host= và người dùng chưa nhập tay)
  useEffect(() => {
    if (hasUserEditedHostRef.current) return;
    if (profileHosts.length > 0 && !hostInput) {
      setHostInput(profileHosts[0].value);
    }
  }, [profileHosts, hostInput]);

  const dayOptions = useMemo(
    () => buildDayPickerOptions(getDaysInMonth(startYear, startMonth)),
    [startYear, startMonth]
  );

  const safeStartDay = Math.min(startDay, dayOptions.length);

  const startDateObj = useMemo(
    () => new Date(startYear, startMonth - 1, safeStartDay),
    [startYear, startMonth, safeStartDay]
  );

  const parsedHost = useMemo(() => {
    const trimmed = hostInput.trim();
    if (!trimmed) return null;
    return parseHostBirth(trimmed);
  }, [hostInput]);

  const hostMeta = parsedHost?.meta || null;

  const hostHint = useMemo(() => {
    const trimmed = hostInput.trim();
    if (!trimmed) {
      return {
        tone: "",
        text: "Gợi ý: Nhập năm sinh Âm hoặc ngày Dương của gia chủ để tự lọc giờ & ngày xung tuổi.",
      };
    }
    if (parsedHost) {
      return {
        tone: "is-valid",
        text: `Nhận diện: ${parsedHost.note}`,
      };
    }
    return {
      tone: "is-error",
      text: "Nhập năm Âm 4 chữ số (VD: 1986) hoặc ngày Dương dd/mm/yyyy.",
    };
  }, [hostInput, parsedHost]);

  const purposeObj = PURPOSES[activePurpose] || PURPOSES.khaitruong;

  // Quét toàn bộ khoảng ngày
  const rawScanList = useMemo(
    () =>
      scanDateRange({
        startDate: startDateObj,
        daysCount: rangeDays,
        purposeId: activePurpose,
        hostMeta,
      }),
    [startDateObj, rangeDays, activePurpose, hostMeta]
  );

  const stats = useMemo(() => {
    let great = 0;
    let good = 0;
    for (const r of rawScanList) {
      if (r.grade === "great") great += 1;
      else if (r.grade === "good") good += 1;
    }
    return { great, good };
  }, [rawScanList]);

  const visibleResults = useMemo(() => {
    const base = hideBadDays
      ? rawScanList.filter((r) => r.grade === "great" || r.grade === "good")
      : [...rawScanList];

    if (sortMode === "score") {
      return [...base].sort((a, b) => b.score - a.score || a.date - b.date);
    }
    return [...base].sort((a, b) => a.date - b.date);
  }, [rawScanList, hideBadDays, sortMode]);

  const trungTangPreview = useMemo(
    () =>
      calculateTrungTang({
        gender: ttGender,
        tuoiMu: Number(ttAge) || 75,
        deathMonth: Number(ttMonth) || 1,
        deathDay: Number(ttDay) || 1,
        deathHourIdx: Number(ttHourIdx) || 0,
      }),
    [ttGender, ttAge, ttMonth, ttDay, ttHourIdx]
  );

  const handleHostInputChange = useCallback((value) => {
    hasUserEditedHostRef.current = true;
    setHostInput(value);
  }, []);

  const handlePickProfileHost = useCallback((value) => {
    hasUserEditedHostRef.current = true;
    setHostInput(value);
  }, []);

  const handleJumpToAnTang = useCallback(() => {
    setActivePurpose("antang");
    setActiveMode("picker");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  const handleScanScroll = useCallback(() => {
    resultsHeadingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const startIsoStr = `${startYear}-${pad2(startMonth)}-${pad2(safeStartDay)}`;

  const shareUrl = useMemo(() => {
    const params = new URLSearchParams();
    if (activeMode === "trungtang") {
      params.set("mode", "trungtang");
    } else {
      params.set("purpose", activePurpose);
      params.set("date", startIsoStr);
      params.set("days", String(rangeDays));
      if (hostInput.trim()) params.set("host", hostInput.trim());
    }
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://lichphongthuy.vn";
    return `${origin}/dung-su?${params.toString()}`;
  }, [activeMode, activePurpose, startIsoStr, rangeDays, hostInput]);

  const shareTitle =
    activeMode === "trungtang"
      ? `Tính Trùng Tang — ${trungTangPreview.verdictTitle}`
      : `Lịch Dụng Sự: Ngày Tốt ${purposeObj.name}`;

  const shareText =
    activeMode === "trungtang"
      ? `${trungTangPreview.verdictTitle}. ${trungTangPreview.verdictDesc}`
      : `Quét ${rangeDays} ngày từ ${pad2(safeStartDay)}/${pad2(startMonth)}/${startYear} cho việc ${purposeObj.name}${hostMeta ? ` (tuổi ${hostMeta.canChi} ${hostMeta.year})` : ""}: có ${stats.great} ngày Đại Cát và ${stats.good} ngày Cát lành.`;

  const aiContextInput = useMemo(() => {
    if (activeMode === "trungtang") {
      return {
        analysisType: "tinh_trung_tang",
        gender: ttGender === "female" ? "Nữ" : "Nam",
        tuoiMu: Number(ttAge) || 75,
        deathMonth: Number(ttMonth) || 1,
        deathDay: Number(ttDay) || 1,
        deathHour: `${BRANCHES[ttHourIdx]} (${HOUR_RANGES[ttHourIdx]})`,
        verdictTitle: trungTangPreview.verdictTitle,
        steps: trungTangPreview.steps.map((s) => ({
          step: s.stepLabel,
          branch: s.branch,
          palace: s.palaceLabel,
        })),
      };
    }

    return {
      analysisType: "lich_dung_su_chon_ngay_tot",
      purpose: purposeObj.name,
      purposeGroup: purposeObj.group,
      startDate: startIsoStr,
      daysScanned: rangeDays,
      host: hostMeta
        ? `${hostMeta.canChi} (${hostMeta.year}, mệnh ${hostMeta.napAm})`
        : "Xem chung (chưa lọc tuổi)",
      counts: stats,
      topDays: visibleResults.slice(0, 8).map((r) => ({
        solarDate: r.solarStr,
        lunarDate: r.lunarStr,
        dayCanChi: r.dayCanChi,
        dayNapAm: r.dayNapAm,
        truc: r.trucName,
        isHoangDao: r.isHoangDao,
        score: r.score,
        grade: r.gradeLabel,
        hostMatch: r.hostMatchLabel,
        goodHours: r.goodHours.slice(0, 4).map((h) => h.label),
      })),
    };
  }, [
    activeMode,
    ttGender,
    ttAge,
    ttMonth,
    ttDay,
    ttHourIdx,
    trungTangPreview,
    purposeObj,
    startIsoStr,
    rangeDays,
    hostMeta,
    stats,
    visibleResults,
  ]);

  const aiPageSummary = useMemo(() => {
    if (activeMode === "trungtang") {
      const stepsStr = trungTangPreview.steps
        .map((s) => `${s.stepLabel}: ${s.branch} (${s.palaceLabel})`)
        .join("; ");
      return [
        `Chế độ: Tính Trùng Tang Hiếu Sự (${ttGender === "female" ? "Nữ" : "Nam"}, ${Number(ttAge) || 75} tuổi mụ, mất tháng ${Number(ttMonth) || 1} ngày ${Number(ttDay) || 1} ÂL, giờ ${BRANCHES[ttHourIdx]} ${HOUR_RANGES[ttHourIdx]}).`,
        `Kết luận: ${trungTangPreview.verdictTitle}. ${trungTangPreview.verdictDesc}`,
        stepsStr ? `Bấm cung: ${stepsStr}.` : "",
      ]
        .filter(Boolean)
        .join("\n")
        .slice(0, 1850);
    }

    const hostStr = hostMeta
      ? `${hostMeta.canChi} (${hostMeta.year}, mệnh ${hostMeta.napAm})`
      : "Xem chung (chưa lọc tuổi)";
    const topDaysStr = visibleResults
      .slice(0, 5)
      .map(
        (r) =>
          `${r.solarStr} (ÂL ${r.lunarStr}, ${r.dayCanChi}, Trực ${r.trucName}, ${r.isHoangDao ? "Hoàng Đạo" : "Hắc Đạo"}, ${r.score}đ - ${r.gradeLabel}, ${r.hostMatchLabel}, giờ đẹp: ${r.goodHours
            .slice(0, 3)
            .map((h) => h.label)
            .join("/")})`
      )
      .join("; ");
    return [
      `Chế độ: Lịch Dụng Sự — Mục đích ${purposeObj.name} (${purposeObj.group}), quét ${rangeDays} ngày từ ${startIsoStr}.`,
      `Gia chủ: ${hostStr} — Có ${stats.great} ngày Đại Cát, ${stats.good} ngày Cát.`,
      topDaysStr ? `Top ngày tốt: ${topDaysStr}.` : "",
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1850);
  }, [
    activeMode,
    ttGender,
    ttAge,
    ttMonth,
    ttDay,
    ttHourIdx,
    trungTangPreview,
    purposeObj,
    startIsoStr,
    rangeDays,
    hostMeta,
    stats,
    visibleResults,
  ]);

  const hostSuffix = hostMeta
    ? ` • Đã lọc xung tuổi ${hostMeta.canChi} (${hostMeta.year})`
    : "";

  return (
    <div className="ds-page" id="ds-page-root">
      <div className="container">
        {/* ==================== 1. BENTO HERO & CHUYỂN CHẾ ĐỘ (LỌC NGÀY TỐT / TRÙNG TANG) ==================== */}
        <section className="ds-hero" aria-label="Điều khiển Lịch Dụng Sự">
          <div className="ds-hero__bar">
            <div className="ds-hero__brand">
              <span className="ds-hero__badge">
                <img
                  src="/assets/icons/sparkle.svg"
                  alt=""
                  aria-hidden="true"
                  className="ds-hero__badge-ico"
                />
                <span>Trạch Nhật • 12 Trực • Hoàng Đạo</span>
              </span>
              <h1 className="ds-hero__title">
                Lịch Dụng Sự &amp; <span>Xem Ngày Tốt Hợp Tuổi</span>
              </h1>
              <p className="ds-hero__sub">
                Quét nhanh khoảng thời gian sắp tới theo từng việc cụ thể, tự động loại trừ Tam
                Nương – Nguyệt Kỵ – Sát Chủ – Thọ Tử và đối chiếu trực tiếp với tuổi gia chủ.
              </p>
            </div>

            <div className="ds-hero__right">
              <SlidingPills
                idPrefix="ds-mode-tabs"
                value={activeMode}
                onChange={setActiveMode}
                options={MODE_OPTIONS}
                ariaLabel="Chọn chức năng Trạch Nhật"
                className="ds-mode-tabs"
              />

              <div className="ds-hero__tools">
                <button
                  type="button"
                  className="ds-btn ds-btn--ghost ds-btn--sm"
                  onClick={() => setShareOpen(true)}
                >
                  Chia sẻ
                </button>
                <button
                  type="button"
                  className="ds-btn ds-btn--primary ds-btn--sm"
                  onClick={() => setAiOpen(true)}
                >
                  Hỏi AI Luận Sâu
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* ==================== CHẾ ĐỘ 1: LỌC NGÀY TỐT THEO VIỆC ==================== */}
        {activeMode === "picker" ? (
          <div id="ds-mode-picker">
            {/* Bộ lọc Bento */}
            <section className="ds-card ds-filter-card" aria-label="Bộ lọc tìm ngày tốt">
              {/* 1. Chọn 8 mục đích dụng sự dạng chip Bento */}
              <div className="ds-field">
                <span className="ds-field__label">1. Chọn mục đích công việc</span>
                <div
                  className="ds-purpose-grid"
                  id="ds-purpose-grid"
                  role="group"
                  aria-label="Danh sách 8 mục đích dụng sự"
                >
                  {Object.values(PURPOSES).map((p) => {
                    const isAct = p.id === activePurpose;
                    const icoName = PURPOSE_ICON_MAP[p.id] || "sparkle";
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className={`ds-purpose-btn${isAct ? " is-active" : ""}`}
                        data-ds-purpose={p.id}
                        aria-pressed={isAct}
                        onClick={() => setActivePurpose(p.id)}
                      >
                        <span className="ds-purpose-btn__ico-box" aria-hidden="true">
                          <i className={`ds-sym ds-sym--${icoName}`} aria-hidden="true" />
                        </span>
                        <span className="ds-purpose-btn__text">
                          <small>{p.group}</small>
                          <strong>{p.name}</strong>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nạp nhanh năm sinh gia chủ từ Hồ sơ (chỉ hiện với thành viên đã đăng nhập có dữ liệu) */}
              {isAuthenticated && profileHosts.length > 0 ? (
                <div className="ds-profile-bar" aria-label="Nạp nhanh tuổi gia chủ từ Hồ sơ">
                  <span className="ds-profile-bar__label">Nạp nhanh từ Hồ sơ:</span>
                  {profileHosts.map((ph) => {
                    const isMatch = hostInput.trim() === ph.value;
                    return (
                      <button
                        key={ph.id}
                        type="button"
                        className={`ds-profile-bar__chip${isMatch ? " is-active" : ""}`}
                        onClick={() => handlePickProfileHost(ph.value)}
                      >
                        <span>{ph.label}</span>
                        <small>{ph.sub}</small>
                      </button>
                    );
                  })}
                  {hostInput.trim() ? (
                    <button
                      type="button"
                      className="ds-profile-bar__chip"
                      onClick={() => handlePickProfileHost("")}
                    >
                      <span>Xem chung (bỏ lọc tuổi)</span>
                    </button>
                  ) : null}
                </div>
              ) : null}

              {/* Hàng thông số: Ngày bắt đầu + Khoảng quét + Tuổi gia chủ */}
              <div className="ds-filter-row">
                <div className="ds-field">
                  <span className="ds-field__label">2. Quét từ ngày</span>
                  <div className="ds-start-picker-grid" id="ds-start-date-ctrl">
                    <BentoPicker
                      id="ds-start-day"
                      value={safeStartDay}
                      onChange={(val) => setStartDay(Number(val))}
                      options={dayOptions}
                      variant="days"
                      size="sm"
                      headerTitle="Chọn Ngày Bắt Đầu"
                      ariaLabel="Chọn ngày bắt đầu quét"
                    />
                    <BentoPicker
                      id="ds-start-month"
                      value={startMonth}
                      onChange={(val) => setStartMonth(Number(val))}
                      options={MONTH_OPTIONS}
                      variant="months"
                      size="sm"
                      headerTitle="Chọn Tháng Bắt Đầu"
                      ariaLabel="Chọn tháng bắt đầu quét"
                    />
                    <BentoPicker
                      id="ds-start-year"
                      value={startYear}
                      onChange={(val) => setStartYear(Number(val))}
                      options={YEAR_OPTIONS}
                      variant="years"
                      size="sm"
                      align="right"
                      searchable
                      searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                      renderSummary={() => formatYearCanChiSummary(startYear)}
                      headerTitle="Chọn Năm Bắt Đầu"
                      ariaLabel="Chọn năm bắt đầu quét"
                    />
                  </div>
                </div>

                <div className="ds-field">
                  <span className="ds-field__label">3. Khoảng thời gian</span>
                  <div id="ds-range-ctrl">
                    <BentoPicker
                      id="ds-range-bento"
                      value={rangeDays}
                      onChange={(val) => setRangeDays(Number(val) || 45)}
                      options={RANGE_OPTIONS}
                      variant="hours"
                      headerTitle="Chọn Khoảng Thời Gian Quét"
                      ariaLabel="Chọn khoảng thời gian quét ngày tốt"
                      className="ds-range-picker"
                    />
                  </div>
                </div>

                <div className="ds-field">
                  <label htmlFor="ds-host-input" className="ds-field__label">
                    4. Tuổi gia chủ (lọc xung tuổi)
                  </label>
                  <input
                    type="text"
                    id="ds-host-input"
                    className="ds-input"
                    placeholder="VD: 1986 hoặc 13/01/1987 (bỏ trống nếu xem chung)"
                    autoComplete="off"
                    value={hostInput}
                    onChange={(e) => handleHostInputChange(e.target.value)}
                  />
                </div>
              </div>

              <div className="ds-filter-foot">
                <div className="ds-filter-foot__left">
                  <label className="ds-checkbox">
                    <input
                      type="checkbox"
                      id="ds-hide-bad"
                      checked={hideBadDays}
                      onChange={(e) => setHideBadDays(e.target.checked)}
                    />
                    <span>Chỉ hiện ngày Tốt / Đại Cát (ẩn ngày đại kỵ &amp; xung tuổi)</span>
                  </label>
                  <p
                    className={`ds-host-hint${hostHint.tone ? ` ${hostHint.tone}` : ""}`}
                    id="ds-host-hint"
                    aria-live="polite"
                  >
                    {hostHint.text}
                  </p>
                </div>

                <button
                  type="button"
                  className="ds-btn ds-btn--primary"
                  id="ds-scan-btn"
                  onClick={handleScanScroll}
                >
                  <i className="ds-sym ds-sym--search" aria-hidden="true" />
                  <span>Lọc ngày tốt ngay</span>
                </button>
              </div>
            </section>

            {/* Thanh KPI + Sắp xếp + Danh sách ngày đẹp */}
            <section className="ds-results-section" aria-labelledby="ds-results-heading">
              <header className="ds-results-head" ref={resultsHeadingRef}>
                <div>
                  <h2 className="ds-card__title" id="ds-results-heading">
                    Kết Quả Chọn Ngày{" "}
                    <span id="ds-results-purpose-name">{purposeObj.name}</span>
                  </h2>
                  <p className="ds-card__sub" id="ds-results-note">
                    Đã quét {rangeDays} ngày liên tiếp ({purposeObj.note}){hostSuffix}
                  </p>
                </div>

                <div className="ds-results-controls">
                  <div className="ds-kpi-pills" aria-live="polite">
                    <span className="ds-kpi-pill ds-kpi-pill--great">
                      Đại Cát: <strong id="ds-stat-great">{stats.great}</strong>
                    </span>
                    <span className="ds-kpi-pill ds-kpi-pill--good">
                      Cát lành: <strong id="ds-stat-good">{stats.good}</strong>
                    </span>
                  </div>

                  <SlidingPills
                    idPrefix="ds-sort-seg"
                    value={sortMode}
                    onChange={setSortMode}
                    options={SORT_OPTIONS}
                    size="sm"
                    ariaLabel="Sắp xếp danh sách ngày"
                    className="ds-sort-seg"
                  />
                </div>
              </header>

              <div className="ds-cards-grid" id="ds-results-grid" aria-live="polite">
                {!visibleResults.length ? (
                  <div className="ds-empty">
                    Không tìm thấy ngày Cát lành nào trong khoảng {rangeDays} ngày tới theo bộ lọc
                    hiện tại. Hãy tăng <strong>Khoảng thời gian</strong> lên 60–90 ngày hoặc bỏ
                    tick ẩn ngày kỵ để xem thêm.
                  </div>
                ) : (
                  visibleResults.map((r) => {
                    const trucGood = purposeObj.goodTruc.includes(r.trucName);
                    const trucBad = purposeObj.badTruc.includes(r.trucName);
                    const hoursText = r.goodHours.length
                      ? r.goodHours
                          .slice(0, 4)
                          .map((h) => h.label)
                          .join(" • ")
                      : "Nên chọn giờ theo Bát Tự cá nhân";

                    return (
                      <button
                        key={r.isoDate}
                        type="button"
                        className={`ds-day-card ds-day-card--${r.grade}`}
                        onClick={() => setSelectedDay(r)}
                      >
                        <div className="ds-day-card__top">
                          <div className="ds-day-card__date">
                            <strong>
                              {r.weekday}, {r.solarStr}
                            </strong>
                            <small>
                              {r.lunarStr} • Ngày {r.dayCanChi} (
                              <span className={ELEMENT_CLASS_MAP[r.dayElement] || ""}>
                                {r.dayNapAm}
                              </span>
                              )
                            </small>
                          </div>
                          <span className={`ds-score-badge ds-score-badge--${r.grade}`}>
                            {r.score}/100 • {r.gradeLabel}
                          </span>
                        </div>

                        <div className="ds-day-card__meta">
                          <span className={r.isHoangDao ? "is-good" : undefined}>
                            {r.isHoangDao ? "Hoàng Đạo" : "Hắc Đạo"}
                          </span>
                          <span
                            className={trucGood ? "is-good" : trucBad ? "is-bad" : undefined}
                          >
                            Trực {r.trucName}
                          </span>
                          {hostMeta ? (
                            <span
                              className={
                                r.hostConflict
                                  ? "is-bad"
                                  : r.hostMatchLabel.includes("Hợp")
                                    ? "is-good"
                                    : undefined
                              }
                            >
                              {r.hostMatchLabel}
                            </span>
                          ) : null}
                          {r.badFlags.slice(0, 2).map((flag) => (
                            <span key={flag} className="is-bad">
                              {flag}
                            </span>
                          ))}
                        </div>

                        <div className="ds-day-card__hours">
                          <i className="ds-sym ds-sym--clock" aria-hidden="true" />
                          <span>
                            <strong>Giờ đẹp:</strong> {hoursText}
                          </span>
                        </div>

                        <div className="ds-day-card__foot">
                          <span>
                            {r.solarTerm
                              ? `Tiết ${r.solarTerm}`
                              : `Mệnh ngày: Hành ${r.dayElementVn}`}
                          </span>
                          <span>
                            Xem phân tích{" "}
                            <i className="ds-sym ds-sym--arrow-right" aria-hidden="true" />
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        ) : (
          /* ==================== CHẾ ĐỘ 2: TÍNH TRÙNG TANG (HIẾU SỰ) ==================== */
          <div id="ds-mode-trungtang">
            <TrungTangPanel
              gender={ttGender}
              onChangeGender={setTtGender}
              tuoiMu={ttAge}
              onChangeTuoiMu={setTtAge}
              deathMonth={ttMonth}
              onChangeDeathMonth={setTtMonth}
              deathDay={ttDay}
              onChangeDeathDay={setTtDay}
              deathHourIdx={ttHourIdx}
              onChangeDeathHourIdx={setTtHourIdx}
              onJumpToAnTang={handleJumpToAnTang}
            />
          </div>
        )}
      </div>

      {/* MODAL CHI TIẾT 5 LỚP TRẠCH NHẬT CỦA 1 NGÀY (BentoModal) */}
      <DungSuDetailModal
        row={selectedDay}
        hasHost={Boolean(hostMeta)}
        onClose={() => setSelectedDay(null)}
      />

      {/* MODAL CHIA SẺ */}
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shareUrl}
        badge={
          activeMode === "trungtang"
            ? "Tính Trùng Tang • Hiếu Sự"
            : `Lịch Dụng Sự • ${purposeObj.name}`
        }
        title={shareTitle}
        shareText={shareText}
        description="Sao chép liên kết Lịch Dụng Sự để chia sẻ nhanh danh sách ngày tốt hợp tuổi với gia đình."
      />

      {/* DRAWER HỎI AI LUẬN SÂU */}
      <AiConsultDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        feature="bazi"
        subTopic="dungsu"
        contextTitle={shareTitle}
        contextSummary={shareText}
        pageSummary={aiPageSummary}
        contextInput={aiContextInput}
      />
    </div>
  );
}

export default DungSuView;
