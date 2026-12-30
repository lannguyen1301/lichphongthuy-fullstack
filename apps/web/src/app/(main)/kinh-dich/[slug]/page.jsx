import NextLink from "next/link";
import { notFound } from "next/navigation";
import {
  getAdjacentHexagrams,
  getAllHexagrams,
  getElementViLabel,
  getHexagramBySlug,
} from "@lichphongthuy/shared-engines/seo-data";
import AdSlot from "@/components/ads/AdSlot.jsx";
import ArticleTtsBar from "@/components/bento/ArticleTtsBar.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import { buildReadableNarration } from "@/features/ai/utils/ttsTextNormalizer.js";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from "@/lib/seo.js";

export const dynamicParams = false;

export async function generateStaticParams() {
  const list = await getAllHexagrams();
  return list.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const hex = await getHexagramBySlug(resolvedParams?.slug);

  if (!hex) {
    return buildPageMetadata({
      title: "Không tìm thấy Quẻ Kinh Dịch",
      description: "Quẻ Kinh Dịch bạn tìm kiếm không tồn tại.",
      path: "/kinh-dich",
      noIndex: true,
    });
  }

  const numStr = String(hex.number).padStart(2, "0");
  return buildPageMetadata({
    title: `Quẻ ${numStr} ${hex.name?.full} (${hex.name?.alias}) — Ý Nghĩa & Ứng Dụng`,
    description: `${hex.name?.full} (${hex.unicode} ${hex.name?.hanzi} • ${hex.fortune?.label}): ${hex.meaning?.judgment || ""} Lời khuyên: ${hex.meaning?.advice || ""}`.trim(),
    path: `/kinh-dich/${hex.slug}`,
    ogType: "article",
    keywords: [
      `quẻ ${hex.name?.full?.toLowerCase()}`,
      `quẻ số ${hex.number}`,
      hex.name?.alias?.toLowerCase(),
      ...(hex.keywords || []),
    ].filter(Boolean),
  });
}

export default async function KinhDichDetailPage({ params }) {
  const resolvedParams = await params;
  const hex = await getHexagramBySlug(resolvedParams?.slug);
  if (!hex) {
    notFound();
  }

  const { prev, next } = await getAdjacentHexagrams(hex.slug);
  const numStr = String(hex.number).padStart(2, "0");
  const canonicalPath = `/kinh-dich/${hex.slug}`;
  const elementLabel = getElementViLabel(hex.element);
  const headline = `Quẻ ${numStr}: ${hex.name?.full} (${hex.name?.alias} • ${hex.name?.hanzi})`;
  const hexNarration = buildReadableNarration([
    `Quẻ số ${hex.number}: ${hex.name?.full}${hex.name?.alias ? `, ${hex.name.alias}` : ""}. Ngũ hành ${elementLabel}, đánh giá ${hex.fortune?.label || "Trung Bình"}.`,
    hex.trigrams?.upper && hex.trigrams?.lower
      ? `Thượng quái ${hex.trigrams.upper.name} tượng ${hex.trigrams.upper.nature}, Hạ quái ${hex.trigrams.lower.name} tượng ${hex.trigrams.lower.nature}.`
      : "",
    { heading: "Thoán từ và đại ý", text: hex.meaning?.judgment },
    { heading: "Đại Tượng Truyện", text: hex.meaning?.symbolism },
    { heading: "Công việc và sự nghiệp", text: hex.meaning?.career },
    { heading: "Tài lộc", text: hex.meaning?.wealth },
    { heading: "Tình duyên và gia đạo", text: hex.meaning?.love },
    { heading: "Lời khuyên và ứng dụng thực dụng", text: hex.meaning?.advice },
  ]);

  const schemas = [
    buildArticleJsonLd({
      headline,
      description: hex.meaning?.judgment || hex.meaning?.advice || headline,
      path: canonicalPath,
      articleSection: "64 Quẻ Kinh Dịch",
      keywords: [hex.name?.full, hex.name?.alias, elementLabel, ...(hex.keywords || [])].filter(
        Boolean
      ),
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "64 Quẻ Kinh Dịch", path: "/kinh-dich" },
      { name: `Quẻ ${numStr} ${hex.name?.full}`, path: canonicalPath },
    ]),
  ];

  return (
    <div className="container seo-page">
      <JsonLd id={`ld-hex-${hex.slug}`} data={schemas} />

      <div className="seo-page__stack">
        <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
          <NextLink href="/">Trang chủ</NextLink>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <NextLink href="/kinh-dich">64 Quẻ Kinh Dịch</NextLink>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <span className="seo-breadcrumb__current">
            Quẻ {numStr}: {hex.name?.full}
          </span>
        </nav>

        <div className="seo-two-col">
          <article className="bento-surface bento-surface--elevated">
            <div className="bento-surface__row">
              <span className="bento-surface__eyebrow">
                Chu Dịch Quẻ #{numStr} • {elementLabel}
              </span>
              <span className="bento-surface__status bento-surface__status--info">
                {hex.fortune?.label || "Trung Bình"}
              </span>
            </div>

            <h1 className="bento-surface__title">
              {hex.unicode} {headline}
            </h1>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "2rem",
                margin: "1.6rem 0",
              }}
            >
              <div className="seo-hex-lines" aria-label={`Hình tượng 6 hào quẻ ${hex.name?.full}`}>
                {(hex.lines || []).map((lineBit, idx) => (
                  <div key={`hao-${idx + 1}`} className="seo-hex-lines__row">
                    {lineBit === 1 ? (
                      <span className="seo-hex-lines__yang" />
                    ) : (
                      <span className="seo-hex-lines__yin">
                        <span />
                        <span />
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ flex: "1 1 24rem" }}>
                <div className="bento-surface__meta-grid">
                  <div className="bento-surface__subcard">
                    <span className="bento-surface__label">Thượng Quái (Ngoại)</span>
                    <strong className="bento-surface__value">
                      {hex.trigrams?.upper?.symbol} {hex.trigrams?.upper?.name}
                    </strong>
                    <span className="bento-surface__hint">
                      Tượng: {hex.trigrams?.upper?.nature}
                    </span>
                  </div>

                  <div className="bento-surface__subcard">
                    <span className="bento-surface__label">Hạ Quái (Nội)</span>
                    <strong className="bento-surface__value">
                      {hex.trigrams?.lower?.symbol} {hex.trigrams?.lower?.name}
                    </strong>
                    <span className="bento-surface__hint">
                      Tượng: {hex.trigrams?.lower?.nature}
                    </span>
                  </div>
                </div>

                {Array.isArray(hex.keywords) && hex.keywords.length > 0 ? (
                  <div className="seo-hex-card__tags" style={{ marginTop: "1.2rem" }}>
                    {hex.keywords.map((kw) => (
                      <span key={kw} className="seo-hex-card__tag">
                        #{kw}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            <div className="seo-page__stack" style={{ gap: "1.4rem", marginTop: "1.6rem" }}>
              <ArticleTtsBar
                title={`Quẻ ${numStr}: ${hex.name?.full}`}
                text={hexNarration}
                audioUrl={hex.audioUrl || ""}
                label="Nghe luận giải quẻ"
                sourceKey={`kinh-dich-${hex.slug}`}
              />

              <section className="bento-surface__subcard">
                <span className="bento-surface__label">1. Thoán Từ (Lời Quẻ)</span>
                <p className="bento-surface__desc" style={{ marginTop: "0.5rem" }}>
                  {hex.meaning?.judgment}
                </p>
              </section>

              <section className="bento-surface__subcard">
                <span className="bento-surface__label">2. Đại Tượng Truyện</span>
                <p className="bento-surface__desc" style={{ marginTop: "0.5rem" }}>
                  {hex.meaning?.symbolism}
                </p>
              </section>

              <section className="bento-surface__subcard">
                <span className="bento-surface__label">3. Lời Khuyên &amp; Ứng Dụng Thực Dụng</span>
                <p className="bento-surface__desc" style={{ marginTop: "0.5rem" }}>
                  {hex.meaning?.advice}
                </p>
              </section>
            </div>

            <AdSlot variant="in-article" slotId="kinh-dich-detail-in-article" />

            <div className="seo-day-nav" style={{ marginTop: "1.6rem" }}>
              <div className="seo-day-nav__group">
                {prev ? (
                  <NextLink href={`/kinh-dich/${prev.slug}`} className="bento-surface__chip">
                    ← Quẻ #{String(prev.number).padStart(2, "0")} {prev.name?.short}
                  </NextLink>
                ) : null}
                <NextLink href="/kinh-dich" className="bento-surface__chip">
                  Danh mục 64 Quẻ
                </NextLink>
                {next ? (
                  <NextLink href={`/kinh-dich/${next.slug}`} className="bento-surface__chip">
                    Quẻ #{String(next.number).padStart(2, "0")} {next.name?.short} →
                  </NextLink>
                ) : null}
              </div>
            </div>
          </article>

          <aside className="seo-page__stack" aria-label="Liên kết công cụ liên quan">
            <div className="bento-surface">
              <span className="bento-surface__eyebrow">Ứng dụng Quẻ Mai Hoa</span>
              <h2 className="bento-surface__subtitle">Kiểm tra Quẻ SIM của bạn</h2>
              <p className="bento-surface__desc">
                Xem số điện thoại của bạn lập thành Quẻ Chủ, Quẻ Hỗ và Quẻ Biến nào trong 64 quẻ Chu
                Dịch và cách cân bằng Ngũ Hành thực tế.
              </p>
              <div className="bento-surface__chips" style={{ marginTop: "1.2rem" }}>
                <NextLink href="/phong-thuy-sim" className="bento-surface__chip is-active">
                  Tra cứu Phong Thủy SIM →
                </NextLink>
                <NextLink href="/ky-mon" className="bento-surface__chip">
                  Mở Bàn Kỳ Môn Độn Giáp
                </NextLink>
              </div>
            </div>

            <AdSlot variant="sidebar" slotId="kinh-dich-detail-sidebar" />
          </aside>
        </div>
      </div>
    </div>
  );
}
