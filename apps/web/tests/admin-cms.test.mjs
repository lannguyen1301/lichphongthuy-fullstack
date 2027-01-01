import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import * as sass from "sass";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const sharedEnginesBrowserUrl = pathToFileURL(
  path.resolve(webRoot, "..", "..", "packages", "shared-engines", "browser.mjs")
).href;
const sharedSeoDataUrl = pathToFileURL(
  path.resolve(webRoot, "..", "..", "packages", "shared-engines", "seo-data.mjs")
).href;
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-cms7";
const VIRTUAL_SEO_DATA_ID = "\0virtual:lpt-test-shared-seo-cms7";

let vite;
let routerMod;
let reduxMod;
let storeMod;
let themeHookMod;
let authHookMod;
let revalidateMod;
let cmsPublicMod;
let adminDashboardMod;
let adminCmsTabMod;
let adminFormattersMod;
let adminApiMod;

before(async () => {
  globalThis.__LPT_TEST_ENGINES_CMS7__ = await import(sharedEnginesBrowserUrl);
  globalThis.__LPT_TEST_SEO_CMS7__ = await import(sharedSeoDataUrl);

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
    plugins: [
      {
        name: "test-native-shared-engines-cms7",
        enforce: "pre",
        resolveId(source) {
          if (source === "@lichphongthuy/shared-engines") return VIRTUAL_ENGINES_ID;
          if (source === "@lichphongthuy/shared-engines/seo-data") return VIRTUAL_SEO_DATA_ID;
          return null;
        },
        load(id) {
          if (id === VIRTUAL_ENGINES_ID) {
            return [
              "const m = globalThis.__LPT_TEST_ENGINES_CMS7__;",
              "export const LunarEngine = m.LunarEngine;",
              "export const SimEngine = m.SimEngine;",
              "export const KyMonEngine = m.KyMonEngine;",
              "export const PhiTinhEngine = m.PhiTinhEngine;",
              "export const DestinyEngine = m.DestinyEngine;",
              "export const ensureEnginesReadyAsync = m.ensureEnginesReadyAsync;",
            ].join("\n");
          }
          if (id === VIRTUAL_SEO_DATA_ID) {
            return [
              "const m = globalThis.__LPT_TEST_SEO_CMS7__;",
              "export const getVanKhanCatalog = m.getVanKhanCatalog;",
              "export const getVanKhanBySlug = m.getVanKhanBySlug;",
              "export const getAllHexagrams = m.getAllHexagrams;",
            ].join("\n");
          }
          return null;
        },
      },
    ],
    ssr: {
      noExternal: ["react-router-dom", "react-router"],
      resolve: { conditions: ["module-sync", "import", "module", "default"] },
    },
  });

  [
    routerMod,
    reduxMod,
    storeMod,
    themeHookMod,
    authHookMod,
    revalidateMod,
    cmsPublicMod,
    adminDashboardMod,
    adminCmsTabMod,
    adminFormattersMod,
    adminApiMod,
  ] = await Promise.all([
    vite.ssrLoadModule("react-router-dom"),
    vite.ssrLoadModule("react-redux"),
    vite.ssrLoadModule("/src/store/index.js"),
    vite.ssrLoadModule("/src/hooks/useTheme.js"),
    vite.ssrLoadModule("/src/hooks/useAuth.jsx"),
    vite.ssrLoadModule("/src/lib/cmsRevalidate.js"),
    vite.ssrLoadModule("/src/services/cmsPublicService.js"),
    vite.ssrLoadModule("/src/features/admin/views/AdminDashboardView.jsx"),
    vite.ssrLoadModule("/src/features/admin/components/AdminCmsTab.jsx"),
    vite.ssrLoadModule("/src/features/admin/utils/adminFormatters.js"),
    vite.ssrLoadModule("/src/store/api/adminApi.js"),
  ]);
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

function renderWithProviders(element, { store }) {
  const { MemoryRouter } = routerMod;
  const { Provider } = reduxMod;
  const { ThemeProvider } = themeHookMod;
  const { AuthProvider } = authHookMod;

  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ["/admin"] },
      React.createElement(
        Provider,
        { store },
        React.createElement(
          ThemeProvider,
          null,
          React.createElement(
            AuthProvider,
            { initialSession: null, bootstrapMe: false, syncThemeOnAuth: false },
            element
          )
        )
      )
    )
  );
}

function makeMockRequest({ secret = "", body = {} } = {}) {
  return {
    headers: {
      get(name) {
        if (String(name).toLowerCase() === "x-revalidate-secret") return secret;
        return null;
      },
    },
    async json() {
      return body;
    },
  };
}

test("CMS7-1. /api/revalidate: từ chối 401 khi thiếu/sai secret, chặn đường dẫn ngoài allowlist & revalidate chuẩn khi hợp lệ", async () => {
  const { executeRevalidateRequest, isAllowedRevalidatePath } = revalidateMod;

  // Allowlist check
  assert.equal(isAllowedRevalidatePath("/"), true);
  assert.equal(isAllowedRevalidatePath("/van-khan"), true);
  assert.equal(isAllowedRevalidatePath("/van-khan/mung-1-ram-gia-tien"), true);
  assert.equal(isAllowedRevalidatePath("/danh-nhan/nguyen-du"), true);
  assert.equal(isAllowedRevalidatePath("/lich-thang"), true);
  assert.equal(isAllowedRevalidatePath("/lich-thang/2026/12"), true);
  assert.equal(isAllowedRevalidatePath("/sitemap.xml"), true);

  assert.equal(isAllowedRevalidatePath("/admin"), false);
  assert.equal(isAllowedRevalidatePath("/van-khan/../admin"), false);
  assert.equal(isAllowedRevalidatePath("/van-khan/UPPER"), false);
  assert.equal(isAllowedRevalidatePath("/van-khan?q=1"), false);

  // Thiếu/sai secret -> 401
  const missingSecretRes = await executeRevalidateRequest(
    makeMockRequest({ secret: "", body: { paths: ["/van-khan"] } }),
    { expectedSecret: "top-secret-revalidate-key" }
  );
  assert.equal(missingSecretRes.status, 401);

  const wrongSecretRes = await executeRevalidateRequest(
    makeMockRequest({ secret: "wrong-secret", body: { paths: ["/van-khan"] } }),
    { expectedSecret: "top-secret-revalidate-key" }
  );
  assert.equal(wrongSecretRes.status, 401);

  const unconfiguredSecretRes = await executeRevalidateRequest(
    makeMockRequest({ secret: "anything", body: { paths: ["/van-khan"] } }),
    { expectedSecret: "" }
  );
  assert.equal(unconfiguredSecretRes.status, 401);

  // Đường dẫn không hợp lệ -> 400
  const invalidPathsRes = await executeRevalidateRequest(
    makeMockRequest({ secret: "top-secret-revalidate-key", body: { paths: ["/admin", "/../secret"] } }),
    { expectedSecret: "top-secret-revalidate-key" }
  );
  assert.equal(invalidPathsRes.status, 400);

  // Đúng secret + đường dẫn hợp lệ -> 200 & gọi revalidatePathFn
  const calledPaths = [];
  const okRes = await executeRevalidateRequest(
    makeMockRequest({
      secret: "top-secret-revalidate-key",
      body: {
        paths: ["/van-khan", "/van-khan/bai-khan-moi", "/lich-thang", "/admin"],
      },
    }),
    {
      expectedSecret: "top-secret-revalidate-key",
      revalidatePathFn: (p, type) => calledPaths.push(type ? `${p}:${type}` : p),
    }
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.body.success, true);
  assert.deepEqual(okRes.body.data.revalidated, ["/van-khan", "/van-khan/bai-khan-moi", "/lich-thang"]);
  assert.deepEqual(okRes.body.data.rejected, ["/admin"]);
  assert.ok(calledPaths.includes("/van-khan"));
  assert.ok(calledPaths.includes("/van-khan/bai-khan-moi"));
  assert.ok(calledPaths.includes("/lich-thang/[year]/[month]:page"));
});

test("CMS7-2. cmsPublicService: fallback 100% về dữ liệu JSON gốc khi API offline & hợp nhất theo slug bỏ qua DRAFT", async () => {
  const {
    getPublicVanKhanCatalog,
    getPublicVanKhanBySlug,
    getPublicFiguresCatalog,
    getPublicHolidaysCatalog,
    mergeVanKhanCatalog,
    mergeHistoricalFigures,
    mergeHolidaysCatalog,
  } = cmsPublicMod;

  const offlineFetch = async () => {
    throw new Error("ECONNREFUSED 127.0.0.1:4000");
  };

  // Khi API offline -> KHÔNG throw, trả đủ dữ liệu JSON gốc
  const fallbackPrayers = await getPublicVanKhanCatalog({ fetchFn: offlineFetch });
  assert.ok(fallbackPrayers.items.length >= 10);
  assert.ok(fallbackPrayers.items.some((p) => p.slug === "mung-1-ram-gia-tien"));

  const fallbackFigures = await getPublicFiguresCatalog({ fetchFn: offlineFetch });
  assert.ok(fallbackFigures.length >= 200);

  const fallbackHolidays = await getPublicHolidaysCatalog({ fetchFn: offlineFetch });
  assert.ok(fallbackHolidays.length >= 90);

  // Hợp nhất Văn khấn: ghi đè slug đã có + thêm slug mới PUBLISHED + tuyệt đối bỏ qua DRAFT
  const mergedPrayers = mergeVanKhanCatalog(fallbackPrayers, [
    {
      slug: "mung-1-ram-gia-tien",
      title: "Văn Khấn Mùng 1 (Đã Biên Tập CMS)",
      category: "dinh-ky",
      content: "Nam mô A Di Đà Phật!\nĐoạn bài khấn mới từ CMS.",
      offerings: ["Hoa sen", "Trà ngon"],
      status: "PUBLISHED",
      sortOrder: 10,
    },
    {
      slug: "bai-khan-cms-moi",
      title: "Bài Khấn Thêm Mới Từ CMS",
      category: "tai-loc",
      content: "Nam mô A Di Đà Phật!\nBài khấn mới.",
      offerings: ["Hương thơm"],
      status: "PUBLISHED",
      sortOrder: 0,
    },
    {
      slug: "bai-khan-ban-nhap",
      title: "Bài Nháp Không Được Hiện",
      category: "dinh-ky",
      content: "Nội dung nháp.",
      status: "DRAFT",
    },
  ]);

  assert.equal(mergedPrayers.items[0].slug, "bai-khan-cms-moi");
  assert.equal(
    mergedPrayers.items.find((i) => i.slug === "mung-1-ram-gia-tien")?.title,
    "Văn Khấn Mùng 1 (Đã Biên Tập CMS)"
  );
  assert.equal(
    mergedPrayers.items.some((i) => i.slug === "bai-khan-ban-nhap"),
    false,
    "Bài DRAFT tuyệt đối không được hiện ra catalog công khai"
  );

  // getPublicVanKhanBySlug lấy đúng bài mới từ mock API
  const onlinePrayerFetch = async () =>
    new Response(
      JSON.stringify({
        success: true,
        data: {
          items: [
            {
              slug: "van-khan-live-test",
              title: "Văn Khấn Trực Tuyến",
              category: "dinh-ky",
              content: "Nam mô A Di Đà Phật!\nNội dung trực tuyến.",
              offerings: ["Trầu cau"],
              status: "PUBLISHED",
              sortOrder: 0,
            },
          ],
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  const livePrayer = await getPublicVanKhanBySlug("van-khan-live-test", {
    fetchFn: onlinePrayerFetch,
  });
  assert.equal(livePrayer?.title, "Văn Khấn Trực Tuyến");

  // Hợp nhất Danh nhân & Ngày lễ
  const mergedFigs = mergeHistoricalFigures(fallbackFigures.slice(0, 3), [
    {
      slug: "nguyen-chi-thanh",
      name: "Đại tướng Nguyễn Chí Thanh (CMS)",
      birthMonth: 1,
      status: "PUBLISHED",
    },
    {
      slug: "danh-nhan-nhap",
      name: "Danh Nhân Nháp",
      status: "DRAFT",
    },
  ]);
  assert.equal(mergedFigs.find((f) => f.slug === "nguyen-chi-thanh")?.ten, "Đại tướng Nguyễn Chí Thanh (CMS)");
  assert.equal(mergedFigs.some((f) => f.slug === "danh-nhan-nhap"), false);

  const mergedHols = mergeHolidaysCatalog(fallbackHolidays, [
    {
      slug: "ngay-le-cms-moi",
      title: "Lễ Hội CMS Mới",
      calendarType: "LUNAR",
      day: 14,
      month: 5,
      category: "TRADITIONAL",
      isPublicHoliday: false,
      description: "Lễ hội mới từ CMS",
      ritualGuide: "Dâng hương tưởng niệm",
      status: "PUBLISHED",
    },
    {
      slug: "ngay-le-nhap",
      title: "Lễ Nháp",
      calendarType: "SOLAR",
      day: 2,
      month: 2,
      category: "TRADITIONAL",
      status: "DRAFT",
    },
  ]);
  assert.equal(mergedHols.some((h) => h.slug === "ngay-le-cms-moi"), true);
  assert.equal(mergedHols.some((h) => h.slug === "ngay-le-nhap"), false);
});

test("CMS7-3. AdminDashboardView (5 tab), AdminCmsTab UI, slugifyVietnamese & SCSS 0 warning", async () => {
  const { AdminDashboardView, ADMIN_TABS } = adminDashboardMod;
  const { AdminCmsTab } = adminCmsTabMod;
  const { slugifyVietnamese } = adminFormattersMod;
  const { createAppStore } = storeMod;
  const { adminApi } = adminApiMod;

  assert.equal(ADMIN_TABS.length, 5);
  assert.equal(ADMIN_TABS.some((t) => t.id === "cms"), true);

  assert.equal(slugifyVietnamese("Văn Khấn Ông Công Ông Táo — 23 Tháng Chạp!"), "van-khan-ong-cong-ong-tao-23-thang-chap");
  assert.equal(slugifyVietnamese("Đại tướng Đặng Thúc Hứa"), "dai-tuong-dang-thuc-hua");

  const mockFetch = async (input) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.includes("/admin/cms/prayers")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [
              {
                id: "11111111-1111-4111-8111-111111111111",
                slug: "van-khan-mau",
                title: "Văn Khấn Mẫu CMS",
                category: "dinh-ky",
                status: "PUBLISHED",
                sortOrder: 0,
                updatedAt: "2026-12-30T08:00:00.000Z",
              },
            ],
          },
          meta: { page: 1, limit: 12, total: 1, totalPages: 1, availableCategories: ["dinh-ky"] },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const store = createAppStore({
    persist: false,
    syncTheme: false,
    fetchFn: mockFetch,
    baseUrl: "http://mock.local/api/v1",
    preloadedState: {
      auth: {
        user: { id: "a1", email: "admin@lichphongthuy.vn", fullName: "Quản Trị", role: "admin" },
        accessToken: "admin-token",
        refreshToken: "admin-refresh",
        sessionExpired: false,
      },
    },
  });

  const cmsRes = await store.dispatch(adminApi.endpoints.getAdminCmsPrayers.initiate({})).unwrap();
  assert.equal(cmsRes.items.length, 1);
  assert.equal(cmsRes.items[0].slug, "van-khan-mau");

  const dashboardHtml = renderWithProviders(
    React.createElement(AdminDashboardView, { initialTab: "cms" }),
    { store }
  );
  assert.match(dashboardHtml, /data-admin-tab="cms"/);
  assert.match(dashboardHtml, /Nội dung \(CMS\)/);
  assert.match(dashboardHtml, /data-admin-tab-panel="cms"/);

  const cmsTabHtml = renderWithProviders(React.createElement(AdminCmsTab, {}), { store });
  assert.match(cmsTabHtml, /data-cms-subtab="prayers"/);
  assert.match(cmsTabHtml, /data-cms-subtab="figures"/);
  assert.match(cmsTabHtml, /data-cms-subtab="holidays"/);
  assert.match(cmsTabHtml, /Đồng bộ dữ liệu gốc/);
  assert.match(cmsTabHtml, /\+ Thêm mới/);

  // Kiểm chứng render an toàn cả 2 subtab còn lại (figures & holidays)
  const cmsFiguresHtml = renderWithProviders(
    React.createElement(AdminCmsTab, { initialSubTab: "figures" }),
    { store }
  );
  assert.match(cmsFiguresHtml, /Mọi tháng sinh/);

  const cmsHolidaysHtml = renderWithProviders(
    React.createElement(AdminCmsTab, { initialSubTab: "holidays" }),
    { store }
  );
  assert.match(cmsHolidaysHtml, /Dương &amp; Âm lịch/);

  // SCSS biên dịch sạch 0 warning và chứa đủ class CMS Bento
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
  assert.equal(warnings.length, 0, `Sass warning: ${warnings.join("; ")}`);
  assert.ok(compiled.css.includes(".admin-cms-subtabs"));
  assert.ok(compiled.css.includes(".admin-cms-cards"));
  assert.ok(compiled.css.includes(".admin-cms-preview"));
});
