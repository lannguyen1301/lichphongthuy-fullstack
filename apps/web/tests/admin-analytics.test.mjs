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
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-analytics9";

let vite;
let routerMod;
let reduxMod;
let storeMod;
let themeHookMod;
let authHookMod;
let adminApiMod;
let adminFormattersMod;
let adminAnalyticsMod;
let adminAuditLogsMod;
let adminDashboardMod;

before(async () => {
  globalThis.__LPT_TEST_ENGINES_ANALYTICS9__ = await import(sharedEnginesBrowserUrl);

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
        name: "test-native-shared-engines-analytics9",
        enforce: "pre",
        resolveId(source) {
          if (source === "@lichphongthuy/shared-engines") return VIRTUAL_ENGINES_ID;
          return null;
        },
        load(id) {
          if (id === VIRTUAL_ENGINES_ID) {
            return [
              "const m = globalThis.__LPT_TEST_ENGINES_ANALYTICS9__;",
              "export const LunarEngine = m.LunarEngine;",
              "export const SimEngine = m.SimEngine;",
              "export const KyMonEngine = m.KyMonEngine;",
              "export const PhiTinhEngine = m.PhiTinhEngine;",
              "export const DestinyEngine = m.DestinyEngine;",
              "export const ensureEnginesReadyAsync = m.ensureEnginesReadyAsync;",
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
    adminApiMod,
    adminFormattersMod,
    adminAnalyticsMod,
    adminAuditLogsMod,
    adminDashboardMod,
  ] = await Promise.all([
    vite.ssrLoadModule("react-router-dom"),
    vite.ssrLoadModule("react-redux"),
    vite.ssrLoadModule("/src/store/index.js"),
    vite.ssrLoadModule("/src/hooks/useTheme.js"),
    vite.ssrLoadModule("/src/hooks/useAuth.jsx"),
    vite.ssrLoadModule("/src/store/api/adminApi.js"),
    vite.ssrLoadModule("/src/features/admin/utils/adminFormatters.js"),
    vite.ssrLoadModule("/src/features/admin/components/AdminAnalyticsSection.jsx"),
    vite.ssrLoadModule("/src/features/admin/components/AdminAuditLogsTab.jsx"),
    vite.ssrLoadModule("/src/features/admin/views/AdminDashboardView.jsx"),
  ]);
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

function buildSampleSeries(days) {
  const start = new Date(Date.UTC(2026, 11, 31 - (days - 1)));
  return Array.from({ length: days }, (_, idx) => {
    const dt = new Date(start.getTime() + idx * 86400_000);
    return {
      date: dt.toISOString().slice(0, 10),
      count: idx === days - 1 ? 5 : idx % 3 === 0 ? 2 : 0,
    };
  });
}

function buildAnalyticsFixture(days = 30) {
  const usersByDay = buildSampleSeries(days);
  const newInPeriod = usersByDay.reduce((sum, item) => sum + item.count, 0);
  return {
    range: {
      days,
      from: usersByDay[0].date,
      to: usersByDay[usersByDay.length - 1].date,
      timeZone: "Asia/Ho_Chi_Minh",
    },
    users: {
      total: 48,
      active: 45,
      suspended: 3,
      newInPeriod,
    },
    usersByDay,
    cms: {
      prayers: { total: 22, published: 20, draft: 2 },
      figures: { total: 240, published: 235, draft: 5 },
      holidays: { total: 96, published: 95, draft: 1 },
      totals: { total: 358, published: 350, draft: 8 },
    },
    auditActivity: {
      totalInPeriod: 9,
      byAction: [
        { action: "CMS_UPDATED", count: 5 },
        { action: "AUDIT_EXPORTED", count: 2 },
        { action: "USER_SUSPENDED", count: 2 },
      ],
    },
    ai: {
      aiEnabled: true,
      hasUsageLogs: true,
      sessionsInPeriod: 11,
      userTurnsInPeriod: 18,
      assistantRepliesInPeriod: 17,
      totalSessions: 42,
      totalMessages: 84,
      cacheEntries: 10,
      cacheTotalHits: 29,
      byFeature: [
        { feature: "sim", sessions: 7 },
        { feature: "kymon", sessions: 4 },
      ],
      note: "Thống kê tổng hợp trực tiếp từ dữ liệu phiên hỏi đáp AI lưu trong PostgreSQL.",
    },
  };
}

function renderWithStore(element, store) {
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

test("ANA9-1. UserGrowthSvgChart: render biểu đồ SVG thuần đầy đủ cột, đường xu hướng, tooltip & nhãn trục", () => {
  const { UserGrowthSvgChart } = adminAnalyticsMod;
  const series7 = buildSampleSeries(7);

  const html = renderToStaticMarkup(
    React.createElement(UserGrowthSvgChart, {
      usersByDay: series7,
      days: 7,
      activeIndex: 6,
    })
  );

  assert.match(html, /data-testid="admin-user-growth-chart"/);
  assert.match(html, /<svg[^>]+class="admin-chart__svg"/);
  assert.match(html, /viewBox="0 0 640 232"/);
  assert.match(html, /<polyline[^>]+class="admin-chart__trend-line"/);
  assert.match(html, /data-testid="admin-chart-tooltip"/);
  assert.match(html, /5 người dùng mới/);

  const barMatches = html.match(/data-chart-bar="/g) || [];
  assert.equal(barMatches.length, 7, "Biểu đồ 7 ngày phải render đúng 7 cột dữ liệu");

  // Chuỗi toàn số 0 chọn ngày gần nhất làm mặc định thay vì gán nhãn "Đỉnh trong kỳ"
  const zeroSeries = series7.map((item) => ({ ...item, count: 0 }));
  const zeroHtml = renderToStaticMarkup(
    React.createElement(UserGrowthSvgChart, { usersByDay: zeroSeries, days: 7 })
  );
  assert.match(zeroHtml, /Ngày gần nhất/);
  assert.match(zeroHtml, /31\/12\/2026/);

  // Chuỗi rỗng render trạng thái trống an toàn
  const emptyHtml = renderToStaticMarkup(
    React.createElement(UserGrowthSvgChart, { usersByDay: [], days: 30 })
  );
  assert.match(emptyHtml, /Chưa có dữ liệu chuỗi ngày/);
});

test("ANA9-2. AdminAnalyticsSection & RTK Query: chuyển đổi 7/30/90 ngày, tiến độ CMS & lối nhảy nhanh sang Tab CMS", async () => {
  const { createAppStore } = storeMod;
  const { adminApi } = adminApiMod;
  const { AdminAnalyticsSection } = adminAnalyticsMod;

  const requestedUrls = [];
  const mockFetch = async (input) => {
    const url = typeof input === "string" ? input : input.url;
    requestedUrls.push(url);

    if (url.includes("/admin/analytics/overview")) {
      const parsed = new URL(url);
      const days = Number(parsed.searchParams.get("days") || 30);
      return new Response(
        JSON.stringify({ success: true, data: buildAnalyticsFixture(days) }),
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

  // Nạp sẵn cache cho cả 3 mốc 7 / 30 / 90 ngày qua RTK Query
  const res7 = await store
    .dispatch(adminApi.endpoints.getAdminAnalyticsOverview.initiate({ days: 7 }))
    .unwrap();
  const res30 = await store
    .dispatch(adminApi.endpoints.getAdminAnalyticsOverview.initiate({ days: 30 }))
    .unwrap();
  const res90 = await store
    .dispatch(adminApi.endpoints.getAdminAnalyticsOverview.initiate({ days: 90 }))
    .unwrap();

  assert.equal(res7.usersByDay.length, 7);
  assert.equal(res30.usersByDay.length, 30);
  assert.equal(res90.usersByDay.length, 90);
  assert.ok(requestedUrls.some((u) => u.includes("/admin/analytics/overview?days=7")));
  assert.ok(requestedUrls.some((u) => u.includes("/admin/analytics/overview?days=30")));
  assert.ok(requestedUrls.some((u) => u.includes("/admin/analytics/overview?days=90")));

  // Render với mốc 7 ngày
  const html7 = renderWithStore(React.createElement(AdminAnalyticsSection, { initialDays: 7 }), store);
  assert.match(html7, /data-analytics-range-days="7"/);
  assert.match(html7, /data-analytics-days="7" aria-pressed="true"/);
  assert.match(html7, /data-analytics-days="30" aria-pressed="false"/);
  assert.match(html7, /data-analytics-days="90" aria-pressed="false"/);
  assert.equal((html7.match(/data-chart-bar="/g) || []).length, 7);

  // Render với mốc 30 ngày & kiểm tra thẻ tiến độ CMS + nút nhảy nhanh sang Tab CMS
  const html30 = renderWithStore(React.createElement(AdminAnalyticsSection, { initialDays: 30 }), store);
  assert.match(html30, /data-analytics-range-days="30"/);
  assert.equal((html30.match(/data-chart-bar="/g) || []).length, 30);
  assert.match(html30, /Tiến độ Nội dung \(CMS\)/);
  assert.match(html30, /Đã xuất bản: 20/);
  assert.match(html30, /Bản nháp: 2/);
  assert.match(html30, /data-jump-cms="all"/);
  assert.match(html30, /data-jump-cms="prayers"/);
  assert.match(html30, /data-jump-cms="figures"/);
  assert.match(html30, /data-jump-cms="holidays"/);
  assert.match(html30, /data-testid="admin-analytics-ai-box"/);
  assert.match(html30, /AI đang bật/);

  // Render với mốc 90 ngày
  const html90 = renderWithStore(React.createElement(AdminAnalyticsSection, { initialDays: 90 }), store);
  assert.match(html90, /data-analytics-range-days="90"/);
  assert.equal((html90.match(/data-chart-bar="/g) || []).length, 90);
});

test("ANA9-3. AdminAuditLogsTab & CSV Export: hiển thị nút Xuất CSV, gọi API tải CSV BOM, formatter & SCSS 0 warning", async () => {
  const { createAppStore } = storeMod;
  const { adminApi } = adminApiMod;
  const { AdminAuditLogsTab } = adminAuditLogsMod;
  const { AdminDashboardView } = adminDashboardMod;
  const {
    extractCsvFilename,
    triggerCsvDownload,
    formatAuditMetadataSummary,
    getAuditActionMeta,
  } = adminFormattersMod;

  const sampleCsv = "\uFEFFid,action,target_id\r\n1,CMS_UPDATED,'=1+1\r\n";
  let capturedExportUrl = "";

  const mockFetch = async (input) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.includes("/admin/audit-logs/export")) {
      capturedExportUrl = url;
      return new Response(sampleCsv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="audit-logs-2027-01-01.csv"',
          "X-Export-Row-Count": "1",
          "X-Export-Truncated": "false",
        },
      });
    }
    if (url.includes("/admin/audit-logs")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            items: [
              {
                id: "log-exp-1",
                action: "AUDIT_EXPORTED",
                targetType: "admin_audit_log",
                targetId: "audit-logs-2027-01-01.csv",
                metadata: {
                  rowCount: 15,
                  filters: { action: "CMS_UPDATED", from: "2026-12-01", to: "2027-01-01" },
                },
                ip: "127.0.0.1",
                createdAt: "2027-01-01T10:00:00.000Z",
                admin: { id: "a1", email: "admin@lichphongthuy.vn", fullName: "Quản Trị" },
              },
            ],
          },
          meta: { page: 1, limit: 15, total: 1, totalPages: 1, availableActions: ["AUDIT_EXPORTED"] },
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

  // Nạp audit logs & render tab Audit Logs
  await store
    .dispatch(adminApi.endpoints.getAdminAuditLogs.initiate({ page: 1, limit: 15, action: "all" }))
    .unwrap();

  const auditTabHtml = renderWithStore(React.createElement(AdminAuditLogsTab, {}), store);
  assert.match(auditTabHtml, /data-testid="admin-audit-export-btn"/);
  assert.match(auditTabHtml, /Xuất CSV/);
  assert.match(auditTabHtml, /Xuất báo cáo CSV/);
  assert.match(auditTabHtml, /Xuất 15 dòng nhật ký CSV/);

  // Render full AdminDashboardView ở tab audit
  const dashAuditHtml = renderWithStore(
    React.createElement(AdminDashboardView, { initialTab: "audit" }),
    store
  );
  assert.match(dashAuditHtml, /data-testid="admin-audit-export-btn"/);

  // Gọi mutation exportAdminAuditLogsCsv với lọc action + from + to
  const exportRes = await store
    .dispatch(
      adminApi.endpoints.exportAdminAuditLogsCsv.initiate({
        action: "CMS_UPDATED",
        from: "2026-12-01",
        to: "2027-01-01",
      })
    )
    .unwrap();

  assert.ok(capturedExportUrl.includes("/admin/audit-logs/export"));
  assert.ok(capturedExportUrl.includes("action=CMS_UPDATED"));
  assert.ok(capturedExportUrl.includes("from=2026-12-01"));
  assert.ok(capturedExportUrl.includes("to=2027-01-01"));
  assert.equal(exportRes.csvText.startsWith("\uFEFF"), true);
  assert.equal(exportRes.rowCount, 1);
  assert.equal(
    extractCsvFilename(exportRes.disposition, "fallback.csv"),
    "audit-logs-2027-01-01.csv"
  );

  // Kiểm thử helper triggerCsvDownload trên mock DOM
  let clickedAnchor = null;
  const mockDoc = {
    body: {
      appendChild(node) {
        clickedAnchor = node;
      },
      removeChild() {},
    },
    createElement() {
      return {
        style: {},
        clicked: false,
        click() {
          this.clicked = true;
        },
      };
    },
  };
  const mockUrlApi = {
    createObjectURL() {
      return "blob:mock-csv-url";
    },
    revokeObjectURL() {},
  };
  const downloaded = triggerCsvDownload({
    csvText: exportRes.csvText,
    filename: "audit-logs-2027-01-01.csv",
    doc: mockDoc,
    urlApi: mockUrlApi,
  });
  assert.equal(downloaded, true);
  assert.equal(clickedAnchor?.download, "audit-logs-2027-01-01.csv");
  assert.equal(clickedAnchor?.clicked, true);

  // Kiểm thử formatter AUDIT_EXPORTED
  assert.equal(getAuditActionMeta("AUDIT_EXPORTED").label, "Xuất báo cáo CSV");
  assert.match(
    formatAuditMetadataSummary({
      action: "AUDIT_EXPORTED",
      metadata: { rowCount: 42, filters: { action: "USER_SUSPENDED" }, truncated: false },
    }),
    /Xuất 42 dòng nhật ký CSV.*Khóa tài khoản/
  );

  // SCSS biên dịch sạch 0 warning & có đủ class Đợt 9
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
  assert.ok(compiled.css.includes(".admin-chart__svg"));
  assert.ok(compiled.css.includes(".admin-range-switcher"));
  assert.ok(compiled.css.includes(".admin-cms-progress-list"));
  assert.ok(compiled.css.includes(".admin-audit-export-bar"));
});
