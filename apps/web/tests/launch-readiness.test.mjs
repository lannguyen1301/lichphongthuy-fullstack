import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as sass from "sass";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");

let vite;
let seoLibMod;
let robotsMod;
let manifestMod;
let sitemapMod;
let notFoundViewMod;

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
    ssr: {
      noExternal: ["react-router-dom", "react-router"],
      resolve: { conditions: ["module-sync", "import", "module", "default"] },
    },
  });

  [seoLibMod, robotsMod, manifestMod, sitemapMod, notFoundViewMod] = await Promise.all([
    vite.ssrLoadModule("/src/lib/seo.js"),
    vite.ssrLoadModule("/src/app/robots.js"),
    vite.ssrLoadModule("/src/app/manifest.js"),
    vite.ssrLoadModule("/src/app/sitemap.js"),
    vite.ssrLoadModule("/src/features/system/views/NotFoundView.jsx"),
  ]);
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

test("LR-WEB-1. robots.js: cho phép trang công khai, chặn triệt để /admin, /api, /tai-khoan & trỏ sitemap chuẩn SITE_URL", () => {
  const { SITE_URL, resolveSiteUrl, DEFAULT_PRODUCTION_SITE_URL } = seoLibMod;
  const robotsCfg = robotsMod.default();

  assert.equal(SITE_URL, DEFAULT_PRODUCTION_SITE_URL);
  assert.equal(resolveSiteUrl("http://localhost:5173"), DEFAULT_PRODUCTION_SITE_URL);
  assert.equal(resolveSiteUrl("not-a-valid-url"), DEFAULT_PRODUCTION_SITE_URL);
  assert.equal(resolveSiteUrl("https://staging.lichphongthuy.vn/"), "https://staging.lichphongthuy.vn");

  assert.ok(Array.isArray(robotsCfg.rules) && robotsCfg.rules.length >= 1);
  const primaryRule = robotsCfg.rules[0];
  assert.equal(primaryRule.userAgent, "*");
  assert.equal(primaryRule.allow, "/");

  const disallowed = primaryRule.disallow;
  for (const requiredDisallow of [
    "/admin",
    "/admin/",
    "/api/",
    "/ho-so",
    "/tai-khoan",
    "/tai-khoan/",
    "/dang-nhap",
    "/dang-ky",
  ]) {
    assert.ok(
      disallowed.includes(requiredDisallow),
      `robots.js bắt buộc phải chặn '${requiredDisallow}'`
    );
  }

  assert.equal(robotsCfg.sitemap, `${SITE_URL}/sitemap.xml`);
  assert.equal(robotsCfg.host, SITE_URL);
});

test("LR-WEB-2. manifest.js, Favicon, Apple Touch Icon & PWA PNG Icons tồn tại thật và đúng chuẩn", () => {
  const pwa = manifestMod.default();

  assert.ok(pwa.name && pwa.name.includes("Lịch Phong Thủy"));
  assert.ok(pwa.short_name);
  assert.ok(pwa.description && pwa.description.length > 20);
  assert.equal(pwa.start_url, "/");
  assert.equal(pwa.display, "standalone");
  assert.match(pwa.theme_color, /^#[0-9a-f]{6}$/i);
  assert.match(pwa.background_color, /^#[0-9a-f]{6}$/i);
  assert.ok(Array.isArray(pwa.icons) && pwa.icons.length >= 2);
  assert.ok(pwa.icons.some((i) => i.src === "/icon.svg" && i.type === "image/svg+xml" && i.purpose === "any"));
  assert.ok(pwa.icons.some((i) => i.src === "/icon.svg" && i.type === "image/svg+xml" && i.purpose === "maskable"));

  const pngChecks = [
    { rel: "public/icon-192.png", width: 192, height: 192 },
    { rel: "public/icon-512.png", width: 512, height: 512 },
    { rel: "public/apple-touch-icon.png", width: 180, height: 180 },
  ];

  for (const item of pngChecks) {
    const absPath = path.join(webRoot, item.rel);
    assert.ok(fs.existsSync(absPath), `Thiếu tệp icon vật lý: ${item.rel}`);
    const buf = fs.readFileSync(absPath);
    assert.deepEqual([...buf.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], `${item.rel} phải là PNG hợp lệ`);
    assert.equal(buf.readUInt32BE(16), item.width, `${item.rel} sai chiều rộng`);
    assert.equal(buf.readUInt32BE(20), item.height, `${item.rel} sai chiều cao`);
  }

  const faviconPath = path.join(webRoot, "public/favicon.ico");
  assert.ok(fs.existsSync(faviconPath), "Thiếu public/favicon.ico");
  const icoBuf = fs.readFileSync(faviconPath);
  assert.deepEqual([...icoBuf.subarray(0, 4)], [0x00, 0x00, 0x01, 0x00]);

  assert.ok(fs.existsSync(path.join(webRoot, "src/app/icon.svg")), "Thiếu src/app/icon.svg");
  assert.ok(fs.existsSync(path.join(webRoot, "src/app/opengraph-image.jsx")), "Thiếu src/app/opengraph-image.jsx");

  // Kiểm tra layout.jsx khai báo đầy đủ metadataBase, OG, Twitter, manifest & icons
  const layoutSrc = fs.readFileSync(path.join(webRoot, "src/app/layout.jsx"), "utf8");
  for (const token of [
    "metadataBase: new URL(SITE_URL)",
    "manifest: MANIFEST_PATH",
    "APPLE_TOUCH_ICON_PATH",
    "FAVICON_PATH",
    'locale: "vi_VN"',
    'url: "/"',
    'card: "summary_large_image"',
    "themeColor:",
  ]) {
    assert.ok(layoutSrc.includes(token), `layout.jsx thiếu khai báo chuẩn SEO/PWA: ${token}`);
  }
});

test("LR-WEB-3. next.config.mjs cấu hình đầy đủ Security Headers & tắt X-Powered-By", async () => {
  const nextConfigMod = await import(pathToFileURL(path.join(webRoot, "next.config.mjs")).href);
  const nextConfig = nextConfigMod.default;

  assert.equal(nextConfig.poweredByHeader, false);
  assert.equal(typeof nextConfig.headers, "function");

  const rules = await nextConfig.headers();
  const rootRule = rules.find((r) => r.source === "/:path*");
  assert.ok(rootRule, "Phải có rule headers cho /:path*");

  const map = Object.fromEntries(rootRule.headers.map((h) => [h.key.toLowerCase(), h.value]));
  assert.equal(map["x-content-type-options"], "nosniff");
  assert.equal(map["referrer-policy"], "strict-origin-when-cross-origin");
  assert.equal(map["x-frame-options"], "SAMEORIGIN");
  assert.ok(
    typeof map["permissions-policy"] === "string" && map["permissions-policy"].includes("camera=()"),
    "Permissions-Policy phải gọn gàng và khóa camera=()"
  );
});

test("LR-WEB-4. JSON-LD sạch (không undefined, chống XSS), các route trọng điểm đủ Metadata & sitemap ổn định cả online lẫn offline", async () => {
  const {
    buildPageMetadata,
    buildArticleJsonLd,
    buildBreadcrumbJsonLd,
    buildWebSiteJsonLd,
    serializeJsonLdSafe,
  } = seoLibMod;

  // 4a. Kiểm tra các route trọng điểm đều khai báo Metadata & JsonLd
  const keyRoutes = [
    "src/app/(main)/page.jsx",
    "src/app/(main)/van-khan/page.jsx",
    "src/app/(main)/van-khan/[slug]/page.jsx",
    "src/app/(main)/danh-nhan/page.jsx",
    "src/app/(main)/danh-nhan/[slug]/page.jsx",
    "src/app/(main)/ngay-le/page.jsx",
    "src/app/(main)/lich-thang/[year]/[month]/page.jsx",
  ];
  for (const rel of keyRoutes) {
    const src = fs.readFileSync(path.join(webRoot, rel), "utf8");
    assert.match(
      src,
      /export\s+(?:const\s+metadata|async\s+function\s+generateMetadata)/,
      `Route ${rel} phải export metadata hoặc generateMetadata`
    );
    assert.ok(src.includes("JsonLd"), `Route ${rel} phải gắn cấu trúc dữ liệu JsonLd`);
  }

  // 4b. buildPageMetadata & JSON-LD không tạo chuỗi "undefined" và chống XSS + Unicode line separator
  const fallbackMeta = buildPageMetadata({ path: "/van-khan" });
  assert.equal(fallbackMeta.alternates?.canonical, "/van-khan");
  assert.equal(fallbackMeta.openGraph?.locale, "vi_VN");
  assert.equal(fallbackMeta.openGraph?.url, "/van-khan");
  assert.equal(fallbackMeta.twitter?.card, "summary_large_image");
  assert.equal(JSON.stringify(fallbackMeta).includes("undefined"), false);

  const schemas = [
    buildWebSiteJsonLd(),
    buildArticleJsonLd({
      headline: "Bài kiểm thử </script>\u2028\u2029<script>alert(1)</script>",
      description: undefined,
      path: "/van-khan/test",
      keywords: ["văn khấn", undefined, ""],
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "", path: "/bo-qua" },
      { name: "Văn Khấn", path: "/van-khan" },
    ]),
  ];
  const serialized = serializeJsonLdSafe(schemas);
  assert.equal(serialized.includes("</script>"), false);
  assert.equal(serialized.includes("\u2028"), false);
  assert.equal(serialized.includes("\u2029"), false);
  assert.equal(serialized.includes("undefined"), false);
  const parsed = JSON.parse(serialized);
  assert.equal(parsed.length, 3);
  assert.equal(parsed[2].itemListElement.length, 2);

  // 4c. sitemap.js hoạt động ổn định cả khi API online (chỉ nạp CMS PUBLISHED, lọc DRAFT) lẫn offline (fallback tĩnh)
  const originalFetch = globalThis.fetch;
  try {
    // Offline mode
    globalThis.fetch = async () => {
      throw new Error("ECONNREFUSED 127.0.0.1:4000");
    };
    const offlineEntries = await sitemapMod.default();
    assert.ok(offlineEntries.length > 200);
    assert.equal(
      offlineEntries.some((e) => String(e.url).includes("undefined")),
      false,
      "Sitemap offline không được chứa URL undefined"
    );

    // Online mode với dữ liệu CMS PUBLISHED + DRAFT
    globalThis.fetch = async (url) => {
      const target = String(url);
      if (target.includes("/cms/public/figures")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              items: [
                { slug: "danh-nhan-cms-wave8-pub", status: "PUBLISHED" },
                { slug: "danh-nhan-cms-wave8-draft", status: "DRAFT" },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (target.includes("/cms/public/prayers")) {
        return new Response(
          JSON.stringify({
            success: true,
            data: {
              items: [
                { slug: "van-khan-cms-wave8-pub", status: "PUBLISHED" },
                { slug: "van-khan-cms-wave8-draft", status: "DRAFT" },
              ],
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ success: false }), { status: 404 });
    };

    const onlineEntries = await sitemapMod.default();
    const onlineUrls = new Set(onlineEntries.map((e) => e.url));
    assert.ok(
      Array.from(onlineUrls).some((u) => u.endsWith("/danh-nhan/danh-nhan-cms-wave8-pub")),
      "Sitemap online phải nạp danh nhân PUBLISHED từ CMS"
    );
    assert.equal(
      Array.from(onlineUrls).some((u) => u.endsWith("/danh-nhan/danh-nhan-cms-wave8-draft")),
      false,
      "Sitemap online không được nạp danh nhân DRAFT"
    );
    assert.ok(
      Array.from(onlineUrls).some((u) => u.endsWith("/van-khan/van-khan-cms-wave8-pub")),
      "Sitemap online phải nạp văn khấn PUBLISHED từ CMS"
    );
    assert.equal(
      Array.from(onlineUrls).some((u) => u.endsWith("/van-khan/van-khan-cms-wave8-draft")),
      false,
      "Sitemap online không được nạp văn khấn DRAFT"
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("LR-WEB-5. Trang lỗi 404 (not-found.jsx) & 500 (error.jsx / global-error.jsx) chuẩn Bento UI, không lộ stack trace & 0 Sass warning", () => {
  // 5a. Kiểm tra cấu trúc source not-found.jsx, error.jsx & global-error.jsx
  const notFoundPageSrc = fs.readFileSync(path.join(webRoot, "src/app/not-found.jsx"), "utf8");
  assert.ok(notFoundPageSrc.includes("MainLayout"));
  assert.ok(notFoundPageSrc.includes("NotFoundView"));

  const errorPageSrc = fs.readFileSync(path.join(webRoot, "src/app/error.jsx"), "utf8");
  assert.match(errorPageSrc, /^\s*["']use client["'];/m, "error.jsx bắt buộc là Client Component");
  assert.match(errorPageSrc, /function\s+AppError\s*\(\s*\{\s*error\s*,\s*reset\s*\}\s*\)/);
  assert.ok(errorPageSrc.includes("Thử tải lại"), "error.jsx phải có nút Thử tải lại");
  assert.ok(errorPageSrc.includes("reset?.()"), "error.jsx phải gọi reset()");
  assert.ok(errorPageSrc.includes('href="/"'), "error.jsx phải có nút về Trang chủ");
  assert.equal(
    /error\??\.stack/.test(errorPageSrc),
    false,
    "error.jsx tuyệt đối không được in error.stack ra giao diện"
  );

  const globalErrorSrc = fs.readFileSync(path.join(webRoot, "src/app/global-error.jsx"), "utf8");
  assert.match(globalErrorSrc, /^\s*["']use client["'];/m);
  assert.ok(globalErrorSrc.includes("Thử lại ngay"));
  assert.equal(/error\??\.stack/.test(globalErrorSrc), false);

  // 5b. Render SSR NotFoundView: có 404, Trang Chủ (/), Lịch Hôm Nay (/lich-ngay) và Văn Khấn (/van-khan)
  const { NotFoundView } = notFoundViewMod;
  const html404 = renderToStaticMarkup(React.createElement(NotFoundView));
  assert.ok(html404.includes("bento-status__card"));
  assert.ok(html404.includes("404"));
  assert.ok(html404.includes('href="/"'));
  assert.ok(html404.includes('href="/lich-ngay"'));
  assert.ok(html404.includes('href="/van-khan"'));
  assert.ok(html404.includes("Quay về Trang chủ"));
  assert.ok(html404.includes("Lịch Hôm Nay"));
  assert.ok(html404.includes("Văn Khấn"));

  // 5c. Biên dịch toàn bộ SCSS 7-1: 0 Sass warning & đủ selector .bento-status
  const warnings = [];
  const compiled = sass.compile(path.join(webRoot, "src/styles/main.scss"), {
    style: "expanded",
    logger: {
      warn(msg) {
        warnings.push(msg);
      },
      debug() {},
    },
  });
  assert.equal(warnings.length, 0, `Phát hiện Sass warning: ${warnings.join("; ")}`);
  for (const selector of [
    ".bento-status",
    ".bento-status__card",
    ".bento-status__actions",
    ".bento-status__btn--primary",
    ".bento-status__grid",
    ".bento-status__shortcut",
  ]) {
    assert.ok(compiled.css.includes(selector), `Thiếu selector SCSS cho 404/500: ${selector}`);
  }
});
