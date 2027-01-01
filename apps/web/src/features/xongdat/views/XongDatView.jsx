"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppLink as Link,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  ShareModal,
  SlidingPills,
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
import XongDatDetailModal from "../components/XongDatDetailModal.jsx";
import {
  evaluateGuestForHost,
  getTetOpeningInfo,
  getTopCandidates,
  getYearMeta,
  parseBirthInput,
} from "../utils/xongdat-engine.js";

const ELEM_CLASS = {
  metal: "is-kim",
  wood: "is-moc",
  water: "is-thuy",
  fire: "is-hoa",
  earth: "is-tho",
};

const TARGET_YEAR_OPTIONS = buildYearPickerOptions({ minYear: 2020, maxYear: 2060 });

const HOST_YEAR_OPTIONS = buildYearPickerOptions({ minYear: 1920, maxYear: 2050 });

const CHECK_TAB_OPTIONS = [
  { value: "family", label: "Người thân" },
  { value: "custom", label: "Kiểm tra 1 người" },
];

const TOP_FILTER_OPTIONS = [
  {
    value: "all",
    label: (
      <>
        <span className="xd-filter-label--full">Top 10 đẹp nhất</span>
        <span className="xd-filter-label--short">Top 10</span>
      </>
    ),
  },
  {
    value: "great",
    label: (
      <>
        <span className="xd-filter-label--full">Chỉ lấy Đại Cát (≥ 80đ)</span>
        <span className="xd-filter-label--short">Đại Cát ≥80đ</span>
      </>
    ),
  },
  {
    value: "young",
    label: (
      <>
        <span className="xd-filter-label--full">Nhóm 20–45 tuổi</span>
        <span className="xd-filter-label--short">20–45 tuổi</span>
      </>
    ),
  },
];

function formatCompactGoodHour(raw) {
  const str = String(raw || "").trim();
  const match = str.match(/^Giờ\s+([^\s(]+)\s*\((\d{2}):00[–-](\d{2}):00\)/i);
  if (match) {
    return `${match[1]} (${match[2]}–${match[3]}h)`;
  }
  return str.replace(/^Giờ\s+/i, "");
}

function defaultTetYearFromParts(parts) {
  // Từ tháng 10 Dương lịch trở đi mặc định xem Tết năm kế tiếp (12/2026 -> 2027 Đinh Mùi)
  return parts.month >= 10 ? parts.year + 1 : parts.year;
}

export function XongDatView() {
  const [searchParams] = useSearchParams();
  const { isAuthenticated, user } = useAuth();

  const { data: familyData } = useListFamilyMembersQuery(
    { page: 1, limit: 30, sort: "createdAt_desc" },
    { skip: !isAuthenticated }
  );

  // Neo thời gian chuẩn SSR để đảm bảo 0 lỗi React Hydration #418
  const ssrNow = useMemo(() => readSsrAnchoredVietnamParts(), []);
  const queryYearParam = searchParams.get("year");
  const queryHostParam = searchParams.get("host");

  const initialTargetYear = useMemo(() => {
    const yr = Number(queryYearParam);
    if (yr >= 2020 && yr <= 2060) return yr;
    return defaultTetYearFromParts(ssrNow);
  }, [queryYearParam, ssrNow]);

  const initialHost = useMemo(() => {
    const parsed = parseBirthInput(queryHostParam || "1986");
    return {
      raw: parsed ? queryHostParam || "1986" : "1986",
      year: parsed ? parsed.lunarYear : 1986,
      preview:
        parsed && queryHostParam
          ? { tone: "is-valid", text: `Nhận diện: ${parsed.note}` }
          : { tone: "", text: "Tự động quy đổi chuẩn Âm lịch cho người sinh trước Tết." },
    };
  }, [queryHostParam]);

  const [targetYear, setTargetYear] = useState(initialTargetYear);
  const [hostInput, setHostInput] = useState(initialHost.raw);
  const [hostLunarYear, setHostLunarYear] = useState(initialHost.year);
  const [hostDisplayName, setHostDisplayName] = useState("Gia chủ");
  const [hostPreview, setHostPreview] = useState(initialHost.preview);
  const [activeProfileKey, setActiveProfileKey] = useState("");

  const [checkTab, setCheckTab] = useState("family");
  const [guestNameInput, setGuestNameInput] = useState("");
  const [guestBirthInput, setGuestBirthInput] = useState("");
  const [guestPreview, setGuestPreview] = useState({
    tone: "",
    text: "Nhập năm sinh của người dự định nhờ xông đất để xem độ hợp.",
  });
  const [customGuestSpec, setCustomGuestSpec] = useState(null);

  const [activeFilter, setActiveFilter] = useState("all");
  const [candSlideIdx, setCandSlideIdx] = useState(0);
  const [selectedEval, setSelectedEval] = useState(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const hasAutoPrefilledRef = useRef(false);
  const hostInputRef = useRef(null);
  const guestBirthRef = useRef(null);
  const candGridRef = useRef(null);
  const candScrollLockUntilRef = useRef(0);

  useEffect(() => {
    if (!queryYearParam) {
      const liveTarget = defaultTetYearFromParts(getVietnamDateParts());
      setTargetYear((prev) => (prev === liveTarget ? prev : liveTarget));
    }
  }, [queryYearParam]);

  const syncUrlParams = useCallback((nextYear, nextHostYear) => {
    if (typeof window === "undefined") return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("year", String(nextYear));
      url.searchParams.set("host", String(nextHostYear));
      window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
      // Bỏ qua nếu môi trường không hỗ trợ replaceState
    }
  }, []);

  // Danh sách Hồ sơ Bản mệnh & Người thân (chỉ nạp khi đã đăng nhập)
  const profileSubjects = useMemo(() => {
    if (!isAuthenticated) return [];
    const list = [];
    if (user?.birthDate) {
      const parsed = parseBirthInput(user.birthDate);
      if (parsed) {
        list.push({
          key: "self",
          name: user.fullName || "Gia chủ",
          relation: "Bản mệnh",
          parsed,
        });
      }
    }
    const members = familyData?.items || [];
    for (const fm of members) {
      const parsed = parseBirthInput(fm?.birthDate);
      if (!parsed) continue;
      list.push({
        key: `family-${fm.id}`,
        id: fm.id,
        name: fm.fullName || "Người thân",
        relation: fm.relation || "Người thân",
        parsed,
      });
    }
    return list;
  }, [isAuthenticated, user, familyData]);

  const selfSubject = useMemo(
    () => profileSubjects.find((s) => s.key === "self") || null,
    [profileSubjects]
  );

  const familyOnlyList = useMemo(
    () => profileSubjects.filter((s) => s.key !== "self"),
    [profileSubjects]
  );

  // Tự đồng bộ tuổi gia chủ từ Hồ sơ khi thành viên đăng nhập (nếu URL không truyền ?host=)
  useEffect(() => {
    if (!isAuthenticated || queryHostParam || hasAutoPrefilledRef.current) return;
    if (!selfSubject) return;

    hasAutoPrefilledRef.current = true;
    const displayVal = selfSubject.parsed.solarDateStr || String(selfSubject.parsed.lunarYear);
    setHostInput(displayVal);
    setHostLunarYear(selfSubject.parsed.lunarYear);
    setHostDisplayName(selfSubject.name);
    setActiveProfileKey("self");
    setHostPreview({
      tone: "is-valid",
      text: `Đã tự đồng bộ từ Hồ sơ: ${selfSubject.parsed.note}`,
    });
  }, [isAuthenticated, queryHostParam, selfSubject]);

  const handleChangeTargetYear = useCallback(
    (nextYr) => {
      const clamped = Math.max(2020, Math.min(2060, Number(nextYr) || initialTargetYear));
      setTargetYear(clamped);
      syncUrlParams(clamped, hostLunarYear);
    },
    [initialTargetYear, hostLunarYear, syncUrlParams]
  );

  const handleHostInputChange = useCallback((val) => {
    setHostInput(val);
    setActiveProfileKey("");
    const trimmed = val.trim();
    if (!trimmed) {
      setHostPreview({
        tone: "",
        text: "Tự động quy đổi chuẩn Âm lịch cho người sinh trước Tết.",
      });
      return;
    }
    const parsed = parseBirthInput(trimmed);
    if (parsed) {
      setHostPreview({ tone: "is-valid", text: `Nhận diện: ${parsed.note}` });
    } else {
      setHostPreview({
        tone: "is-error",
        text: "Hãy nhập năm Âm 4 chữ số (VD: 1986) hoặc ngày Dương dd/mm/yyyy.",
      });
    }
  }, []);

  const handlePickHostYear = useCallback(
    (yr) => {
      const parsed = parseBirthInput(String(yr));
      setHostInput(String(yr));
      setHostLunarYear(yr);
      setActiveProfileKey("");
      setHostDisplayName(
        selfSubject?.parsed?.lunarYear === yr ? selfSubject.name : "Gia chủ tra cứu"
      );
      if (parsed) {
        setHostPreview({ tone: "is-valid", text: `Nhận diện: ${parsed.note}` });
      }
      syncUrlParams(targetYear, yr);
    },
    [selfSubject, targetYear, syncUrlParams]
  );

  const handleSubmitHostForm = useCallback(
    (e) => {
      e.preventDefault();
      const parsed = parseBirthInput(hostInput);
      if (!parsed) {
        setHostPreview({
          tone: "is-error",
          text: "Định dạng ngày/năm sinh chưa hợp lệ (VD: 1986 hoặc 13/01/1987).",
        });
        hostInputRef.current?.focus();
        return;
      }
      setHostLunarYear(parsed.lunarYear);
      setHostDisplayName(
        selfSubject?.parsed?.lunarYear === parsed.lunarYear ? selfSubject.name : "Gia chủ tra cứu"
      );
      setHostPreview({ tone: "is-valid", text: `Nhận diện: ${parsed.note}` });
      syncUrlParams(targetYear, parsed.lunarYear);
    },
    [hostInput, selfSubject, targetYear, syncUrlParams]
  );

  const handleApplySubject = useCallback(
    (subj) => {
      if (!subj) return;
      const displayVal = subj.parsed.solarDateStr || String(subj.parsed.lunarYear);
      setHostInput(displayVal);
      setHostLunarYear(subj.parsed.lunarYear);
      setHostDisplayName(subj.name);
      setActiveProfileKey(subj.key);
      setHostPreview({
        tone: "is-valid",
        text: `Đã nạp từ Hồ sơ (${subj.name}): ${subj.parsed.note}`,
      });
      syncUrlParams(targetYear, subj.parsed.lunarYear);
    },
    [targetYear, syncUrlParams]
  );

  const handleGuestBirthChange = useCallback((val) => {
    setGuestBirthInput(val);
    const trimmed = val.trim();
    if (!trimmed) {
      setGuestPreview({
        tone: "",
        text: "Nhập năm sinh của người dự định nhờ xông đất để xem độ hợp.",
      });
      return;
    }
    const parsed = parseBirthInput(trimmed);
    if (parsed) {
      setGuestPreview({ tone: "is-valid", text: parsed.note });
    } else {
      setGuestPreview({
        tone: "is-error",
        text: "Nhập năm 4 chữ số (VD: 1990) hoặc ngày dd/mm/yyyy.",
      });
    }
  }, []);

  const handleSubmitCustomGuest = useCallback(
    (e) => {
      e.preventDefault();
      const parsed = parseBirthInput(guestBirthInput);
      if (!parsed) {
        setGuestPreview({
          tone: "is-error",
          text: "Vui lòng nhập năm sinh Âm (VD: 1990) hoặc ngày sinh Dương hợp lệ.",
        });
        guestBirthRef.current?.focus();
        return;
      }
      const personName = guestNameInput.trim() || `Khách sinh năm ${parsed.lunarYear}`;
      setCustomGuestSpec({
        guestLunarYear: parsed.lunarYear,
        personName,
      });
    },
    [guestBirthInput, guestNameInput]
  );

  // Dữ liệu tính toán Deterministic
  const tetInfo = useMemo(() => getTetOpeningInfo(targetYear), [targetYear]);
  const hostMeta = useMemo(() => getYearMeta(hostLunarYear), [hostLunarYear]);

  const familyEvaluations = useMemo(() => {
    const items = [];
    items.push(
      evaluateGuestForHost(hostLunarYear, hostLunarYear, targetYear, {
        personName: selfSubject ? selfSubject.name : hostDisplayName,
        relation: "Tự xông đất",
      })
    );
    for (const fm of familyOnlyList) {
      items.push(
        evaluateGuestForHost(hostLunarYear, fm.parsed.lunarYear, targetYear, {
          personName: fm.name,
          relation: fm.relation,
        })
      );
    }
    items.sort((a, b) => b.score - a.score);
    return items;
  }, [hostLunarYear, targetYear, selfSubject, hostDisplayName, familyOnlyList]);

  const customEval = useMemo(() => {
    if (!customGuestSpec) return null;
    return evaluateGuestForHost(hostLunarYear, customGuestSpec.guestLunarYear, targetYear, {
      personName: customGuestSpec.personName,
      relation: "Khách dự kiến",
    });
  }, [hostLunarYear, targetYear, customGuestSpec]);

  const topCandidates = useMemo(() => {
    const opts =
      activeFilter === "young"
        ? { minAge: 20, maxAge: 45, limit: 10 }
        : { minAge: 18, maxAge: 68, limit: 16 };
    let list = getTopCandidates(hostLunarYear, targetYear, opts);
    if (activeFilter === "great") {
      list = list.filter((c) => c.score >= 80);
    }
    return list.slice(0, 10);
  }, [hostLunarYear, targetYear, activeFilter]);

  const candListSignature = `${targetYear}-${hostLunarYear}-${activeFilter}`;

  useEffect(() => {
    setCandSlideIdx(0);
    candScrollLockUntilRef.current = 0;
    if (candGridRef.current) {
      candGridRef.current.scrollTo({ left: 0, behavior: "auto" });
    }
  }, [candListSignature]);

  const safeCandSlideIdx = Math.min(candSlideIdx, Math.max(0, topCandidates.length - 1));
  const activeCandSlide = topCandidates[safeCandSlideIdx] || topCandidates[0] || null;

  const stepCandSlide = useCallback(
    (delta) => {
      const total = topCandidates.length;
      if (total <= 0) return;
      const nextIdx = Math.max(0, Math.min(total - 1, safeCandSlideIdx + delta));
      setCandSlideIdx(nextIdx);
      const listEl = candGridRef.current;
      if (!listEl) return;
      const cards = Array.from(listEl.querySelectorAll(".xd-cand-card"));
      const targetCard = cards[nextIdx];
      if (!targetCard) return;

      candScrollLockUntilRef.current = Date.now() + 450;
      const firstLeft = cards[0]?.offsetLeft || 0;
      const targetLeft = Math.max(0, targetCard.offsetLeft - firstLeft);
      listEl.scrollTo({ left: targetLeft, behavior: "smooth" });
    },
    [topCandidates.length, safeCandSlideIdx]
  );

  const handleCandGridScroll = useCallback(() => {
    if (Date.now() < candScrollLockUntilRef.current) return;
    const listEl = candGridRef.current;
    if (!listEl || listEl.scrollWidth <= listEl.clientWidth + 4) return;

    const cards = Array.from(listEl.querySelectorAll(".xd-cand-card"));
    if (cards.length === 0) return;

    if (listEl.scrollLeft + listEl.clientWidth >= listEl.scrollWidth - 4) {
      setCandSlideIdx(cards.length - 1);
      return;
    }

    const firstLeft = cards[0]?.offsetLeft || 0;
    let closestIdx = 0;
    let closestDist = Infinity;
    cards.forEach((card, idx) => {
      const dist = Math.abs(card.offsetLeft - firstLeft - listEl.scrollLeft);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });
    setCandSlideIdx(closestIdx);
  }, []);

  const compactGoodHours = useMemo(() => {
    if (!Array.isArray(tetInfo.goodMorningHours) || !tetInfo.goodMorningHours.length) {
      return ["Sáng Mùng 1 (05–11h)"];
    }
    return tetInfo.goodMorningHours.map(formatCompactGoodHour);
  }, [tetInfo.goodMorningHours]);

  const shareUrl = useMemo(() => {
    const params = new URLSearchParams({
      year: String(targetYear),
      host: String(hostLunarYear),
    });
    const origin =
      typeof window !== "undefined" && window.location?.origin
        ? window.location.origin
        : "https://lichphongthuy.vn";
    return `${origin}/xong-dat?${params.toString()}`;
  }, [targetYear, hostLunarYear]);

  const shareTitle = `Tuổi Xông Đất Năm ${tetInfo.year} (${tetInfo.canChi}) cho Gia Chủ ${hostMeta.canChi} ${hostMeta.year}`;
  const shareText = topCandidates.length
    ? `Top tuổi Đại Cát xông đất năm ${tetInfo.year} (${tetInfo.canChi}): ${topCandidates
        .slice(0, 3)
        .map((c) => `${c.guest.year} ${c.guest.canChi} (${c.score}đ)`)
        .join(", ")}.`
    : `Tra cứu tuổi xông đất năm ${tetInfo.year} (${tetInfo.canChi}) theo 6 tiêu chí Thiên Can – Địa Chi – Ngũ Hành.`;

  const aiContextInput = useMemo(
    () => ({
      analysisType: "xong_dat_dau_nam",
      targetYear: tetInfo.year,
      targetCanChi: tetInfo.canChi,
      tetSolar: tetInfo.solarStr,
      goodMorningHours: tetInfo.goodMorningHours,
      directions: { hyThan: tetInfo.hyThan, taiThan: tetInfo.taiThan },
      host: {
        lunarYear: hostMeta.year,
        canChi: hostMeta.canChi,
        napAm: hostMeta.napAm,
        element: hostMeta.elementVn,
      },
      topCandidates: topCandidates.slice(0, 5).map((c) => ({
        year: c.guest.year,
        canChi: c.guest.canChi,
        napAm: c.guest.napAm,
        score: c.score,
        grade: c.gradeLabel,
      })),
    }),
    [tetInfo, hostMeta, topCandidates]
  );

  const aiPageSummary = useMemo(() => {
    const topStr = topCandidates
      .slice(0, 5)
      .map(
        (c) =>
          `${c.guest.year} ${c.guest.canChi} (${c.guest.napAm}, ${c.score}đ - ${c.gradeLabel})`
      )
      .join("; ");
    const hoursStr =
      Array.isArray(tetInfo.goodMorningHours) && tetInfo.goodMorningHours.length
        ? tetInfo.goodMorningHours.join(", ")
        : "Đang cập nhật";
    return [
      `Chọn Tuổi Xông Đất năm ${tetInfo.year} (${tetInfo.canChi}), Mùng 1 Tết DL ${tetInfo.solarStr}.`,
      `Gia chủ: ${hostMeta.year} ${hostMeta.canChi} (${hostMeta.napAm}, hành ${hostMeta.elementVn}).`,
      topStr ? `Top tuổi xông đất đẹp: ${topStr}.` : "",
      `Giờ Hoàng Đạo sáng Mùng 1: ${hoursStr}.`,
      `Hướng xuất hành: Hỷ Thần ${tetInfo.hyThan || "—"}, Tài Thần ${tetInfo.taiThan || "—"}.`,
    ]
      .filter(Boolean)
      .join("\n")
      .slice(0, 1850);
  }, [tetInfo, hostMeta, topCandidates]);

  return (
    <div className="xd-page" id="xd-page-root">
      <div className="container">
        {/* ==================== 1. BENTO CONTROL BAR & LỊCH MÙNG 1 TẾT ==================== */}
        <section className="xd-hero" aria-label="Điều khiển tra cứu tuổi xông đất">
          <div className="xd-hero__bar">
            <div className="xd-hero__brand">
              <span className="xd-hero__badge">
                <img
                  src="/assets/icons/sparkle.svg"
                  alt=""
                  aria-hidden="true"
                  className="xd-hero__badge-ico"
                />
                <span>Xông Nhà Đầu Xuân • Khai Vận</span>
              </span>
              <h1 className="xd-hero__title">
                Xem Tuổi Xông Đất{" "}
                <span id="xd-hero-year-label">
                  Năm {tetInfo.year} ({tetInfo.canChi})
                </span>
              </h1>
              <p className="xd-hero__sub">
                Đối chiếu 6 tiêu chí học thuật (Ngũ Hành Nạp Âm, Thiên Can, Địa Chi với Gia chủ
                &amp; Năm mới), lọc sạch tuổi phạm Thái Tuế – Tam Tai và chấm trực tiếp người thân
                trong nhà.
              </p>
            </div>

            <div className="xd-hero__year-box">
              <span className="xd-field__label">Năm xông đất</span>
              <div className="bento-year-stepper">
                <button
                  type="button"
                  className="bento-year-stepper__btn"
                  id="xd-year-prev"
                  aria-label="Lùi 1 năm"
                  title="Lùi 1 năm"
                  onClick={() => handleChangeTargetYear(targetYear - 1)}
                >
                  <i className="xd-sym xd-sym--minus" aria-hidden="true" />
                </button>
                <BentoPicker
                  id="xd-year-bento"
                  value={targetYear}
                  onChange={handleChangeTargetYear}
                  options={TARGET_YEAR_OPTIONS}
                  variant="years"
                  size="sm"
                  align="right"
                  searchable
                  searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                  renderSummary={() => formatYearCanChiSummary(targetYear)}
                  headerTitle="Chọn Năm Xông Đất"
                  ariaLabel="Chọn năm xông đất"
                />
                <button
                  type="button"
                  className="bento-year-stepper__btn"
                  id="xd-year-next"
                  aria-label="Tăng 1 năm"
                  title="Tăng 1 năm"
                  onClick={() => handleChangeTargetYear(targetYear + 1)}
                >
                  <i className="xd-sym xd-sym--plus" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Cụm 4 ô thông tin năm mới chuẩn Bento Grid 2x2 có icon nền tint theo bản mệnh */}
          <div className="xd-tet-strip" id="xd-tet-strip" aria-live="polite">
            <article className="xd-tet-card xd-tet-card--date">
              <span className="xd-tet-card__icon" aria-hidden="true">
                <i className="xd-sym xd-sym--calendar" />
              </span>
              <div className="xd-tet-card__body">
                <small className="xd-tet-card__label">Mùng 1 Tết</small>
                <div className="xd-tet-card__value-row" id="xd-tet-solar">
                  <strong className="xd-tet-card__primary">{tetInfo.solarStr}</strong>
                  {tetInfo.dayCanChi ? (
                    <span className="xd-tet-card__badge">Ngày {tetInfo.dayCanChi}</span>
                  ) : null}
                </div>
              </div>
            </article>

            <article
              className={`xd-tet-card xd-tet-card--element xd-tet-card--el-${tetInfo.element || "earth"}`}
            >
              <span className="xd-tet-card__icon xd-tet-card__icon--element" aria-hidden="true">
                <img
                  src={`/assets/icons/${tetInfo.element || "earth"}.svg`}
                  alt=""
                  width="20"
                  height="20"
                />
              </span>
              <div className="xd-tet-card__body">
                <small className="xd-tet-card__label">Niên mệnh năm mới</small>
                <div className="xd-tet-card__value-row" id="xd-tet-napam">
                  <strong className={`xd-tet-card__primary ${ELEM_CLASS[tetInfo.element] || ""}`}>
                    {tetInfo.napAm}
                  </strong>
                  <span className={`xd-tet-card__badge ${ELEM_CLASS[tetInfo.element] || ""}`}>
                    Hành {tetInfo.elementVn}
                  </span>
                </div>
              </div>
            </article>

            <article className="xd-tet-card xd-tet-card--hours">
              <span className="xd-tet-card__icon" aria-hidden="true">
                <i className="xd-sym xd-sym--clock" />
              </span>
              <div className="xd-tet-card__body">
                <small className="xd-tet-card__label">Giờ Hoàng Đạo xông nhà sáng Mùng 1</small>
                <div className="xd-tet-hours-list" id="xd-tet-hours">
                  {compactGoodHours.map((slot) => (
                    <span key={slot} className="xd-tet-hour-pill">
                      {slot}
                    </span>
                  ))}
                </div>
              </div>
            </article>

            <article className="xd-tet-card xd-tet-card--dirs">
              <span className="xd-tet-card__icon" aria-hidden="true">
                <i className="xd-sym xd-sym--compass" />
              </span>
              <div className="xd-tet-card__body">
                <small className="xd-tet-card__label">Hướng đón Hỷ / Tài Thần</small>
                <div className="xd-tet-dirs-list" id="xd-tet-dirs">
                  <span className="xd-tet-dir-chip xd-tet-dir-chip--hy">
                    <span>Hỷ Thần</span>
                    <strong>{tetInfo.hyThan || "Đông"}</strong>
                  </span>
                  <span className="xd-tet-dir-chip xd-tet-dir-chip--tai">
                    <span>Tài Thần</span>
                    <strong>{tetInfo.taiThan || "Đông Nam"}</strong>
                  </span>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* ==================== 2. WORKSPACE BENTO 2 CỘT: GIA CHỦ (5) + CHẤM NGƯỜI THÂN / NGƯỜI QUEN (7) ==================== */}
        <section className="xd-workspace" aria-label="Thông tin gia chủ và chấm điểm người quen">
          {/* Trái (5 cột): Tuổi Gia Chủ */}
          <article className="xd-card xd-host-card">
            <header className="xd-card__head">
              <div>
                <h2 className="xd-card__title">Tuổi Gia Chủ</h2>
                <p className="xd-card__sub" id="xd-host-sync-sub">
                  {selfSubject ? (
                    <>
                      Đã đồng bộ từ Hồ sơ của <strong>{selfSubject.name}</strong> — bạn vẫn có thể
                      nhập năm khác để xem hộ người thân.
                    </>
                  ) : (
                    <>
                      Nhập năm Âm (vd: <strong>1986</strong>) hoặc ngày Dương (vd:{" "}
                      <strong>13/01/1987</strong>).
                    </>
                  )}
                </p>
              </div>
              {selfSubject ? (
                <button
                  type="button"
                  className="xd-chip-btn"
                  id="xd-use-profile-btn"
                  title="Khôi phục đúng tuổi từ Hồ sơ cá nhân"
                  onClick={() => handleApplySubject(selfSubject)}
                >
                  Lấy từ Hồ sơ
                </button>
              ) : null}
            </header>

            <form className="xd-host-form" id="xd-host-form" onSubmit={handleSubmitHostForm} noValidate>
              <div className="xd-host-input-row">
                <label htmlFor="xd-host-input" className="util-sr-only">
                  Năm sinh Âm hoặc Ngày sinh Dương của gia chủ
                </label>
                <input
                  ref={hostInputRef}
                  type="text"
                  id="xd-host-input"
                  className="xd-input"
                  placeholder="1986 hoặc 13/01/1987"
                  autoComplete="off"
                  inputMode="text"
                  value={hostInput}
                  onChange={(e) => handleHostInputChange(e.target.value)}
                />
                <BentoPicker
                  id="xd-host-year-picker"
                  value={hostLunarYear}
                  onChange={handlePickHostYear}
                  options={HOST_YEAR_OPTIONS}
                  variant="years"
                  size="sm"
                  align="right"
                  searchable
                  searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                  renderSummary={() => formatYearCanChiSummary(hostLunarYear)}
                  headerTitle="Chọn Năm Sinh Gia Chủ"
                  ariaLabel="Chọn nhanh năm sinh gia chủ"
                  className="xd-year-picker"
                />
                <button type="submit" className="xd-btn xd-btn--primary">
                  <span>Xem tuổi hợp</span>
                  <i className="xd-sym xd-sym--arrow-right" aria-hidden="true" />
                </button>
              </div>
              <p
                className={`xd-input-hint ${hostPreview.tone}`.trim()}
                id="xd-host-preview"
                aria-live="polite"
              >
                {hostPreview.text}
              </p>
            </form>

            {isAuthenticated && profileSubjects.length > 0 ? (
              <div className="xd-profile-bar" aria-label="Nạp nhanh tuổi gia chủ từ Hồ sơ">
                <span className="xd-profile-bar__label">Nạp nhanh từ Hồ sơ:</span>
                {profileSubjects.map((subj) => (
                  <button
                    key={subj.key}
                    type="button"
                    className={`xd-profile-bar__chip${
                      activeProfileKey === subj.key ? " is-active" : ""
                    }`}
                    onClick={() => handleApplySubject(subj)}
                  >
                    <span>{subj.name}</span>
                    <small>{subj.parsed.lunarYear}</small>
                  </button>
                ))}
              </div>
            ) : null}

            {/* Thẻ tóm tắt Bản mệnh Gia chủ */}
            <div className="xd-host-badge-card" id="xd-host-summary" aria-live="polite">
              <span className="xd-zodiac-avatar" aria-hidden="true">
                <img
                  src={`/assets/icons/zodiac/${hostMeta.zodiacFile}.svg`}
                  alt=""
                  id="xd-host-zodiac-img"
                />
              </span>
              <div className="xd-host-badge-card__info">
                <span className="xd-host-badge-card__eyebrow" id="xd-host-name-tag">
                  {hostDisplayName}
                </span>
                <strong id="xd-host-canchi">
                  {hostMeta.year} — {hostMeta.canChi}
                </strong>
                <small id="xd-host-napam">
                  Mệnh {hostMeta.napAm} (Hành {hostMeta.elementVn})
                </small>
              </div>
            </div>

            <div className="xd-tools-row">
              <button
                type="button"
                className="xd-btn xd-btn--ghost xd-btn--sm"
                onClick={() => setShareOpen(true)}
              >
                Chia sẻ
              </button>
              <button
                type="button"
                className="xd-btn xd-btn--primary xd-btn--sm"
                onClick={() => setAiOpen(true)}
              >
                Hỏi AI Luận Sâu
              </button>
            </div>

            <div className="xd-host-note">
              <i className="xd-sym xd-sym--info" aria-hidden="true" />
              <p>
                Nếu gia đình không muốn phiền người ngoài, gia chủ vẫn có thể{" "}
                <strong>tự xông đất</strong> bằng cách ra ngoài đón giao thừa rồi bước vào nhà lúc
                giờ Hoàng Đạo sáng Mùng 1.
              </p>
            </div>
          </article>

          {/* Phải (7 cột): Chấm điểm Người thân trong Hồ sơ + Kiểm tra 1 người bất kỳ */}
          <article className="xd-card xd-check-card">
            <header className="xd-card__head xd-card__head--tabs">
              <div>
                <h2 className="xd-card__title">Chấm Điểm Người Thực Tế</h2>
                <p className="xd-card__sub">
                  So sánh trực tiếp người trong nhà hoặc kiểm tra nhanh tuổi bạn bè, hàng xóm.
                </p>
              </div>

              <SlidingPills
                idPrefix="xd-check-tabs"
                value={checkTab}
                onChange={setCheckTab}
                options={CHECK_TAB_OPTIONS}
                size="sm"
                ariaLabel="Chế độ chấm điểm người quen"
                className="xd-seg"
              />
            </header>

            {/* Tab 1: Danh sách Người thân từ Hồ sơ + Tự xông đất */}
            {checkTab === "family" ? (
              <div className="xd-tab-panel" id="xd-panel-family">
                <div className="xd-family-list" id="xd-family-list" aria-live="polite">
                  {familyEvaluations.map((ev, idx) => (
                    <div key={`${ev.relation}-${ev.guest.year}-${idx}`} className="xd-family-row">
                      <div className="xd-family-row__left">
                        <span
                          className="xd-zodiac-avatar xd-zodiac-avatar--sm"
                          aria-hidden="true"
                        >
                          <img src={`/assets/icons/zodiac/${ev.guest.zodiacFile}.svg`} alt="" />
                        </span>
                        <div className="xd-family-row__meta">
                          <strong>
                            {ev.personName}
                            <span className="xd-tag">{ev.relation}</span>
                          </strong>
                          <small>
                            {ev.guest.year} ({ev.guest.canChi}) • {ev.guest.napAm}
                            {ev.warnings.length ? ` • Lưu ý: ${ev.warnings.join(", ")}` : ""}
                          </small>
                        </div>
                      </div>
                      <div className="xd-family-row__right">
                        <span className={`xd-score-pill xd-score-pill--${ev.grade}`}>
                          {ev.score}/100 • {ev.gradeLabel}
                        </span>
                        <button
                          type="button"
                          className="xd-btn xd-btn--ghost"
                          onClick={() => setSelectedEval(ev)}
                        >
                          Chi tiết
                        </button>
                      </div>
                    </div>
                  ))}

                  {!isAuthenticated ? (
                    <div className="xd-empty">
                      <Link to="/dang-nhap">Đăng nhập tài khoản</Link> để hệ thống tự chấm điểm
                      toàn bộ người thân đã lưu trong Hồ sơ cho năm {targetYear}.
                    </div>
                  ) : !familyOnlyList.length ? (
                    <div className="xd-empty">
                      Chưa có người thân nào trong Hồ sơ.{" "}
                      <Link to="/ho-so#family">Thêm người thân tại đây</Link> để chấm điểm xông đất
                      tự động.
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              /* Tab 2: Kiểm tra nhanh 1 người bất kỳ */
              <div className="xd-tab-panel" id="xd-panel-custom">
                <form
                  className="xd-custom-form"
                  id="xd-custom-form"
                  onSubmit={handleSubmitCustomGuest}
                  noValidate
                >
                  <div className="xd-custom-form__grid">
                    <div className="xd-field">
                      <label htmlFor="xd-guest-name" className="xd-field__label">
                        Tên khách (tùy chọn)
                      </label>
                      <input
                        type="text"
                        id="xd-guest-name"
                        className="xd-input"
                        placeholder="VD: Anh Minh hàng xóm"
                        value={guestNameInput}
                        onChange={(e) => setGuestNameInput(e.target.value)}
                      />
                    </div>
                    <div className="xd-field">
                      <label htmlFor="xd-guest-birth" className="xd-field__label">
                        Năm Âm hoặc Ngày sinh DL
                      </label>
                      <input
                        ref={guestBirthRef}
                        type="text"
                        id="xd-guest-birth"
                        className="xd-input"
                        placeholder="1990 hoặc 15/08/1990"
                        inputMode="text"
                        value={guestBirthInput}
                        onChange={(e) => handleGuestBirthChange(e.target.value)}
                        required
                      />
                    </div>
                  </div>
                  <div className="xd-custom-form__actions">
                    <span
                      className={`xd-input-hint ${guestPreview.tone}`.trim()}
                      id="xd-guest-preview"
                    >
                      {guestPreview.text}
                    </span>
                    <button type="submit" className="xd-btn xd-btn--primary">
                      <i className="xd-sym xd-sym--sparkle" aria-hidden="true" />
                      <span>Chấm điểm ngay</span>
                    </button>
                  </div>
                </form>

                {customEval ? (
                  <div className="xd-custom-result" id="xd-custom-result" aria-live="polite">
                    <div className="xd-family-row">
                      <div className="xd-family-row__left">
                        <span
                          className="xd-zodiac-avatar xd-zodiac-avatar--sm"
                          aria-hidden="true"
                        >
                          <img
                            src={`/assets/icons/zodiac/${customEval.guest.zodiacFile}.svg`}
                            alt=""
                          />
                        </span>
                        <div className="xd-family-row__meta">
                          <strong>
                            {customEval.personName}
                            <span className="xd-tag">{customEval.guest.canChi}</span>
                          </strong>
                          <small>
                            {customEval.guest.napAm} • {customEval.tuoiMu} tuổi mụ
                            {customEval.warnings.length
                              ? ` • Lưu ý: ${customEval.warnings.join(", ")}`
                              : " • Không phạm hạn Thái Tuế / Tam Tai"}
                          </small>
                        </div>
                      </div>
                      <div className="xd-family-row__right">
                        <span className={`xd-score-pill xd-score-pill--${customEval.grade}`}>
                          {customEval.score}/100 • {customEval.gradeLabel}
                        </span>
                        <button
                          type="button"
                          className="xd-btn xd-btn--ghost"
                          onClick={() => setSelectedEval(customEval)}
                        >
                          Xem 6 tiêu chí
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </article>
        </section>

        {/* ==================== 3. TOP 10 TUỔI XÔNG ĐẤT ĐẸP NHẤT (BENTO GRID 2 CỘT) ==================== */}
        <section className="xd-top-section" aria-labelledby="xd-top-heading">
          <header className="xd-top-section__head">
            <div>
              <h2 className="xd-card__title" id="xd-top-heading">
                Top Tuổi Xông Đất Đẹp Nhất{" "}
                <span id="xd-top-title-ctx">
                  Cho Gia Chủ {hostMeta.canChi} {hostMeta.year}
                </span>
              </h2>
              <p className="xd-card__sub" id="xd-top-sub">
                Bấm vào từng thẻ tuổi để xem bảng phân tích chi tiết 6 tiêu chí Thiên Can – Địa Chi
                – Ngũ Hành.
              </p>
            </div>

            <SlidingPills
              idPrefix="xd-top-filters"
              value={activeFilter}
              onChange={setActiveFilter}
              options={TOP_FILTER_OPTIONS}
              size="sm"
              ariaLabel="Bộ lọc tuổi xông đất"
              className="xd-filters"
            />
          </header>

          {/* Thanh điều khiển slide ‹ X / N › trên Mobile (< 768px) */}
          {topCandidates.length > 0 ? (
            <div
              className="xd-cand-slider-nav"
              role="group"
              aria-label="Điều hướng Top Tuổi Xông Đất Đẹp Nhất"
            >
              <button
                type="button"
                className="xd-cand-slider-nav__btn"
                aria-label="Tuổi xông đất trước"
                disabled={safeCandSlideIdx <= 0}
                onClick={() => stepCandSlide(-1)}
              >
                ‹
              </button>

              <div className="xd-cand-slider-nav__status" aria-live="polite">
                <span className="xd-cand-slider-nav__counter">
                  {safeCandSlideIdx + 1} / {topCandidates.length}
                </span>
                {activeCandSlide ? (
                  <span className="xd-cand-slider-nav__label">
                    #{safeCandSlideIdx + 1} • {activeCandSlide.guest.year}{" "}
                    {activeCandSlide.guest.canChi}
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                className="xd-cand-slider-nav__btn"
                aria-label="Tuổi xông đất tiếp theo"
                disabled={safeCandSlideIdx >= topCandidates.length - 1}
                onClick={() => stepCandSlide(1)}
              >
                ›
              </button>
            </div>
          ) : null}

          <div
            ref={candGridRef}
            className="xd-candidates-grid"
            id="xd-candidates-grid"
            aria-live="polite"
            onScroll={handleCandGridScroll}
          >
            {!topCandidates.length ? (
              <div className="xd-empty">
                Không có tuổi nào đạt mức Đại Cát (≥ 80đ) trong bộ lọc này — hãy chuyển sang{" "}
                <strong>Top 10 đẹp nhất</strong> để xem các tuổi Khá/Tốt phù hợp nhất.
              </div>
            ) : (
              topCandidates.map((ev, idx) => {
                const cElHost = ev.criteria.find((c) => c.key === "elHost");
                const cBrHost = ev.criteria.find((c) => c.key === "brHost");
                const cBrYear = ev.criteria.find((c) => c.key === "brYear");

                return (
                  <button
                    key={ev.guest.year}
                    type="button"
                    className="xd-cand-card"
                    onClick={() => setSelectedEval(ev)}
                  >
                    <div className="xd-cand-card__top">
                      <div className="xd-cand-card__id">
                        <span className={`xd-cand-card__rank${idx < 3 ? " is-top3" : ""}`}>
                          #{idx + 1}
                        </span>
                        <span
                          className="xd-zodiac-avatar xd-zodiac-avatar--sm"
                          aria-hidden="true"
                        >
                          <img src={`/assets/icons/zodiac/${ev.guest.zodiacFile}.svg`} alt="" />
                        </span>
                        <div className="xd-cand-card__title">
                          <strong>
                            {ev.guest.year} — {ev.guest.canChi}
                          </strong>
                          <small className={ELEM_CLASS[ev.guest.element] || ""}>
                            {ev.guest.napAm} • {ev.tuoiMu} tuổi mụ
                          </small>
                        </div>
                      </div>
                      <span className={`xd-score-pill xd-score-pill--${ev.grade}`}>
                        {ev.score}/100
                      </span>
                    </div>

                    <div
                      className={`xd-cand-card__bar${ev.grade === "great" ? " is-great" : ""}`}
                      aria-hidden="true"
                    >
                      <span style={{ width: `${ev.score}%` }} />
                    </div>

                    <div className="xd-cand-card__chips">
                      <span className={cElHost?.status === "good" ? "is-good" : undefined}>
                        Mệnh: {cElHost?.label}
                      </span>
                      <span className={cBrHost?.status === "good" ? "is-good" : undefined}>
                        Với chủ: {cBrHost?.label}
                      </span>
                      <span className={cBrYear?.status === "good" ? "is-good" : undefined}>
                        Với năm {targetYear}: {cBrYear?.label}
                      </span>
                      {ev.warnings.length ? (
                        <span className="is-warn">{ev.warnings[0]}</span>
                      ) : null}
                    </div>

                    <div className="xd-cand-card__foot">
                      <span>
                        Đánh giá: <strong>{ev.gradeLabel}</strong>
                      </span>
                      <span>
                        Phân tích 6 tiêu chí{" "}
                        <i className="xd-sym xd-sym--arrow-right" aria-hidden="true" />
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* ==================== 4. LƯU Ý NGHI LỄ XÔNG ĐẤT ĐẦU XUÂN (BENTO 4 THẺ) ==================== */}
        <section className="xd-tips-card" aria-labelledby="xd-tips-heading">
          <h2 className="xd-card__title" id="xd-tips-heading">
            4 Nguyên Tắc Vàng Khi Nhờ Người Xông Đất
          </h2>
          <div className="xd-tips-grid">
            <article className="xd-tip-item">
              <strong>1. Ưu tiên vía lành &amp; tính tình xởi lởi</strong>
              <p>
                Chọn người khỏe mạnh, gia đạo êm ấm, làm ăn khấm khá và vui vẻ — yếu tố con người
                luôn quan trọng ngang bằng tuổi hợp.
              </p>
            </article>
            <article className="xd-tip-item">
              <strong>2. Tránh người đang có tang chế</strong>
              <p>
                Theo tục lệ cổ truyền, tránh nhờ người đang chịu tang hoặc vừa gặp chuyện buồn lớn
                trong năm vừa qua đến xông nhà sáng Mùng 1.
              </p>
            </article>
            <article className="xd-tip-item">
              <strong>3. Nán lại 5–10 phút trao lời chúc</strong>
              <p>
                Người xông đất nên ăn mặc tươi sáng, mang theo bao lì xì nhỏ mừng tuổi trẻ em/người
                già và trò chuyện vui vẻ khoảng 5–10 phút rồi ra về.
              </p>
            </article>
            <article className="xd-tip-item">
              <strong>4. Kết hợp xem Sao Hạn cả nhà</strong>
              <p>
                Sau khi chọn tuổi mở hàng đầu năm, gia chủ nên đối chiếu thêm{" "}
                <Link to="/sao-han">Bảng Sao Hạn Gia Đình</Link> để chủ động kế hoạch cả năm.
              </p>
            </article>
          </div>
        </section>
      </div>

      {/* MODAL PHÂN TÍCH 6 TIÊU CHÍ CHI TIẾT (BentoModal) */}
      <XongDatDetailModal evaluation={selectedEval} onClose={() => setSelectedEval(null)} />

      {/* MODAL CHIA SẺ */}
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        url={shareUrl}
        badge={`Xông Đất Đầu Xuân • Năm ${tetInfo.year} (${tetInfo.canChi})`}
        title={shareTitle}
        shareText={shareText}
        description="Sao chép liên kết bảng xếp hạng tuổi xông đất và giờ đẹp Mùng 1 Tết để chia sẻ với gia đình."
      />

      {/* DRAWER HỎI AI LUẬN SÂU */}
      <AiConsultDrawer
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        feature="bazi"
        subTopic="xongdat"
        contextTitle={shareTitle}
        contextSummary={shareText}
        pageSummary={aiPageSummary}
        contextInput={aiContextInput}
      />
    </div>
  );
}

export default XongDatView;
