import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as sass from "sass";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(webRoot, "..", "..");
const requireFromTest = createRequire(import.meta.url);

let vite;
let seoLibMod;
let jsonLdMod;
let adSlotMod;
let sitemapMod;
let robotsMod;

before(async () => {
  vite = await createServer({
    root: webRoot,
    configFile: false,
    esbuild: { jsx: "automatic" },
    resolve: {
      alias: {
        "@": path.resolve(webRoot, "src"),
      },
    },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
    logLevel: "error",
    optimizeDeps: { noDiscovery: true, include: [] },
  });

  seoLibMod = await vite.ssrLoadModule("/src/lib/seo.js");
  jsonLdMod = await vite.ssrLoadModule("/src/components/seo/JsonLd.jsx");
  adSlotMod = await vite.ssrLoadModule("/src/components/ads/AdSlot.jsx");
  sitemapMod = await vite.ssrLoadModule("/src/app/sitemap.js");
  robotsMod = await vite.ssrLoadModule("/src/app/robots.js");
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

test("SEO5.4c-1. @lichphongthuy/shared-engines/seo-data nạp sạch 64 Quẻ Kinh Dịch & Văn Khấn trên Node 22 ESM", async () => {
  const seoData = await import("@lichphongthuy/shared-engines/seo-data");

  const hexagrams = await seoData.getAllHexagrams();
  assert.equal(hexagrams.length, 64, "Phải có đúng 64 Quẻ Kinh Dịch");
  assert.equal(hexagrams[0].slug, "01-can");
  assert.equal(hexagrams[63].number, 64);

  const canHex = await seoData.getHexagramBySlug("01-can");
  assert.equal(canHex?.name?.full, "Thuần Càn");
  assert.equal(await seoData.getHexagramBySlug("khong-ton-tai"), null);

  const adj = await seoData.getAdjacentHexagrams("01-can");
  assert.equal(adj.prev?.number, 64);
  assert.equal(adj.next?.number, 2);

  const vankhan = await seoData.getVanKhanCatalog();
  assert.ok(vankhan.categories.length >= 6);
  assert.ok(vankhan.items.length >= 10);

  const samplePrayer = await seoData.getVanKhanBySlug("mung-1-ram-gia-tien");
  assert.ok(samplePrayer?.title.includes("Mùng 1"));
  assert.ok(Array.isArray(samplePrayer?.prayer) && samplePrayer.prayer.length > 5);
});

test("SEO5.4c-2. Metadata canonical riêng từng trang, validate ngày thực GMT+7 & JsonLd escape XSS an toàn", () => {
  const {
    buildPageMetadata,
    getVietnamTodayIso,
    parseStrictSolarIsoDate,
    resolveVanKhanRelatedHref,
    shiftIsoDateByDays,
    buildArticleJsonLd,
  } = seoLibMod;
  const { JsonLd } = jsonLdMod;

  // Root layout KHÔNG đặt cứng alternates.canonical
  const rootLayoutSource = fs.readFileSync(path.join(webRoot, "src/app/layout.jsx"), "utf8");
  assert.equal(
    /alternates\s*:/.test(rootLayoutSource),
    false,
    "Root layout không được đặt cứng alternates.canonical"
  );

  const publicMeta = buildPageMetadata({
    title: "64 Quẻ Kinh Dịch",
    description: "Tra cứu 64 quẻ",
    path: "/kinh-dich",
  });
  assert.equal(publicMeta.alternates?.canonical, "/kinh-dich");
  assert.equal(publicMeta.robots, undefined);

  const privateMeta = buildPageMetadata({
    title: "Hồ sơ",
    description: "Riêng tư",
    path: "/ho-so",
    noIndex: true,
  });
  assert.equal(privateMeta.alternates, undefined);
  assert.equal(privateMeta.robots?.index, false);
  assert.equal(privateMeta.robots?.follow, false);

  // GMT+7: 18:30 UTC ngày 28/12/2026 chính là 01:30 sáng ngày 29/12/2026 tại Việt Nam
  assert.equal(getVietnamTodayIso(new Date("2026-12-28T18:30:00.000Z")), "2026-12-29");
  assert.equal(getVietnamTodayIso(new Date("2026-12-28T10:00:00.000Z")), "2026-12-28");

  // Validate chặt YYYY-MM-DD (chặn năm không nhuận 2025-02-29, tháng 13, sai format)
  assert.deepEqual(parseStrictSolarIsoDate("2024-02-29"), {
    iso: "2024-02-29",
    year: 2024,
    month: 2,
    day: 29,
  });
  assert.equal(parseStrictSolarIsoDate("2025-02-29"), null);
  assert.equal(parseStrictSolarIsoDate("2026-04-31"), null);
  assert.equal(parseStrictSolarIsoDate("2026-13-01"), null);
  assert.equal(parseStrictSolarIsoDate("28-12-2026"), null);
  assert.equal(parseStrictSolarIsoDate("1899-12-31"), null);
  assert.equal(shiftIsoDateByDays("2026-12-31", 1), "2027-01-01");

  // Ánh xạ link .html cũ trong dữ liệu Văn Khấn sang route Next.js v2
  assert.equal(resolveVanKhanRelatedHref("./day.html"), "/lich-ngay");
  assert.equal(resolveVanKhanRelatedHref("./festival.html"), "/ngay-le");
  assert.equal(resolveVanKhanRelatedHref("./dungsu.html"), "/dung-su");
  assert.equal(resolveVanKhanRelatedHref("./xongdat.html"), "/xong-dat");
  assert.equal(resolveVanKhanRelatedHref("./saohan.html"), "/sao-han");
  assert.equal(resolveVanKhanRelatedHref("./profile.html#vegan"), "/ho-so?tab=thong-bao");

  // JsonLd chống tuyệt đối XSS breakout </script>
  const xssSchema = buildArticleJsonLd({
    headline: "Thử </script><script>alert('xss')</script>",
    description: "An toàn",
    path: "/kinh-dich/01-can",
  });
  const ldHtml = renderToStaticMarkup(React.createElement(JsonLd, { data: xssSchema }));
  assert.ok(ldHtml.includes('type="application/ld+json"'));
  assert.equal(ldHtml.includes("</script><script>"), false);
  assert.ok(ldHtml.includes("\\u003c/script>\\u003cscript>"));
});

test("SEO5.4c-3. Sitemap, Robots & chuẩn Next.js 15 async params / dynamic / revalidate trên toàn bộ route SEO", async () => {
  assert.equal(sitemapMod.revalidate, 3600);
  const entries = await sitemapMod.default();

  assert.ok(entries.length >= 6 + 61 + 64 + 10);
  assert.ok(entries.some((e) => e.url.endsWith("/phong-thuy-sim")));
  assert.ok(entries.some((e) => e.url.endsWith("/kinh-dich/01-can")));
  assert.ok(entries.some((e) => e.url.endsWith("/kinh-dich/64-vi-te") || e.url.includes("/kinh-dich/64-")));
  assert.ok(entries.some((e) => e.url.endsWith("/van-khan/mung-1-ram-gia-tien")));
  assert.ok(entries.some((e) => /\/lich-ngay\/\d{4}-\d{2}-\d{2}$/.test(e.url)));

  const robotsCfg = robotsMod.default();
  const disallowed = robotsCfg.rules[0].disallow;
  for (const blocked of [
    "/ho-so",
    "/dang-nhap",
    "/dang-ky",
    "/quen-mat-khau",
    "/dat-lai-mat-khau",
    "/xac-thuc-email",
    "/api/",
  ]) {
    assert.ok(disallowed.includes(blocked), `robots.txt phải chặn ${blocked}`);
  }
  assert.ok(robotsCfg.sitemap.endsWith("/sitemap.xml"));

  // Kiểm chứng Next.js 15 async params + revalidate / force-dynamic
  const lichIndexSrc = fs.readFileSync(
    path.join(webRoot, "src/app/(main)/lich-ngay/page.jsx"),
    "utf8"
  );
  assert.ok(lichIndexSrc.includes('export const dynamic = "force-dynamic"'));

  const dynamicRoutes = [
    "src/app/(main)/lich-ngay/[date]/page.jsx",
    "src/app/(main)/kinh-dich/[slug]/page.jsx",
    "src/app/(main)/van-khan/[slug]/page.jsx",
  ];
  for (const rel of dynamicRoutes) {
    const src = fs.readFileSync(path.join(webRoot, rel), "utf8");
    const awaitMatches = src.match(/await\s+params\b/g) || [];
    assert.ok(
      awaitMatches.length >= 2,
      `Route động ${rel} phải await params ở cả generateMetadata và Page component`
    );
  }

  const lichDetailSrc = fs.readFileSync(
    path.join(webRoot, "src/app/(main)/lich-ngay/[date]/page.jsx"),
    "utf8"
  );
  assert.ok(lichDetailSrc.includes("export const revalidate = 86400"));
});

test("SEO5.4c-4. AdSlot trả null khi tắt quảng cáo, khóa cứng min-height CLS=0 khi bật & không đặt trong (auth)/ho-so/Modal/Drawer", () => {
  const { AdSlot, AD_SLOT_VARIANTS } = adSlotMod;

  // Mặc định NEXT_PUBLIC_ADS_ENABLED=false -> trả về rỗng (null), không làm bừa giao diện Bento
  const hiddenHtml = renderToStaticMarkup(React.createElement(AdSlot, { variant: "leaderboard" }));
  assert.equal(hiddenHtml, "");

  // Khi bật enabled=true hoặc preview=true -> render đúng cấu trúc BEM cho cả 4 variant
  for (const variant of AD_SLOT_VARIANTS) {
    const activeHtml = renderToStaticMarkup(
      React.createElement(AdSlot, { variant, preview: true })
    );
    assert.ok(activeHtml.includes(`ad-slot--${variant}`));
    assert.ok(activeHtml.includes(`data-ad-variant="${variant}"`));
  }

  // Không được nhúng AdSlot vào nhóm (auth), /ho-so, hay các Modal/Drawer
  const forbiddenAdFiles = [
    "src/app/(auth)/layout.jsx",
    "src/app/(main)/ho-so/page.jsx",
    "src/components/bento/BentoModal.jsx",
    "src/features/ai/components/AiConsultDrawer.jsx",
    "src/features/readings/components/SavedReadingsDrawer.jsx",
  ];
  for (const rel of forbiddenAdFiles) {
    const src = fs.readFileSync(path.join(webRoot, rel), "utf8");
    assert.equal(src.includes("AdSlot"), false, `Tuyệt đối không gắn AdSlot trong ${rel}`);
  }

  // Biên dịch SCSS 7-1: 0 cảnh báo và đủ selector khóa min-height chống nhảy bố cục CLS = 0
  const warnings = [];
  const compiled = sass.compile(path.join(webRoot, "src/styles/main.scss"), {
    style: "expanded",
    logger: {
      warn(message) {
        warnings.push(message);
      },
      debug() {},
    },
  });
  assert.equal(warnings.length, 0, `Phát hiện Sass warning: ${warnings.join("; ")}`);

  for (const selector of [
    ".ad-slot--leaderboard .ad-slot__frame",
    ".ad-slot--in-article .ad-slot__frame",
    ".ad-slot--sidebar .ad-slot__frame",
    ".ad-slot--mobile-banner",
    ".seo-hex-card",
    ".seo-prayer-sheet",
  ]) {
    assert.ok(compiled.css.includes(selector), `Thiếu selector SCSS: ${selector}`);
  }
});

test("SEO5.4c-5. Go-Live Production: PWA Manifest/Icons/OG không 404, Sitemap khớp 1:1 route thật, đủ 18 Redirect .html & Nginx SSE AI", async () => {
  const {
    APPLE_TOUCH_ICON_PATH,
    BRAND_ICON_PATH,
    DEFAULT_OG_IMAGE,
    DEFAULT_TWITTER_IMAGE,
    FAVICON_PATH,
    MANIFEST_PATH,
    SITE_URL,
  } = seoLibMod;

  // 1. SITE_URL production không bao giờ rơi về localhost khi build không có .env
  assert.equal(SITE_URL, "https://lichphongthuy.vn");
  const robotsCfg = robotsMod.default();
  assert.equal(robotsCfg.sitemap, "https://lichphongthuy.vn/sitemap.xml");

  // 2. Manifest hợp lệ & toàn bộ đường dẫn icon / OG image / manifest đều tồn tại vật lý
  const manifestMod = await vite.ssrLoadModule("/src/app/manifest.js");
  const pwa = manifestMod.default();
  assert.equal(pwa.name, "Lịch Phong Thủy — Lịch Vạn Niên");
  assert.equal(pwa.short_name, "Lịch Vạn Niên");
  assert.equal(pwa.start_url, "/");
  assert.equal(pwa.display, "standalone");
  assert.equal(pwa.lang, "vi");
  assert.ok(pwa.theme_color && pwa.background_color);
  assert.ok(Array.isArray(pwa.icons) && pwa.icons.length >= 1);

  const appMetadataRoutes = {
    "/icon.svg": "src/app/icon.svg",
    "/manifest.webmanifest": "src/app/manifest.js",
    "/opengraph-image": "src/app/opengraph-image.jsx",
    "/twitter-image": "src/app/twitter-image.jsx",
  };

  const assertAssetResolved = (assetPath) => {
    const clean = String(assetPath || "").split("?")[0];
    assert.ok(clean.startsWith("/"), `Asset path phải bắt đầu bằng '/': ${assetPath}`);
    const publicTarget = path.join(webRoot, "public", clean.slice(1));
    const appRouteRel = appMetadataRoutes[clean];
    const appRouteTarget = appRouteRel ? path.join(webRoot, appRouteRel) : null;

    const exists =
      fs.existsSync(publicTarget) || (appRouteTarget && fs.existsSync(appRouteTarget));
    assert.ok(
      exists,
      `Tài nguyên SEO/PWA '${assetPath}' không tồn tại trong public/ hay App Router metadata route`
    );
  };

  for (const icon of pwa.icons) {
    assertAssetResolved(icon.src);
  }
  for (const asset of [
    BRAND_ICON_PATH,
    FAVICON_PATH,
    APPLE_TOUCH_ICON_PATH,
    MANIFEST_PATH,
    DEFAULT_OG_IMAGE,
    DEFAULT_TWITTER_IMAGE,
  ]) {
    assertAssetResolved(asset);
  }

  // Kiểm tra file nhị phân vật lý trong apps/web/public/ cho iOS & legacy favicon
  const appleIconBuf = fs.readFileSync(path.join(webRoot, "public/apple-touch-icon.png"));
  assert.deepEqual([...appleIconBuf.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  assert.equal(appleIconBuf.readUInt32BE(16), 180);
  assert.equal(appleIconBuf.readUInt32BE(20), 180);

  const faviconBuf = fs.readFileSync(path.join(webRoot, "public/favicon.ico"));
  assert.deepEqual([...faviconBuf.subarray(0, 4)], [0x00, 0x00, 0x01, 0x00]);

  // 3. Đối chiếu 1:1 route trong sitemap.js với danh sách route thật dưới apps/web/src/app/(main)/
  const mainAppDir = path.join(webRoot, "src/app/(main)");
  const privateOrRedirectIndexRoutes = new Set(["ho-so", "lich-ngay", "lich-thang"]);
  const actualMainRoutes = fs
    .readdirSync(mainAppDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(mainAppDir, entry.name, "page.jsx")))
    .map((entry) => entry.name)
    .filter((name) => !privateOrRedirectIndexRoutes.has(name));

  const sitemapEntries = await sitemapMod.default();
  const sitemapPathSet = new Set(
    sitemapEntries.map((entry) => new URL(entry.url).pathname)
  );

  assert.ok(sitemapPathSet.has("/"), "Sitemap phải có trang chủ '/'");
  for (const slug of actualMainRoutes) {
    assert.ok(
      sitemapPathSet.has(`/${slug}`),
      `Route công khai '/${slug}' tồn tại trong src/app/(main) nhưng thiếu trong sitemap.js`
    );
  }
  assert.equal(sitemapPathSet.has("/ho-so"), false, "Không được đưa trang riêng tư /ho-so vào sitemap");

  // 4. Kiểm chứng toàn bộ 18 redirect .html bản cũ + Security Headers trong next.config.mjs
  const nextConfigMod = await import(pathToFileURL(path.join(webRoot, "next.config.mjs")).href);
  const nextConfig = nextConfigMod.default;
  assert.equal(nextConfig.poweredByHeader, false);

  const redirects = await nextConfig.redirects();
  const requiredHtmlRedirects = [
    ["/battrach.html", "/bat-trach"],
    ["/saohan.html", "/sao-han"],
    ["/xongdat.html", "/xong-dat"],
    ["/dungsu.html", "/dung-su"],
    ["/utilities.html", "/tien-ich"],
    ["/tuvi.html", "/tu-vi"],
    ["/bazi.html", "/bat-tu"],
    ["/xemtuoi.html", "/hop-tuoi"],
    ["/phitinh.html", "/phi-tinh"],
    ["/kymon.html", "/ky-mon"],
    ["/sim.html", "/phong-thuy-sim"],
    ["/vankhan.html", "/van-khan"],
    ["/festival.html", "/ngay-le"],
    ["/day.html", "/lich-ngay"],
    ["/week.html", "/lich-tuan"],
    ["/month.html", "/lich-thang"],
    ["/year.html", "/lich-nam"],
    ["/clock.html", "/dong-ho"],
  ];

  for (const [source, destination] of requiredHtmlRedirects) {
    const matched = redirects.find((r) => r.source === source);
    assert.ok(matched, `Thiếu redirect 301/308 trong next.config.mjs cho ${source}`);
    assert.equal(matched.destination, destination, `Redirect ${source} phải trỏ sang ${destination}`);
    assert.equal(matched.permanent, true, `Redirect ${source} bắt buộc đặt permanent: true`);

    const destRoutePage = path.join(mainAppDir, destination.slice(1), "page.jsx");
    assert.ok(
      fs.existsSync(destRoutePage),
      `Đích redirect '${destination}' không tồn tại file page.jsx thật`
    );
  }

  // 5. Kiểm chứng Nginx chống buffer SSE AI, cache static assets & khớp cổng với PM2 ecosystem
  const nginxConf = fs.readFileSync(
    path.join(repoRoot, "deploy/nginx/lichphongthuy.vn.conf"),
    "utf8"
  );
  const aiBlockMatch = /location\s+\^~\s+\/api\/v1\/ai\/\s*\{([\s\S]*?)\n    \}/.exec(nginxConf);
  assert.ok(aiBlockMatch, "Thiếu block location ^~ /api/v1/ai/ trong deploy/nginx/lichphongthuy.vn.conf");

  const aiBlock = aiBlockMatch[1];
  for (const directive of [
    /proxy_http_version\s+1\.1\s*;/,
    /proxy_set_header\s+Connection\s+""\s*;/,
    /proxy_buffering\s+off\s*;/,
    /proxy_cache\s+off\s*;/,
    /proxy_read_timeout\s+300s\s*;/,
    /add_header\s+X-Accel-Buffering\s+"?no"?\s+always\s*;/,
  ]) {
    assert.match(aiBlock, directive, `Block SSE AI Nginx thiếu chỉ thị bắt buộc: ${directive}`);
  }

  assert.match(nginxConf, /client_max_body_size\s+(?:8|9|10)m\s*;/);
  assert.match(nginxConf, /location\s+\^~\s+\/_next\/static\/\s*\{[\s\S]*?Cache-Control/);
  assert.match(nginxConf, /location\s+\^~\s+\/assets\/images\/\s*\{[\s\S]*?Cache-Control/);

  const pm2Config = requireFromTest(path.join(repoRoot, "deploy/pm2/ecosystem.config.cjs"));
  const apiApp = pm2Config.apps.find((a) => a.name === "lpt-api");
  const webApp = pm2Config.apps.find((a) => a.name === "lpt-web");
  assert.equal(apiApp?.env?.HOST, "127.0.0.1");
  assert.equal(Number(apiApp?.env?.PORT), 4000);
  assert.equal(webApp?.env?.HOSTNAME, "127.0.0.1");
  assert.equal(Number(webApp?.env?.PORT), 3000);
  assert.match(nginxConf, /server\s+127\.0\.0\.1:4000\s*;/);
  assert.match(nginxConf, /server\s+127\.0\.0\.1:3000\s*;/);
  assert.ok(fs.existsSync(path.join(repoRoot, "deploy/DEPLOY_CHECKLIST.md")));
});
