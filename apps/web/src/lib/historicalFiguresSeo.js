import {
  HISTORY_SEGMENT_RE,
  getAllHistoricalFigures,
  getHistoricalFigureBySlug,
} from "@/lib/historicalDay.js";
import { getValidFigureSlugSet } from "@/lib/historyRelations.js";
import {
  buildAbsoluteUrl,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildPersonJsonLd,
  buildWebPageJsonLd,
} from "@/lib/seo.js";

export const DANH_NHAN_CATALOG_TITLE =
  "Danh Nhân Lịch Sử & Văn Hóa Việt Nam — Tiểu Sử & Dấu Mốc";
export const DANH_NHAN_CATALOG_DESCRIPTION =
  "Tra cứu tiểu sử, năm sinh – năm mất, tranh thủy mặc tư liệu và các ngày kỷ niệm trong Lịch Vạn Niên của các Danh nhân lịch sử, học giả, văn nghệ sĩ tiêu biểu Việt Nam.";

export function buildDanhNhanCatalogMetadata() {
  return buildPageMetadata({
    title: DANH_NHAN_CATALOG_TITLE,
    description: DANH_NHAN_CATALOG_DESCRIPTION,
    path: "/danh-nhan",
    keywords: [
      "danh nhân lịch sử Việt Nam",
      "tiểu sử danh nhân",
      "ngày này năm xưa",
      "nhân vật lịch sử văn hóa",
      "lịch vạn niên danh nhân",
    ],
  });
}

export function buildDanhNhanCatalogJsonLd(figures = []) {
  const safeFigures = Array.isArray(figures) ? figures : [];
  const itemListSchema = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Danh mục Danh Nhân Lịch Sử & Văn Hóa Việt Nam",
    numberOfItems: safeFigures.length,
    itemListElement: safeFigures.map((fig, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: fig.ten,
      url: buildAbsoluteUrl(`/danh-nhan/${fig.slug}`),
    })),
  };

  const collectionPageSchema = buildWebPageJsonLd({
    type: "CollectionPage",
    name: DANH_NHAN_CATALOG_TITLE,
    description: DANH_NHAN_CATALOG_DESCRIPTION,
    path: "/danh-nhan",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: safeFigures.length,
      itemListElement: itemListSchema.itemListElement,
    },
  });

  const breadcrumbSchema = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Danh Nhân", path: "/danh-nhan" },
  ]);

  return [collectionPageSchema, itemListSchema, breadcrumbSchema];
}

export function buildDanhNhanStaticParams(options = {}) {
  return getAllHistoricalFigures(options).map((fig) => ({
    slug: fig.slug,
  }));
}

export function buildDanhNhanDetailMetadata(slug, options = {}) {
  const figure =
    options && options.figure !== undefined
      ? options.figure
      : getHistoricalFigureBySlug(slug, options);

  if (!figure) {
    return buildPageMetadata({
      title: "Không tìm thấy hồ sơ danh nhân",
      description:
        "Hồ sơ danh nhân lịch sử bạn tra cứu không tồn tại hoặc đã thay đổi đường dẫn.",
      path: "/danh-nhan",
      noIndex: true,
    });
  }

  const canonicalPath = `/danh-nhan/${figure.slug}`;
  const hasValidCustomOgCover =
    Boolean(figure.coverUrl) &&
    !figure.isFallbackCover &&
    !/\.svg($|\?)/i.test(figure.coverUrl);

  const lifespanNote = figure.lifespanLabel ? ` (${figure.lifespanLabel})` : "";
  const description =
    figure.moTa ||
    `Tiểu sử, niên biểu lịch sử và tư liệu văn hóa đối chiếu về ${figure.ten}${lifespanNote}.`;

  return buildPageMetadata({
    title: `${figure.ten} — Tiểu sử & Dấu mốc Lịch sử`,
    description,
    path: canonicalPath,
    ogType: "profile",
    ogImage: hasValidCustomOgCover ? figure.coverUrl : null,
    keywords: [
      figure.ten,
      "danh nhân lịch sử Việt Nam",
      "tiểu sử danh nhân",
      "ngày này năm xưa",
      ...(figure.nguonList || []),
    ],
  });
}

export function buildDanhNhanDetailJsonLd(figure) {
  if (!figure || typeof figure !== "object") return [];
  const canonicalPath = `/danh-nhan/${figure.slug}`;

  const personSchema = buildPersonJsonLd({
    name: figure.ten,
    description: figure.moTa,
    path: canonicalPath,
    image: figure.coverUrl,
    birthDate: figure.birthIso,
    deathDate: figure.deathIso,
    jobTitle: figure.danhHieu,
    sources: figure.nguonList,
  });

  const breadcrumbSchema = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Danh Nhân", path: "/danh-nhan" },
    { name: figure.ten, path: canonicalPath },
  ]);

  return [personSchema, breadcrumbSchema];
}

export function resolveOnThisDayFigureHref(fig, options = {}) {
  if (!fig || typeof fig !== "object") return "";
  if (fig.hasProfile === false) return "";

  const validSlugs =
    options.validSlugs instanceof Set ? options.validSlugs : getValidFigureSlugSet();

  if (
    typeof fig.profileHref === "string" &&
    /^\/danh-nhan\/([a-z0-9-]+)$/.test(fig.profileHref)
  ) {
    const extracted = fig.profileHref.slice("/danh-nhan/".length);
    return validSlugs.has(extracted) ? fig.profileHref : "";
  }
  const slug = typeof fig.slug === "string" ? fig.slug.trim() : "";
  if (!slug || slug === "nhan-vat" || !HISTORY_SEGMENT_RE.test(slug)) {
    return "";
  }
  return validSlugs.has(slug) ? `/danh-nhan/${slug}` : "";
}
