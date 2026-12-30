"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AppLink as Link,
  useAppLocation as useLocation,
  useAppNavigate as useNavigate,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import { ArticleTtsBar, SlidingPills } from "@/components/bento/index.js";
import { FormAlert } from "@/components/forms/index.js";
import { buildReadableNarration } from "@/features/ai/utils/ttsTextNormalizer.js";
import SaveReadingModal from "@/features/readings/components/SaveReadingModal.jsx";
import SavedReadingsDrawer from "@/features/readings/components/SavedReadingsDrawer.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useGetReadingQuery } from "@/store/api/readingApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import {
  CARD_IMG_HEIGHT,
  CARD_IMG_WIDTH,
  playDivinationSound,
} from "../utils/utilCore.js";
import {
  ICHING_BY_ID,
  ICHING_ELEMENT_FILTERS,
  ICHING_HEXAGRAMS,
  ICHING_STATUS_FILTERS,
  castSingleIchingLine,
  castSixIchingLines,
  computeNuclearHexagram,
  filterIchingHexagrams,
  getDefaultIchingHexagram,
  getGridTooltipEdgeClass,
  resolveIchingCastSession,
} from "../utils/divinationUtils.js";

const ICHING_HISTORY_KEY = "feng_shui_util_iching_history_v1";

const CAST_MODE_OPTIONS = [
  { value: "quick", label: "Gieo nhanh 6 hào" },
  { value: "step", label: "Gieo từng hào (1 → 6)" },
];

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
  );
}

function buildThrowsFromSavedLines(lines) {
  if (!Array.isArray(lines) || lines.length !== 6) return null;
  const out = [];
  for (let idx = 0; idx < 6; idx += 1) {
    const score = Number(lines[idx]);
    if (score !== 6 && score !== 7 && score !== 8 && score !== 9) return null;
    const bit = score === 7 || score === 9 ? 1 : 0;
    const moving = score === 6 || score === 9;
    const coins =
      score === 9
        ? ["yang", "yang", "yang"]
        : score === 6
          ? ["yin", "yin", "yin"]
          : score === 7
            ? ["yang", "yin", "yin"]
            : ["yang", "yang", "yin"];
    const scoreLabel =
      score === 9
        ? "Lão Dương (Động)"
        : score === 6
          ? "Lão Âm (Động)"
          : score === 7
            ? "Thiếu Dương"
            : "Thiếu Âm";
    out.push({ hao: idx + 1, coins, score, scoreLabel, bit, moving });
  }
  return out;
}

/**
 * IChingPanel — Port 1:1 Mục 4.1 Kinh Dịch 64 Quẻ (util-iching.html + util-iching.js + _util-iching.scss):
 * - Gieo 3 đồng xu 3D (hỗ trợ cả Gieo nhanh 1 chạm lẫn Gieo từng hào từ Hào 1 -> Hào 6).
 * - Tự động lập Quẻ Chủ – Quẻ Hỗ – Quẻ Biến và cho phép chuyển xem trực tiếp ngay trong Đồ Hình Lục Hào.
 * - Tra cứu trọn bộ 64 lá bài Kinh Dịch (tìm kiếm không dấu, lọc Cát/Hung & Ngũ Hành, phóng to Lightbox, mở BentoModal, link route `/kinh-dich/:slug`).
 */
export function IChingPanel({ onOpenDetailModal, onOpenLightbox }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();
  const readingIdParam = searchParams.get("readingId") || "";

  const {
    data: hydratedReading,
    error: hydrateError,
  } = useGetReadingQuery(readingIdParam, {
    skip: !readingIdParam || !isAuthenticated,
  });

  const defaultHex = useMemo(() => getDefaultIchingHexagram(), []);
  const [currentHex, setCurrentHex] = useState(defaultHex);
  const [viewRole, setViewRole] = useState(""); // "" | "primary" | "nuclear" | "changed"
  const [castMode, setCastMode] = useState("quick"); // "quick" | "step"
  const [stepThrows, setStepThrows] = useState([]); // Khi gieo từng hào (0..5 hào đã gieo)
  const [lastCastSession, setLastCastSession] = useState(null);
  const [coinFaces, setCoinFaces] = useState(["yang", "yin", "yang"]);
  const [isTossing, setIsTossing] = useState(false);
  const [isSliding, setIsSliding] = useState(false);
  const [castStatusText, setCastStatusText] = useState("Sẵn sàng gieo 3 đồng xu");
  const [historyIds, setHistoryIds] = useState([]);
  const [isFallbackArt, setIsFallbackArt] = useState(false);
  const [isSaveOpen, setIsSaveOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");

  // Bộ lọc thư viện 64 quẻ
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [elementFilter, setElementFilter] = useState("all");

  const mouseEntropyRef = useRef(19870113);
  const timerRef = useRef(null);
  const catalogRef = useRef(null);
  const resultBoxRef = useRef(null);

  // Nạp lịch sử gieo quẻ từ localStorage chỉ sau mount (an toàn SSR / Hydration)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(ICHING_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleanIds = parsed
          .map(Number)
          .filter((n) => n >= 1 && n <= 64)
          .slice(0, 5);
        setHistoryIds(cleanIds);
        if (!readingIdParam) {
          const firstHex = ICHING_BY_ID.get(cleanIds[0]);
          if (firstHex) setCurrentHex(firstHex);
        }
      }
    } catch (_err) {
      // Bỏ qua nếu localStorage không khả dụng
    }
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hydrate lại chính xác 6 hào, Quẻ Chính, Hào Động và Quẻ Biến khi mở link replay ?readingId=
  useEffect(() => {
    if (!hydratedReading || hydratedReading.feature !== "iching") return;
    const inp = hydratedReading.inputPayload || {};
    const throws = buildThrowsFromSavedLines(inp.lines);
    if (!throws) return;
    const session = resolveIchingCastSession(throws);
    if (!session) return;

    setLastCastSession({
      ...session,
      castAt: inp.castAt || hydratedReading.createdAt || null,
    });
    setCurrentHex(session.primaryHex);
    setIsFallbackArt(false);
    setViewRole("primary");
    setStepThrows([]);
    setCoinFaces(throws[5].coins);
    if (inp.castMode === "step" || inp.castMode === "quick") {
      setCastMode(inp.castMode);
    }
    const moveSummary =
      session.movingIndices.length && session.changedHex
        ? ` • Động ${session.movingIndices.map((i) => `H${i + 1}`).join(", ")} → Biến #${session.changedHex.numberStr} ${session.changedHex.shortName}`
        : " • Quẻ Tĩnh (không hào động)";
    setCastStatusText(
      `Đã nạp bản lưu: Quẻ #${session.primaryHex.numberStr} ${session.primaryHex.shortName}${moveSummary}`
    );
  }, [hydratedReading]);

  const persistHistory = useCallback((hexId) => {
    setHistoryIds((prev) => {
      const next = [hexId, ...prev.filter((id) => id !== hexId)].slice(0, 5);
      try {
        window.localStorage.setItem(ICHING_HISTORY_KEY, JSON.stringify(next));
      } catch (_err) {
        // Bỏ qua nếu đầy bộ nhớ
      }
      return next;
    });
  }, []);

  const triggerSlideAnim = useCallback(() => {
    if (prefersReducedMotion()) return;
    setIsSliding(false);
    if (typeof window !== "undefined") {
      window.requestAnimationFrame(() => setIsSliding(true));
    }
  }, []);

  const openHexModal = useCallback(
    (hex) => {
      if (!hex || !onOpenDetailModal) return;
      onOpenDetailModal({
        category: `Chu Dịch • Quẻ #${hex.numberStr}${hex.hanziFull ? ` (${hex.hanziFull})` : ""}`,
        title: `${hex.fullName}${hex.alias ? ` (${hex.alias})` : ""}`,
        visual: {
          iconSrc: hex.cardImgUrl,
          fallbackSrc: hex.fallbackSvgUrl,
          fallbackClassName: "is-fallback-svg",
          alt: hex.cardAlt,
          imgClassName: "util-modal-card-img",
          label: `#${hex.numberStr} • ${hex.statusLabel}`,
        },
        pills: [
          hex.statusLabel,
          hex.elementLabel,
          `${hex.upper.symbol} ${hex.upper.name} trên • ${hex.lower.symbol} ${hex.lower.name} dưới`,
        ],
        box1Title: "Thoán Từ & Tượng Từ",
        desc: `${hex.judgment} ${hex.symbolism}`.trim(),
        box2Title: "Diễn giải & Lời khuyên ứng dụng",
        advice: hex.advice,
        actionTo: hex.detailTo,
        actionLabel: `Xem bài phân tích chi tiết Quẻ ${hex.shortName}`,
        enableTts: true,
      });
    },
    [onOpenDetailModal]
  );

  const openCurrentLightbox = useCallback(() => {
    if (!currentHex || !onOpenLightbox) return;
    onOpenLightbox({
      src: isFallbackArt ? currentHex.fallbackSvgUrl : currentHex.cardImgUrl,
      alt: currentHex.cardAlt,
      caption: `Quẻ #${currentHex.numberStr} • ${currentHex.fullName}${
        currentHex.hanziFull ? ` (${currentHex.hanziFull})` : ""
      }`,
      reversed: false,
    });
  }, [currentHex, isFallbackArt, onOpenLightbox]);

  const handleMouseMove = (e) => {
    mouseEntropyRef.current =
      (mouseEntropyRef.current ^
        ((e.clientX * 31 + e.clientY * 17 + Math.floor(performance.now())) & 0xffffff)) >>>
      0;
  };

  const finalizeCastSession = useCallback(
    (throws) => {
      const session = resolveIchingCastSession(throws);
      if (!session) return;
      setLastCastSession({
        ...session,
        castAt: new Date().toISOString(),
      });
      setCurrentHex(session.primaryHex);
      setIsFallbackArt(false);
      setViewRole("primary");
      setStepThrows([]);
      setSavedNotice("");
      persistHistory(session.primaryHex.id);
      playDivinationSound("hexagram");

      const moveSummary =
        session.movingIndices.length && session.changedHex
          ? ` • Động ${session.movingIndices.map((i) => `H${i + 1}`).join(", ")} → Biến #${session.changedHex.numberStr} ${session.changedHex.shortName}`
          : " • Quẻ Tĩnh (không hào động)";
      setCastStatusText(
        `Ứng Quẻ #${session.primaryHex.numberStr} ${session.primaryHex.shortName}${moveSummary}`
      );
      triggerSlideAnim();
    },
    [persistHistory, triggerSlideAnim]
  );

  // Gieo nhanh 1 chạm (khớp 1:1 util-iching.js) hoặc gieo từng hào (H1 -> H6)
  const handleCastClick = (e) => {
    if (isTossing) return;
    const clickSeed =
      (e.clientX * 73 +
        e.clientY * 37 +
        mouseEntropyRef.current +
        Math.floor(performance.now() * 100)) >>>
      0;

    setIsTossing(true);
    setIsSliding(false);
    playDivinationSound("coins");
    const delayMs = prefersReducedMotion() ? 60 : 820;

    if (castMode === "step") {
      const nextHaoNum = stepThrows.length + 1;
      const lineThrow = castSingleIchingLine(nextHaoNum, clickSeed);
      setCoinFaces(lineThrow.coins);
      setCastStatusText(`Đang tung 3 đồng xu cho Hào ${nextHaoNum} / 6...`);

      timerRef.current = window.setTimeout(() => {
        setIsTossing(false);
        const updatedThrows = [...stepThrows, lineThrow];
        if (updatedThrows.length < 6) {
          setStepThrows(updatedThrows);
          setCastStatusText(
            `Đã lập Hào ${nextHaoNum}: ${lineThrow.scoreLabel} (${lineThrow.score}) — Bấm tiếp để gieo Hào ${nextHaoNum + 1}`
          );
        } else {
          finalizeCastSession(updatedThrows);
        }
      }, delayMs);
      return;
    }

    // Chế độ gieo nhanh 6 hào
    const throws = castSixIchingLines(clickSeed);
    const previewSession = resolveIchingCastSession(throws);
    setCoinFaces(throws[5]?.coins || ["yang", "yin", "yang"]);
    setCastStatusText("Đang gieo 3 đồng xu Lục Hào...");

    if (previewSession?.primaryHex?.cardImgUrl && typeof Image !== "undefined") {
      const preload = new Image();
      preload.src = previewSession.primaryHex.cardImgUrl;
    }

    timerRef.current = window.setTimeout(() => {
      setIsTossing(false);
      finalizeCastSession(throws);
    }, delayMs);
  };

  const handleCastModeChange = (nextMode) => {
    if (isTossing) return;
    setCastMode(nextMode);
    setStepThrows([]);
    setCastStatusText(
      nextMode === "step"
        ? "Chế độ gieo từng hào: bấm Gieo Hào 1 để bắt đầu từ dưới lên"
        : "Sẵn sàng gieo 3 đồng xu"
    );
  };

  const handleSwitchRole = (role) => {
    if (!lastCastSession) return;
    const target =
      role === "changed"
        ? lastCastSession.changedHex
        : role === "nuclear"
          ? lastCastSession.nuclearHex
          : lastCastSession.primaryHex;
    if (!target) return;
    setCurrentHex(target);
    setIsFallbackArt(false);
    setViewRole(role);
    triggerSlideAnim();
  };

  const handleSelectHistory = (hexId) => {
    const picked = ICHING_BY_ID.get(hexId);
    if (!picked) return;
    const matchedRole =
      lastCastSession?.primaryHex?.id === picked.id
        ? "primary"
        : lastCastSession?.nuclearHex?.id === picked.id
          ? "nuclear"
          : lastCastSession?.changedHex?.id === picked.id
            ? "changed"
            : "";
    setCurrentHex(picked);
    setIsFallbackArt(false);
    setViewRole(matchedRole);
    triggerSlideAnim();
    resultBoxRef.current?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  };

  const filteredHexagrams = useMemo(
    () =>
      filterIchingHexagrams(ICHING_HEXAGRAMS, {
        query: searchQuery,
        status: statusFilter,
        element: elementFilter,
      }),
    [searchQuery, statusFilter, elementFilter]
  );

  const nuclearForCurrent = useMemo(
    () => computeNuclearHexagram(currentHex?.lines),
    [currentHex]
  );

  const isViewingPrimaryCast =
    Boolean(lastCastSession) &&
    viewRole === "primary" &&
    lastCastSession.primaryHex.id === currentHex.id;

  const movingSet = useMemo(
    () => new Set(isViewingPrimaryCast ? lastCastSession.movingIndices : []),
    [isViewingPrimaryCast, lastCastSession]
  );

  const throwsByIdx = useMemo(() => {
    if (stepThrows.length > 0) {
      return new Map(stepThrows.map((t) => [t.hao - 1, t]));
    }
    if (isViewingPrimaryCast && lastCastSession?.throws) {
      return new Map(lastCastSession.throws.map((t) => [t.hao - 1, t]));
    }
    return new Map();
  }, [stepThrows, isViewingPrimaryCast, lastCastSession]);

  const yangCount = currentHex.lines.filter((b) => b === 1).length;
  const rolePrefix =
    viewRole === "changed"
      ? "Quẻ Biến • "
      : viewRole === "nuclear"
        ? "Quẻ Hỗ • "
        : viewRole === "primary"
          ? "Quẻ Chủ • "
          : "";

  const isStepInProgress = castMode === "step" && stepThrows.length > 0 && stepThrows.length < 6;
  const hasCompleteCast = Boolean(lastCastSession?.throws && lastCastSession.throws.length === 6);

  const handleRequestSave = useCallback(() => {
    if (!hasCompleteCast) return;
    if (!isAuthenticated) {
      const returnUrl = `${location.pathname}${location.search}`;
      navigate(`/dang-nhap?from=${encodeURIComponent(returnUrl)}`);
      return;
    }
    setSavedNotice("");
    setIsSaveOpen(true);
  }, [hasCompleteCast, isAuthenticated, location.pathname, location.search, navigate]);

  const savePayload = useMemo(() => {
    if (!hasCompleteCast) return null;
    return {
      lines: lastCastSession.throws.map((t) => Number(t.score)),
      castMode,
      ...(lastCastSession.castAt ? { castAt: lastCastSession.castAt } : {}),
    };
  }, [hasCompleteCast, lastCastSession, castMode]);

  const defaultSaveTitle = useMemo(() => {
    if (!hasCompleteCast || !lastCastSession?.primaryHex) return "";
    const p = lastCastSession.primaryHex;
    const transPart = lastCastSession.changedHex
      ? ` → Biến #${lastCastSession.changedHex.numberStr} ${lastCastSession.changedHex.shortName}`
      : " (Quẻ Tĩnh)";
    return `Quẻ #${p.numberStr} ${p.fullName}${transPart}`;
  }, [hasCompleteCast, lastCastSession]);

  const ichingNarration = useMemo(
    () =>
      buildReadableNarration([
        `${rolePrefix}Quẻ số ${currentHex.id}: ${currentHex.fullName}${
          currentHex.alias ? `, ${currentHex.alias}` : ""
        }. Đánh giá ${currentHex.statusLabel}, ngũ hành ${currentHex.elementLabel}.`,
        `Ngoại quái ${currentHex.upper.name}${
          currentHex.upper.nature ? ` tượng ${currentHex.upper.nature}` : ""
        }, nội quái ${currentHex.lower.name}${
          currentHex.lower.nature ? ` tượng ${currentHex.lower.nature}` : ""
        }.`,
        currentHex.coupletOpening || currentHex.coupletClosing
          ? [currentHex.coupletOpening, currentHex.coupletClosing].filter(Boolean).join(". ")
          : "",
        { heading: "Thoán từ", text: currentHex.judgment },
        { heading: "Tượng từ", text: currentHex.symbolism },
        { heading: "Diễn giải và lời khuyên ứng dụng", text: currentHex.advice },
      ]),
    [currentHex, rolePrefix]
  );

  return (
    <div className="util-subpanel" data-subpanel="iching" onMouseMove={handleMouseMove}>
      {readingIdParam && hydratedReading?.feature === "iching" ? (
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
              Đổi quẻ đã lưu
            </button>
            <button
              type="button"
              className="saved-reading-card__btn"
              onClick={() => {
                setSearchParams(
                  (prev) => {
                    const next = new URLSearchParams(prev);
                    next.delete("readingId");
                    if (!next.get("tab")) next.set("tab", "divination");
                    if (!next.get("tool")) next.set("tool", "iching");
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

      <div className="util-card util-divination-card">
        <header className="util-card__head">
          <div>
            <span className="util-header__eyebrow">
              <img
                src="/assets/icons/ying-yang-2.svg"
                alt=""
                aria-hidden="true"
                className="util-header__eyebrow-icon icon"
              />
              <span>Chu Dịch Lục Thập Tứ Quái • 64 Lá Bài Chuẩn Văn Vương</span>
            </span>
            <h2 className="util-card__title">Gieo Quẻ Kinh Dịch (3 Đồng Xu Lục Hào)</h2>
            <p className="util-card__sub">
              Tĩnh tâm nghĩ về điều cần hỏi, nhấn Gieo Quẻ để tung 3 đồng xu 3D lập Quẻ Chủ – Quẻ Hỗ
              – Quẻ Biến hoặc tra cứu trọn bộ 64 quẻ bên dưới
            </p>
          </div>
          <span
            className="util-card__tag"
            id="ic-head-status"
            data-status-code={currentHex.statusCode}
          >
            Quẻ #{currentHex.numberStr} • {currentHex.statusLabel}
          </span>
        </header>

        {/* ==================== TẦNG 1: WORKSPACE BENTO KHÓA PHẲNG 2 CỘT ==================== */}
        <article
          ref={resultBoxRef}
          className={`util-iching-bento${isSliding ? " is-sliding" : ""}`}
          id="ic-result-box"
          aria-live="polite"
          aria-atomic="true"
          data-hex-id={currentHex.numberStr}
          data-hex-slug={currentHex.cardSlug}
          data-element={currentHex.element}
          data-status-code={currentHex.statusCode}
        >
          {/* CỘT TRÁI: THẺ BÀI 2:3 + THANH HÀNH ĐỘNG */}
          <div className="util-ic-poster-col">
            <figure
              className={`util-ic-poster${isFallbackArt ? " is-fallback-art" : ""}`}
              id="ic-hex-stage"
              data-hex-num={currentHex.id}
              role="button"
              tabIndex={0}
              aria-haspopup="dialog"
              aria-label={`Phóng to lá bài Quẻ #${currentHex.numberStr}: ${currentHex.fullName}`}
              title="Bấm hoặc nhấn Enter để phóng to ảnh lá bài"
              onClick={openCurrentLightbox}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openCurrentLightbox();
                }
              }}
            >
              <img
                id="ic-hex-card-img"
                src={isFallbackArt ? currentHex.fallbackSvgUrl : currentHex.cardImgUrl}
                alt={currentHex.cardAlt}
                width={CARD_IMG_WIDTH}
                height={CARD_IMG_HEIGHT}
                decoding="async"
                onError={() => {
                  if (!isFallbackArt) setIsFallbackArt(true);
                }}
              />
              <figcaption className="util-ic-poster__zoom" aria-hidden="true">
                <span className="util-ico util-ico--search" aria-hidden="true" />
                <span>Phóng to lá bài</span>
              </figcaption>
            </figure>

            <div className="util-ic-poster-actions">
              <button
                type="button"
                className="btn util-btn util-btn--outline util-btn--sm"
                onClick={() => openHexModal(currentHex)}
              >
                <span className="util-ico util-ico--search" aria-hidden="true" />
                <span>Xem nhanh</span>
              </button>
              <Link
                to={currentHex.detailTo}
                className="btn util-btn util-btn--primary util-btn--sm"
                id="ic-detail-page-link"
              >
                <span>Trang chi tiết</span>
                <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/* CỘT PHẢI: GIEO XU + ĐỊNH DANH & 6 HÀO + DẢI 4 THÔNG SỐ + LUẬN GIẢI */}
          <div className="util-iching-cards-stack">
            {/* Hàng 1: Thanh Gieo 3 Đồng Xu 3D, Chế độ gieo & Lịch sử */}
            <div className="util-ic-cast-strip">
              <div className="util-ic-mode-row">
                <SlidingPills
                  value={castMode}
                  onChange={handleCastModeChange}
                  options={CAST_MODE_OPTIONS}
                  size="sm"
                  ariaLabel="Chọn chế độ gieo quẻ Kinh Dịch"
                  idPrefix="ic-cast-mode"
                />
                {isStepInProgress ? (
                  <button
                    type="button"
                    className="util-al-quick-chip"
                    onClick={() => {
                      setStepThrows([]);
                      setCastStatusText("Đã làm mới phiên gieo từng hào — bắt đầu lại từ Hào 1");
                    }}
                  >
                    Làm lại từ Hào 1
                  </button>
                ) : null}
              </div>

              <div className="util-ic-cast-strip__row">
                <div className="util-ic-cast-strip__left">
                  <div
                    className="util-coins-stage util-coins-stage--compact"
                    id="ic-coins-stage"
                    aria-hidden="true"
                  >
                    {coinFaces.map((face, idx) => (
                      <div
                        key={`coin-${idx}`}
                        className={`util-coin${isTossing ? " is-tossing" : ""}`}
                        data-coin-idx={idx}
                        data-face={face}
                      >
                        <div className="util-coin__inner">
                          <span className="util-coin__face util-coin__face--yang">
                            <img
                              src="/assets/icons/iching/coin-yang.svg"
                              alt=""
                              width={128}
                              height={128}
                              decoding="async"
                            />
                          </span>
                          <span className="util-coin__face util-coin__face--yin">
                            <img
                              src="/assets/icons/iching/coin-yin.svg"
                              alt=""
                              width={128}
                              height={128}
                              decoding="async"
                            />
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <span className="util-ic-cast-strip__status" id="ic-cast-state-text">
                    {castStatusText}
                  </span>
                </div>

                <div className="util-ic-cast-strip__actions">
                  <button
                    type="button"
                    className="btn util-btn util-btn--primary util-btn--sm"
                    id="ic-cast-btn"
                    disabled={isTossing}
                    onClick={handleCastClick}
                  >
                    <img
                      src="/assets/icons/ying-yang-2.svg"
                      alt=""
                      aria-hidden="true"
                      className="util-btn__svg-icon"
                    />
                    <span>
                      {castMode === "step"
                        ? `Gieo Hào ${stepThrows.length + 1} / 6`
                        : "Gieo Quẻ Ngay"}
                    </span>
                  </button>
                  {hasCompleteCast ? (
                    <button
                      type="button"
                      className="btn util-btn util-btn--outline util-btn--sm"
                      id="ic-save-reading-btn"
                      onClick={handleRequestSave}
                    >
                      <span>Lưu quẻ</span>
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn util-btn util-btn--outline util-btn--sm"
                    id="ic-saved-drawer-btn"
                    onClick={() => setIsDrawerOpen(true)}
                  >
                    <span>Quẻ đã lưu</span>
                  </button>
                  <button
                    type="button"
                    className="btn util-btn util-btn--outline util-btn--sm"
                    id="ic-jump-catalog-btn"
                    onClick={() =>
                      catalogRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" })
                    }
                  >
                    <span>64 Quẻ</span>
                    <i className="util-ico util-ico--sm util-ico--arrow-down" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {historyIds.length > 0 ? (
                <div className="util-ic-history" id="ic-history-wrap">
                  <span className="util-ic-history__label">Vừa gieo:</span>
                  <div
                    className="util-ic-history__list"
                    id="ic-history-list"
                    role="group"
                    aria-label="Các quẻ vừa gieo gần đây"
                  >
                    {historyIds.map((id) => {
                      const hex = ICHING_BY_ID.get(id);
                      if (!hex) return null;
                      const isCur = currentHex.id === hex.id;
                      return (
                        <button
                          key={hex.id}
                          type="button"
                          className={`util-al-quick-chip${isCur ? " is-active" : ""}`}
                          aria-pressed={isCur}
                          title={`Xem lại Quẻ #${hex.numberStr}: ${hex.fullName}`}
                          onClick={() => handleSelectHistory(hex.id)}
                        >
                          #{hex.numberStr} {hex.shortName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Hàng 2: Tên Quẻ & Từ khóa (Trái) | Đồ Hình 6 Hào (Phải) */}
            <div className="util-ic-mid-bento">
              <div className="util-div-detail-card util-ic-identity-card">
                <div className="util-div-detail-card__head">
                  <span
                    className="util-iching-result__num"
                    id="ic-hex-number"
                    data-status-code={currentHex.statusCode}
                  >
                    {rolePrefix}Quẻ #{currentHex.numberStr} • {currentHex.statusLabel}
                  </span>
                  <span className="util-ic-hanzi-badge" id="ic-hex-hanzi" lang="zh-Hant">
                    {currentHex.hanziFull || currentHex.hanziShort}
                  </span>
                </div>

                <h3 className="util-iching-result__name" id="ic-hex-name">
                  {currentHex.fullName}
                  {currentHex.alias ? ` (${currentHex.alias})` : ""}
                </h3>

                {currentHex.hexagramImages.length > 0 ? (
                  <div
                    className="util-ic-tags-row"
                    id="ic-hex-images"
                    aria-label="Tượng quẻ cổ học"
                  >
                    {currentHex.hexagramImages.map((txt) => (
                      <span key={txt} className="util-ic-omen-pill">
                        <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                        <span>{txt}</span>
                      </span>
                    ))}
                  </div>
                ) : null}

                <ul
                  className="util-ic-keywords"
                  id="ic-hex-keywords"
                  aria-label="Từ khóa cốt lõi của quẻ"
                >
                  {currentHex.keywords.map((kw) => (
                    <li key={kw} className="util-ic-keyword">
                      #{kw}
                    </li>
                  ))}
                </ul>

                {currentHex.coupletOpening || currentHex.coupletClosing ? (
                  <blockquote className="util-ic-couplet" id="ic-hex-couplet">
                    <p id="ic-couplet-opening">“{currentHex.coupletOpening}”</p>
                    <p id="ic-couplet-closing">{currentHex.coupletClosing}</p>
                  </blockquote>
                ) : null}
              </div>

              <aside className="util-div-detail-card util-ic-structure-box" aria-label="Đồ hình 6 hào">
                <div className="util-div-detail-card__head">
                  <strong>
                    {isStepInProgress
                      ? `Đang lập hào (${stepThrows.length}/6)`
                      : "Đồ Hình Lục Hào"}
                  </strong>
                  <span className="util-ic-structure-card__code" id="ic-line-code">
                    {isStepInProgress
                      ? `${stepThrows.map((t) => t.bit).join("")}${"·".repeat(6 - stepThrows.length)}`
                      : currentHex.lineCode}
                  </span>
                </div>

                <div className="util-ic-structure-card__lines" id="ic-lines-visual">
                  {[5, 4, 3, 2, 1, 0].map((bottomIdx) => {
                    const haoNum = bottomIdx + 1;
                    const stepThrow = isStepInProgress ? throwsByIdx.get(bottomIdx) : null;
                    if (isStepInProgress && !stepThrow) {
                      return (
                        <div key={`hao-empty-${haoNum}`} className="util-ic-hao-row is-pending">
                          <span className="util-ic-hao-row__num">H{haoNum}</span>
                          <div className="util-ic-hao-placeholder" aria-hidden="true" />
                          <span className="util-ic-hao-row__type">Chờ gieo</span>
                        </div>
                      );
                    }

                    const bit = isStepInProgress ? stepThrow.bit : currentHex.lines[bottomIdx];
                    const isMoving = isStepInProgress
                      ? stepThrow.moving
                      : movingSet.has(bottomIdx);
                    const throwInfo = throwsByIdx.get(bottomIdx);
                    const typeLabel = isMoving
                      ? `${bit === 1 ? "Dương" : "Âm"} • ${throwInfo?.score || (bit === 1 ? 9 : 6)}`
                      : bit === 1
                        ? "Dương"
                        : "Âm";

                    return (
                      <div
                        key={`hao-${haoNum}-${currentHex.id}-${stepThrows.length}`}
                        className={`util-ic-hao-row${isMoving ? " is-moving" : ""}`}
                      >
                        <span className="util-ic-hao-row__num">H{haoNum}</span>
                        <div
                          className={`util-hex-line ${
                            bit === 1 ? "util-hex-line--yang" : "util-hex-line--yin"
                          }`}
                          style={{ animationDelay: `${(bottomIdx * 0.05).toFixed(2)}s` }}
                        >
                          {bit === 1 ? <span /> : (
                            <>
                              <span />
                              <span />
                            </>
                          )}
                        </div>
                        <span className="util-ic-hao-row__type">
                          {isMoving ? <i className="util-ic-hao-row__dot" aria-hidden="true" /> : null}
                          <span>{typeLabel}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Thanh chuyển Quẻ Chủ – Quẻ Hỗ – Quẻ Biến */}
                <div className="util-ic-changed-bar" id="ic-changed-hex-bar">
                  {lastCastSession && viewRole ? (
                    <>
                      <span className="util-ic-changed-bar__meta">
                        {lastCastSession.movingIndices.length > 0
                          ? `Động ${lastCastSession.movingIndices.map((i) => `H${i + 1}`).join(", ")}`
                          : "Quẻ Tĩnh (không hào động)"}
                      </span>
                      <div className="util-ic-role-pills">
                        <button
                          type="button"
                          className={`util-ic-changed-bar__btn${
                            viewRole === "primary" ? " is-active" : " util-ic-changed-bar__btn--back"
                          }`}
                          onClick={() => handleSwitchRole("primary")}
                        >
                          <span>Chủ #{lastCastSession.primaryHex.numberStr}</span>
                        </button>
                        {lastCastSession.nuclearHex ? (
                          <button
                            type="button"
                            className={`util-ic-changed-bar__btn${
                              viewRole === "nuclear" ? " is-active" : " util-ic-changed-bar__btn--back"
                            }`}
                            onClick={() => handleSwitchRole("nuclear")}
                            title={`Quẻ Hỗ: #${lastCastSession.nuclearHex.numberStr} ${lastCastSession.nuclearHex.fullName}`}
                          >
                            <span>Hỗ #{lastCastSession.nuclearHex.numberStr}</span>
                          </button>
                        ) : null}
                        {lastCastSession.changedHex ? (
                          <button
                            type="button"
                            className={`util-ic-changed-bar__btn${
                              viewRole === "changed" ? " is-active" : ""
                            }`}
                            onClick={() => handleSwitchRole("changed")}
                            title={`Quẻ Biến: #${lastCastSession.changedHex.numberStr} ${lastCastSession.changedHex.fullName}`}
                          >
                            <span>Biến #{lastCastSession.changedHex.numberStr}</span>
                          </button>
                        ) : null}
                      </div>
                    </>
                  ) : nuclearForCurrent ? (
                    <>
                      <span className="util-ic-changed-bar__note">Quẻ Hỗ (nội hàm):</span>
                      <button
                        type="button"
                        className="util-ic-changed-bar__btn util-ic-changed-bar__btn--back"
                        onClick={() => {
                          setCurrentHex(nuclearForCurrent);
                          setIsFallbackArt(false);
                          setViewRole("");
                          triggerSlideAnim();
                        }}
                      >
                        <span>
                          #{nuclearForCurrent.numberStr} {nuclearForCurrent.shortName}
                        </span>
                        <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
                      </button>
                    </>
                  ) : null}
                </div>
              </aside>
            </div>

            {/* Hàng 3: Dải 4 Thông Số Lớn */}
            <div className="util-ic-stats-strip" aria-label="Thông số cấu trúc quẻ">
              <div className="util-ic-stat-tile">
                <span>Ngoại quái (Trên)</span>
                <strong id="ic-upper-trigram">
                  {currentHex.upper.symbol} {currentHex.upper.name}
                  {currentHex.upper.nature ? ` • ${currentHex.upper.nature}` : ""}
                </strong>
              </div>
              <div className="util-ic-stat-tile">
                <span>Nội quái (Dưới)</span>
                <strong id="ic-lower-trigram">
                  {currentHex.lower.symbol} {currentHex.lower.name}
                  {currentHex.lower.nature ? ` • ${currentHex.lower.nature}` : ""}
                </strong>
              </div>
              <div className="util-ic-stat-tile">
                <span>Ngũ hành quẻ</span>
                <strong id="ic-hex-element-label">{currentHex.elementLabel}</strong>
              </div>
              <div className="util-ic-stat-tile">
                <span>Tỷ lệ Âm / Dương</span>
                <strong id="ic-hex-ratio">
                  {yangCount} Dương • {6 - yangCount} Âm
                </strong>
              </div>
            </div>

            {/* Hàng 4: Khối Luận Giải Liền Mạch */}
            <div className="util-ic-meaning-grid">
              <div className="util-div-detail-card">
                <strong>Thoán Từ (Lời quẻ)</strong>
                <p id="ic-hex-judgment">{currentHex.judgment}</p>
              </div>
              <div className="util-div-detail-card">
                <strong>Tượng Từ (Lời tượng)</strong>
                <p id="ic-hex-image">{currentHex.symbolism}</p>
              </div>
            </div>

            <div className="util-div-detail-card util-div-detail-card--highlight">
              <strong>Diễn giải &amp; Lời khuyên ứng dụng</strong>
              <p id="ic-hex-advice">{currentHex.advice}</p>
              <ArticleTtsBar
                compact
                title={`${rolePrefix}Quẻ #${currentHex.numberStr}: ${currentHex.fullName}`}
                text={ichingNarration}
                label="Nghe luận giải quẻ"
                sourceKey={`iching-${currentHex.id}-${viewRole || "base"}`}
              />
            </div>
          </div>
        </article>

        {/* ==================== TẦNG 2: BẢNG TRA CỨU 64 LÁ BÀI ==================== */}
        <section
          ref={catalogRef}
          className="util-iching-catalog"
          id="ic-catalog-section"
          aria-labelledby="ic-catalog-heading"
        >
          <header className="util-card__head">
            <div>
              <h3 className="util-card__title" id="ic-catalog-heading">
                Bảng Tra Cứu Trọn Bộ 64 Lá Bài Kinh Dịch
              </h3>
              <p className="util-card__sub">
                Bấm vào bất kỳ lá bài nào để xem nhanh luận giải trong hộp thoại, hoặc giữ Ctrl +
                Click để mở thẳng trang chi tiết 64 quẻ
              </p>
            </div>

            <div className="util-iching-catalog__tools">
              <div className="util-search-wrap" role="search">
                <label htmlFor="ic-search-input" className="util-sr-only">
                  Tìm kiếm trong 64 quẻ Kinh Dịch
                </label>
                <input
                  type="search"
                  id="ic-search-input"
                  className="util-field__input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm số, tên, Hán tự hoặc từ khóa: 14, Đại Hữu, Càn, 乾..."
                />
              </div>
              <span className="util-card__tag" id="ic-catalog-count">
                {filteredHexagrams.length} / {ICHING_HEXAGRAMS.length} quẻ
              </span>
              <Link to="/kinh-dich" className="btn util-btn util-btn--outline util-btn--sm">
                <span>Trang 64 Quẻ</span>
                <i className="util-ico util-ico--sm util-ico--arrow-up-right" aria-hidden="true" />
              </Link>
            </div>
          </header>

          <div className="util-ic-filter-bar">
            <div
              className="util-ic-filter-group"
              id="ic-status-filters"
              role="group"
              aria-label="Lọc 64 quẻ theo cát hung"
            >
              {ICHING_STATUS_FILTERS.map((opt) => {
                const active = statusFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`util-subfilter-btn${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    onClick={() => setStatusFilter(opt.id)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div
              className="util-ic-filter-group"
              id="ic-element-filters"
              role="group"
              aria-label="Lọc 64 quẻ theo Ngũ Hành"
            >
              {ICHING_ELEMENT_FILTERS.map((opt) => {
                const active = elementFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`util-al-quick-chip${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    onClick={() => setElementFilter(opt.id)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="util-iching-catalog-grid"
            id="ic-catalog-grid"
            role="group"
            aria-label="Danh sách 64 lá bài Kinh Dịch"
          >
            {filteredHexagrams.length === 0 ? (
              <div className="util-catalog-empty">
                <p>Không tìm thấy quẻ Kinh Dịch nào khớp bộ lọc hiện tại.</p>
                <button
                  type="button"
                  className="btn util-btn util-btn--outline util-btn--sm"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("all");
                    setElementFilter("all");
                  }}
                >
                  Đặt lại bộ lọc (64 quẻ)
                </button>
              </div>
            ) : (
              filteredHexagrams.map((h, idx) => {
                const isCur = currentHex.id === h.id;
                const edgeCls = getGridTooltipEdgeClass(idx, 4);
                const tipDesc =
                  h.coupletOpening && h.coupletClosing
                    ? `“${h.coupletOpening} — ${h.coupletClosing}”. ${h.advice || h.judgment}`
                    : h.advice || h.judgment || h.symbolism;

                return (
                  <Link
                    key={h.id}
                    to={h.detailTo}
                    className={`util-hex-card has-bento-tooltip has-bento-tooltip--delayed${edgeCls}${
                      isCur ? " is-current-highlight" : ""
                    }`}
                    data-hex-num={h.id}
                    data-element={h.element}
                    data-status-code={h.statusCode}
                    aria-current={isCur ? "true" : undefined}
                    aria-label={`Quẻ #${h.numberStr} ${h.fullName} (${h.statusLabel})`}
                    onClick={(e) => {
                      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button === 1) {
                        return;
                      }
                      e.preventDefault();
                      setCurrentHex(h);
                      setIsFallbackArt(false);
                      setViewRole("");
                      openHexModal(h);
                    }}
                  >
                    <div className="util-hex-card__thumb">
                      <img
                        src={h.cardImgUrl}
                        alt={h.cardAlt}
                        width={CARD_IMG_WIDTH}
                        height={CARD_IMG_HEIGHT}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          if (e.currentTarget.dataset.fbApplied) return;
                          e.currentTarget.dataset.fbApplied = "1";
                          e.currentTarget.src = h.fallbackSvgUrl;
                          e.currentTarget
                            .closest(".util-hex-card__thumb")
                            ?.classList.add("is-fallback-svg");
                        }}
                      />
                    </div>

                    <div className="util-hex-card__body">
                      <div className="util-hex-card__meta">
                        <div className="util-hex-card__meta-left">
                          <span className="util-tr-card__num">#{h.numberStr}</span>
                          <span className="util-hex-card__trigrams">
                            {h.upper.symbol} {h.upper.name} • {h.lower.symbol} {h.lower.name}
                          </span>
                        </div>
                        <span
                          className="util-hex-card__status-tag"
                          data-status-code={h.statusCode}
                        >
                          {h.statusLabel}
                        </span>
                      </div>
                      <div className="util-hex-card__title-row">
                        <strong className="util-hex-card__title">{h.fullName}</strong>
                        {h.hanziShort ? (
                          <span className="util-hex-card__hanzi" lang="zh-Hant">
                            {h.hanziShort}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <span className="bento-tooltip" role="tooltip">
                      <strong className="bento-tooltip__title">
                        #{h.numberStr} {h.fullName} • {h.statusLabel}
                      </strong>
                      <span className="bento-tooltip__desc">{tipDesc}</span>
                      <span className="bento-tooltip__hint">
                        Bấm xem nhanh • Ctrl+Click mở chi tiết
                      </span>
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </section>
      </div>

      <SaveReadingModal
        open={isSaveOpen}
        onClose={() => setIsSaveOpen(false)}
        feature="iching"
        defaultTitle={defaultSaveTitle}
        inputPayload={savePayload}
        onSaved={(reading, msg) => {
          setSavedNotice(msg || `Đã lưu "${reading?.title || "quẻ Kinh Dịch"}" vào Hồ sơ.`);
        }}
      />

      <SavedReadingsDrawer
        open={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        feature="iching"
        activeReadingId={readingIdParam}
        onSelectReading={(item) => {
          setSearchParams({
            tab: "divination",
            tool: "iching",
            readingId: item.id,
          });
        }}
      />
    </div>
  );
}

export default IChingPanel;
