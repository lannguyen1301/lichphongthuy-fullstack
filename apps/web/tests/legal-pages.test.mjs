import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_ROOT = path.resolve(__dirname, "..");

const LEGAL_PAGES = [
  {
    slug: "gioi-thieu",
    path: "/gioi-thieu",
    schemaType: "AboutPage",
    breadcrumbLabel: "Giới thiệu",
    footerLabel: "Giới thiệu",
    requiredContentPatterns: [/UTC\+7/i, /Lịch Vạn Niên/i, /Phong Thủy SIM/i, /Kỳ Môn/i, /Phi Tinh/i],
  },
  {
    slug: "lien-he",
    path: "/lien-he",
    schemaType: "ContactPage",
    breadcrumbLabel: "Liên hệ",
    footerLabel: "Liên hệ",
    requiredContentPatterns: [/mailto:/i, /08:30/, /24 – 48 giờ/, /bảo mật/i],
  },
  {
    slug: "chinh-sach-bao-mat",
    path: "/chinh-sach-bao-mat",
    schemaType: "WebPage",
    breadcrumbLabel: "Chính sách bảo mật",
    footerLabel: "Chính sách bảo mật",
    requiredContentPatterns: [
      /localStorage/,
      /Cookie/i,
      /Google AdSense/i,
      /Google Analytics/i,
      /adssettings\.google\.com/i,
      /xóa vĩnh viễn/i,
    ],
  },
  {
    slug: "dieu-khoan-su-dung",
    path: "/dieu-khoan-su-dung",
    schemaType: "WebPage",
    breadcrumbLabel: "Điều khoản sử dụng",
    footerLabel: "Điều khoản sử dụng",
    requiredContentPatterns: [/Quyền và nghĩa vụ/i, /sở hữu trí tuệ/i, /API/, /Trợ lý AI/i, /Thay đổi dịch vụ/i],
  },
  {
    slug: "mien-tru-trach-nhiem",
    path: "/mien-tru-trach-nhiem",
    schemaType: "WebPage",
    breadcrumbLabel: "Miễn trừ trách nhiệm",
    footerLabel: "Miễn trừ trách nhiệm",
    requiredContentPatterns: [
      /Lịch Vạn Niên/i,
      /Phong Thủy SIM/i,
      /Kỳ Môn Độn Giáp/i,
      /Huyền Không Phi Tinh/i,
      /Kinh Dịch/i,
      /Y tế/i,
      /Pháp lý/i,
      /Tài chính/i,
      /tham khảo/i,
    ],
  },
];

function toBase64ModuleUrl(jsSource) {
  const b64 = Buffer.from(jsSource, "utf8").toString("base64");
  return `data:text/javascript;base64,${b64}`;
}

async function loadSeoAndSitemapModules() {
  const seoPath = path.join(WEB_ROOT, "src", "lib", "seo.js");
  const rawSeo = fs.readFileSync(seoPath, "utf8");
  const patchedSeo = rawSeo.replace(
    /import\s*\{\s*appConfig\s*\}\s*from\s*["']@\/config\/env\.js["'];?/,
    'const appConfig = { appName: "Lịch Phong Thủy", appUrl: "https://lichphongthuy.vn" };'
  );
  const seoModuleUrl = toBase64ModuleUrl(patchedSeo);
  const seoMod = await import(seoModuleUrl);

  const requireFromWeb = createRequire(path.join(WEB_ROOT, "package.json"));
  const sharedSeoDataUrl = pathToFileURL(
    requireFromWeb.resolve("@lichphongthuy/shared-engines/seo-data")
  ).href;

  const sitemapPath = path.join(WEB_ROOT, "src", "app", "sitemap.js");
  const rawSitemap = fs.readFileSync(sitemapPath, "utf8");
  const patchedSitemap = rawSitemap
    .replace(/["']@lichphongthuy\/shared-engines\/seo-data["']/g, JSON.stringify(sharedSeoDataUrl))
    .replace(/["']@\/lib\/seo\.js["']/g, JSON.stringify(seoModuleUrl));
  const sitemapMod = await import(toBase64ModuleUrl(patchedSitemap));

  const robotsPath = path.join(WEB_ROOT, "src", "app", "robots.js");
  const rawRobots = fs.readFileSync(robotsPath, "utf8");
  const patchedRobots = rawRobots.replace(/["']@\/lib\/seo\.js["']/g, JSON.stringify(seoModuleUrl));
  const robotsMod = await import(toBase64ModuleUrl(patchedRobots));

  return { seoMod, sitemapMod, robotsMod };
}

test("Cụm 5 trang Pháp lý & Uy tín: SSG Server Component, không nhúng AdSlot, đủ nội dung chuẩn AdSense", () => {
  for (const item of LEGAL_PAGES) {
    const pageFile = path.join(WEB_ROOT, "src", "app", "(main)", item.slug, "page.jsx");
    assert.equal(fs.existsSync(pageFile), true, `Thiếu tệp trang SSG: ${pageFile}`);

    const source = fs.readFileSync(pageFile, "utf8");

    // 1. Bắt buộc là Server Component SSG 0ms (không dùng "use client", có force-static)
    assert.equal(/["']use client["']/.test(source), false, `${item.path} không được là Client Component`);
    assert.match(source, /export\s+const\s+dynamic\s*=\s*["']force-static["']/);

    // 2. Tuyệt đối không gắn hoặc import AdSlot trên trang pháp lý / liên hệ
    assert.equal(/AdSlot/i.test(source), false, `${item.path} tuyệt đối không được nhúng AdSlot`);

    // 3. Khai báo metadata riêng qua buildPageMetadata với PAGE_PATH đúng chuẩn
    assert.match(source, /export\s+const\s+metadata\s*=\s*buildPageMetadata\(/);
    assert.match(
      source,
      new RegExp(`const\\s+PAGE_PATH\\s*=\\s*["']${item.path.replace(/\//g, "\\/")}["']`),
      `${item.path} phải khai báo PAGE_PATH khớp route`
    );

    // 4. Khai báo đúng JSON-LD schema type + BreadcrumbList
    assert.match(
      source,
      new RegExp(`type:\\s*["']${item.schemaType}["']`),
      `${item.path} phải gắn JSON-LD @type="${item.schemaType}"`
    );
    assert.match(source, /buildBreadcrumbJsonLd\(/, `${item.path} phải gắn JSON-LD BreadcrumbList`);
    assert.match(source, /<JsonLd\b/, `${item.path} phải render thẻ <JsonLd />`);

    // 5. Nội dung bắt buộc của từng trang pháp lý
    for (const pattern of item.requiredContentPatterns) {
      assert.match(source, pattern, `${item.path} thiếu nội dung bắt buộc khớp ${pattern}`);
    }
  }
});

test("Metadata, Canonical & JSON-LD builder tạo cấu trúc chuẩn cho cả 5 trang pháp lý", async () => {
  const { seoMod } = await loadSeoAndSitemapModules();
  const seenTitles = new Set();
  const seenCanonical = new Set();

  for (const item of LEGAL_PAGES) {
    const pageFile = path.join(WEB_ROOT, "src", "app", "(main)", item.slug, "page.jsx");
    const source = fs.readFileSync(pageFile, "utf8");

    const titleMatch = source.match(/const\s+PAGE_TITLE\s*=\s*["']([^"']+)["']/);
    const descMatch = source.match(/const\s+PAGE_DESCRIPTION\s*=\s*\n?\s*["']([^"']+)["']/);
    assert.ok(titleMatch?.[1], `${item.path} phải có hằng PAGE_TITLE rõ ràng`);
    assert.ok(descMatch?.[1], `${item.path} phải có hằng PAGE_DESCRIPTION rõ ràng`);

    const meta = seoMod.buildPageMetadata({
      title: titleMatch[1],
      description: descMatch[1],
      path: item.path,
    });

    assert.equal(meta.alternates?.canonical, item.path, `Canonical sai cho ${item.path}`);
    assert.equal(meta.openGraph?.url, item.path);
    assert.equal(meta.robots, undefined, `${item.path} phải cho phép Googlebot & AdSense index`);
    assert.equal(seenTitles.has(meta.title), false, `Trùng lặp title trên ${item.path}`);
    assert.equal(seenCanonical.has(meta.alternates.canonical), false);
    seenTitles.add(meta.title);
    seenCanonical.add(meta.alternates.canonical);

    const pageSchema = seoMod.buildWebPageJsonLd({
      type: item.schemaType,
      name: titleMatch[1],
      description: descMatch[1],
      path: item.path,
    });
    const breadcrumbSchema = seoMod.buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: item.breadcrumbLabel, path: item.path },
    ]);

    assert.equal(pageSchema["@context"], "https://schema.org");
    assert.equal(pageSchema["@type"], item.schemaType);
    assert.equal(pageSchema.url, `https://lichphongthuy.vn${item.path}`);
    assert.equal(breadcrumbSchema["@type"], "BreadcrumbList");
    assert.equal(breadcrumbSchema.itemListElement.length, 2);
    assert.equal(
      breadcrumbSchema.itemListElement[1].item,
      `https://lichphongthuy.vn${item.path}`
    );

    const serialized = seoMod.serializeJsonLdSafe([pageSchema, breadcrumbSchema]);
    assert.equal(serialized.includes("<"), false);
  }
});

test("Sitemap.js và Robots.js bao phủ đầy đủ 5 route Pháp lý & Uy tín", async () => {
  const { sitemapMod, robotsMod } = await loadSeoAndSitemapModules();
  const entries = await sitemapMod.default();
  const urlSet = new Set(entries.map((entry) => entry.url));

  for (const item of LEGAL_PAGES) {
    const expectedUrl = `https://lichphongthuy.vn${item.path}`;
    assert.equal(urlSet.has(expectedUrl), true, `sitemap.js thiếu URL: ${expectedUrl}`);
  }

  const robotsConfig = robotsMod.default();
  const disallowed = robotsConfig.rules?.[0]?.disallow || [];
  for (const item of LEGAL_PAGES) {
    assert.equal(
      disallowed.includes(item.path),
      false,
      `robots.js không được chặn route pháp lý ${item.path}`
    );
  }
});

test("Footer dùng chung trong MainLayout & AuthLayout chứa đủ 5 liên kết pháp lý và 9 route công cụ thật (không có link chết)", () => {
  const mainLayoutSource = fs.readFileSync(
    path.join(WEB_ROOT, "src", "layouts", "MainLayout.jsx"),
    "utf8"
  );
  const authLayoutSource = fs.readFileSync(
    path.join(WEB_ROOT, "src", "layouts", "AuthLayout.jsx"),
    "utf8"
  );
  const footerSource = fs.readFileSync(
    path.join(WEB_ROOT, "src", "components", "bento", "Footer.jsx"),
    "utf8"
  );

  assert.match(mainLayoutSource, /<Footer\b/);
  assert.match(authLayoutSource, /<Footer\b/);
  assert.equal(mainLayoutSource.includes("bento-shell-footer"), false);

  const existingToolRoutes = [
    "/lich-thang",
    "/lich-ngay",
    "/kinh-dich",
    "/van-khan",
    "/phong-thuy-sim",
    "/ky-mon",
    "/phi-tinh",
    "/danh-nhan",
    "/ho-so",
  ];

  for (const route of existingToolRoutes) {
    assert.match(
      footerSource,
      new RegExp(`to:\\s*["']${route.replace(/\//g, "\\/")}["']`),
      `Footer làm mất liên kết công cụ: ${route}`
    );
  }

  for (const item of LEGAL_PAGES) {
    assert.match(
      footerSource,
      new RegExp(`to:\\s*["']${item.path.replace(/\//g, "\\/")}["']`),
      `Footer thiếu liên kết pháp lý: ${item.path}`
    );
    assert.equal(
      footerSource.includes(item.footerLabel),
      true,
      `Footer thiếu nhãn hiển thị: ${item.footerLabel}`
    );
  }
});
