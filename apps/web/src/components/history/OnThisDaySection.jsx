import NextLink from "next/link";
import { buildOnThisDayViewModel } from "@/lib/historicalDay.js";
import { resolveOnThisDayFigureHref } from "@/lib/historicalFiguresSeo.js";
import { getRelatedFiguresForEvent } from "@/lib/historyRelations.js";

function collectEventRelatedFigures(events = []) {
  const seen = new Set();
  const list = [];
  for (const ev of events) {
    const related = getRelatedFiguresForEvent(ev, { maxFigures: 2 });
    for (const fig of related) {
      if (!fig?.slug || seen.has(fig.slug)) continue;
      seen.add(fig.slug);
      list.push(fig);
      if (list.length >= 3) return list;
    }
  }
  return list;
}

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

  const leadFigure = vm.visibleFigures[0] || null;
  const leadFigureHref = leadFigure ? resolveOnThisDayFigureHref(leadFigure) : "";
  const derivedFiguresFromEvents =
    vm.visibleFigures.length === 0 && vm.visibleEvents.length > 0
      ? collectEventRelatedFigures(vm.visibleEvents)
      : [];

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
              loading="lazy"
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
              {/* Tầng trên: Nhân vật lịch sử tiêu biểu (hoặc Danh nhân gắn với sự kiện cùng ngày) */}
              <div className="on-this-day__block on-this-day__tier on-this-day__tier--top">
                <div className="on-this-day__block-head">
                  <h3 className="on-this-day__block-title">
                    {vm.visibleFigures.length > 0
                      ? "Nhân vật lịch sử tiêu biểu"
                      : "Danh nhân & Dấu ấn cùng ngày"}
                  </h3>
                  <NextLink href="/danh-nhan" className="on-this-day__block-link">
                    Kho Danh Nhân →
                  </NextLink>
                </div>

                {vm.visibleFigures.length > 0 ? (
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
                ) : (
                  <div className="on-this-day__figure-card on-this-day__figure-card--summary">
                    <div className="on-this-day__figure-meta">
                      <span className="on-this-day__pill">Mốc sử liệu {vm.ddmm}</span>
                      <span className="on-this-day__lifespan">
                        {derivedFiguresFromEvents.length > 0
                          ? `${derivedFiguresFromEvents.length} nhân vật liên quan`
                          : "Tư liệu lịch sử Việt Nam"}
                      </span>
                    </div>
                    <p className="on-this-day__figure-desc">
                      {derivedFiguresFromEvents.length > 0
                        ? `Các danh nhân gắn liền với biến cố lịch sử diễn ra vào ngày ${vm.ddmm}:`
                        : `Ngày ${vm.ddmm} ghi dấu mốc sự kiện đáng nhớ trong dòng chảy lịch sử và văn hóa.`}
                    </p>
                    {derivedFiguresFromEvents.length > 0 ? (
                      <div className="on-this-day__event-figures" aria-label="Danh nhân liên quan">
                        {derivedFiguresFromEvents.map((fig) => (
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
                  </div>
                )}
              </div>

              {/* Tầng dưới: Sự kiện lịch sử cùng ngày (hoặc Trích dẫn / Dấu ấn nổi bật của nhân vật) */}
              <div className="on-this-day__block on-this-day__tier on-this-day__tier--bottom">
                <div className="on-this-day__block-head">
                  <h3 className="on-this-day__block-title">
                    {vm.visibleEvents.length > 0
                      ? "Sự kiện lịch sử cùng ngày"
                      : "Trích dẫn & Dấu ấn nổi bật"}
                  </h3>
                  <NextLink href="/ngay-le" className="on-this-day__block-link">
                    Kho Sự Kiện &amp; Ngày Lễ →
                  </NextLink>
                </div>

                {vm.visibleEvents.length > 0 ? (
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
                ) : (
                  <div className="on-this-day__event-card on-this-day__highlight-card">
                    {leadFigure?.quote ? (
                      <blockquote className="on-this-day__quote">
                        &ldquo;{leadFigure.quote}&rdquo;
                        {leadFigure.quoteAuthor || leadFigure.ten ? (
                          <cite className="on-this-day__quote-author">
                            — {leadFigure.quoteAuthor || leadFigure.ten}
                          </cite>
                        ) : null}
                      </blockquote>
                    ) : (
                      <p className="on-this-day__event-desc">
                        {leadFigure?.occasions?.birthText ||
                          leadFigure?.occasions?.deathText ||
                          `Khám phá thêm dòng sự kiện lịch sử, ngày lễ truyền thống và kho tiểu sử danh nhân Việt Nam ứng với ngày ${vm.ddmm || "hôm nay"}.`}
                      </p>
                    )}

                    {leadFigure?.tags?.length > 0 ? (
                      <div className="on-this-day__tag-row">
                        {leadFigure.tags.slice(0, 4).map((tag) => (
                          <span key={tag} className="on-this-day__tag-pill">
                            #{tag}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <div className="on-this-day__highlight-links">
                      {leadFigureHref ? (
                        <NextLink href={leadFigureHref} className="on-this-day__chip on-this-day__chip--primary">
                          Đọc trọn tiểu sử {leadFigure.ten} →
                        </NextLink>
                      ) : null}
                      <NextLink href="/ngay-le" className="on-this-day__chip">
                        Sự kiện &amp; Ngày lễ năm nay
                      </NextLink>
                    </div>
                  </div>
                )}
              </div>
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
                <NextLink href="/ngay-le" className="on-this-day__chip">
                  Kho Sự Kiện &amp; Ngày Lễ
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
