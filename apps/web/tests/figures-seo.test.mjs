import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import {
  FALLBACK_HISTORY_COVER,
  buildOnThisDayViewModel,
  getAllHistoricalFigures,
  getHistoricalFigureBySlug,
} from "../src/lib/historicalDay.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(__dirname, "..");
const SRC_ROOT = path.join(WEB_ROOT, "src");
const aliasUrlCache = new Map();

function toAliasModuleUrl(absFilePath) {
  const normalized = path.resolve(absFilePath);
  if (aliasUrlCache.has(normalized)) {
    return aliasUrlCache.get(normalized);
  }

  const source = fs.readFileSync(normalized, "utf8");
  if (!/from\s+["']@\//.test(source)) {
    const fileUrl = pathToFileURL(normalized).href;
    aliasUrlCache.set(normalized, fileUrl);
    return fileUrl;
  }

  const baseDir = path.dirname(normalized);
  const rewritten = source.replace(
    /(from\s+["'])([^"']+)(["'])/g,
    (_match, prefix, specifier, suffix) => {
      if (specifier.startsWith("@/")) {
        const targetAbs = path.join(SRC_ROOT, specifier.slice(2));
        return `${prefix}${toAliasModuleUrl(targetAbs)}${suffix}`;
      }
      if (specifier.startsWith("./") || specifier.startsWith("../")) {
        const targetAbs = path.resolve(baseDir, specifier);
        return `${prefix}${toAliasModuleUrl(targetAbs)}${suffix}`;
      }
      if (!specifier.startsWith("node:") && !specifier.startsWith("file:") && !specifier.startsWith("data:")) {
        return `${prefix}${import.meta.resolve(specifier)}${suffix}`;
      }
      return `${prefix}${specifier}${suffix}`;
    }
  );

  const dataUrl = `data:text/javascript;base64,${Buffer.from(rewritten, "utf8").toString("base64")}`;
  aliasUrlCache.set(normalized, dataUrl);
  return dataUrl;
}

const [seoMod, figuresSeoMod, sitemapMod] = await Promise.all([
  import(toAliasModuleUrl(path.join(SRC_ROOT, "lib/seo.js"))),
  import(toAliasModuleUrl(path.join(SRC_ROOT, "lib/historicalFiguresSeo.js"))),
  import(toAliasModuleUrl(path.join(SRC_ROOT, "app/sitemap.js"))),
]);

const { DEFAULT_OG_IMAGE, serializeJsonLdSafe } = seoMod;
const {
  buildDanhNhanCatalogJsonLd,
  buildDanhNhanCatalogMetadata,
  buildDanhNhanDetailJsonLd,
  buildDanhNhanDetailMetadata,
  buildDanhNhanStaticParams,
  resolveOnThisDayFigureHref,
} = figuresSeoMod;
const sitemap = sitemapMod.default;

function readWebFile(relPath) {
  return fs.readFileSync(path.join(WEB_ROOT, relPath), "utf8");
}

describe("Danh Nhân Lịch Sử SSG (/danh-nhan & /danh-nhan/[slug])", () => {
  it("getAllHistoricalFigures chuẩn hóa coverUrl, slideUrls, R2 CDN và ẩn 'Không có'", () => {
    const figures = getAllHistoricalFigures({ bypassCache: true });
    assert.ok(figures.length >= 3, "Phải có ít nhất 3 danh nhân từ figures.json");

    for (const fig of figures) {
      assert.match(fig.slug, /^[a-z0-9-]+$/);
      assert.equal(fig.href, `/danh-nhan/${fig.slug}`);
      assert.equal(typeof fig.coverUrl, "string");
      assert.ok(fig.coverUrl.length > 0);
      assert.ok(Array.isArray(fig.slideUrls));
      assert.ok(!JSON.stringify(fig).toLowerCase().includes("không có"));
    }

    const thieuSon = figures.find((item) => item.slug === "thieu-son");
    assert.ok(thieuSon, "Phải tìm thấy hồ sơ Nhà văn Thiếu Sơn");
    assert.equal(thieuSon.ngaySinh, "");
    assert.equal(thieuSon.birthText, "1908");
    assert.equal(thieuSon.birthIso, "1908");
    assert.equal(thieuSon.deathIso, "1978-01-05");
    assert.ok(!thieuSon.lifespanLabel.includes("Không có"));

    // Kiểm tra tương thích Cloudflare R2 qua mediaBaseUrl
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lpt-figures-r2-"));
    try {
      fs.writeFileSync(
        path.join(tmpRoot, "figures.json"),
        JSON.stringify({
          figures: [
            {
              id: "tran-hung-dao",
              slug: "tran-hung-dao",
              ten: "Hưng Đạo Đại Vương Trần Quốc Tuấn",
              ngay_sinh: "Không có",
              nam_sinh: "Không có",
              ngay_mat: "20/08",
              nam_mat: 1300,
              cover: "figures/tran-hung-dao.webp",
              slides: ["figures/bach-dang-1.webp", { src: "figures/bach-dang-2.webp", caption: "Sông Bạch Đằng" }],
              mo_ta: "Danh tướng kiệt xuất thời Trần.",
              nguon: "Đại Việt sử ký toàn thư",
            },
          ],
        }),
        "utf8"
      );

      const cdnFigures = getAllHistoricalFigures({
        dataDir: tmpRoot,
        publicHistoryDir: tmpRoot,
        mediaBaseUrl: "https://media.lichphongthuy.vn/",
        bypassCache: true,
      });

      assert.equal(cdnFigures.length, 1);
      assert.equal(
        cdnFigures[0].coverUrl,
        "https://media.lichphongthuy.vn/images/history/figures/tran-hung-dao.webp"
      );
      assert.deepEqual(cdnFigures[0].slideUrls, [
        "https://media.lichphongthuy.vn/images/history/figures/bach-dang-1.webp",
        "https://media.lichphongthuy.vn/images/history/figures/bach-dang-2.webp",
      ]);
      assert.equal(cdnFigures[0].birthText, "");
      assert.equal(cdnFigures[0].deathText, "20/08/1300");

      const localFallbackFigures = getAllHistoricalFigures({
        dataDir: tmpRoot,
        publicHistoryDir: tmpRoot,
        mediaBaseUrl: "",
        bypassCache: true,
      });
      assert.equal(localFallbackFigures[0].coverUrl, FALLBACK_HISTORY_COVER);
      assert.deepEqual(localFallbackFigures[0].slideUrls, [
        FALLBACK_HISTORY_COVER,
        FALLBACK_HISTORY_COVER,
      ]);
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("getHistoricalFigureBySlug trả về ngày kỷ niệm liên quan, gợi ý tối đa 3-4 nhân vật và chặn slug sai", () => {
    const buiKy = getHistoricalFigureBySlug("bui-ky", {
      referenceYear: "2026",
      bypassCache: true,
    });
    assert.ok(buiKy);
    assert.equal(buiKy.slug, "bui-ky");
    assert.ok(Array.isArray(buiKy.relatedDays));
    assert.ok(
      buiKy.relatedDays.some((d) => d.mmdd === "01-05" && d.href === "/lich-ngay/2026-01-05"),
      "Học giả Bùi Kỷ phải liên kết với ngày kỷ niệm 05/01 trong month-01.json"
    );
    assert.ok(Array.isArray(buiKy.relatedFigures));
    assert.ok(buiKy.relatedFigures.length >= 1 && buiKy.relatedFigures.length <= 4);
    assert.ok(buiKy.relatedFigures.every((item) => item.slug !== "bui-ky"));

    assert.equal(getHistoricalFigureBySlug("slug-khong-ton-tai"), null);
    assert.equal(getHistoricalFigureBySlug("../etc/passwd"), null);
    assert.equal(getHistoricalFigureBySlug(""), null);
  });

  it("generateStaticParams, generateMetadata + canonical & openGraph.images hoạt động chuẩn SSG", () => {
    const staticParams = buildDanhNhanStaticParams();
    const allFigures = getAllHistoricalFigures();
    assert.equal(staticParams.length, allFigures.length);
    assert.ok(staticParams.some((p) => p.slug === "nguyen-chi-thanh"));

    const catalogMeta = buildDanhNhanCatalogMetadata();
    assert.equal(catalogMeta.alternates?.canonical, "/danh-nhan");
    assert.equal(catalogMeta.openGraph?.url, "/danh-nhan");

    // Khi cover đang là fallback SVG -> openGraph.images rơi về DEFAULT_OG_IMAGE (/opengraph-image)
    const detailMetaFallback = buildDanhNhanDetailMetadata("nguyen-chi-thanh");
    assert.equal(detailMetaFallback.alternates?.canonical, "/danh-nhan/nguyen-chi-thanh");
    assert.equal(detailMetaFallback.openGraph?.images?.[0]?.url, DEFAULT_OG_IMAGE);

    // Khi nhân vật có ảnh cover raster hợp lệ trên R2 -> openGraph.images ưu tiên coverUrl
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lpt-figures-meta-"));
    try {
      fs.writeFileSync(
        path.join(tmpRoot, "figures.json"),
        JSON.stringify({
          figures: [
            {
              id: "nguyen-trai",
              slug: "nguyen-trai",
              ten: "Danh nhân Nguyễn Trãi",
              nam_sinh: 1380,
              nam_mat: 1442,
              cover: "figures/nguyen-trai.webp",
              mo_ta: "Anh hùng dân tộc, danh nhân văn hóa thế giới.",
              nguon: "Đại Việt sử ký toàn thư",
            },
          ],
        }),
        "utf8"
      );

      const detailMetaCustom = buildDanhNhanDetailMetadata("nguyen-trai", {
        dataDir: tmpRoot,
        publicHistoryDir: tmpRoot,
        mediaBaseUrl: "https://media.lichphongthuy.vn",
        bypassCache: true,
      });
      assert.equal(detailMetaCustom.alternates?.canonical, "/danh-nhan/nguyen-trai");
      assert.equal(
        detailMetaCustom.openGraph?.images?.[0]?.url,
        "https://media.lichphongthuy.vn/images/history/figures/nguyen-trai.webp"
      );
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  });

  it("JSON-LD CollectionPage/ItemList và Person/BreadcrumbList chuẩn Schema.org & chống XSS", () => {
    const figures = getAllHistoricalFigures();
    const catalogSchemas = buildDanhNhanCatalogJsonLd(figures);
    assert.equal(catalogSchemas[0]["@type"], "CollectionPage");
    assert.equal(catalogSchemas[1]["@type"], "ItemList");
    assert.equal(catalogSchemas[1].numberOfItems, figures.length);
    assert.equal(catalogSchemas[2]["@type"], "BreadcrumbList");

    const figure = getHistoricalFigureBySlug("nguyen-chi-thanh");
    const detailSchemas = buildDanhNhanDetailJsonLd({
      ...figure,
      moTa: `${figure.moTa} </script><script>alert(1)</script>`,
    });
    const personSchema = detailSchemas.find((item) => item["@type"] === "Person");
    const breadcrumbSchema = detailSchemas.find((item) => item["@type"] === "BreadcrumbList");

    assert.ok(personSchema);
    assert.equal(personSchema.name, "Đại tướng Nguyễn Chí Thanh");
    assert.equal(personSchema.birthDate, "1914-01-01");
    assert.equal(personSchema.deathDate, "1967-07-06");
    assert.ok(personSchema.url.endsWith("/danh-nhan/nguyen-chi-thanh"));
    assert.ok(breadcrumbSchema);

    const serialized = serializeJsonLdSafe(detailSchemas);
    assert.ok(!serialized.includes("</script>"), "JSON-LD phải escape ký tự < chống XSS");
    assert.ok(serialized.includes("\\u003c/script>"));
  });

  it("Trang /danh-nhan và /danh-nhan/[slug] tuân thủ chuẩn Next.js 15, ProtectedArtwork mode='shield' & AdSlot", () => {
    const catalogPageSrc = readWebFile("src/app/(main)/danh-nhan/page.jsx");
    const detailPageSrc = readWebFile("src/app/(main)/danh-nhan/[slug]/page.jsx");

    assert.match(catalogPageSrc, /<ProtectedArtwork[\s\S]*?mode="shield"/);
    assert.match(catalogPageSrc, /aspectRatio="16 \/ 9"/);
    assert.match(catalogPageSrc, /<AdSlot[\s\S]*?variant="leaderboard"/);

    assert.match(detailPageSrc, /export const dynamicParams = false;/);
    assert.match(detailPageSrc, /export function generateStaticParams\(/);
    assert.match(detailPageSrc, /const\s*\{\s*slug\s*\}\s*=\s*await\s+params;/);
    assert.match(detailPageSrc, /notFound\(\)/);
    assert.match(detailPageSrc, /<ProtectedArtwork[\s\S]*?mode="shield"/);
    assert.match(detailPageSrc, /<AdSlot[\s\S]*?variant="in-article"/);
  });

  it("OnThisDaySection gắn liên kết /danh-nhan/[slug] khép vòng SEO và bỏ qua nhân vật không có hồ sơ", () => {
    const vm = buildOnThisDayViewModel("2026-01-05", { compact: false });
    assert.ok(vm.visibleFigures.length >= 1);
    for (const fig of vm.visibleFigures) {
      assert.equal(resolveOnThisDayFigureHref(fig), `/danh-nhan/${fig.slug}`);
    }

    assert.equal(resolveOnThisDayFigureHref({ slug: "nhan-vat", hasProfile: false }), "");
    assert.equal(resolveOnThisDayFigureHref({ slug: "Không có" }), "");

    const onThisDaySrc = readWebFile("src/components/history/OnThisDaySection.jsx");
    assert.match(onThisDaySrc, /resolveOnThisDayFigureHref/);
    assert.match(onThisDaySrc, /href=\{figureHref\}/);
  });

  it("sitemap.js tự động xuất /danh-nhan và toàn bộ /danh-nhan/[slug]", async () => {
    const entries = await sitemap();
    const urls = new Set(entries.map((entry) => entry.url));

    assert.ok(
      Array.from(urls).some((u) => u.endsWith("/danh-nhan")),
      "Sitemap phải chứa trang danh mục /danh-nhan"
    );

    for (const fig of getAllHistoricalFigures()) {
      assert.ok(
        Array.from(urls).some((u) => u.endsWith(`/danh-nhan/${fig.slug}`)),
        `Sitemap phải chứa /danh-nhan/${fig.slug}`
      );
    }
  });
});
