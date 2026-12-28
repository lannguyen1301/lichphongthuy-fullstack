import NextLink from "next/link";
import { getAllHexagrams, getElementViLabel } from "@lichphongthuy/shared-engines/seo-data";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "64 Quẻ Kinh Dịch Chu Dịch — Tra Cứu Thoán Từ, Đại Tượng & Ứng Dụng",
  description:
    "Danh mục đầy đủ 64 Quẻ Kinh Dịch (Chu Dịch) theo thứ tự Thượng Kinh & Hạ Kinh: hình tượng 6 hào, Thượng Hạ quái, Ngũ Hành, Thoán từ, Đại tượng và lời khuyên ứng dụng trung lập.",
  path: "/kinh-dich",
  keywords: [
    "64 quẻ kinh dịch",
    "tra cứu kinh dịch",
    "chu dịch 64 quẻ",
    "quẻ mai hoa",
    "thoán từ đại tượng",
  ],
});

export default async function KinhDichCatalogPage() {
  const hexagrams = await getAllHexagrams();

  const schemas = [
    buildArticleJsonLd({
      headline: "64 Quẻ Kinh Dịch Chu Dịch — Thoán Từ, Đại Tượng & Lời Khuyên Thực Tiễn",
      description: metadata.description,
      path: "/kinh-dich",
      articleSection: "Kinh Dịch 64 Quẻ",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "64 Quẻ Kinh Dịch", path: "/kinh-dich" },
    ]),
  ];

  return (
    <div className="container seo-page">
      <JsonLd id="ld-kinhdich-index" data={schemas} />

      <div className="seo-page__stack">
        <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
          <NextLink href="/">Trang chủ</NextLink>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <span className="seo-breadcrumb__current">64 Quẻ Kinh Dịch</span>
        </nav>

        <header className="bento-surface bento-surface--elevated">
          <div className="bento-surface__row">
            <span className="bento-surface__eyebrow">Thượng Kinh (01–30) • Hạ Kinh (31–64)</span>
            <span className="bento-surface__status bento-surface__status--info">
              {hexagrams.length} Quẻ Chu Dịch chuẩn
            </span>
          </div>

          <h1 className="bento-surface__title">
            64 Quẻ Kinh Dịch — Hệ Thống Tượng Quẻ, Thoán Từ &amp; Giải Pháp Cân Bằng
          </h1>

          <p className="bento-surface__desc">
            Tra cứu toàn bộ 64 quẻ Chu Dịch sử dụng thống nhất trong phân tích{" "}
            <strong>Quẻ Chủ – Quẻ Hỗ – Quẻ Biến</strong> của công cụ Phong Thủy SIM. Mỗi quẻ trình
            bày rõ cấu trúc Bát Quái, Ngũ Hành bản quẻ và định hướng hành động thực tế, không mê tín.
          </p>

          <div className="bento-surface__chips" style={{ marginTop: "1.2rem" }}>
            <NextLink href="/phong-thuy-sim" className="bento-surface__chip is-active">
              Soi Quẻ Mai Hoa theo Số Điện Thoại →
            </NextLink>
            <NextLink href="/lich-ngay" className="bento-surface__chip">
              Xem Lịch Vạn Niên hôm nay
            </NextLink>
          </div>
        </header>

        <AdSlot variant="leaderboard" slotId="kinh-dich-top-leaderboard" />

        <section aria-label="Danh sách 64 Quẻ Kinh Dịch">
          <div className="seo-catalog-grid">
            {hexagrams.map((hex) => (
              <NextLink
                key={hex.slug}
                href={`/kinh-dich/${hex.slug}`}
                className="seo-hex-card"
              >
                <div className="seo-hex-card__top">
                  <span className="seo-hex-card__symbol" aria-hidden="true">
                    {hex.unicode}
                  </span>
                  <span className="seo-hex-card__num">
                    Quẻ #{String(hex.number).padStart(2, "0")} • {hex.name?.hanzi}
                  </span>
                </div>

                <div>
                  <h2 className="seo-hex-card__title">{hex.name?.full}</h2>
                  <p className="seo-hex-card__alias">
                    {hex.name?.alias} ({hex.trigrams?.upper?.symbol} {hex.trigrams?.upper?.name} /{" "}
                    {hex.trigrams?.lower?.symbol} {hex.trigrams?.lower?.name})
                  </p>
                </div>

                <div className="seo-hex-card__tags">
                  <span className="seo-hex-card__tag seo-hex-card__tag--cat">
                    {hex.fortune?.label || "Trung Bình"}
                  </span>
                  <span className="seo-hex-card__tag">{getElementViLabel(hex.element)}</span>
                </div>
              </NextLink>
            ))}
          </div>
        </section>

        <AdSlot variant="in-article" slotId="kinh-dich-bottom-in-article" />
      </div>
    </div>
  );
}
