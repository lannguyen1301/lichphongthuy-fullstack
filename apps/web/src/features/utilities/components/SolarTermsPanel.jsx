"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { SlidingPills } from "@/components/bento/index.js";
import {
  MAX_YEAR,
  MIN_YEAR,
  SEASON_FILTER_OPTIONS,
  buildSolarTermCountdownNote,
  getTermRangeForDate,
  getTermsForYear,
} from "../utils/calendarUtils.js";
import { getTooltipEdgeClass, getYearCanChi, pad, toSlug } from "../utils/utilCore.js";

/**
 * SolarTermsPanel — Port 1:1 Mục 3 (util-calendar.js & _util-calendar.scss):
 * Tra cứu 24 Tiết Khí chuẩn kinh độ Mặt Trời UTC+7 cho từng năm 1900–2100 + lọc 4 mùa + ?term= highlight + BentoModal.
 */
export function SolarTermsPanel({
  anchorParts,
  highlightTerm = "",
  onOpenDetailModal,
}) {
  const [viewingYear, setViewingYear] = useState(anchorParts.year);
  const [seasonFilter, setSeasonFilter] = useState("all");
  const handledHighlightRef = useRef("");

  const safeYear = Math.min(MAX_YEAR, Math.max(MIN_YEAR, viewingYear));
  const isCurrentYear = safeYear === anchorParts.year;

  const termsAll = useMemo(() => getTermsForYear(safeYear), [safeYear]);

  const countdownNote = useMemo(
    () => buildSolarTermCountdownNote(safeYear, termsAll, anchorParts),
    [safeYear, termsAll, anchorParts]
  );

  const activeTermSlug = useMemo(() => {
    if (!isCurrentYear) return "";
    return getTermRangeForDate(anchorParts.day, anchorParts.month, safeYear)?.slug || "";
  }, [isCurrentYear, anchorParts.day, anchorParts.month, safeYear]);

  const filteredTerms = useMemo(
    () => termsAll.filter((t) => seasonFilter === "all" || t.seasonKey === seasonFilter),
    [termsAll, seasonFilter]
  );

  const openTermModal = (term) => {
    if (!term) return;
    const yearCC = getYearCanChi(safeYear);
    const isoDate = `${term.y1 || safeYear}-${pad(term.m1)}-${pad(term.d1)}`;

    onOpenDetailModal?.({
      category: `Nhị Thập Tứ Tiết Khí • Năm ${safeYear}${yearCC ? ` (${yearCC})` : ""}`,
      title: `Tiết ${term.name} (${term.start})`,
      visual: {
        iconSrc: `/assets/icons/weather/${term.icon}`,
        label: term.season,
        isZodiacFiltered: true,
        termAnim: term.animGroup || "wind",
      },
      pills: [term.season, `Bắt đầu: ${term.start}`, `Kết thúc: ${term.end}`],
      box1Title: "Ý nghĩa thiên văn & khí hậu",
      desc: term.meaning,
      box2Title: "Lời khuyên dưỡng sinh & hành sự",
      advice: term.advice,
      actionTo: `/lich-ngay/${isoDate}`,
      actionLabel: `Xem lịch ngày ${term.start}`,
    });
  };

  // Hỗ trợ deep-link ?term=<slug> (tự mở hộp thoại Tiết Khí tương ứng)
  useEffect(() => {
    const cleanSlug = toSlug(highlightTerm);
    if (!cleanSlug || handledHighlightRef.current === cleanSlug) return;
    handledHighlightRef.current = cleanSlug;
    setSeasonFilter("all");
    const matched = termsAll.find((t) => t.slug === cleanSlug);
    if (matched) {
      openTermModal(matched);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlightTerm, termsAll]);

  return (
    <section
      className="util-panel"
      id="panel-solarterm"
      data-panel-cat="solarterm"
      aria-label="Tra cứu 24 Tiết Khí"
    >
      <div className="util-card">
        <header className="util-card__head">
          <div>
            <h2 className="util-card__title">
              Tra Cứu 24 Tiết Khí Năm <span id="st-year-title">{safeYear}</span>
            </h2>
            <p className="util-card__sub" id="st-countdown-note" aria-live="polite">
              {countdownNote}
            </p>
          </div>

          <div className="util-year-step-bar" role="group" aria-label="Chọn năm Tiết Khí">
            <button
              type="button"
              className="util-year-step__btn"
              id="st-prev-year"
              aria-label="Năm trước"
              disabled={safeYear <= MIN_YEAR}
              onClick={() => setViewingYear((y) => Math.max(MIN_YEAR, y - 1))}
            >
              <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
            </button>
            <strong className="util-year-step__label" id="st-year-badge">
              Năm {safeYear}
            </strong>
            <button
              type="button"
              className="btn util-year-step__today"
              id="st-current-year"
              disabled={isCurrentYear}
              aria-disabled={isCurrentYear}
              onClick={() => setViewingYear(anchorParts.year)}
            >
              Năm nay
            </button>
            <button
              type="button"
              className="util-year-step__btn"
              id="st-next-year"
              aria-label="Năm sau"
              disabled={safeYear >= MAX_YEAR}
              onClick={() => setViewingYear((y) => Math.min(MAX_YEAR, y + 1))}
            >
              <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
            </button>
          </div>
        </header>

        <div className="util-season-filters" id="st-season-filters">
          <div className="util-sub-nav">
            <SlidingPills
              value={seasonFilter}
              onChange={setSeasonFilter}
              options={SEASON_FILTER_OPTIONS}
              size="sm"
              ariaLabel="Lọc 24 Tiết khí theo mùa"
              idPrefix="st-season"
            />
          </div>
        </div>

        <div className="util-solarterms-grid" id="st-cards-grid">
          {filteredTerms.map((t, visibleIdx) => {
            const isCur = Boolean(activeTermSlug && t.slug === activeTermSlug);
            const iconPath = `/assets/icons/weather/${t.icon}`;
            const edgeCls = getTooltipEdgeClass(visibleIdx, 3);

            return (
              <article
                key={t.slug}
                className={`util-bento-item util-bento-item--reveal${
                  isCur ? " is-current-highlight" : ""
                } has-bento-tooltip${edgeCls}`}
                style={{ "--reveal-delay": `${Math.min(visibleIdx, 8) * 28}ms` }}
                data-term-anim={t.animGroup || "wind"}
                data-st-slug={t.slug}
                role="button"
                tabIndex={0}
                aria-label={`Tiết ${t.name}, ${t.start}, ${t.season}`}
                onClick={() => openTermModal(t)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openTermModal(t);
                  }
                }}
              >
                <span className="util-bento-item__bg-wrap" aria-hidden="true">
                  <img src={iconPath} alt="" className="util-bento-item__watermark" />
                </span>

                <div className="util-bento-item__top">
                  <span className="util-bento-item__icon-box util-bento-item__icon-box--filtered">
                    <img src={iconPath} alt="" aria-hidden="true" />
                  </span>
                  <span className="util-bento-item__badge">
                    {pad(t.d1)}/{pad(t.m1)} – {pad(t.d2)}/{pad(t.m2)}
                  </span>
                </div>

                <div className="util-bento-item__body">
                  <strong className="util-bento-item__title">
                    Tiết {t.name}
                    {isCur ? " • Hiện tại" : ""}
                  </strong>
                  <span className="util-bento-item__sub">{t.season}</span>
                </div>

                <p className="util-bento-item__desc">{t.meaning}</p>

                <footer className="util-bento-item__foot">
                  <span>Xem dưỡng sinh &amp; hành sự</span>
                  <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
                </footer>

                <span className="bento-tooltip" role="tooltip">
                  <strong className="bento-tooltip__title">
                    <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                    <span>
                      Tiết {t.name} ({t.start} – {t.end})
                    </span>
                  </strong>
                  <span className="bento-tooltip__desc">
                    {t.meaning} {t.advice}
                  </span>
                  <span className="bento-tooltip__tag">
                    <span>Bấm để mở thẻ chi tiết Tiết {t.name}</span>
                    <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
                  </span>
                </span>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default SolarTermsPanel;
