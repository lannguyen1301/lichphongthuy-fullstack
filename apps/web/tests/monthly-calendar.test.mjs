import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(__dirname, "..");
const WEB_SRC_DIR = path.resolve(WEB_ROOT, "src");
const requireCjs = createRequire(import.meta.url);
const nextNavigation = requireCjs("next/navigation.js");

let vite;
let seoMod;
let monthlyMod;
let indexPageMod;
let detailPageMod;
let dayDetailPageMod;
let sitemapMod;
let storeMod;
let reactReduxMod;

const CJS_SHIM_PACKAGES = new Set([
  "@lichphongthuy/shared-engines",
  "@lichphongthuy/shared-engines/seo-data",
]);

function nextShimPlugin() {
  return {
    name: "test-next-ssr-shim",
    enforce: "pre",
    resolveId(id) {
      if (id === "next/link") return "\0virtual:next-link";
      if (id === "next/navigation") return "\0virtual:next-navigation";
      if (CJS_SHIM_PACKAGES.has(id)) return `\0virtual:cjs:${id}`;
      return null;
    },
    load(id) {
      if (id.startsWith("\0virtual:cjs:")) {
        const pkgName = id.slice("\0virtual:cjs:".length);
        const mod = requireCjs(pkgName);
        const validKeys = Object.keys(mod).filter(
          (k) => k !== "default" && /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(k)
        );
        return [
          `import { createRequire } from "node:module";`,
          `const req = createRequire(${JSON.stringify(import.meta.url)});`,
          `const mod = req(${JSON.stringify(pkgName)});`,
          `export default mod;`,
          ...validKeys.map((k) => `export const ${k} = mod[${JSON.stringify(k)}];`),
        ].join("\n");
      }
      if (id === "\0virtual:next-link") {
        return `
          import React from "react";
          export default function NextLink({ href, children, prefetch, replace, scroll, shallow, ...rest }) {
            const resolvedHref = typeof href === "string" ? href : (href?.pathname || "");
            return React.createElement("a", { href: resolvedHref, ...rest }, children);
          }
        `;
      }
      if (id === "\0virtual:next-navigation") {
        return `
          export function redirect(url) {
            const err = new Error("NEXT_REDIRECT");
            err.digest = "NEXT_REDIRECT;replace;" + url + ";307;";
            throw err;
          }
          export function notFound() {
            const err = new Error("NEXT_NOT_FOUND");
            err.digest = "NEXT_HTTP_ERROR_FALLBACK;404";
            throw err;
          }
        `;
      }
      return null;
    },
  };
}

before(async () => {
  assert.equal(typeof nextNavigation.redirect, "function");
  assert.equal(typeof nextNavigation.notFound, "function");
  assert.ok(React);

  vite = await createServer({
    root: WEB_ROOT,
    configFile: false,
    appType: "custom",
    logLevel: "silent",
    plugins: [nextShimPlugin()],
    server: {
      middlewareMode: true,
      hmr: false,
    },
    esbuild: {
      jsx: "automatic",
    },
    resolve: {
      alias: {
        "@": WEB_SRC_DIR,
      },
    },
  });

  [
    seoMod,
    monthlyMod,
    indexPageMod,
    detailPageMod,
    dayDetailPageMod,
    sitemapMod,
    storeMod,
    reactReduxMod,
  ] = await Promise.all([
    vite.ssrLoadModule("/src/lib/seo.js"),
    vite.ssrLoadModule("/src/lib/monthlyCalendar.js"),
    vite.ssrLoadModule("/src/app/(main)/lich-thang/page.jsx"),
    vite.ssrLoadModule("/src/app/(main)/lich-thang/[year]/[month]/page.jsx"),
    vite.ssrLoadModule("/src/app/(main)/lich-ngay/[date]/page.jsx"),
    vite.ssrLoadModule("/src/app/sitemap.js"),
    vite.ssrLoadModule("/src/store/index.js"),
    vite.ssrLoadModule("react-redux"),
  ]);
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

test("MC-1. Validate chặt năm/tháng (1900–2100, 01–12) & cờ redirect tháng 1 chữ số", () => {
    const { parseMonthlyCalendarParams, shiftYearMonth } = seoMod;

    const validStart = parseMonthlyCalendarParams("1900", "01");
    assert.ok(validStart);
    assert.equal(validStart.year, 1900);
    assert.equal(validStart.month, 1);
    assert.equal(validStart.canonicalPath, "/lich-thang/1900/01");
    assert.equal(validStart.needsCanonicalRedirect, false);

    const validEnd = parseMonthlyCalendarParams("2100", "12");
    assert.ok(validEnd);
    assert.equal(validEnd.canonicalPath, "/lich-thang/2100/12");
    assert.equal(validEnd.needsCanonicalRedirect, false);

    // Tháng 1 chữ số -> hợp lệ nhưng bắt buộc redirect về 2 chữ số canonical
    const singleDigit = parseMonthlyCalendarParams("2027", "1");
    assert.ok(singleDigit);
    assert.equal(singleDigit.monthStr, "01");
    assert.equal(singleDigit.canonicalPath, "/lich-thang/2027/01");
    assert.equal(singleDigit.needsCanonicalRedirect, true);

    // Sai định dạng hoặc ngoài dải 1900–2100 / 1–12 -> trả null (notFound)
    const invalidInputs = [
      ["1899", "12"],
      ["1899", "1"],
      ["2101", "01"],
      ["2026", "0"],
      ["2026", "00"],
      ["2026", "13"],
      ["2026", "001"],
      ["2026", "-1"],
      ["2026", "1.5"],
      ["2026", "05a"],
      ["202a", "05"],
      ["999", "05"],
      ["", "05"],
      ["2026", ""],
    ];

    for (const [rawY, rawM] of invalidInputs) {
      assert.equal(
        parseMonthlyCalendarParams(rawY, rawM),
        null,
        `Expected (${rawY}, ${rawM}) to be rejected`
      );
    }

    assert.equal(shiftYearMonth(1900, 1, -1), null);
    assert.equal(shiftYearMonth(2100, 12, 1), null);
    assert.equal(shiftYearMonth(2026, 12, 1)?.path, "/lich-thang/2027/01");
  });

test("MC-2. Route /lich-thang (force-dynamic UTC+7), redirect tháng 1 chữ số & notFound() ngoài dải", async () => {
    const { getVietnamCurrentYearMonth } = seoMod;
    const LichThangIndexPage = indexPageMod.default;
    const LichThangDetailPage = detailPageMod.default;

    assert.equal(indexPageMod.dynamic, "force-dynamic");
    assert.equal(detailPageMod.revalidate, 86400);

    // 2026-12-31T18:30:00Z = 2027-01-01 01:30 UTC+7 -> tháng 01/2027
    const crossedNewYearVn = getVietnamCurrentYearMonth(new Date("2026-12-31T18:30:00.000Z"));
    assert.equal(crossedNewYearVn.yearStr, "2027");
    assert.equal(crossedNewYearVn.monthStr, "01");
    assert.equal(crossedNewYearVn.path, "/lich-thang/2027/01");

    const expectedTodayMonthPath = getVietnamCurrentYearMonth().path;
    assert.throws(
      () => LichThangIndexPage(),
      (err) => String(err?.digest || "").includes(expectedTodayMonthPath)
    );

    // /lich-thang/2027/1 -> redirect("/lich-thang/2027/01")
    await assert.rejects(
      () => LichThangDetailPage({ params: Promise.resolve({ year: "2027", month: "1" }) }),
      (err) => String(err?.digest || "").includes("/lich-thang/2027/01")
    );

    // Ngoài dải -> notFound() (404)
    await assert.rejects(
      () => LichThangDetailPage({ params: Promise.resolve({ year: "2101", month: "01" }) }),
      (err) => String(err?.digest || "").includes("404")
    );

    await assert.rejects(
      () => LichThangDetailPage({ params: Promise.resolve({ year: "2026", month: "13" }) }),
      (err) => String(err?.digest || "").includes("404")
    );
  });

test("MC-3. Tính lưới 7 cột (Thứ 2 → Chủ Nhật) chuẩn cho Tháng 2 nhuận/thường & tháng có Nhuận Âm lịch", () => {
    const { WEEKDAY_HEADERS, buildMonthlyCalendarData } = monthlyMod;

    assert.equal(WEEKDAY_HEADERS.length, 7);
    assert.equal(WEEKDAY_HEADERS[0].short, "T2");
    assert.equal(WEEKDAY_HEADERS[6].short, "CN");

    // Tháng 2 năm nhuận Dương lịch (2024: 29 ngày)
    const febLeap = buildMonthlyCalendarData(2024, 2, { todayIso: "2024-02-29" });
    assert.equal(febLeap.daysInMonth, 29);
    assert.equal(febLeap.days.length, 29);
    assert.equal(febLeap.cells.length % 7, 0);
    assert.equal(febLeap.days[28].iso, "2024-02-29");
    assert.equal(febLeap.days[28].detailHref, "/lich-ngay/2024-02-29");
    assert.equal(febLeap.days[28].isToday, true);

    // Tháng 2 năm thường Dương lịch (2025: 28 ngày) & năm thế kỷ không nhuận (1900: 28 ngày)
    const febCommon = buildMonthlyCalendarData(2025, 2);
    assert.equal(febCommon.daysInMonth, 28);
    assert.equal(febCommon.days.length, 28);
    assert.equal(febCommon.cells.length % 7, 0);
    assert.equal(febCommon.days[27].iso, "2025-02-28");
    assert.equal(buildMonthlyCalendarData(1900, 2).daysInMonth, 28);

    // Tháng có ngày Nhuận Âm lịch: 07/2025 chứa Mùng 1 tháng 6 Nhuận; 08/2025 mở đầu giữa tháng 6 Nhuận
    const jul2025 = buildMonthlyCalendarData(2025, 7);
    const leapMung1 = jul2025.days.find((d) => d.lunarDay === 1 && d.lunarLeap);
    assert.ok(leapMung1, "Expected July 2025 to contain Mùng 1 of a leap lunar month");
    assert.equal(leapMung1.lunarDisplayLabel, `1/${leapMung1.lunarMonth} (Nhuận)`);

    const aug2025 = buildMonthlyCalendarData(2025, 8);
    assert.equal(aug2025.days[0].lunarLeap, true);
    assert.match(aug2025.days[0].lunarDisplayLabel, /\(Nhuận\)$/);

    // Kiểm tra căn cột Thứ 2 -> Chủ Nhật: 01/12/2026 là Thứ 3 -> leadingEmptyCount = 1
    const dec2026 = buildMonthlyCalendarData(2026, 12, { todayIso: "2026-12-29" });
    assert.equal(dec2026.leadingEmptyCount, 1);
    assert.equal(dec2026.days[0].weekdayShort, "T3");
    assert.equal(dec2026.solarTermsInMonth.length, 2);
    assert.ok(dec2026.auspiciousDays.length >= 12);
    assert.ok(dec2026.lunarMilestones.some((m) => m.lunarDay === 1 || m.lunarDay === 15));
  });

test("MC-4. Render SSR HTML đủ số ngày, link /lich-ngay/YYYY-MM-DD, điều hướng tháng/năm, khối tổng hợp & JSON-LD", async () => {
    const LichThangDetailPage = detailPageMod.default;
    const element = await LichThangDetailPage({
      params: Promise.resolve({ year: "2025", month: "07" }),
    });
    const html = renderToStaticMarkup(element);

    for (let day = 1; day <= 31; day += 1) {
      const dd = String(day).padStart(2, "0");
      assert.ok(
        html.includes(`href="/lich-ngay/2025-07-${dd}"`),
        `Missing link to /lich-ngay/2025-07-${dd}`
      );
    }

    // Kiểm tra cả Tháng 2 năm nhuận (29 ô link ngày, không có ngày 30)
    const febElement = await LichThangDetailPage({
      params: Promise.resolve({ year: "2024", month: "02" }),
    });
    const febHtml = renderToStaticMarkup(febElement);
    assert.ok(febHtml.includes('href="/lich-ngay/2024-02-29"'));
    assert.equal(febHtml.includes('href="/lich-ngay/2024-02-30"'), false);

    assert.ok(html.includes("(Nhuận)"));
    assert.ok(html.includes('href="/lich-thang/2025/06"'));
    assert.ok(html.includes('href="/lich-thang/2025/08"'));
    assert.ok(html.includes('href="/lich-thang/2024/07"'));
    assert.ok(html.includes('href="/lich-thang/2026/07"'));
    assert.ok(html.includes('href="/lich-thang"'));
    assert.ok(html.includes("application/ld+json"));
    assert.ok(html.includes("CollectionPage"));
    assert.ok(html.includes("BreadcrumbList"));
  });

test("MC-5. Metadata động + Canonical /lich-thang/YYYY/MM + JSON-LD chuẩn", async () => {
    const { SITE_URL } = seoMod;
    const { buildMonthlyCalendarData, buildMonthlyCalendarJsonLd } = monthlyMod;
    const { generateMetadata } = detailPageMod;

    const meta = await generateMetadata({
      params: Promise.resolve({ year: "2026", month: "12" }),
    });
    assert.match(meta.title, /12\/2026/);
    assert.match(meta.description, /12/);
    assert.equal(meta.alternates?.canonical, "/lich-thang/2026/12");

    const singleDigitMeta = await generateMetadata({
      params: Promise.resolve({ year: "2027", month: "1" }),
    });
    assert.equal(singleDigitMeta.alternates?.canonical, "/lich-thang/2027/01");

    const invalidMeta = await generateMetadata({
      params: Promise.resolve({ year: "1800", month: "99" }),
    });
    assert.equal(invalidMeta.robots?.index, false);

    const monthData = buildMonthlyCalendarData(2026, 12, { todayIso: "2026-12-29" });
    const schemas = buildMonthlyCalendarJsonLd(monthData);
    assert.equal(schemas.length, 2);
    assert.equal(schemas[0]["@type"], "CollectionPage");
    assert.equal(schemas[0].url, `${SITE_URL}/lich-thang/2026/12`);
    assert.equal(schemas[0].mainEntity?.["@type"], "ItemList");
    assert.equal(schemas[0].mainEntity?.numberOfItems, 31);
    assert.equal(schemas[1]["@type"], "BreadcrumbList");
  });

test("MC-6. Sitemap bổ sung đúng 12 tháng (-2..+9 UTC+7) & kiểm chứng liên kết nội bộ + khóa lưới 390px", async () => {
    const { SITE_URL, buildYearMonthWindow, getVietnamTodayIso } = seoMod;
    const sitemap = sitemapMod.default;

    const todayVnIso = getVietnamTodayIso();
    const expectedWindow = buildYearMonthWindow(todayVnIso, 2, 9);
    assert.equal(expectedWindow.length, 12);
    assert.equal(expectedWindow[0].offset, -2);
    assert.equal(expectedWindow[2].isCurrent, true);
    assert.equal(expectedWindow[11].offset, 9);

    const entries = await sitemap();
    const monthlyUrls = entries
      .map((item) => item.url)
      .filter((url) => /\/lich-thang\/\d{4}\/\d{2}$/.test(url));

    assert.equal(monthlyUrls.length, 12);
    for (const ym of expectedWindow) {
      assert.ok(
        monthlyUrls.includes(`${SITE_URL}${ym.path}`),
        `Expected sitemap to include ${SITE_URL}${ym.path}`
      );
    }

    assert.equal(
      entries.some((item) => item.url === `${SITE_URL}/lich-thang`),
      false
    );

    // Trang /lich-ngay/[date] có nút quay lại đúng Lịch Tháng /lich-thang/YYYY/MM
    const LichNgayDetailPage = dayDetailPageMod.default;
    const { Provider } = reactReduxMod;
    const store = storeMod.createAppStore({ persist: false, syncTheme: false });
    const dayPageElement = await LichNgayDetailPage({
      params: Promise.resolve({ date: "2026-12-29" }),
    });
    const dayHtml = renderToStaticMarkup(
      React.createElement(Provider, { store }, dayPageElement)
    );
    assert.ok(dayHtml.includes('href="/lich-thang/2026/12"'));

    // Xác nhận liên kết nội bộ /lich-thang trên Sidebar, Header (Ctrl+K), Footer & HomeView
    for (const relPath of [
      "components/bento/Sidebar.jsx",
      "components/bento/Header.jsx",
      "components/bento/Footer.jsx",
      "features/home/views/HomeView.jsx",
    ]) {
      const content = fs.readFileSync(path.join(WEB_SRC_DIR, relPath), "utf8");
      assert.ok(content.includes('"/lich-thang"'), `Expected ${relPath} to link to /lich-thang`);
    }

    const scssContent = fs.readFileSync(
      path.join(WEB_SRC_DIR, "styles/pages/_monthly-calendar.scss"),
      "utf8"
    );
    assert.match(scssContent, /repeat\(7,\s*minmax\(0,\s*1fr\)\)/);
    assert.match(scssContent, /overflow-x:\s*clip/);
  });
