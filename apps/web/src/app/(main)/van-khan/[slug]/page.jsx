import NextLink from "next/link";
import { notFound } from "next/navigation";
import {
  getPublicVanKhanBySlug,
  getPublicVanKhanCatalog,
} from "@/services/cmsPublicService.js";
import AdSlot from "@/components/ads/AdSlot.jsx";
import ArticleTtsBar from "@/components/bento/ArticleTtsBar.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import { buildReadableNarration } from "@/features/ai/utils/ttsTextNormalizer.js";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  resolveVanKhanRelatedHref,
} from "@/lib/seo.js";

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  const catalog = await getPublicVanKhanCatalog();
  return (catalog.items || []).map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const item = await getPublicVanKhanBySlug(resolvedParams?.slug);

  if (!item) {
    return buildPageMetadata({
      title: "Không tìm thấy Bài Văn Khấn",
      description: "Bài văn khấn bạn tìm kiếm không tồn tại.",
      path: "/van-khan",
      noIndex: true,
    });
  }

  return buildPageMetadata({
    title: `${item.title} — Bài Khấn & Sắm Lễ Chuẩn`,
    description: item.shortDesc || `${item.title} dùng cho dịp ${item.occasion || ""}.`.trim(),
    path: `/van-khan/${item.slug}`,
    ogType: "article",
    keywords: [
      item.title.toLowerCase(),
      item.categoryLabel?.toLowerCase(),
      "văn khấn cổ truyền",
      "sắm lễ cúng",
    ].filter(Boolean),
  });
}

export default async function VanKhanDetailPage({ params }) {
  const resolvedParams = await params;
  const item = await getPublicVanKhanBySlug(resolvedParams?.slug);
  if (!item) {
    notFound();
  }

  const catalog = await getPublicVanKhanCatalog();
  const siblingItems = (catalog.items || []).filter(
    (other) => other.slug !== item.slug && other.category === item.category
  );

  const canonicalPath = `/van-khan/${item.slug}`;
  const relatedToolHref = resolveVanKhanRelatedHref(item.relatedTool?.href);
  const relatedToolLabel = item.relatedTool?.label || "Xem Lịch Âm Dương & Giờ Hoàng Đạo hôm nay";
  const prayerNarration = buildReadableNarration([
    {
      heading: item.title,
      text: item.occasion ? `Dịp hành lễ: ${item.occasion}` : "",
    },
    ...(item.prayer || []),
  ]);

  const schemas = [
    buildArticleJsonLd({
      headline: item.title,
      description: item.shortDesc || item.title,
      path: canonicalPath,
      articleSection: item.categoryLabel || "Văn Khấn Cổ Truyền",
      keywords: [item.title, item.categoryLabel, item.occasion].filter(Boolean),
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Văn Khấn Cổ Truyền", path: "/van-khan" },
      { name: item.title, path: canonicalPath },
    ]),
  ];

  return (
    <div className="container seo-page">
      <JsonLd id={`ld-vankhan-${item.slug}`} data={schemas} />

      <div className="seo-page__stack">
        <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
          <NextLink href="/">Trang chủ</NextLink>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <NextLink href="/van-khan">Văn Khấn Cổ Truyền</NextLink>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <span className="seo-breadcrumb__current">{item.title}</span>
        </nav>

        <div className="seo-two-col">
          <article className="bento-surface bento-surface--elevated">
            <div className="bento-surface__row">
              <span className="bento-surface__eyebrow">{item.categoryLabel}</span>
              {item.occasion ? (
                <span className="bento-surface__status bento-surface__status--info">
                  {item.occasion}
                </span>
              ) : null}
            </div>

            <h1 className="bento-surface__title">{item.title}</h1>
            <p className="bento-surface__desc">{item.shortDesc}</p>

            {Array.isArray(item.offerings) && item.offerings.length > 0 ? (
              <section className="bento-surface__subcard" style={{ marginTop: "1.6rem" }}>
                <span className="bento-surface__label">1. Lễ vật chuẩn bị (Gợi ý giản dị, tùy tâm)</span>
                <ul className="seo-checklist">
                  {item.offerings.map((offering, idx) => (
                    <li key={`off-${idx}`}>{offering}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section style={{ marginTop: "1.8rem" }} aria-label="Nội dung bài văn khấn">
              <span className="bento-surface__label" style={{ display: "block", marginBottom: "0.8rem" }}>
                2. Toàn văn bài khấn
              </span>
              <ArticleTtsBar
                title={item.title}
                text={prayerNarration}
                audioUrl={item.audioUrl || ""}
                label="Nghe bài văn khấn"
                sourceKey={`van-khan-${item.slug}`}
              />
              <div className="seo-prayer-sheet">
                {(item.prayer || []).map((para, idx) => {
                  const isChant = /Nam mô A Di Đà Phật/i.test(para);
                  return (
                    <p
                      key={`p-${idx}`}
                      className={`seo-prayer-sheet__para${
                        isChant ? " seo-prayer-sheet__para--chant" : ""
                      }`}
                    >
                      {para}
                    </p>
                  );
                })}
              </div>
            </section>

            {Array.isArray(item.notes) && item.notes.length > 0 ? (
              <section className="bento-surface__subcard" style={{ marginTop: "1.8rem" }}>
                <span className="bento-surface__label">3. Lưu ý thực hành trang nghiêm</span>
                <ul className="seo-checklist">
                  {item.notes.map((note, idx) => (
                    <li key={`note-${idx}`}>{note}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <AdSlot variant="in-article" slotId="van-khan-detail-in-article" />

            <div className="bento-surface__chips" style={{ marginTop: "1.6rem" }}>
              <NextLink href="/van-khan" className="bento-surface__chip">
                ← Danh mục Văn Khấn
              </NextLink>
              <NextLink href={relatedToolHref} className="bento-surface__chip is-active">
                {relatedToolLabel} →
              </NextLink>
            </div>
          </article>

          <aside className="seo-page__stack" aria-label="Bài văn khấn cùng chuyên mục">
            <div className="bento-surface">
              <span className="bento-surface__eyebrow">Tra cứu Giờ Cát GMT+7</span>
              <h2 className="bento-surface__subtitle">Chọn giờ đẹp hành lễ</h2>
              <p className="bento-surface__desc">
                Xem nhanh Giờ Hoàng Đạo hôm nay hoặc đối chiếu phương vị Cát Thần trước khi dâng
                hương.
              </p>
              <div className="bento-surface__chips" style={{ marginTop: "1.2rem" }}>
                <NextLink href={relatedToolHref} className="bento-surface__chip is-active">
                  {relatedToolLabel} →
                </NextLink>
                <NextLink href="/lich-ngay" className="bento-surface__chip">
                  Lịch Âm Dương Hôm Nay
                </NextLink>
              </div>
            </div>

            {siblingItems.length > 0 ? (
              <div className="bento-surface">
                <span className="bento-surface__eyebrow">Cùng nhóm {item.categoryLabel}</span>
                <div className="seo-page__stack" style={{ gap: "0.8rem", marginTop: "0.8rem" }}>
                  {siblingItems.map((sib) => (
                    <NextLink
                      key={sib.slug}
                      href={`/van-khan/${sib.slug}`}
                      className="bento-surface__chip"
                    >
                      {sib.title}
                    </NextLink>
                  ))}
                </div>
              </div>
            ) : null}

            <AdSlot variant="sidebar" slotId="van-khan-detail-sidebar" />
          </aside>
        </div>
      </div>
    </div>
  );
}
