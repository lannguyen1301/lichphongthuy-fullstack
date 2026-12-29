import NextLink from "next/link";
import AdSlot from "@/components/ads/AdSlot.jsx";
import ProtectedArtwork from "@/components/media/ProtectedArtwork.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import { getAllHistoricalFigures } from "@/lib/historicalDay.js";
import {
  buildDanhNhanCatalogJsonLd,
  buildDanhNhanCatalogMetadata,
} from "@/lib/historicalFiguresSeo.js";

export const dynamic = "force-static";

export const metadata = buildDanhNhanCatalogMetadata();

export default function DanhNhanCatalogPage() {
  const figures = getAllHistoricalFigures();
  const catalogJsonLd = buildDanhNhanCatalogJsonLd(figures);

  return (
    <div className="seo-page seo-figure-page">
      <JsonLd id="jsonld-danh-nhan-catalog" data={catalogJsonLd} />

      <div className="container">
        <div className="seo-page__stack">
          <nav className="seo-breadcrumb" aria-label="Breadcrumb">
            <NextLink href="/">Trang chủ</NextLink>
            <span className="seo-breadcrumb__sep" aria-hidden="true">
              →
            </span>
            <span className="seo-breadcrumb__current" aria-current="page">
              Danh Nhân
            </span>
          </nav>

          <header className="seo-legal-hero seo-figure-catalog-hero">
            <span className="seo-legal-hero__eyebrow">
              Di sản Nhân vật • Tư liệu Lịch sử &amp; Văn hóa Việt Nam
            </span>
            <h1 className="seo-legal-hero__title">Danh Nhân Lịch Sử &amp; Văn Hóa Việt Nam</h1>
            <p className="seo-legal-hero__lead">
              Không gian lưu trữ tiểu sử cô đọng, niên biểu sinh – mất đã đối chiếu nguồn tư liệu
              chính thống và kết nối trực tiếp với chuyên mục Ngày này năm xưa trên Lịch Vạn Niên.
            </p>
            <div className="seo-legal-hero__meta">
              <span>
                Đang lưu trữ: <strong>{figures.length} hồ sơ danh nhân</strong>
              </span>
              <span>
                Chuẩn hiển thị: <strong>Tranh thủy mặc 16:9 • SSG 0ms</strong>
              </span>
            </div>
          </header>

          <AdSlot variant="leaderboard" slotId="danh-nhan-leaderboard" />

          <section aria-labelledby="danh-nhan-grid-heading" className="seo-figure-section">
            <div className="seo-figure-section__head">
              <h2 id="danh-nhan-grid-heading" className="seo-figure-section__title">
                Hồ sơ Danh nhân tiêu biểu
              </h2>
              <div className="seo-figure-section__links">
                <NextLink href="/lich-ngay" className="seo-figure-chip">
                  Tra cứu Lịch Ngày →
                </NextLink>
                <NextLink href="/lich-thang" className="seo-figure-chip">
                  Xem Lịch Tháng →
                </NextLink>
              </div>
            </div>

            <div className="seo-figure-grid">
              {figures.map((fig, index) => (
                <NextLink
                  key={fig.slug}
                  href={`/danh-nhan/${fig.slug}`}
                  className="seo-figure-card"
                >
                  <div className="seo-figure-card__media">
                    <ProtectedArtwork
                      mode="shield"
                      src={fig.coverUrl}
                      alt={`Tranh thủy mặc tư liệu ${fig.ten}`}
                      aspectRatio="16 / 9"
                      width={1280}
                      height={720}
                      priority={index < 3}
                      className="seo-figure-card__artwork"
                    />
                  </div>

                  <div className="seo-figure-card__body">
                    {fig.lifespanLabel ? (
                      <span className="seo-figure-card__lifespan">{fig.lifespanLabel}</span>
                    ) : (
                      <span className="seo-figure-card__lifespan">Nhân vật lịch sử Việt Nam</span>
                    )}

                    <h3 className="seo-figure-card__title">{fig.ten}</h3>

                    {fig.danhHieu ? (
                      <p className="seo-figure-card__role">{fig.danhHieu}</p>
                    ) : null}

                    {fig.moTa ? <p className="seo-figure-card__desc">{fig.moTa}</p> : null}

                    <div className="seo-figure-card__footer">
                      {fig.nguonText ? (
                        <span className="seo-figure-card__source">Nguồn: {fig.nguonText}</span>
                      ) : (
                        <span className="seo-figure-card__source">Tư liệu lịch sử đối chiếu</span>
                      )}
                      <span className="seo-figure-card__cta">Xem tiểu sử →</span>
                    </div>
                  </div>
                </NextLink>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
