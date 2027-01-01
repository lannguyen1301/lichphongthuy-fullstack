"use client";

import { useEffect, useMemo, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import {
  BentoPicker,
  SlidingPills,
  buildDayPickerOptions,
} from "@/components/bento/index.js";
import { DEFAULT_COVER_IMG, pad } from "../utils/utilCore.js";
import {
  HI_PAGE_SIZE,
  HI_SCOPE_OPTIONS,
  SOLAR_MONTH_OPTIONS,
  arrangeHistoryBentoPage,
  buildHistoryItemsForMonth,
  filterHistoryItems,
  getMaxDayOfMonth,
} from "../utils/exploreUtils.js";

/**
 * HistoryPanel — Mục 5: Ngày Này Năm Xưa (port 1:1 từ util-explore.js)
 * - Bố cục Bento 7 thẻ/trang với tối đa 2 thẻ nổi bật span 2 cột ([0,6], [0,3], [0]).
 * - Bộ lọc phạm vi SlidingPills (Tất cả / Việt Nam / Quốc tế) + BentoPicker Tháng (1-12) & Ngày (Tất cả / 01..31).
 * - Bấm thẻ mở BentoModal kèm ảnh bìa, tiểu sử, danh ngôn & liên kết sạch tới /danh-nhan hoặc /lich-ngay/YYYY-MM-DD (0 link .html).
 */
export function HistoryPanel({
  anchorParts,
  initialMonth = null,
  initialDay = 0,
  onOpenDetailModal,
}) {
  const anchorMonth = Number(anchorParts?.month) || 12;
  const anchorYear = Number(anchorParts?.year) || 2026;

  const resolvedInitMonth =
    Number.isInteger(initialMonth) && initialMonth >= 1 && initialMonth <= 12
      ? initialMonth
      : anchorMonth;
  const resolvedInitDay =
    Number.isInteger(initialDay) && initialDay >= 1
      ? Math.min(initialDay, getMaxDayOfMonth(resolvedInitMonth))
      : 0;

  const [hiMonth, setHiMonth] = useState(resolvedInitMonth);
  const [hiDay, setHiDay] = useState(resolvedInitDay); // 0 = Tất cả các ngày trong tháng
  const [hiScope, setHiScope] = useState("all");
  const [hiPage, setHiPage] = useState(1);

  useEffect(() => {
    if (Number.isInteger(initialMonth) && initialMonth >= 1 && initialMonth <= 12) {
      const clampedDay =
        Number.isInteger(initialDay) && initialDay >= 1
          ? Math.min(initialDay, getMaxDayOfMonth(initialMonth))
          : 0;
      setHiMonth(initialMonth);
      setHiDay(clampedDay);
      setHiPage(1);
    }
  }, [initialMonth, initialDay]);

  const maxDayOfMonth = useMemo(() => getMaxDayOfMonth(hiMonth), [hiMonth]);

  const dayOptions = useMemo(
    () => [
      {
        value: 0,
        label: "Cả tháng",
        subLabel: `Tất cả ngày Tháng ${pad(hiMonth)}`,
        fullRow: true,
        dashed: true,
      },
      ...buildDayPickerOptions(maxDayOfMonth),
    ],
    [hiMonth, maxDayOfMonth]
  );

  const monthItems = useMemo(
    () => buildHistoryItemsForMonth(hiMonth, anchorYear),
    [hiMonth, anchorYear]
  );

  const filteredItems = useMemo(
    () => filterHistoryItems(monthItems, { scope: hiScope, day: hiDay }),
    [monthItems, hiScope, hiDay]
  );

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / HI_PAGE_SIZE));
  const safePage = Math.min(hiPage, totalPages);

  const arrangedPage = useMemo(() => {
    const baseOffset = (safePage - 1) * HI_PAGE_SIZE;
    const pageSlice = filteredItems
      .slice(baseOffset, baseOffset + HI_PAGE_SIZE)
      .map((item, idx) => ({ item, globalIdx: baseOffset + idx }));
    return arrangeHistoryBentoPage(pageSlice);
  }, [filteredItems, safePage]);

  const handleMonthChange = (nextMonth) => {
    const m = Number(nextMonth) || 1;
    const nextMax = getMaxDayOfMonth(m);
    setHiMonth(m);
    if (hiDay > nextMax) setHiDay(0);
    setHiPage(1);
  };

  const handleDayChange = (nextDay) => {
    setHiDay(Number(nextDay) || 0);
    setHiPage(1);
  };

  const handleScopeChange = (nextScope) => {
    setHiScope(nextScope);
    setHiPage(1);
  };

  const handleResetFilters = () => {
    setHiScope("all");
    setHiDay(0);
    setHiPage(1);
  };

  const openHistoryModal = (item) => {
    if (!item || !onOpenDetailModal) return;
    const primaryFigure = Array.isArray(item.relatedFigures) ? item.relatedFigures[0] : null;
    onOpenDetailModal({
      category: `Ngày Này Năm Xưa • ${item.dateDisplay}`,
      title: item.name,
      mediaCover: item.coverUrl,
      mediaAlt: item.name,
      visual: {
        iconSrc: "/assets/icons/calendarDay.svg",
        label: item.shortDate,
        isZodiacFiltered: true,
      },
      pills: [item.dateDisplay, item.scopeLabel, item.typeLabel],
      box1Title: "Tiểu sử & Bối cảnh lịch sử",
      desc: item.summary,
      box2Title: "Danh ngôn & Dấu ấn thời đại",
      advice: item.quote || item.occasion,
      relatedFigures: Array.isArray(item.relatedFigures) ? item.relatedFigures : [],
      actionTo: item.isEvent
        ? item.dayRoute
        : primaryFigure?.href || item.detailRoute,
      actionLabel: item.isEvent
        ? `Xem lịch ngày ${item.shortDate}/${anchorYear}`
        : primaryFigure
          ? `Xem hồ sơ ${primaryFigure.shortName || primaryFigure.name}`
          : "Khám phá kho Danh Nhân & Sử Việt",
    });
  };

  let colCursor = 0;

  return (
    <section
      className="util-panel"
      id="panel-history"
      data-panel-cat="history"
      aria-label="Sự kiện và Nhân vật Ngày Này Năm Xưa"
    >
      <div className="util-card">
        <header className="util-card__head">
          <div>
            <h2 className="util-card__title">
              Ngày Này Năm Xưa • Sự Kiện &amp; Danh Nhân Lịch Sử
            </h2>
            <p className="util-card__sub">
              Rê chuột vào thẻ để xem nhanh hồ sơ nhân vật; bấm vào thẻ để mở hộp thoại tư liệu
              &amp; hình ảnh lịch sử ngay tại trang
            </p>
          </div>

          <div className="util-history-controls">
            <SlidingPills
              value={hiScope}
              onChange={handleScopeChange}
              options={HI_SCOPE_OPTIONS}
              size="sm"
              ariaLabel="Lọc phạm vi sự kiện lịch sử"
              idPrefix="hi-scope"
            />

            <BentoPicker
              id="hi-day-picker"
              value={hiDay}
              onChange={handleDayChange}
              options={dayOptions}
              variant="days"
              size="sm"
              align="right"
              headerTitle={`Lọc theo Ngày (Tháng ${pad(hiMonth)})`}
              ariaLabel="Chọn ngày lịch sử"
            />

            <BentoPicker
              id="hi-month-picker"
              value={hiMonth}
              onChange={handleMonthChange}
              options={SOLAR_MONTH_OPTIONS}
              variant="months"
              size="sm"
              align="right"
              headerTitle="Chọn tháng lịch sử (1 – 12)"
              ariaLabel="Chọn tháng lịch sử"
            />
          </div>
        </header>

        <div className="util-history-grid" id="hi-events-grid">
          {arrangedPage.length === 0 ? (
            <div className="util-fs-empty">
              <p>
                {hiDay > 0
                  ? `Chưa có tư liệu phù hợp cho ngày ${pad(hiDay)}/${pad(hiMonth)} trong bộ lọc hiện tại.`
                  : hiScope === "intl"
                    ? `Chưa có tư liệu sự kiện Quốc tế cho Tháng ${pad(hiMonth)} — kho dữ liệu đang được tiếp tục cập nhật.`
                    : `Chưa có tư liệu lịch sử phù hợp cho Tháng ${pad(hiMonth)}.`}
              </p>
              {hiScope !== "all" || hiDay > 0 ? (
                <button
                  type="button"
                  className="btn util-btn util-btn--outline util-btn--sm"
                  id="hi-reset-scope-btn"
                  onClick={handleResetFilters}
                >
                  Xem tất cả tư liệu Tháng {pad(hiMonth)}
                </button>
              ) : null}
            </div>
          ) : (
            arrangedPage.map(({ item, isFeatured }) => {
              const span = isFeatured ? 2 : 1;
              if (colCursor + span > 3) colCursor = 0;
              const edgeCls =
                colCursor === 0
                  ? " has-bento-tooltip--left"
                  : colCursor + span >= 3
                    ? " has-bento-tooltip--right"
                    : "";
              colCursor = (colCursor + span) % 3;

              return (
                <article
                  key={item.uid}
                  className={`util-history-card${
                    isFeatured ? " util-history-card--featured" : ""
                  } has-bento-tooltip${edgeCls}`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${item.name}, ${item.dateDisplay}`}
                  onClick={() => openHistoryModal(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openHistoryModal(item);
                    }
                  }}
                >
                  <div className="util-history-card__media" aria-hidden="true">
                    <img
                      src={item.coverUrl}
                      alt=""
                      width={1280}
                      height={720}
                      loading="lazy"
                      decoding="async"
                      onError={(e) => {
                        if (e.currentTarget.dataset.fbApplied) return;
                        e.currentTarget.dataset.fbApplied = "1";
                        e.currentTarget.src = DEFAULT_COVER_IMG;
                      }}
                    />
                  </div>

                  <div className="util-history-card__top">
                    <span className="util-history-card__date-pill">
                      {isFeatured ? (
                        <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                      ) : null}
                      <span>{item.dateDisplay}</span>
                    </span>
                    <span className="util-history-card__scope-pill">{item.scopeLabel}</span>
                  </div>

                  <div className="util-history-card__body">
                    <strong className="util-history-card__title">{item.name}</strong>
                    <p className="util-history-card__sub">{item.occasion}</p>
                    {Array.isArray(item.relatedFigures) && item.relatedFigures.length > 0 ? (
                      <div
                        className="util-history-card__figures"
                        aria-label="Hồ sơ danh nhân liên quan"
                      >
                        {item.relatedFigures.slice(0, 2).map((fig) => (
                          <Link
                            key={fig.slug}
                            to={fig.href}
                            className="util-history-card__figure-chip"
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => e.stopPropagation()}
                          >
                            Hồ sơ: {fig.shortName || fig.name} →
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  <span className="bento-tooltip" role="tooltip">
                    <strong className="bento-tooltip__title">
                      {item.name} ({item.dateDisplay})
                    </strong>
                    <span className="bento-tooltip__desc">
                      {item.occasion} “{item.quote}”
                    </span>
                    <span className="bento-tooltip__tag">Bấm để mở Hồ sơ &amp; Ảnh tư liệu</span>
                  </span>
                </article>
              );
            })
          )}
        </div>

        {totalPages > 1 ? (
          <nav
            className="util-pagination"
            id="hi-pagination"
            aria-label="Phân trang danh sách sự kiện lịch sử"
          >
            {Array.from({ length: totalPages }, (_, idx) => {
              const p = idx + 1;
              return (
                <button
                  key={p}
                  type="button"
                  className={`util-pagination__btn${p === safePage ? " is-active" : ""}`}
                  aria-current={p === safePage ? "page" : undefined}
                  onClick={() => setHiPage(p)}
                >
                  {p}
                </button>
              );
            })}
          </nav>
        ) : null}
      </div>
    </section>
  );
}

export default HistoryPanel;
