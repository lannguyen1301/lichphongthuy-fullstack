import NextLink from "next/link";
import { buildOnThisDayViewModel } from "@/lib/historicalDay.js";
import { resolveOnThisDayFigureHref } from "@/lib/historicalFiguresSeo.js";
import { getRelatedFiguresForEvent } from "@/lib/historyRelations.js";

export default function OnThisDaySection({ date, compact = false, data = null }) {
  const vm = buildOnThisDayViewModel(date, { compact, data });
  const headingId = `on-this-day-heading-${vm.mmdd || "today"}`;

  const rootClassName = [
    "on-this-day",
    vm.compact ? "on-this-day--compact" : "",
    !vm.hasData ? "on-this-day--empty" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section className={rootClassName} aria-labelledby={headingId}>
      <div className="on-this-day__header">
        <span className="on-this-day__eyebrow">Ngày này năm xưa • Tư liệu Lịch sử &amp; Văn hóa</span>
        <span className="on-this-day__date-badge">{vm.solarBadge}</span>
      </div>

      <div className="on-this-day__grid">
        <div className="on-this-day__hero">
          <figure className="on-this-day__media">
            <img
              className="on-this-day__cover-img"
              src={vm.cover}
              alt={vm.coverAlt}
              width={1280}
              height={720}
              loading={vm.compact ? "lazy" : "eager"}
              decoding="async"
            />
            {vm.ddmm ? (
              <figcaption className="on-this-day__media-stamp">
                Dương lịch {vm.ddmm}
              </figcaption>
            ) : null}
          </figure>

          <div className="on-this-day__intro">
            <h2 id={headingId} className="on-this-day__title">
              {vm.title}
            </h2>
            {vm.summary ? <p className="on-this-day__summary">{vm.summary}</p> : null}

            {vm.compact ? (
              <div className="on-this-day__actions">
                <NextLink href={vm.detailHref} className="on-this-day__cta">
                  Xem trọn bộ Lịch Ngày {vm.ddmm || "hôm nay"}
                  {vm.hiddenCount > 0 ? ` (+${vm.hiddenCount} tư liệu)` : ""} →
                </NextLink>
              </div>
            ) : null}
          </div>
        </div>

        <div className="on-this-day__content">
          {vm.hasData ? (
            <>
              {vm.visibleFigures.length > 0 ? (
                <div className="on-this-day__block">
                  <h3 className="on-this-day__block-title">Nhân vật lịch sử tiêu biểu</h3>
                  <ul className="on-this-day__figure-list">
                    {vm.visibleFigures.map((fig) => {
                      const figureHref = resolveOnThisDayFigureHref(fig);
                      return (
                        <li key={fig.slug} className="on-this-day__figure-card">
                          <div className="on-this-day__figure-meta">
                            <span className="on-this-day__pill">{fig.milestoneTag}</span>
                            {fig.lifespanLabel ? (
                              <span className="on-this-day__lifespan">{fig.lifespanLabel}</span>
                            ) : null}
                          </div>
                          <h4 className="on-this-day__figure-name">
                            {figureHref ? (
                              <NextLink href={figureHref} className="on-this-day__figure-link">
                                {fig.ten}
                              </NextLink>
                            ) : (
                              fig.ten
                            )}
                          </h4>
                          {fig.danhHieu ? (
                            <p className="on-this-day__figure-role">{fig.danhHieu}</p>
                          ) : null}
                          {fig.moTa ? <p className="on-this-day__figure-desc">{fig.moTa}</p> : null}
                          <div className="on-this-day__figure-footer">
                            {fig.nguonText ? (
                              <span className="on-this-day__item-source">
                                Nguồn: {fig.nguonText}
                              </span>
                            ) : null}
                            {figureHref ? (
                              <NextLink href={figureHref} className="on-this-day__figure-cta">
                                Xem tiểu sử →
                              </NextLink>
                            ) : null}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}

              {vm.visibleEvents.length > 0 ? (
                <div className="on-this-day__block">
                  <h3 className="on-this-day__block-title">Sự kiện lịch sử trong ngày</h3>
                  <ol className="on-this-day__event-list">
                    {vm.visibleEvents.map((ev) => {
                      const relatedFigures = getRelatedFiguresForEvent(ev, { maxFigures: 4 });
                      return (
                        <li key={ev.id} className="on-this-day__event-card">
                          <div className="on-this-day__event-meta">
                            <span className="on-this-day__year-badge">{ev.yearLabel}</span>
                            {ev.category ? (
                              <span className="on-this-day__category">{ev.category}</span>
                            ) : null}
                          </div>
                          <h4 className="on-this-day__event-title">{ev.title}</h4>
                          {ev.summary ? (
                            <p className="on-this-day__event-desc">{ev.summary}</p>
                          ) : null}
                          {relatedFigures.length > 0 ? (
                            <div
                              className="on-this-day__event-figures"
                              aria-label="Danh nhân liên quan"
                            >
                              {relatedFigures.map((fig) => (
                                <NextLink
                                  key={fig.slug}
                                  href={fig.href}
                                  className="on-this-day__figure-chip"
                                >
                                  Hồ sơ: {fig.shortName || fig.name} →
                                </NextLink>
                              ))}
                            </div>
                          ) : null}
                          {ev.nguonText ? (
                            <span className="on-this-day__item-source">Nguồn: {ev.nguonText}</span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ) : null}
            </>
          ) : (
            <div className="on-this-day__fallback-card">
              <span className="on-this-day__pill">Không gian Văn hóa &amp; Lịch pháp Phương Đông</span>
              <h3 className="on-this-day__fallback-title">
                Tư liệu lịch sử ngày {vm.ddmm || "hôm nay"} đang được đối chiếu
              </h3>
              <p className="on-this-day__fallback-desc">{vm.fallbackLead}</p>
              <p className="on-this-day__fallback-hint">{vm.fallbackHint}</p>

              <div className="on-this-day__fallback-links">
                {vm.compact ? (
                  <NextLink
                    href={vm.detailHref}
                    className="on-this-day__chip on-this-day__chip--primary"
                  >
                    Xem Lịch Ngày {vm.ddmm || "hôm nay"} →
                  </NextLink>
                ) : null}
                <NextLink href="/lich-ngay/2026-01-01" className="on-this-day__chip">
                  Tư liệu ngày 01/01
                </NextLink>
                <NextLink href="/lich-ngay/2026-01-05" className="on-this-day__chip">
                  Tư liệu ngày 05/01
                </NextLink>
                <NextLink href="/danh-nhan" className="on-this-day__chip">
                  Danh Nhân Lịch Sử
                </NextLink>
                <NextLink href="/kinh-dich" className="on-this-day__chip">
                  64 Quẻ Kinh Dịch
                </NextLink>
              </div>
            </div>
          )}
        </div>
      </div>

      {vm.sources.length > 0 ? (
        <footer className="on-this-day__sources">
          <span className="on-this-day__sources-label">Nguồn tư liệu đối chiếu:</span>
          <span className="on-this-day__sources-text">{vm.sources.join(" • ")}</span>
        </footer>
      ) : null}
    </section>
  );
}
