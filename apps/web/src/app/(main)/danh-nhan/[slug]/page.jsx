import NextLink from "next/link";
import { notFound } from "next/navigation";
import AdSlot from "@/components/ads/AdSlot.jsx";
import ArticleTtsBar from "@/components/bento/ArticleTtsBar.jsx";
import ProtectedArtwork from "@/components/media/ProtectedArtwork.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import { buildReadableNarration } from "@/features/ai/utils/ttsTextNormalizer.js";
import { getPublicFigureBySlug } from "@/services/cmsPublicService.js";
import {
  buildDanhNhanDetailJsonLd,
  buildDanhNhanDetailMetadata,
  buildDanhNhanStaticParams,
} from "@/lib/historicalFiguresSeo.js";
import { getRelatedEventsForFigure } from "@/lib/historyRelations.js";
import { readSsrAnchoredVietnamParts } from "@/utils/lunarHarmony.js";

export const dynamic = "force-static";
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return buildDanhNhanStaticParams();
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const figure = await getPublicFigureBySlug(slug);
  return buildDanhNhanDetailMetadata(slug, { figure });
}

export default async function DanhNhanDetailPage({ params }) {
  const { slug } = await params;
  const figure = await getPublicFigureBySlug(slug);

  if (!figure) {
    notFound();
  }

  const bioParagraphs =
    Array.isArray(figure.biography) && figure.biography.length > 0
      ? figure.biography.map((line) => String(line || "").trim()).filter(Boolean)
      : figure.moTa
        ? figure.moTa
            .split(/\n+/)
            .map((line) => line.trim())
            .filter(Boolean)
        : [];

  const lifespanNarration = [
    figure.birthText ? `Năm sinh: ${figure.birthText}` : "",
    figure.deathText ? `Năm mất: ${figure.deathText}` : "",
  ]
    .filter(Boolean)
    .join(". ");

  const anchorParts = readSsrAnchoredVietnamParts();
  const relatedEvents = getRelatedEventsForFigure(figure.slug, {
    referenceYear: anchorParts.year,
  });

  const milestoneItems =
    relatedEvents.length > 0
      ? relatedEvents.map((ev) =>
          [ev.milestoneLabel, ev.dateLabel, ev.title, ev.summary]
            .filter(Boolean)
            .join(" — ")
        )
      : (figure.relatedDays || []).map((dayItem) =>
          [dayItem.solarBadge, dayItem.milestoneTag, dayItem.title, dayItem.summary]
            .filter(Boolean)
            .join(" — ")
        );

  const figureNarration = buildReadableNarration([
    {
      heading: `Hồ sơ danh nhân ${figure.ten}`,
      text: [figure.danhHieu, lifespanNarration].filter(Boolean).join(". "),
    },
    {
      heading: "Tiểu sử và dấu ấn lịch sử",
      text: bioParagraphs,
    },
    milestoneItems.length > 0
      ? {
          heading: "Các cột mốc lịch sử chính",
          items: milestoneItems,
        }
      : null,
  ]);

  const detailJsonLd = buildDanhNhanDetailJsonLd(figure);

  return (
    <article className="seo-page seo-figure-detail">
      <JsonLd id={`jsonld-person-${figure.slug}`} data={detailJsonLd} />

      <div className="container">
        <div className="seo-page__stack">
          <nav className="seo-breadcrumb" aria-label="Breadcrumb">
            <NextLink href="/">Trang chủ</NextLink>
            <span className="seo-breadcrumb__sep" aria-hidden="true">
              →
            </span>
            <NextLink href="/danh-nhan">Danh Nhân</NextLink>
            <span className="seo-breadcrumb__sep" aria-hidden="true">
              →
            </span>
            <span className="seo-breadcrumb__current" aria-current="page">
              {figure.ten}
            </span>
          </nav>

          <section className="seo-figure-hero">
            <div className="seo-figure-hero__media">
              <ProtectedArtwork
                mode="shield"
                src={figure.coverUrl}
                alt={`Tranh thủy mặc tư liệu ${figure.ten}`}
                aspectRatio="16 / 9"
                width={1280}
                height={720}
                priority
                className="seo-figure-hero__artwork"
              />
            </div>

            <div className="seo-figure-hero__info">
              <span className="seo-legal-hero__eyebrow">Hồ sơ Danh Nhân Lịch Sử</span>
              <h1 className="seo-figure-hero__title">{figure.ten}</h1>
              {figure.danhHieu ? (
                <p className="seo-figure-hero__role">{figure.danhHieu}</p>
              ) : null}

              <div className="seo-figure-table-wrap">
                <table className="seo-figure-table" aria-label={`Bảng thông tin tiểu sử ${figure.ten}`}>
                  <tbody>
                    <tr>
                      <th scope="row">Danh xưng</th>
                      <td>{figure.ten}</td>
                    </tr>
                    {figure.danhHieu ? (
                      <tr>
                        <th scope="row">Vai trò / Danh hiệu</th>
                        <td>{figure.danhHieu}</td>
                      </tr>
                    ) : null}
                    {figure.birthText ? (
                      <tr>
                        <th scope="row">Năm / Ngày sinh</th>
                        <td>{figure.birthText}</td>
                      </tr>
                    ) : null}
                    {figure.deathText ? (
                      <tr>
                        <th scope="row">Năm / Ngày mất</th>
                        <td>{figure.deathText}</td>
                      </tr>
                    ) : null}
                    {figure.hometown ? (
                      <tr>
                        <th scope="row">Quê quán</th>
                        <td>{figure.hometown}</td>
                      </tr>
                    ) : null}
                    <tr>
                      <th scope="row">Nguồn tư liệu</th>
                      <td>{figure.nguonText || "Lưu trữ Lịch sử & Văn hóa Việt Nam"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="seo-legal-section seo-figure-bio" aria-labelledby="figure-bio-heading">
            <h2 id="figure-bio-heading" className="seo-legal-section__title">
              Tiểu sử &amp; Dấu ấn Lịch sử
            </h2>
            <ArticleTtsBar
              title={`Tiểu sử ${figure.ten}`}
              text={figureNarration}
              audioUrl={figure.audioUrl || ""}
              label="Nghe tiểu sử danh nhân"
              sourceKey={`danh-nhan-${figure.slug}`}
            />
            {bioParagraphs.length > 0 ? (
              bioParagraphs.map((paragraph, idx) => (
                <p key={idx} className="seo-legal-section__text">
                  {paragraph}
                </p>
              ))
            ) : (
              <p className="seo-legal-section__text">
                Tư liệu tiểu sử chi tiết của {figure.ten} đang được tiếp tục bổ sung và đối chiếu từ
                nguồn sử liệu chính thống.
              </p>
            )}

            {figure.nguonList.length > 0 ? (
              <div className="seo-figure-sources">
                <span className="seo-figure-sources__label">Nguồn đối chiếu:</span>
                <span className="seo-figure-sources__value">{figure.nguonText}</span>
              </div>
            ) : null}
          </section>

          {figure.slides.length > 0 ? (
            <section
              className="seo-legal-section seo-figure-slides"
              aria-labelledby="figure-slides-heading"
            >
              <h2 id="figure-slides-heading" className="seo-legal-section__title">
                Bộ ảnh tư liệu &amp; Minh họa
              </h2>
              <div className="seo-figure-slides__grid">
                {figure.slides.map((slide, idx) => (
                  <div key={`${slide.src}-${idx}`} className="seo-figure-slides__item">
                    <ProtectedArtwork
                      mode="shield"
                      src={slide.src}
                      alt={slide.caption || `Tư liệu ${figure.ten} — Ảnh ${idx + 1}`}
                      caption={slide.caption}
                      aspectRatio="16 / 9"
                      width={1280}
                      height={720}
                      className="seo-figure-slides__artwork"
                    />
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <AdSlot variant="in-article" slotId="danh-nhan-in-article" />

          {relatedEvents.length > 0 ? (
            <section
              className="seo-legal-section seo-figure-days"
              aria-labelledby="figure-days-heading"
            >
              <div className="seo-figure-section__head">
                <h2 id="figure-days-heading" className="seo-legal-section__title">
                  Dấu mốc &amp; Sự kiện Lịch sử liên quan
                </h2>
                <div className="seo-figure-section__links">
                  <NextLink href="/tien-ich?tab=history" className="seo-figure-chip">
                    Kho Ngày này năm xưa →
                  </NextLink>
                  <NextLink href="/lich-thang" className="seo-figure-chip">
                    Lịch Tháng Âm Dương →
                  </NextLink>
                </div>
              </div>

              <div className="seo-figure-days__grid">
                {relatedEvents.map((ev) => (
                  <article key={ev.eventKey} className="seo-figure-day-card">
                    <div className="seo-figure-day-card__top">
                      <span
                        className={`seo-figure-day-card__badge seo-figure-day-card__badge--${ev.kind}`}
                      >
                        {ev.milestoneLabel}
                      </span>
                      <span className="seo-figure-day-card__date">
                        {ev.dateLabel} • {ev.solarBadge}
                      </span>
                    </div>
                    <h3 className="seo-figure-day-card__title">{ev.title}</h3>
                    {ev.summary ? (
                      <p className="seo-figure-day-card__desc">{ev.summary}</p>
                    ) : null}
                    <div className="seo-figure-day-card__actions">
                      {ev.dayHref ? (
                        <NextLink href={ev.dayHref} className="seo-figure-day-card__cta">
                          Xem Lịch Ngày {ev.ddmm}/{anchorParts.year} →
                        </NextLink>
                      ) : null}
                      {ev.utilityHref ? (
                        <NextLink
                          href={ev.utilityHref}
                          className="seo-figure-day-card__utility-link"
                        >
                          Ngày này năm xưa ({ev.ddmm}) →
                        </NextLink>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {figure.relatedFigures.length > 0 ? (
            <section className="seo-figure-section" aria-labelledby="figure-related-heading">
              <div className="seo-figure-section__head">
                <h2 id="figure-related-heading" className="seo-figure-section__title">
                  Danh nhân lịch sử liên quan
                </h2>
                <NextLink href="/danh-nhan" className="seo-figure-chip">
                  Tất cả Danh Nhân →
                </NextLink>
              </div>

              <div className="seo-figure-grid">
                {figure.relatedFigures.map((rel) => (
                  <NextLink
                    key={rel.slug}
                    href={`/danh-nhan/${rel.slug}`}
                    className="seo-figure-card"
                  >
                    <div className="seo-figure-card__media">
                      <ProtectedArtwork
                        mode="shield"
                        src={rel.coverUrl}
                        alt={`Tranh thủy mặc tư liệu ${rel.ten}`}
                        aspectRatio="16 / 9"
                        width={1280}
                        height={720}
                        className="seo-figure-card__artwork"
                      />
                    </div>
                    <div className="seo-figure-card__body">
                      {rel.lifespanLabel ? (
                        <span className="seo-figure-card__lifespan">{rel.lifespanLabel}</span>
                      ) : null}
                      <h3 className="seo-figure-card__title">{rel.ten}</h3>
                      {rel.moTa ? <p className="seo-figure-card__desc">{rel.moTa}</p> : null}
                      <div className="seo-figure-card__footer">
                        {rel.nguonText ? (
                          <span className="seo-figure-card__source">Nguồn: {rel.nguonText}</span>
                        ) : null}
                        <span className="seo-figure-card__cta">Xem tiểu sử →</span>
                      </div>
                    </div>
                  </NextLink>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </article>
  );
}
