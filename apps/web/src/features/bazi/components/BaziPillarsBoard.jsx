"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PILLAR_SHORT_TABS = ["Năm", "Tháng", "Ngày", "Giờ"];

export function BaziPillarsBoard({ chart, onOpenPillar }) {
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const gridRef = useRef(null);
  const scrollLockUntilRef = useRef(0);

  const chartKey = chart ? `${chart.isoDate}-${chart.isUnknownHour ? "u" : "k"}` : "";

  useEffect(() => {
    setActiveSlideIdx(0);
    scrollLockUntilRef.current = 0;
    if (gridRef.current) {
      gridRef.current.scrollTo({ left: 0, behavior: "auto" });
    }
  }, [chartKey]);

  const jumpToPillar = useCallback((idx) => {
    const listEl = gridRef.current;
    setActiveSlideIdx(idx);
    if (!listEl) return;
    const cards = Array.from(listEl.querySelectorAll(".bazi-pillar-col"));
    const targetCard = cards[idx];
    if (!targetCard) return;

    scrollLockUntilRef.current = Date.now() + 450;
    const firstLeft = cards[0]?.offsetLeft || 0;
    const targetLeft = Math.max(0, targetCard.offsetLeft - firstLeft);
    listEl.scrollTo({ left: targetLeft, behavior: "smooth" });
  }, []);

  const handleGridScroll = useCallback(() => {
    if (Date.now() < scrollLockUntilRef.current) return;
    const listEl = gridRef.current;
    if (!listEl || listEl.scrollWidth <= listEl.clientWidth + 4) return;

    const cards = Array.from(listEl.querySelectorAll(".bazi-pillar-col"));
    if (cards.length === 0) return;

    if (listEl.scrollLeft + listEl.clientWidth >= listEl.scrollWidth - 4) {
      setActiveSlideIdx(cards.length - 1);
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
    setActiveSlideIdx(closestIdx);
  }, []);

  if (!chart) return null;

  const { pillars, isUnknownHour } = chart;

  const handleKeyDown = (event, idx) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onOpenPillar?.(idx);
    }
  };

  return (
    <section
      className="bazi-card bazi-card--grow bazi-pillars-board"
      aria-labelledby="heading-four-pillars"
    >
      <header className="bazi-card__head">
        <div>
          <h2 className="bazi-card__title" id="heading-four-pillars">
            {isUnknownHour
              ? "Bàn Lá Số Tam Trụ (Khuyết Trụ Giờ)"
              : "Bàn Lá Số Tứ Trụ Bát Tự (8 Chữ Can Chi)"}
          </h2>
          <p className="bazi-card__sub">
            Rê chuột để xem giải thích từng trụ hoặc bấm trực tiếp vào thẻ để mở luận giải Thập
            Thần, Tàng Can, Thần Sát và Vòng Trường Sinh
          </p>
        </div>
        <span className="bazi-card__tag">Tử Bình Tứ Trụ</span>
      </header>

      {/* Thanh 4 nút nhảy nhanh [Năm | Tháng | Ngày | Giờ] trên Mobile (< 768px) */}
      <div
        className="bazi-pillars-jump"
        role="tablist"
        aria-label="Chuyển nhanh 4 trụ Bát Tự"
      >
        {pillars.map((p, idx) => {
          const isAct = activeSlideIdx === idx;
          const shortTab = PILLAR_SHORT_TABS[idx] || p.shortTitle;
          return (
            <button
              key={`jump-${p.id}`}
              type="button"
              role="tab"
              aria-selected={isAct}
              className={`bazi-pillars-jump__btn${isAct ? " is-active" : ""}${
                p.isDayMaster ? " is-master" : ""
              }`}
              onClick={() => jumpToPillar(idx)}
            >
              <span>{shortTab}</span>
            </button>
          );
        })}
      </div>

      <div
        ref={gridRef}
        className="bazi-pillars-grid"
        id="bazi-pillars-grid"
        onScroll={handleGridScroll}
      >
        {pillars.map((p, idx) => {
          if (p.isUnknown) {
            return (
              <article
                key={p.id}
                className="bazi-pillar-col bazi-pillar-col--unknown has-bento-tooltip"
                role="button"
                tabIndex={0}
                aria-haspopup="dialog"
                onClick={() => onOpenPillar?.(idx)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
              >
                <header className="bazi-pillar-col__head">
                  <span className="bazi-pillar-col__pillar-name">{p.shortTitle}</span>
                  <span className="bazi-pillar-col__ten-god">Khuyết giờ</span>
                </header>
                <div className="bazi-pillar-col__unknown-body">
                  <strong>Chưa rõ giờ sinh</strong>
                  <p>
                    Hệ thống đang lập Tam Trụ (Năm · Tháng · Ngày). Chọn canh giờ sinh để hoàn
                    thiện 8 chữ Tứ Trụ.
                  </p>
                </div>
                <footer className="bazi-pillar-col__foot">
                  <strong className="bazi-pillar-col__napam">Tam Trụ (6 chữ)</strong>
                  <span className="bazi-pillar-col__stage-pill">Bấm xem hướng dẫn</span>
                </footer>
                <span className="bento-tooltip" role="tooltip">
                  <strong className="bento-tooltip__title">✦ Khuyết Trụ Giờ (Tam Trụ)</strong>
                  <span className="bento-tooltip__desc">
                    Bát Tự vẫn luận được bản chất Nhật Chủ và xu hướng Ngũ Hành qua 3 trụ Năm –
                    Tháng – Ngày.
                  </span>
                  <span className="bento-tooltip__tag">
                    ✦ Bấm xem cách xác định giờ sinh &#8594;
                  </span>
                </span>
              </article>
            );
          }

          return (
            <article
              key={p.id}
              className={`bazi-pillar-col${p.isDayMaster ? " bazi-pillar-col--daymaster" : ""} has-bento-tooltip`}
              role="button"
              tabIndex={0}
              aria-haspopup="dialog"
              onClick={() => onOpenPillar?.(idx)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
            >
              <span className="bazi-pillar-col__bg-wrap" aria-hidden="true">
                <img
                  src={`/assets/icons/zodiac/${p.branchObj.zodiac}`}
                  alt=""
                  className="bazi-pillar-col__watermark"
                />
              </span>

              <header className="bazi-pillar-col__head">
                <span className="bazi-pillar-col__pillar-name">{p.shortTitle}</span>
                <span
                  className={`bazi-pillar-col__ten-god${p.isDayMaster ? " bazi-pillar-col__ten-god--master" : ""}`}
                >
                  {p.tenGod}
                </span>
              </header>

              <div className="bazi-pillar-col__main-chars">
                <div className="bazi-pillar-col__stem-box">
                  <div className="bazi-pillar-col__char-info">
                    <small>Thiên Can ({p.stemObj.vnElem})</small>
                    <strong>{p.stemObj.name}</strong>
                  </div>
                  <span className="bazi-pillar-col__char-icon">
                    <img src={`/assets/icons/${p.stemObj.icon}`} alt="" aria-hidden="true" />
                  </span>
                </div>

                <div className="bazi-pillar-col__branch-box">
                  <div className="bazi-pillar-col__char-info">
                    <small>Địa Chi ({p.branchObj.vnElem})</small>
                    <strong>{p.branchObj.name}</strong>
                  </div>
                  <span className="bazi-pillar-col__char-icon bazi-pillar-col__char-icon--zodiac">
                    <img
                      src={`/assets/icons/zodiac/${p.branchObj.zodiac}`}
                      alt=""
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </div>

              <div className="bazi-pillar-col__hidden-stems">
                <span className="bazi-pillar-col__section-label">Tàng Can (Thập Thần)</span>
                <div className="bazi-pillar-col__hidden-list">
                  {p.hiddenDetails.map((h) => (
                    <span key={h.stemName} className="bazi-pillar-col__hidden-chip">
                      {h.stemName} <em>({h.tenGod})</em>
                    </span>
                  ))}
                </div>
              </div>

              <footer className="bazi-pillar-col__foot">
                <strong className="bazi-pillar-col__napam">{p.napAm}</strong>
                <span className="bazi-pillar-col__stage-pill">Trường sinh: {p.lifeStage}</span>
                {p.shenSha?.length > 0 ? (
                  <div className="bazi-pillar-col__shensha" aria-label="Thần Sát">
                    {p.shenSha.slice(0, 2).map((star) => (
                      <span key={star} className="bazi-pillar-col__shensha-tag">
                        {star}
                      </span>
                    ))}
                  </div>
                ) : null}
              </footer>

              <span className="bento-tooltip" role="tooltip">
                <strong className="bento-tooltip__title">
                  ✦ {p.fullTitle}: {p.canchi}
                </strong>
                <span className="bento-tooltip__desc">
                  {p.subRole}. Nạp âm {p.napAm}, sao {p.tenGod}, vận {p.lifeStage}
                  {p.shenSha?.length ? ` • Thần Sát: ${p.shenSha.join(", ")}` : ""}.
                </span>
                <span className="bento-tooltip__tag">
                  ✦ Bấm để mở luận giải {p.fullTitle} &#8594;
                </span>
              </span>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default BaziPillarsBoard;
