"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  SlidingPills,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import { ELEM_CLASS } from "../utils/xemtuoi-engine.js";

const BABY_PROFILE_TARGET_OPTIONS = [
  { value: "dad", label: "Tuổi Cha" },
  { value: "mom", label: "Tuổi Mẹ" },
];

export default function XemTuoiBabyPanel({
  yearOptions,
  dadInput,
  onDadInputChange,
  dadYear,
  onPickDadYear,
  momInput,
  onMomInputChange,
  momYear,
  onPickMomYear,
  babyStartYear,
  rangeOptions,
  onRangeChange,
  babyHint,
  onSubmit,
  dadMeta,
  momMeta,
  babyList,
  onSelectBabyItem,
  isAuthenticated,
  profileSubjects,
  babyProfileTarget,
  onBabyProfileTargetChange,
  onSelectProfileForParent,
  onOpenShare,
  onOpenAi,
  onOpenGuide,
}) {
  const [slideIdx, setSlideIdx] = useState(0);
  const cardsRef = useRef(null);
  const scrollLockUntilRef = useRef(0);

  const listSignature = `${dadYear}-${momYear}-${babyStartYear}`;

  useEffect(() => {
    setSlideIdx(0);
    scrollLockUntilRef.current = 0;
    if (cardsRef.current) {
      cardsRef.current.scrollTo({ left: 0, behavior: "auto" });
    }
  }, [listSignature]);

  const safeSlideIdx = Math.min(slideIdx, Math.max(0, babyList.length - 1));
  const activeSlideItem = babyList[safeSlideIdx] || babyList[0] || null;

  const stepBabySlide = useCallback(
    (delta) => {
      const total = babyList.length;
      if (total <= 0) return;
      const nextIdx = Math.max(0, Math.min(total - 1, safeSlideIdx + delta));
      setSlideIdx(nextIdx);
      const listEl = cardsRef.current;
      if (!listEl) return;
      const cards = Array.from(listEl.querySelectorAll(".xt-baby-card"));
      const targetCard = cards[nextIdx];
      if (!targetCard) return;

      scrollLockUntilRef.current = Date.now() + 450;
      const firstLeft = cards[0]?.offsetLeft || 0;
      const targetLeft = Math.max(0, targetCard.offsetLeft - firstLeft);
      listEl.scrollTo({ left: targetLeft, behavior: "smooth" });
    },
    [babyList.length, safeSlideIdx]
  );

  const handleCardsScroll = useCallback(() => {
    if (Date.now() < scrollLockUntilRef.current) return;
    const listEl = cardsRef.current;
    if (!listEl || listEl.scrollWidth <= listEl.clientWidth + 4) return;

    const cards = Array.from(listEl.querySelectorAll(".xt-baby-card"));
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

  return (
    <div id="xt-panel-baby">
      <section
        className="xt-card xt-baby-form-card"
        aria-label="Nhập tuổi Cha Mẹ để chọn năm sinh con"
      >
        <header className="xt-card__head">
          <div>
            <h2 className="xt-card__title">Quét Năm Sinh Con Hợp Cả Cha &amp; Mẹ</h2>
            <p className="xt-card__sub">
              Đối chiếu đồng thời Nạp Âm – Thiên Can – Địa Chi của bé với cả hai vợ chồng; tự động
              cộng điểm <strong>Thông Quan Hóa Giải</strong> nếu tuổi bố mẹ đang khắc mệnh nhau.
            </p>
          </div>
        </header>

        {isAuthenticated && profileSubjects.length > 0 ? (
          <div className="xt-family-quick">
            <div className="xt-family-quick__head">
              <span className="xt-field__label">Điền nhanh từ Hồ sơ:</span>
              <SlidingPills
                value={babyProfileTarget}
                onChange={onBabyProfileTargetChange}
                options={BABY_PROFILE_TARGET_OPTIONS}
                size="sm"
                ariaLabel="Chọn tuổi Cha hoặc Mẹ cần điền"
                className="xt-family-quick__target"
              />
            </div>
            <div className="xt-family-quick__chips">
              {profileSubjects.map((subj) => (
                <button
                  key={subj.key}
                  type="button"
                  className="xt-fam-pick-btn"
                  onClick={() => onSelectProfileForParent(subj, babyProfileTarget)}
                >
                  {subj.label} ({subj.parsed.lunarYear} • {subj.tag})
                </button>
              ))}
            </div>
          </div>
        ) : null}

        <form className="xt-baby-form" id="xt-baby-form" onSubmit={onSubmit} noValidate>
          <div className="xt-baby-grid">
            <div className="xt-field">
              <label htmlFor="xt-dad-birth" className="xt-field__label">
                Tuổi Cha (Năm Âm hoặc DL)
              </label>
              <div className="xt-input-combo">
                <input
                  type="text"
                  id="xt-dad-birth"
                  className="xt-input"
                  placeholder="VD: 1986 hoặc 13/01/1987"
                  inputMode="text"
                  value={dadInput}
                  onChange={(e) => onDadInputChange(e.target.value)}
                />
                <BentoPicker
                  id="xt-dad-year-picker"
                  value={dadYear}
                  options={yearOptions}
                  variant="years"
                  size="sm"
                  searchable
                  searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                  renderSummary={() => formatYearCanChiSummary(dadYear)}
                  headerTitle="Chọn Năm Sinh Cha"
                  ariaLabel="Chọn nhanh năm sinh của Cha"
                  align="right"
                  className="xt-year-picker"
                  onChange={(val) => onPickDadYear(Number(val))}
                />
              </div>
            </div>

            <div className="xt-field">
              <label htmlFor="xt-mom-birth" className="xt-field__label">
                Tuổi Mẹ (Năm Âm hoặc DL)
              </label>
              <div className="xt-input-combo">
                <input
                  type="text"
                  id="xt-mom-birth"
                  className="xt-input"
                  placeholder="VD: 1990 hoặc 20/05/1990"
                  inputMode="text"
                  value={momInput}
                  onChange={(e) => onMomInputChange(e.target.value)}
                />
                <BentoPicker
                  id="xt-mom-year-picker"
                  value={momYear}
                  options={yearOptions}
                  variant="years"
                  size="sm"
                  searchable
                  searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                  renderSummary={() => formatYearCanChiSummary(momYear)}
                  headerTitle="Chọn Năm Sinh Mẹ"
                  ariaLabel="Chọn nhanh năm sinh của Mẹ"
                  align="right"
                  className="xt-year-picker"
                  onChange={(val) => onPickMomYear(Number(val))}
                />
              </div>
            </div>

            <div className="xt-field">
              <span className="xt-field__label">Giai đoạn dự kiến sinh</span>
              <div id="xt-baby-range-ctrl">
                <BentoPicker
                  id="xt-baby-range-bento"
                  value={String(babyStartYear)}
                  options={rangeOptions}
                  variant="hours"
                  headerTitle="Chọn Giai Đoạn 10 Năm Dự Kiến Sinh"
                  ariaLabel="Giai đoạn dự kiến sinh con"
                  onChange={(val) => onRangeChange(Number(val))}
                />
              </div>
            </div>

            <button type="submit" className="xt-btn xt-btn--primary">
              <span>Tìm năm sinh đẹp</span>
              <i className="xt-sym xt-sym--arrow-right" aria-hidden="true" />
            </button>
          </div>

          <p
            className={`xt-hint${babyHint.tone ? ` is-${babyHint.tone}` : ""}`}
            id="xt-baby-hint"
            aria-live="polite"
          >
            {babyHint.text}
          </p>

          <div className="xt-foot-actions xt-foot-actions--baby">
            <button type="button" className="xt-btn xt-btn--ghost" onClick={onOpenGuide}>
              <span>Nguyên tắc chấm điểm</span>
            </button>
            <button type="button" className="xt-btn xt-btn--ghost" onClick={onOpenShare}>
              <span>Chia sẻ</span>
            </button>
            <button type="button" className="xt-btn xt-btn--ghost" onClick={onOpenAi}>
              <i className="xt-sym xt-sym--sparkle" aria-hidden="true" />
              <span>Hỏi AI tư vấn sinh con</span>
            </button>
          </div>
        </form>
      </section>

      <section className="xt-card" aria-labelledby="xt-baby-results-title">
        <header className="xt-card__head">
          <div>
            <h2 className="xt-card__title" id="xt-baby-results-title">
              Bảng Xếp Hạng Năm Sinh Con{" "}
              <span id="xt-baby-ctx">
                Cho Cha {dadMeta.canChi} ({dadYear}) &amp; Mẹ {momMeta.canChi} ({momYear})
              </span>
            </h2>
            <p className="xt-card__sub">
              Bấm vào từng năm để xem bảng đối chiếu chi tiết 6 tiêu chí Cha–Con &amp; Mẹ–Con.
            </p>
          </div>
        </header>

        {/* Thanh điều khiển slide ‹ X / N › trên Mobile (< 768px) */}
        <div
          className="xt-baby-slider-nav"
          role="group"
          aria-label="Điều hướng Bảng Xếp Hạng Năm Sinh Con"
        >
          <button
            type="button"
            className="xt-baby-slider-nav__btn"
            aria-label="Năm xếp hạng trước"
            disabled={safeSlideIdx <= 0}
            onClick={() => stepBabySlide(-1)}
          >
            ‹
          </button>

          <div className="xt-baby-slider-nav__status" aria-live="polite">
            <span className="xt-baby-slider-nav__counter">
              {safeSlideIdx + 1} / {babyList.length}
            </span>
            {activeSlideItem ? (
              <span className="xt-baby-slider-nav__label">
                #{safeSlideIdx + 1} • {activeSlideItem.baby.year} {activeSlideItem.baby.canChi}
              </span>
            ) : null}
          </div>

          <button
            type="button"
            className="xt-baby-slider-nav__btn"
            aria-label="Năm xếp hạng tiếp theo"
            disabled={safeSlideIdx >= babyList.length - 1}
            onClick={() => stepBabySlide(1)}
          >
            ›
          </button>
        </div>

        <div
          ref={cardsRef}
          className="xt-baby-cards"
          id="xt-baby-results-grid"
          aria-live="polite"
          onScroll={handleCardsScroll}
        >
          {babyList.map((item, idx) => {
            const rank = idx + 1;
            const dadEl = item.details[0];
            const momEl = item.details[1];
            const dadBr = item.details[2];
            const momBr = item.details[3];

            return (
              <button
                key={item.baby.year}
                type="button"
                className={`xt-baby-card xt-baby-card--${item.grade}`}
                onClick={() => onSelectBabyItem(item)}
              >
                <div className="xt-baby-card__top">
                  <div className="xt-baby-card__id">
                    <span className="xt-profile-mini__avatar" aria-hidden="true">
                      <img src={`/assets/icons/zodiac/${item.baby.zodiacFile}.svg`} alt="" />
                    </span>
                    <div>
                      <div className="xt-baby-card__title-row">
                        <span
                          className={`xt-baby-rank${rank <= 3 ? ` xt-baby-rank--top${rank}` : ""}`}
                        >
                          #{rank}
                        </span>
                        <strong>
                          Năm {item.baby.year} — {item.baby.canChi}
                        </strong>
                      </div>
                      <small className={ELEM_CLASS[item.baby.element] || ""}>
                        Mệnh {item.baby.napAm} (Hành {item.baby.elementVn})
                      </small>
                    </div>
                  </div>
                  <span className={`xt-score-pill xt-score-pill--${item.grade}`}>
                    {item.score}/100
                  </span>
                </div>

                {item.bridgeNote ? (
                  <div className="xt-baby-card__bridge">{item.bridgeNote}</div>
                ) : null}

                <div className="xt-baby-card__chips">
                  <span
                    className={
                      dadEl.tone === "good" ? "is-good" : dadEl.tone === "bad" ? "is-bad" : ""
                    }
                  >
                    Mệnh vs Cha: {dadEl.label.split(" ")[0]}
                  </span>
                  <span
                    className={
                      momEl.tone === "good" ? "is-good" : momEl.tone === "bad" ? "is-bad" : ""
                    }
                  >
                    Mệnh vs Mẹ: {momEl.label.split(" ")[0]}
                  </span>
                  <span
                    className={
                      dadBr.tone === "good" ? "is-good" : dadBr.tone === "bad" ? "is-bad" : ""
                    }
                  >
                    Chi vs Cha: {dadBr.label.split(" ")[0]}
                  </span>
                  <span
                    className={
                      momBr.tone === "good" ? "is-good" : momBr.tone === "bad" ? "is-bad" : ""
                    }
                  >
                    Chi vs Mẹ: {momBr.label.split(" ")[0]}
                  </span>
                </div>

                <div className="xt-baby-card__foot">
                  <span>
                    Đánh giá: <strong>{item.gradeLabel}</strong>
                  </span>
                  <span>
                    Xem 6 tiêu chí <i className="xt-sym xt-sym--arrow-right" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
