"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArticleTtsBar, SlidingPills } from "@/components/bento/index.js";
import { buildReadableNarration } from "@/features/ai/utils/ttsTextNormalizer.js";
import {
  CARD_IMG_HEIGHT,
  CARD_IMG_WIDTH,
  pad,
  playDivinationSound,
} from "../utils/utilCore.js";
import {
  TAROT_BACK_IMG,
  TAROT_DECK,
  TAROT_ELEMENT_FILTERS,
  TAROT_ELEMENT_META,
  TAROT_FAN_COUNT,
  TAROT_SPREAD_SLOTS,
  TAROT_SUIT_FILTERS,
  TAROT_SUIT_META,
  dealTarotFanSpread,
  filterTarotDeck,
  getDefaultTarotCard,
  getGridTooltipEdgeClass,
  getSecureUint32,
  resolveTarotYesNoHint,
} from "../utils/divinationUtils.js";

const TAROT_HISTORY_KEY = "feng_shui_util_tarot_history_v1";

const SPREAD_MODE_OPTIONS = [
  { value: "one", label: "Trải 1 lá • Thông điệp" },
  { value: "three", label: "Trải 3 lá • Quá khứ – Hiện tại – Tương lai" },
];

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)
  );
}

/**
 * TarotPanel — Port 1:1 Mục 4.2 Tarot 78 Lá (util-tarot.html + util-tarot.js + _util-tarot.scss):
 * - Quạt 9 lá tách riêng Tráo Bộ Bài (3 pha gom-chẻ-trải) & Rút bài trực tiếp trên quạt.
 * - Hỗ trợ trải 1 lá (mặc định 1:1) và trải 3 lá (Quá khứ – Hiện tại – Tương lai).
 * - Hiệu ứng lật 3D (Xuôi / Ngược), Lightbox phóng to giữ chiều Ngược, 2x2 Khía cạnh + 4 Thông số nhanh.
 * - Kho tra cứu 78 lá bài kèm tìm kiếm không dấu, lọc 5 Bộ & 4 Nguyên tố, mở luận giải 2 chiều trong BentoModal.
 */
export function TarotPanel({ onOpenDetailModal, onOpenLightbox }) {
  const defaultCard = useMemo(() => getDefaultTarotCard(), []);
  const [spreadMode, setSpreadMode] = useState("one"); // "one" | "three"
  const [fanSpread, setFanSpread] = useState([]);
  const [deckState, setDeckState] = useState("idle"); // "idle" | "shuffling" | "ready"
  const [activeFanIdx, setActiveFanIdx] = useState(-1);
  const [pickedFanIndices, setPickedFanIndices] = useState([]); // Dùng khi trải 3 lá
  const [threeSlots, setThreeSlots] = useState([null, null, null]);
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);

  const [currentCard, setCurrentCard] = useState(defaultCard);
  const [currentOrient, setCurrentOrient] = useState("upright");
  const [isFlipped, setIsFlipped] = useState(true);
  const [isShuffling, setIsShuffling] = useState(false);
  const [isFlipping, setIsFlipping] = useState(false);
  const [isSliding, setIsSliding] = useState(false);
  const [deckStatus, setDeckStatus] = useState(
    "Bộ bài 78 lá đã trải sẵn — chạm chọn 1 lá trên quạt để lật mở, hoặc bấm Tráo Bộ Bài để làm ván mới"
  );
  const [drawHistory, setDrawHistory] = useState([]);

  // Bộ lọc thư viện 78 lá
  const [searchQuery, setSearchQuery] = useState("");
  const [suitFilter, setSuitFilter] = useState("all");
  const [elemFilter, setElemFilter] = useState("all");

  const shuffleTimerRef = useRef(null);
  const flipTimerRef = useRef(null);
  const catalogRef = useRef(null);

  // Chia quạt ngẫu nhiên & đọc lịch sử chỉ sau mount (tránh lệch SSR Hydration #418)
  useEffect(() => {
    setFanSpread(dealTarotFanSpread(TAROT_DECK, TAROT_FAN_COUNT));
    try {
      const raw = window.localStorage.getItem(TAROT_HISTORY_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const clean = parsed.slice(0, 5);
        setDrawHistory(clean);
        const first = clean[0];
        const found = TAROT_DECK.find((c) => Number(c.id) === Number(first?.id));
        if (found) {
          setCurrentCard(found);
          setCurrentOrient(first?.orient === "reversed" ? "reversed" : "upright");
        }
      }
    } catch (_err) {
      // Bỏ qua lỗi localStorage
    }
    return () => {
      if (shuffleTimerRef.current) window.clearTimeout(shuffleTimerRef.current);
      if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
    };
  }, []);

  const persistHistory = useCallback((cardId, orient) => {
    setDrawHistory((prev) => {
      const next = [{ id: cardId, orient }, ...prev.filter((item) => item.id !== cardId)].slice(
        0,
        5
      );
      try {
        window.localStorage.setItem(TAROT_HISTORY_KEY, JSON.stringify(next));
      } catch (_err) {
        // Bỏ qua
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

  const displayCard = useCallback(
    (card, orient = "upright", { animateFlip = false, animateSlide = false } = {}) => {
      if (!card) return;
      const safeOrient = orient === "reversed" ? "reversed" : "upright";

      if (animateFlip && !prefersReducedMotion()) {
        setIsFlipping(true);
        setIsFlipped(false);
        if (typeof Image !== "undefined") {
          const preload = new Image();
          preload.src = card.imgUrl;
        }
        if (flipTimerRef.current) window.clearTimeout(flipTimerRef.current);
        flipTimerRef.current = window.setTimeout(() => {
          setCurrentCard(card);
          setCurrentOrient(safeOrient);
          window.requestAnimationFrame(() => {
            setIsFlipped(true);
            triggerSlideAnim();
            setIsFlipping(false);
          });
        }, 260);
      } else {
        setCurrentCard(card);
        setCurrentOrient(safeOrient);
        setIsFlipped(true);
        if (animateSlide) triggerSlideAnim();
      }
    },
    [triggerSlideAnim]
  );

  const openTarotModal = useCallback(
    (card, orient = "upright") => {
      if (!card || !onOpenDetailModal) return;
      const suitInfo = TAROT_SUIT_META[card.suitKey] || TAROT_SUIT_META.major;
      const elemInfo = TAROT_ELEMENT_META[card.element] || TAROT_ELEMENT_META.fire;
      const isRev = orient === "reversed";
      const side = card[isRev ? "reversed" : "upright"] || card.upright || {};
      const altSide = card[isRev ? "upright" : "reversed"] || {};
      const titleVi = card.name?.vi || "";
      const titleEn = card.name?.en || "";

      onOpenDetailModal({
        category: `${suitInfo.label} • ${suitInfo.en}`,
        title: `${card.label}. ${titleVi} (${titleEn})`,
        visual: {
          iconSrc: card.imgUrl,
          fallbackSrc: TAROT_BACK_IMG,
          alt: `${titleVi} (${titleEn}) - ${isRev ? "Chiều Ngược" : "Chiều Xuôi"}`,
          imgClassName: `util-modal-card-img${isRev ? " is-reversed" : ""}`,
          label: isRev ? "Chiều Ngược (Reversed)" : "Chiều Xuôi (Upright)",
        },
        pills: [
          isRev ? "Lá bài Ngược" : "Lá bài Xuôi",
          suitInfo.short,
          elemInfo.label,
          `Lá #${pad(card.id)} / 78`,
        ],
        box1Title: "Giải nghĩa hiện tại & Công việc, Tài chính",
        desc: `${side.summary || ""}${
          side.aspects?.career ? ` — Công việc & Tài chính: ${side.aspects.career}` : ""
        }`.trim(),
        box2Title: `Thông điệp ứng dụng & Góc nhìn ${isRev ? "Chiều Xuôi" : "Chiều Ngược"}`,
        advice: `${side.message || ""}${
          altSide.summary
            ? ` | Khi ở ${isRev ? "Chiều Xuôi" : "Chiều Ngược"}: ${altSide.summary}`
            : ""
        }`.trim(),
        enableTts: true,
      });
    },
    [onOpenDetailModal]
  );

  const openCurrentLightbox = useCallback(() => {
    if (!currentCard || !onOpenLightbox) return;
    const isRev = currentOrient === "reversed";
    const titleVi = currentCard.name?.vi || "";
    const titleEn = currentCard.name?.en || "";
    const orientLabel = isRev ? "Chiều Ngược (Reversed)" : "Chiều Xuôi (Upright)";
    onOpenLightbox({
      src: currentCard.imgUrl,
      alt: `Lá bài Tarot ${currentCard.label} - ${titleVi} (${titleEn}) - ${orientLabel}`,
      caption: `${currentCard.label}. ${titleVi} (${titleEn}) • ${orientLabel}`,
      reversed: isRev,
    });
  }, [currentCard, currentOrient, onOpenLightbox]);

  const handleSpreadModeChange = (nextMode) => {
    if (isShuffling || isFlipping) return;
    setSpreadMode(nextMode);
    setActiveFanIdx(-1);
    setPickedFanIndices([]);
    setThreeSlots([null, null, null]);
    setActiveSlotIdx(0);
    setDeckStatus(
      nextMode === "three"
        ? "Chế độ Trải 3 lá: chạm lần lượt 3 lá trên quạt cho Quá khứ → Hiện tại → Tương lai"
        : "Bộ bài 78 lá đã trải sẵn — chạm chọn 1 lá trên quạt để lật mở, hoặc bấm Tráo Bộ Bài để làm ván mới"
    );
  };

  // Hành động 1: CHỈ TRÁO BỘ BÀI (Gom tụ -> Chẻ đôi -> Trải quạt)
  const handleShuffleDeck = () => {
    if (isShuffling) return;
    setIsShuffling(true);
    setActiveFanIdx(-1);
    setPickedFanIndices([]);
    if (spreadMode === "three") {
      setThreeSlots([null, null, null]);
      setActiveSlotIdx(0);
    }
    setDeckStatus("Đang gom tụ & xào trộn 78 lá bài Tarot...");
    playDivinationSound("shuffle");

    if (!prefersReducedMotion()) {
      setDeckState("idle");
      window.requestAnimationFrame(() => setDeckState("shuffling"));
    }

    const freshFan = dealTarotFanSpread(TAROT_DECK, TAROT_FAN_COUNT);
    setFanSpread(freshFan);

    const delayMs = prefersReducedMotion() ? 60 : 1160;
    if (shuffleTimerRef.current) window.clearTimeout(shuffleTimerRef.current);
    shuffleTimerRef.current = window.setTimeout(() => {
      setDeckState(prefersReducedMotion() ? "idle" : "ready");
      setIsShuffling(false);
      setDeckStatus(
        spreadMode === "three"
          ? "Đã tráo xong 78 lá — chọn lần lượt 3 lá trên quạt cho Quá khứ, Hiện tại và Tương lai"
          : "Đã tráo xong 78 lá — chạm chọn 1 lá bất kỳ trên quạt để lật mở thông điệp"
      );
    }, delayMs);
  };

  // Hành động 2: RÚT 1 LÁ TRÊN QUẠT (không tự xào lại quạt)
  const handlePickFromFan = (fanIdx) => {
    if (isShuffling || isFlipping) return;
    const activeSpread = fanSpread.length ? fanSpread : dealTarotFanSpread(TAROT_DECK, TAROT_FAN_COUNT);
    if (!fanSpread.length) setFanSpread(activeSpread);

    const safeIdx = Math.max(0, Math.min(activeSpread.length - 1, Number(fanIdx) || 0));
    const picked = activeSpread[safeIdx];
    if (!picked?.card) return;

    playDivinationSound("flip");
    persistHistory(picked.card.id, picked.orient);

    if (spreadMode === "three") {
      // Nếu đã đủ 3 lá hoặc chọn trùng lá đã mở -> mở lại lá đó nếu đã chọn, hoặc reset ván mới nếu đủ 3
      const existingSlot = threeSlots.findIndex((slot) => slot?.fanIdx === safeIdx);
      if (existingSlot !== -1) {
        setActiveSlotIdx(existingSlot);
        setActiveFanIdx(safeIdx);
        displayCard(threeSlots[existingSlot].card, threeSlots[existingSlot].orient, {
          animateFlip: true,
        });
        return;
      }

      const emptySlotIdx = threeSlots.findIndex((s) => s === null);
      const targetSlotIdx = emptySlotIdx === -1 ? 0 : emptySlotIdx;
      const baseSlots = emptySlotIdx === -1 ? [null, null, null] : [...threeSlots];
      const basePicked = emptySlotIdx === -1 ? [] : [...pickedFanIndices];

      baseSlots[targetSlotIdx] = {
        slotId: TAROT_SPREAD_SLOTS[targetSlotIdx].id,
        label: TAROT_SPREAD_SLOTS[targetSlotIdx].label,
        fanIdx: safeIdx,
        card: picked.card,
        orient: picked.orient,
      };
      basePicked.push(safeIdx);

      setThreeSlots(baseSlots);
      setPickedFanIndices(basePicked);
      setActiveSlotIdx(targetSlotIdx);
      setActiveFanIdx(safeIdx);
      displayCard(picked.card, picked.orient, { animateFlip: true });

      const filledCount = baseSlots.filter(Boolean).length;
      if (filledCount < 3) {
        setDeckStatus(
          `Đã mở vị trí ${TAROT_SPREAD_SLOTS[targetSlotIdx].label} (${picked.card.name?.vi}) — chọn tiếp lá cho vị trí ${TAROT_SPREAD_SLOTS[filledCount].label}`
        );
      } else {
        setDeckStatus(
          "Hoàn tất trải 3 lá Quá khứ – Hiện tại – Tương lai! Bấm từng vị trí bên dưới để xem luận giải chi tiết"
        );
      }
      return;
    }

    setActiveFanIdx(safeIdx);
    setDeckStatus(
      `Đang mở lá số ${safeIdx + 1} trên quạt (${picked.card.name?.vi}) — chạm lá khác để xem thêm hoặc bấm Tráo Bộ Bài cho ván mới`
    );
    displayCard(picked.card, picked.orient, { animateFlip: true });
  };

  const handleDrawRandom = () => {
    if (isShuffling || isFlipping) return;
    const activeSpread = fanSpread.length ? fanSpread : dealTarotFanSpread(TAROT_DECK, TAROT_FAN_COUNT);
    if (!fanSpread.length) setFanSpread(activeSpread);

    if (spreadMode === "three") {
      const remaining = activeSpread
        .map((_, idx) => idx)
        .filter((idx) => !pickedFanIndices.includes(idx));
      const pool = remaining.length > 0 ? remaining : activeSpread.map((_, idx) => idx);
      const nextIdx = pool[getSecureUint32(pool.length) % pool.length];
      handlePickFromFan(nextIdx);
      return;
    }

    let nextIdx = getSecureUint32(activeFanIdx + 7) % activeSpread.length;
    if (activeSpread.length > 1 && nextIdx === activeFanIdx) {
      nextIdx = (nextIdx + 1) % activeSpread.length;
    }
    handlePickFromFan(nextIdx);
  };

  const filteredDeck = useMemo(
    () =>
      filterTarotDeck(TAROT_DECK, {
        query: searchQuery,
        suit: suitFilter,
        element: elemFilter,
      }),
    [searchQuery, suitFilter, elemFilter]
  );

  const suitInfo = TAROT_SUIT_META[currentCard.suitKey] || TAROT_SUIT_META.major;
  const elemInfo = TAROT_ELEMENT_META[currentCard.element] || TAROT_ELEMENT_META.fire;
  const isRev = currentOrient === "reversed";
  const side = currentCard[currentOrient] || currentCard.upright || {};
  const altOrient = isRev ? "upright" : "reversed";
  const altSide = currentCard[altOrient] || {};
  const kwList = Array.isArray(side.keywords) ? side.keywords : [];
  const altKws = Array.isArray(altSide.keywords) ? altSide.keywords.slice(0, 3) : [];
  const practiceBase = isRev ? elemInfo.reversedPractice : elemInfo.uprightPractice;
  const practiceText = kwList.length
    ? `Tập trung vào tinh thần ${kwList.slice(0, 2).join(", ").toLowerCase()}. ${practiceBase}`
    : practiceBase;
  const cautionText = isRev
    ? altSide.message || altSide.summary || ""
    : altSide.aspects?.career || altSide.summary || "";
  const yesNoHint = resolveTarotYesNoHint(currentCard, currentOrient);

  const tarotNarration = useMemo(
    () =>
      buildReadableNarration([
        `Lá bài Tarot ${currentCard.label}: ${currentCard.name?.vi}, ${
          isRev ? "chiều ngược" : "chiều xuôi"
        }. Thuộc bộ ${suitInfo.label}, nguyên tố ${elemInfo.label}.`,
        { heading: "Thông điệp tổng quan và lời khuyên", text: side.message },
        { heading: "Tóm tắt năng lượng", text: side.summary },
        { heading: "Công việc và tài chính", text: side.aspects?.career },
        { heading: "Hướng ứng dụng thực tế", text: practiceText },
        {
          heading: isRev ? "Chìa khóa hóa giải" : "Điểm cần lưu tâm",
          text: cautionText,
        },
        { heading: "Gợi ý Có hoặc Không", text: yesNoHint },
      ]),
    [
      currentCard.label,
      currentCard.name?.vi,
      isRev,
      suitInfo.label,
      elemInfo.label,
      side.message,
      side.summary,
      side.aspects?.career,
      practiceText,
      cautionText,
      yesNoHint,
    ]
  );

  return (
    <div className="util-subpanel" data-subpanel="tarot">
      <div className="util-card util-divination-card">
        <header className="util-card__head">
          <div>
            <span className="util-header__eyebrow">
              <img
                src="/assets/icons/sparkle.svg"
                alt=""
                aria-hidden="true"
                className="util-header__eyebrow-icon icon"
              />
              <span>Bộ Bài Chuẩn 78 Lá • Major &amp; Minor Arcana</span>
            </span>
            <h2 className="util-card__title">Rút Bài Tarot Nhận Thông Điệp</h2>
            <p className="util-card__sub">
              Bấm Tráo Bộ Bài để xào đều 78 lá rồi chạm chọn lá úp trên quạt để lật mở 3D theo trải
              1 lá hoặc 3 lá Quá khứ – Hiện tại – Tương lai
            </p>
          </div>
          <span className="util-card__tag" id="tr-head-badge">
            {suitInfo.short} • #{pad(currentCard.id)}
          </span>
        </header>

        {/* ==================== TẦNG 1: SÂN KHẤU QUẠT BÀI 9 LÁ ==================== */}
        <div className="util-tr-deck-bar">
          <SlidingPills
            value={spreadMode}
            onChange={handleSpreadModeChange}
            options={SPREAD_MODE_OPTIONS}
            size="sm"
            ariaLabel="Chọn kiểu trải bài Tarot"
            idPrefix="tr-spread-mode"
          />

          <div
            className="util-tarot-fan"
            id="tr-deck-fan"
            data-deck-state={deckState}
            role="group"
            aria-label="Chọn lá bài Tarot đang úp"
          >
            {Array.from({ length: TAROT_FAN_COUNT }, (_, idx) => {
              const isPicked =
                spreadMode === "three"
                  ? pickedFanIndices.includes(idx)
                  : activeFanIdx === idx;
              const isEdge = idx === 0 || idx === TAROT_FAN_COUNT - 1;
              return (
                <button
                  key={`fan-${idx}`}
                  type="button"
                  className={`util-tarot-back${isEdge ? " util-tarot-back--edge" : ""}${
                    isPicked ? " is-picked" : ""
                  }`}
                  data-fan-idx={idx}
                  aria-pressed={isPicked}
                  aria-label={`Chọn lá bài số ${idx + 1}`}
                  onClick={() => handlePickFromFan(idx)}
                >
                  <img
                    src={TAROT_BACK_IMG}
                    alt=""
                    aria-hidden="true"
                    width={CARD_IMG_WIDTH}
                    height={CARD_IMG_HEIGHT}
                    loading="lazy"
                    decoding="async"
                  />
                </button>
              );
            })}
          </div>

          <p className="util-tr-deck-status" id="tr-deck-status" aria-live="polite">
            {deckStatus}
          </p>

          <div className="util-divination-actions">
            <button
              type="button"
              className="btn util-btn util-btn--primary"
              id="tr-shuffle-btn"
              disabled={isShuffling}
              onClick={handleShuffleDeck}
            >
              <i className="util-ico util-ico--shuffle" aria-hidden="true" />
              <span>Tráo Bộ Bài</span>
            </button>
            <button
              type="button"
              className="btn util-btn util-btn--secondary"
              id="tr-draw-btn"
              disabled={isShuffling || isFlipping}
              onClick={handleDrawRandom}
            >
              <i className="util-ico util-ico--sparkle" aria-hidden="true" />
              <span>{spreadMode === "three" ? "Rút Lá Kế Tiếp" : "Rút Ngẫu Nhiên"}</span>
            </button>
            <button
              type="button"
              className="btn util-btn util-btn--outline"
              id="tr-jump-catalog-btn"
              onClick={() =>
                catalogRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" })
              }
            >
              <span>Tra cứu 78 Lá Tarot</span>
              <i className="util-ico util-ico--sm util-ico--arrow-down" aria-hidden="true" />
            </button>
          </div>

          {/* 3 Ô Trải Bài Quá Khứ – Hiện Tại – Tương Lai */}
          {spreadMode === "three" ? (
            <div
              className="util-tr-spread-row"
              role="group"
              aria-label="Trải 3 lá Quá khứ – Hiện tại – Tương lai"
            >
              {TAROT_SPREAD_SLOTS.map((slotMeta, idx) => {
                const filled = threeSlots[idx];
                const isSelected = Boolean(filled) && activeSlotIdx === idx;
                return (
                  <button
                    key={slotMeta.id}
                    type="button"
                    className={`util-tr-spread-slot${filled ? " is-filled" : ""}${
                      isSelected ? " is-active" : ""
                    }`}
                    disabled={!filled}
                    onClick={() => {
                      if (!filled) return;
                      setActiveSlotIdx(idx);
                      setActiveFanIdx(filled.fanIdx);
                      displayCard(filled.card, filled.orient, { animateFlip: true });
                    }}
                  >
                    <div className="util-tr-spread-slot__head">
                      <span className="util-tr-spread-slot__step">Vị trí {idx + 1}</span>
                      <strong>{slotMeta.label}</strong>
                    </div>
                    {filled ? (
                      <div className="util-tr-spread-slot__card">
                        <img
                          src={filled.card.imgUrl}
                          alt={filled.card.name?.vi || ""}
                          width={CARD_IMG_WIDTH}
                          height={CARD_IMG_HEIGHT}
                          loading="lazy"
                          decoding="async"
                          className={filled.orient === "reversed" ? "is-reversed" : undefined}
                        />
                        <div className="util-tr-spread-slot__info">
                          <strong>
                            {filled.card.label}. {filled.card.name?.vi}
                          </strong>
                          <span>
                            {filled.orient === "reversed" ? "Chiều Ngược" : "Chiều Xuôi"}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <span className="util-tr-spread-slot__empty">{slotMeta.hint}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : null}

          {drawHistory.length > 0 ? (
            <div className="util-ic-history" id="tr-history-wrap">
              <span className="util-ic-history__label">Vừa rút:</span>
              <div
                className="util-ic-history__list"
                id="tr-history-list"
                role="group"
                aria-label="Các lá Tarot vừa rút gần đây"
              >
                {drawHistory.map((entry) => {
                  const card = TAROT_DECK.find((c) => Number(c.id) === Number(entry.id));
                  if (!card) return null;
                  const isCur = currentCard.id === card.id && currentOrient === entry.orient;
                  return (
                    <button
                      key={`${card.id}-${entry.orient}`}
                      type="button"
                      className={`util-al-quick-chip util-tr-history-chip${
                        isCur ? " is-active" : ""
                      }`}
                      aria-pressed={isCur}
                      onClick={() => {
                        setActiveFanIdx(-1);
                        displayCard(card, entry.orient, { animateFlip: true });
                      }}
                    >
                      <i
                        className={`util-ico util-ico--sm util-ico--${
                          entry.orient === "reversed" ? "rotate-ccw" : "sparkle"
                        }`}
                        aria-hidden="true"
                      />
                      <span>
                        #{pad(card.id)} {card.name?.vi}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* ==================== TẦNG 2: BENTO KẾT QUẢ 2 CỘT ==================== */}
        <article
          className={`util-tarot-bento${isSliding ? " is-sliding" : ""}`}
          id="tr-result-box"
          aria-live="polite"
          aria-atomic="true"
          data-card-id={currentCard.id}
          data-arcana={currentCard.arcana || "major"}
          data-element={currentCard.element || "fire"}
          data-orientation={currentOrient}
        >
          {/* CỘT TRÁI: LÁ BÀI 3D + GẠT XUÔI/NGƯỢC + NÚT HÀNH ĐỘNG */}
          <div className="util-tr-poster-col">
            <figure
              className="util-tarot-stage"
              id="tr-card-art"
              data-flipped={isFlipped ? "true" : "false"}
              data-orientation={currentOrient}
              role="button"
              tabIndex={0}
              aria-haspopup="dialog"
              aria-label={`Phóng to lá bài ${currentCard.label}. ${currentCard.name?.vi} (${currentCard.name?.en}) - ${
                isRev ? "Chiều Ngược" : "Chiều Xuôi"
              }`}
              title="Bấm hoặc nhấn Enter để phóng to ảnh lá bài"
              onClick={openCurrentLightbox}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  openCurrentLightbox();
                }
              }}
            >
              <div className="util-tarot-stage__inner">
                <div className="util-tarot-stage__face util-tarot-stage__face--back" aria-hidden="true">
                  <img
                    src={TAROT_BACK_IMG}
                    alt=""
                    width={CARD_IMG_WIDTH}
                    height={CARD_IMG_HEIGHT}
                    decoding="async"
                    id="tr-card-back-img"
                  />
                </div>
                <div className="util-tarot-stage__face util-tarot-stage__face--front">
                  <img
                    src={currentCard.imgUrl}
                    alt={`Lá bài Tarot ${currentCard.label} - ${currentCard.name?.vi} (${currentCard.name?.en}) - ${
                      isRev ? "Chiều Ngược" : "Chiều Xuôi"
                    }`}
                    width={CARD_IMG_WIDTH}
                    height={CARD_IMG_HEIGHT}
                    decoding="async"
                    id="tr-card-front-img"
                    onError={(e) => {
                      if (e.currentTarget.dataset.fbApplied) return;
                      e.currentTarget.dataset.fbApplied = "1";
                      e.currentTarget.src = TAROT_BACK_IMG;
                    }}
                  />
                </div>
              </div>
              <figcaption className="util-ic-poster__zoom" aria-hidden="true">
                <i className="util-ico util-ico--sm util-ico--search" aria-hidden="true" />
                <span>Phóng to lá bài</span>
              </figcaption>
            </figure>

            <div
              className="util-tr-orient-switch"
              id="tr-orient-switch"
              data-active-orient={currentOrient}
              role="group"
              aria-label="Chuyển đổi góc nhìn Xuôi hoặc Ngược"
            >
              <button
                type="button"
                className={`util-tr-orient-switch__btn${!isRev ? " is-active" : ""}`}
                aria-pressed={!isRev}
                onClick={() => displayCard(currentCard, "upright", { animateSlide: true })}
              >
                <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                <span>Chiều Xuôi</span>
              </button>
              <button
                type="button"
                className={`util-tr-orient-switch__btn${isRev ? " is-active" : ""}`}
                aria-pressed={isRev}
                onClick={() => displayCard(currentCard, "reversed", { animateSlide: true })}
              >
                <i className="util-ico util-ico--sm util-ico--rotate-ccw" aria-hidden="true" />
                <span>Chiều Ngược</span>
              </button>
            </div>

            <div className="util-ic-poster-actions">
              <button
                type="button"
                className="btn util-btn util-btn--outline util-btn--sm"
                onClick={() => openTarotModal(currentCard, currentOrient)}
              >
                <i className="util-ico util-ico--sm util-ico--search" aria-hidden="true" />
                <span>Xem nhanh</span>
              </button>
              <button
                type="button"
                className="btn util-btn util-btn--primary util-btn--sm"
                onClick={() => openTarotModal(currentCard, currentOrient)}
              >
                <span>Luận giải 2 chiều</span>
                <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* CỘT PHẢI: BẢNG LUẬN GIẢI 2x2 + 4 THÔNG SỐ + ĐỐI CHIẾU */}
          <div className="util-iching-cards-stack">
            <div className="util-div-detail-card util-tr-reading-sheet">
              <div className="util-div-detail-card__head">
                <span
                  className="util-iching-result__num"
                  id="tr-card-orientation"
                  data-orientation={currentOrient}
                >
                  <i
                    className={`util-ico util-ico--sm util-ico--${isRev ? "rotate-ccw" : "sparkle"}`}
                    aria-hidden="true"
                  />
                  <span>{isRev ? "Lá bài Ngược (Reversed)" : "Lá bài Xuôi (Upright)"}</span>
                </span>
                <div className="util-tr-meta-pills">
                  <span className="util-tr-pill" id="tr-card-suit-pill">
                    {suitInfo.label}
                  </span>
                  <span className="util-tr-pill util-tr-pill--elem" id="tr-card-elem-pill">
                    {elemInfo.label}
                  </span>
                </div>
              </div>

              <div className="util-tr-title-block">
                <h3 className="util-iching-result__name" id="tr-card-vn">
                  {currentCard.label}. {currentCard.name?.vi}
                </h3>
                <span className="util-tr-en-sub" id="tr-card-en">
                  {currentCard.name?.en} • Lá #{pad(currentCard.id)} / 78
                </span>
              </div>

              <ul
                className="util-ic-keywords"
                id="tr-card-keywords"
                aria-label="Từ khóa cốt lõi của lá bài"
              >
                {kwList.map((kw) => (
                  <li key={kw} className="util-ic-keyword">
                    #{kw}
                  </li>
                ))}
              </ul>

              <div className="util-tr-message-callout">
                <span className="util-tr-section-label">Thông Điệp Tổng Quan &amp; Lời Khuyên</span>
                <p id="tr-card-message">{side.message || ""}</p>
              </div>

              <div className="util-tr-aspects-grid">
                <div className="util-tr-aspect-box">
                  <span className="util-tr-section-label">Tóm Tắt Năng Lượng</span>
                  <p id="tr-card-summary">{side.summary || ""}</p>
                </div>

                <div className="util-tr-aspect-box">
                  <span className="util-tr-section-label">Công Việc &amp; Tài Chính</span>
                  <p id="tr-card-career">{side.aspects?.career || ""}</p>
                </div>

                <div className="util-tr-aspect-box">
                  <span className="util-tr-section-label">Hướng Ứng Dụng Thực Tế</span>
                  <p id="tr-card-practice">{practiceText}</p>
                </div>

                <div className="util-tr-aspect-box util-tr-aspect-box--caution">
                  <span className="util-tr-section-label" id="tr-card-caution-label">
                    {isRev ? "Chìa Khóa Hóa Giải" : "Điểm Cần Lưu Tâm"}
                  </span>
                  <p id="tr-card-caution">{cautionText}</p>
                </div>
              </div>

              <div className="util-tr-stats-strip" aria-label="Thông số nhanh của lá bài">
                <div className="util-tr-stat-tile">
                  <span>Dòng khí lá bài</span>
                  <strong id="tr-stat-flow">
                    {isRev ? "Nội quán • Điều chỉnh" : "Thuận dòng • Mở rộng"}
                  </strong>
                </div>
                <div className="util-tr-stat-tile">
                  <span>Tầng biểu tượng</span>
                  <strong id="tr-stat-tier">{suitInfo.tier}</strong>
                </div>
                <div className="util-tr-stat-tile">
                  <span>Nhịp hành động</span>
                  <strong id="tr-stat-rhythm">{elemInfo.rhythm}</strong>
                </div>
                <div className="util-tr-stat-tile">
                  <span>Gợi ý Có / Không</span>
                  <strong id="tr-stat-yesno">{yesNoHint}</strong>
                </div>
              </div>

              <ArticleTtsBar
                compact
                title={`${currentCard.label}. ${currentCard.name?.vi} (${
                  isRev ? "Chiều Ngược" : "Chiều Xuôi"
                })`}
                text={tarotNarration}
                label="Nghe luận giải thẻ bài"
                sourceKey={`tarot-${currentCard.id}-${currentOrient}-${spreadMode}-${activeSlotIdx}`}
              />
            </div>

            <div className="util-tr-secondary-grid">
              <div className="util-div-detail-card util-tr-contrast-card">
                <div className="util-div-detail-card__head">
                  <strong className="util-tr-inline-heading" id="tr-alt-orient-title">
                    <i
                      className={`util-ico util-ico--sm util-ico--${
                        altOrient === "reversed" ? "rotate-ccw" : "sparkle"
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      {altOrient === "reversed" ? "Góc nhìn khi lá Ngược" : "Góc nhìn khi lá Xuôi"}
                    </span>
                  </strong>
                  <button
                    type="button"
                    className="util-tr-flip-link"
                    id="tr-alt-orient-btn"
                    onClick={() => displayCard(currentCard, altOrient, { animateSlide: true })}
                  >
                    <span>
                      {altOrient === "reversed" ? "Đảo sang chiều Ngược" : "Đảo sang chiều Xuôi"}
                    </span>
                    <i
                      className={`util-ico util-ico--sm util-ico--${
                        altOrient === "reversed" ? "rotate-ccw" : "sparkle"
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
                <p id="tr-alt-orient-summary">{altSide.summary || altSide.message || ""}</p>
                <div className="util-tr-alt-kws" id="tr-alt-orient-keywords">
                  {altKws.map((k) => (
                    <span key={k}>#{k}</span>
                  ))}
                </div>
              </div>

              <div className="util-div-detail-card util-tr-suit-card">
                <strong id="tr-suit-essence-title">{suitInfo.essenceTitle}</strong>
                <p id="tr-suit-essence-desc">{suitInfo.essenceDesc}</p>
              </div>
            </div>
          </div>
        </article>

        {/* ==================== TẦNG 3: BẢNG TRA CỨU 78 LÁ BÀI ==================== */}
        <section
          ref={catalogRef}
          className="util-tarot-catalog"
          id="tr-catalog-section"
          aria-labelledby="tr-catalog-heading"
        >
          <header className="util-card__head">
            <div>
              <h3 className="util-card__title" id="tr-catalog-heading">
                Bảng Tra Cứu Trọn Bộ 78 Lá Bài Tarot (Rider-Waite)
              </h3>
              <p className="util-card__sub">
                Rê chuột xem nhanh ý nghĩa từng lá, bấm để chọn xem và mở hộp thoại giải nghĩa 2
                chiều chi tiết
              </p>
            </div>

            <div className="util-iching-catalog__tools">
              <div className="util-search-wrap" role="search">
                <label htmlFor="tr-search-input" className="util-sr-only">
                  Tìm kiếm trong 78 lá bài Tarot
                </label>
                <input
                  type="search"
                  id="tr-search-input"
                  className="util-field__input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên lá bài hoặc từ khóa: The Sun, Sự Điều Độ, Át Gậy..."
                />
              </div>
              <span className="util-card__tag" id="tr-catalog-count">
                {filteredDeck.length} / {TAROT_DECK.length} lá
              </span>
            </div>
          </header>

          <div className="util-ic-filter-bar">
            <div
              className="util-ic-filter-group"
              id="tr-suit-filters"
              role="group"
              aria-label="Lọc 78 lá bài Tarot theo 5 Bộ"
            >
              {TAROT_SUIT_FILTERS.map((opt) => {
                const active = suitFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`util-subfilter-btn${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    onClick={() => setSuitFilter(opt.id)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div
              className="util-ic-filter-group"
              id="tr-element-filters"
              role="group"
              aria-label="Lọc theo 4 nguyên tố"
            >
              {TAROT_ELEMENT_FILTERS.map((opt) => {
                const active = elemFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`util-al-quick-chip${active ? " is-active" : ""}`}
                    aria-pressed={active}
                    onClick={() => setElemFilter(opt.id)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="util-tarot-catalog-grid"
            id="tr-catalog-grid"
            role="group"
            aria-label="Danh sách 78 lá bài Tarot"
          >
            {filteredDeck.length === 0 ? (
              <div className="util-catalog-empty">
                <p>Không tìm thấy lá bài Tarot nào khớp bộ lọc hiện tại.</p>
                <button
                  type="button"
                  className="btn util-btn util-btn--outline util-btn--sm"
                  onClick={() => {
                    setSearchQuery("");
                    setSuitFilter("all");
                    setElemFilter("all");
                  }}
                >
                  Đặt lại bộ lọc (78 lá)
                </button>
              </div>
            ) : (
              filteredDeck.map((c, idx) => {
                const cSuit = TAROT_SUIT_META[c.suitKey] || TAROT_SUIT_META.major;
                const cElem = TAROT_ELEMENT_META[c.element] || TAROT_ELEMENT_META.fire;
                const isCur = currentCard.id === c.id;
                const edgeCls = getGridTooltipEdgeClass(idx, 4);
                const tipDesc = c.upright?.summary || c.upright?.message || "";
                const tipKws = (c.upright?.keywords || []).slice(0, 3).join(" • ");

                return (
                  <button
                    key={c.id}
                    type="button"
                    className={`util-tr-card has-bento-tooltip has-bento-tooltip--delayed${edgeCls}${
                      isCur ? " is-current-highlight" : ""
                    }`}
                    data-card-id={c.id}
                    data-suit={c.suitKey}
                    data-element={c.element || "fire"}
                    aria-current={isCur ? "true" : undefined}
                    aria-label={`${c.label}. ${c.name?.vi} (${c.name?.en}) — ${cSuit.label}, ${cElem.label}`}
                    onClick={() => {
                      displayCard(c, "upright", { animateFlip: false, animateSlide: false });
                      openTarotModal(c, "upright");
                    }}
                  >
                    <div className="util-tr-card__thumb">
                      <img
                        src={c.imgUrl}
                        alt={`Lá bài Tarot ${c.label} - ${c.name?.vi} (${c.name?.en})`}
                        width={CARD_IMG_WIDTH}
                        height={CARD_IMG_HEIGHT}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          if (e.currentTarget.dataset.fbApplied) return;
                          e.currentTarget.dataset.fbApplied = "1";
                          e.currentTarget.src = TAROT_BACK_IMG;
                        }}
                      />
                    </div>

                    <div className="util-tr-card__body">
                      <div className="util-tr-card__meta">
                        <span className="util-tr-card__num">#{pad(c.id)}</span>
                        <span className="util-tr-card__suit">{cSuit.short}</span>
                      </div>
                      <strong className="util-tr-card__title">{c.name?.vi}</strong>
                      <span className="util-tr-card__en">{c.name?.en}</span>
                    </div>

                    <span className="bento-tooltip" role="tooltip">
                      <strong className="bento-tooltip__title">
                        {c.label}. {c.name?.vi} ({cElem.label})
                      </strong>
                      <span className="bento-tooltip__desc">
                        {tipKws ? `${tipKws}. ${tipDesc}` : tipDesc}
                      </span>
                      <span className="bento-tooltip__hint">Bấm để mở luận giải 2 chiều</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default TarotPanel;
