import NextLink from "next/link";
import { getVanKhanCatalog } from "@lichphongthuy/shared-engines/seo-data";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Văn Khấn Cổ Truyền Việt Nam — Mùng 1, Ngày Rằm, Lễ Tết, Nhập Trạch & Khai Trương",
  description:
    "Tuyển tập Văn Khấn cổ truyền Việt Nam chuẩn mực, trang trọng và thực dụng: Văn khấn Mùng 1, Ngày Rằm, Giao Thừa, Ông Công Ông Táo, Khai Trương, Nhập Trạch, Động Thổ và Gia Tiên.",
  path: "/van-khan",
  keywords: [
    "văn khấn cổ truyền",
    "văn khấn mùng 1 ngày rằm",
    "văn khấn thần tài",
    "văn khấn nhập trạch",
    "văn khấn khai trương",
  ],
});

export default async function VanKhanCatalogPage() {
  const catalog = await getVanKhanCatalog();
  const categories = (catalog.categories || []).filter((cat) => cat.id !== "all");
  const items = catalog.items || [];

  const schemas = [
    buildArticleJsonLd({
      headline: "Tuyển Tập Văn Khấn Cổ Truyền Việt Nam Chuẩn Mực & Thực Dụng",
      description: metadata.description,
      path: "/van-khan",
      articleSection: "Văn Khấn Cổ Truyền",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Văn Khấn Cổ Truyền", path: "/van-khan" },
    ]),
  ];

  return (
    <div className="container seo-page">
      <JsonLd id="ld-vankhan-index" data={schemas} />

      <div className="seo-page__stack">
        <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
          <NextLink href="/">Trang chủ</NextLink>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <span className="seo-breadcrumb__current">Văn Khấn Cổ Truyền</span>
        </nav>

        <header className="bento-surface bento-surface--elevated">
          <div className="bento-surface__row">
            <span className="bento-surface__eyebrow">Văn hóa Lễ nghi Việt Nam</span>
            <span className="bento-surface__status bento-surface__status--good">
              {items.length} Bài khấn chuẩn cổ truyền
            </span>
          </div>

          <h1 className="bento-surface__title">
            Tuyển Tập Văn Khấn Cổ Truyền — Thành Tâm, Trang Nghiêm &amp; Giản Dị
          </h1>

          <p className="bento-surface__desc">
            Tổng hợp đầy đủ bài văn khấn gia tiên, Thổ Công, Thần Tài, Lễ Tết, Khai Trương và Nhà
            Cửa kèm danh mục lễ vật gợi ý gọn gàng, đề cao sự thành kính thực tế, tránh phô trương.
          </p>

          <div className="bento-surface__chips" style={{ marginTop: "1.2rem" }}>
            {categories.map((cat) => (
              <a key={cat.id} href={`#nhom-${cat.id}`} className="bento-surface__chip">
                {cat.label}
              </a>
            ))}
          </div>
        </header>

        <AdSlot variant="leaderboard" slotId="van-khan-top-leaderboard" />

        {categories.map((cat) => {
          const groupItems = items.filter((it) => it.category === cat.id);
          if (groupItems.length === 0) return null;

          return (
            <section
              key={cat.id}
              id={`nhom-${cat.id}`}
              className="seo-page__stack"
              style={{ gap: "1.2rem" }}
              aria-labelledby={`heading-${cat.id}`}
            >
              <h2 id={`heading-${cat.id}`} className="bento-surface__subtitle">
                {cat.label}
              </h2>

              <div className="seo-catalog-grid seo-catalog-grid--wide">
                {groupItems.map((item) => (
                  <NextLink
                    key={item.slug}
                    href={`/van-khan/${item.slug}`}
                    className="bento-surface bento-surface--interactive"
                  >
                    <span className="bento-surface__eyebrow">{item.categoryLabel}</span>
                    <h3 className="bento-surface__subtitle">{item.title}</h3>
                    <p className="bento-surface__desc">{item.shortDesc}</p>
                    <span className="bento-surface__cta">
                      <span>Xem bài văn khấn</span>
                      <span className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                    </span>
                  </NextLink>
                ))}
              </div>
            </section>
          );
        })}

        <AdSlot variant="in-article" slotId="van-khan-bottom-in-article" />
      </div>
    </div>
  );
}
