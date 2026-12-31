"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export function BaziLuckCyclesSection({ chart, onOpenLuck }) {
  const luckCycles8 = chart?.luckCycles8 || [];

  const currentLuckIdx = useMemo(() => {
    const found = luckCycles8.findIndex((lk) => lk?.isCurrentLuck);
    return found >= 0 ? found : 0;
  }, [luckCycles8]);

  const [slideIdx, setSlideIdx] = useState(currentLuckIdx);
  const gridRef = useRef(null);
  const scrollLockUntilRef = useRef(0);

  const chartSignature = chart
    ? `${chart.isoDate}-${chart.genderDestinyTag}-${currentLuckIdx}`
    : "";

  const scrollToLuckIndex = useCallback((targetIdx, behavior = "smooth") => {
    const listEl = gridRef.current;
    if (!listEl) return;
    const cards = Array.from(listEl.querySelectorAll(".bazi-luck-card"));
    const targetCard = cards[targetIdx];
    if (!targetCard) return;

    if (behavior === "smooth") {
      scrollLockUntilRef.current = Date.now() + 450;
    }
    const firstLeft = cards[0]?.offsetLeft || 0;
    const targetLeft = Math.max(0, targetCard.offsetLeft - firstLeft);
    listEl.scrollTo({ left: targetLeft, behavior });
  }, []);

  // Tự ưu tiên canh sẵn vào Đại Vận hiện tại của đương số khi mở hoặc đổi ngày sinh
  useEffect(() => {
    setSlideIdx(currentLuckIdx);
    if (typeof window === "undefined") return undefined;
    const rafId = window.requestAnimationFrame(() => {
      if (window.innerWidth < 768) {
        scrollToLuckIndex(currentLuckIdx, "auto");
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [chartSignature, currentLuckIdx, scrollToLuckIndex]);

  const stepLuckSlide = useCallback(
    (delta) => {
      const total = luckCycles8.length;
      if (total <= 0) return;
      const nextIdx = Math.max(0, Math.min(total - 1, slideIdx + delta));
      setSlideIdx(nextIdx);
      scrollToLuckIndex(nextIdx, "smooth");
    },
    [luckCycles8.length, slideIdx, scrollToLuckIndex]
  );

  const handleLuckScroll = useCallback(() => {
    if (Date.now() < scrollLockUntilRef.current) return;
    const listEl = gridRef.current;
    if (!listEl || listEl.scrollWidth <= listEl.clientWidth + 4) return;

    const cards = Array.from(listEl.querySelectorAll(".bazi-luck-card"));
    if (cards.length === 0) return;

    if (listEl.scrollLeft + listEl.clientWidth >= listEl.scrollWidth - 4) {
      setSlideIdx(cards.length - 1);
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
    setSlideIdx(closestIdx);
  }, []);

  if (!chart) return null;

  const { genderDestinyTag, pillars, currentLiuNianLabel } = chart;
  const safeSlideIdx = Math.min(slideIdx, Math.max(0, luckCycles8.length - 1));
  const activeLuck = luckCycles8[safeSlideIdx] || luckCycles8[0] || null;

  const handleKeyDown = (event, idx) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpenLuck?.(idx);
    }
  };

  return (
    <section className="bazi-card bazi-luck-section" aria-labelledby="heading-major-luck">
      <header className="bazi-card__head">
        <div>
          <h2 className="bazi-card__title" id="heading-major-luck">
            Chu Kỳ 8 Đại Vận (10 Năm) &amp; Vận Trình Lưu Niên
          </h2>
          <p className="bazi-card__sub" id="bazi-luck-direction-note">
            Mệnh {genderDestinyTag} — Đại Vận khởi từ Trụ Tháng ({pillars[1]?.canchi}), mỗi đại vận
            cai quản 10 năm cuộc đời.
          </p>
        </div>

        <div className="bazi-luck-section__meta">
          <span className="bazi-card__tag" id="bazi-current-liunian-pill">
            {currentLiuNianLabel}
          </span>
        </div>
      </header>

      {/* Thanh điều khiển slide ‹ X / 8 › trên Mobile (< 768px) */}
      <div
        className="bazi-luck-slider-nav"
        role="group"
        aria-label="Điều hướng Chu Kỳ 8 Đại Vận"
      >
        <button
          type="button"
          className="bazi-luck-slider-nav__btn"
          aria-label="Đại Vận trước"
          disabled={safeSlideIdx <= 0}
          onClick={() => stepLuckSlide(-1)}
        >
          ‹
        </button>

        <div className="bazi-luck-slider-nav__status" aria-live="polite">
          <span className="bazi-luck-slider-nav__counter">
            {safeSlideIdx + 1} / {luckCycles8.length}
          </span>
          {activeLuck ? (
            <span className="bazi-luck-slider-nav__label">
              ĐV {activeLuck.step} • {activeLuck.canchi}
              {activeLuck.isCurrentLuck ? " (Hiện tại)" : ""}
            </span>
          ) : null}
        </div>

        <button
          type="button"
          className="bazi-luck-slider-nav__btn"
          aria-label="Đại Vận tiếp theo"
          disabled={safeSlideIdx >= luckCycles8.length - 1}
          onClick={() => stepLuckSlide(1)}
        >
          ›
        </button>
      </div>

      {/* Lưới Bento Sole 3 - 4 - 1 (Desktop) / Slide trượt ngang (Mobile < 768px) */}
      <div
        ref={gridRef}
        className="bazi-luck-grid"
        id="bazi-luck-grid"
        onScroll={handleLuckScroll}
      >
        {luckCycles8.map((lk, idx) => {
          const zodiacImgPath = `/assets/icons/zodiac/${lk.branchObj.zodiac}`;
          const isWide = idx === 7;

          if (isWide) {
            return (
              <article
                key={lk.step}
                className={`bazi-luck-card bazi-luck-card--wide${lk.isCurrentLuck ? " is-current-luck" : ""} has-bento-tooltip`}
                role="button"
                tabIndex={0}
                aria-haspopup="dialog"
                onClick={() => onOpenLuck?.(idx)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
              >
                <span className="bazi-luck-card__bg-wrap" aria-hidden="true">
                  <img src={zodiacImgPath} alt="" className="bazi-luck-card__watermark" />
                </span>
                <div className="bazi-luck-card__wide-left">
                  <div className="bazi-luck-card__top">
                    <span className="bazi-luck-card__step">
                      Đại Vận {lk.step} • Hậu Vận Viên Mãn
                    </span>
                    <span className="bazi-luck-card__ages">
                      {lk.ageRange} ({lk.yearRange})
                    </span>
                  </div>
                  <div className="bazi-luck-card__mid">
                    <span className="bazi-luck-card__zodiac-box">
                      <img src={zodiacImgPath} alt="" aria-hidden="true" />
                    </span>
                    <div className="bazi-luck-card__canchi-group">
                      <strong className="bazi-luck-card__canchi">{lk.canchi}</strong>
                      <span className="bazi-luck-card__tengod">Sao chủ vận: {lk.tenGod}</span>
                    </div>
                  </div>
                  <div className="bazi-luck-card__foot">
                    <span className="bazi-luck-card__napam">Nạp âm: {lk.napAm}</span>
                    <span className="bazi-luck-card__stage">Vận: {lk.lifeStage}</span>
                  </div>
                </div>
                <div className="bazi-luck-card__wide-right">
                  <strong>Tổng kết Hậu Vận &amp; Lời khuyên Dưỡng Sinh</strong>
                  <p>
                    Giai đoạn {lk.ageRange} đi qua đại vận <b>{lk.canchi}</b> ({lk.napAm}), sao chủ
                    đạo là <b>{lk.tenGod}</b>. Đây là thời kỳ thu hoạch phúc đức, an hưởng gia đạo
                    và truyền trao kinh nghiệm cho thế hệ kế thừa.
                  </p>
                </div>
                <span className="bento-tooltip" role="tooltip">
                  <strong className="bento-tooltip__title">
                    ✦ Đại Vận {lk.step}: {lk.canchi} ({lk.yearRange})
                  </strong>
                  <span className="bento-tooltip__desc">
                    Giai đoạn {lk.ageRange}. Sao chủ vận: {lk.tenGod}, Nạp âm {lk.napAm}, Vòng
                    trường sinh: {lk.lifeStage}.
                  </span>
                  <span className="bento-tooltip__tag">
                    ✦ Bấm để xem chi tiết Đại Vận {lk.canchi} &#8594;
                  </span>
                </span>
              </article>
            );
          }

          return (
            <article
              key={lk.step}
              className={`bazi-luck-card${lk.isCurrentLuck ? " is-current-luck" : ""} has-bento-tooltip`}
              role="button"
              tabIndex={0}
              aria-haspopup="dialog"
              onClick={() => onOpenLuck?.(idx)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <span className="bazi-luck-card__bg-wrap" aria-hidden="true">
                <img src={zodiacImgPath} alt="" className="bazi-luck-card__watermark" />
              </span>
              <div className="bazi-luck-card__top">
                <span className="bazi-luck-card__step">Đại Vận {lk.step}</span>
                <span className="bazi-luck-card__ages">{lk.ageRange}</span>
              </div>
              <div className="bazi-luck-card__mid">
                <span className="bazi-luck-card__zodiac-box">
                  <img src={zodiacImgPath} alt="" aria-hidden="true" />
                </span>
                <div className="bazi-luck-card__canchi-group">
                  <strong className="bazi-luck-card__canchi">{lk.canchi}</strong>
                  <span className="bazi-luck-card__tengod">{lk.tenGod}</span>
                </div>
              </div>
              <div className="bazi-luck-card__foot">
                <span className="bazi-luck-card__napam">{lk.napAm}</span>
                <span className="bazi-luck-card__stage">{lk.lifeStage}</span>
              </div>
              <span className="bento-tooltip" role="tooltip">
                <strong className="bento-tooltip__title">
                  ✦ Đại Vận {lk.step}: {lk.canchi} ({lk.yearRange})
                </strong>
                <span className="bento-tooltip__desc">
                  Giai đoạn {lk.ageRange}. Sao chủ vận: {lk.tenGod}, Nạp âm {lk.napAm}, Vòng trường
                  sinh: {lk.lifeStage}.
                </span>
                <span className="bento-tooltip__tag">
                  ✦ Bấm để xem chi tiết Đại Vận {lk.canchi} &#8594;
                </span>
              </span>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default BaziLuckCyclesSection;
