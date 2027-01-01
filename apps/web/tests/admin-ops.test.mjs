import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const sharedEnginesBrowserUrl = pathToFileURL(
  path.resolve(webRoot, "..", "..", "packages", "shared-engines", "browser.mjs")
).href;
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-admin6";

let vite;
let routerMod;
let reduxMod;
let storeMod;
let themeHookMod;
let authHookMod;
let adminRoleMod;
let adminGuardMod;
let announcementMod;
let sidebarMod;
let headerMod;
let adminDashboardMod;
let systemApiMod;
let adminApiMod;

before(async () => {
  globalThis.__LPT_TEST_ENGINES_ADMIN6__ = await import(sharedEnginesBrowserUrl);

  vite = await createServer({
    root: webRoot,
    configFile: false,
    esbuild: {
      jsx: "automatic",
    },
    resolve: {
      alias: {
        "@": path.resolve(webRoot, "src"),
      },
    },
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
    logLevel: "error",
    optimizeDeps: {
      noDiscovery: true,
      include: [],
    },
    plugins: [
      {
        name: "test-native-shared-engines-admin6",
        enforce: "pre",
        resolveId(source) {
          if (source === "@lichphongthuy/shared-engines") {
            return VIRTUAL_ENGINES_ID;
          }
          return null;
        },
        load(id) {
          if (id === VIRTUAL_ENGINES_ID) {
            return [
              "const m = globalThis.__LPT_TEST_ENGINES_ADMIN6__;",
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
      resolve: {
        conditions: ["module-sync", "import", "module", "default"],
      },
    },
  });

  routerMod = await vite.ssrLoadModule("react-router-dom");
  reduxMod = await vite.ssrLoadModule("react-redux");
  storeMod = await vite.ssrLoadModule("/src/store/index.js");
  themeHookMod = await vite.ssrLoadModule("/src/hooks/useTheme.js");
  authHookMod = await vite.ssrLoadModule("/src/hooks/useAuth.jsx");
  adminRoleMod = await vite.ssrLoadModule("/src/utils/adminRole.js");
  adminGuardMod = await vite.ssrLoadModule("/src/components/auth/AdminGuard.jsx");
  announcementMod = await vite.ssrLoadModule("/src/components/bento/SiteAnnouncementBanner.jsx");
  sidebarMod = await vite.ssrLoadModule("/src/components/bento/Sidebar.jsx");
  headerMod = await vite.ssrLoadModule("/src/components/bento/Header.jsx");
  adminDashboardMod = await vite.ssrLoadModule("/src/features/admin/views/AdminDashboardView.jsx");
  systemApiMod = await vite.ssrLoadModule("/src/store/api/systemApi.js");
  adminApiMod = await vite.ssrLoadModule("/src/store/api/adminApi.js");
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

function renderTree(element, { initialEntries = ["/"], initialSession = null, store = null } = {}) {
  const { MemoryRouter } = routerMod;
  const { Provider } = reduxMod;
  const { ThemeProvider } = themeHookMod;
  const { AuthProvider } = authHookMod;

  const content = React.createElement(
    ThemeProvider,
    null,
    React.createElement(
      AuthProvider,
      { initialSession, bootstrapMe: false, syncThemeOnAuth: false },
      element
    )
  );

  const wrapped = store ? React.createElement(Provider, { store }, content) : content;

  return renderToStaticMarkup(
    React.createElement(MemoryRouter, { initialEntries }, wrapped)
  );
}

test("1. AdminGuard: phân luồng loading / unauthenticated / forbidden (403) / allowed chuẩn xác", () => {
  const { resolveAdminGuardStatus, AdminForbiddenView } = adminGuardMod;
  const { isAdminUser, isAdminRole } = adminRoleMod;

  assert.equal(isAdminRole("admin"), true);
  assert.equal(isAdminRole("ADMIN"), true);
  assert.equal(isAdminRole("user"), false);
  assert.equal(isAdminUser({ role: "admin" }), true);
  assert.equal(isAdminUser({ role: "user" }), false);
  assert.equal(isAdminUser(null), false);

  assert.equal(
    resolveAdminGuardStatus({ isRehydrated: false, isAuthenticated: false, user: null }),
    "loading"
  );
  assert.equal(
    resolveAdminGuardStatus({ isRehydrated: true, isAuthenticated: false, user: null }),
    "unauthenticated"
  );
  assert.equal(
    resolveAdminGuardStatus({
      isRehydrated: true,
      isAuthenticated: true,
      user: { id: "u1", email: "user@example.com", role: "user" },
    }),
    "forbidden"
  );
  assert.equal(
    resolveAdminGuardStatus({
      isRehydrated: true,
      isAuthenticated: true,
      user: { id: "a1", email: "admin@example.com", role: "admin" },
    }),
    "allowed"
  );

  const forbiddenHtml = renderTree(
    React.createElement(AdminForbiddenView, { userEmail: "member@lichphongthuy.vn" })
  );
  assert.match(forbiddenHtml, /data-admin-guard="forbidden"/);
  assert.match(forbiddenHtml, /403/);
  assert.match(forbiddenHtml, /member@lichphongthuy\.vn/);
  assert.match(forbiddenHtml, /Quay về Trang chủ/);
  assert.match(forbiddenHtml, /href="\/"/);
});

test("2. Lối vào /admin kín đáo: ẩn hoàn toàn với khách & user thường, chỉ hiển thị với ADMIN", () => {
  const { Sidebar } = sidebarMod;
  const { Header } = headerMod;

  // 2a. Khách (Guest) -> không có lối vào /admin
  const guestSidebarHtml = renderTree(React.createElement(Sidebar, { isOpen: true }));
  assert.equal(guestSidebarHtml.includes('data-admin-entry="sidebar"'), false);
  assert.equal(guestSidebarHtml.includes('href="/admin"'), false);

  const guestHeaderHtml = renderTree(React.createElement(Header, {}));
  assert.equal(guestHeaderHtml.includes('data-admin-entry="header"'), false);
  assert.equal(guestHeaderHtml.includes('href="/admin"'), false);

  // 2b. User thường (role: 'user') -> không có lối vào /admin
  const normalSession = {
    user: { id: "u-normal", email: "user@lichphongthuy.vn", fullName: "Nguyễn An", role: "user" },
    accessToken: "mock-user-token",
  };
  const userSidebarHtml = renderTree(React.createElement(Sidebar, { isOpen: true }), {
    initialSession: normalSession,
  });
  assert.equal(userSidebarHtml.includes('data-admin-entry="sidebar"'), false);
  assert.equal(userSidebarHtml.includes('href="/admin"'), false);

  // 2c. Admin (role: 'admin') -> hiển thị rõ lối vào /admin
  const adminSession = {
    user: { id: "u-admin", email: "admin@lichphongthuy.vn", fullName: "Quản Trị", role: "admin" },
    accessToken: "mock-admin-token",
  };
  const adminSidebarHtml = renderTree(React.createElement(Sidebar, { isOpen: true }), {
    initialSession: adminSession,
  });
  assert.equal(adminSidebarHtml.includes('data-admin-entry="sidebar"'), true);
  assert.equal(adminSidebarHtml.includes('href="/admin"'), true);
});

test("3. SiteAnnouncementBanner: ẩn khi tắt hoặc rỗng, hiển thị đúng tone (info/warning/danger) & nút đóng", () => {
  const { SiteAnnouncementBanner, buildAnnouncementFingerprint } = announcementMod;

  const offHtml = renderTree(
    React.createElement(SiteAnnouncementBanner, {
      config: { announcement: { enabled: false, text: "Ẩn rồi", tone: "warning" } },
    })
  );
  assert.equal(offHtml, "");

  const emptyHtml = renderTree(
    React.createElement(SiteAnnouncementBanner, {
      config: { announcement: { enabled: true, text: "   ", tone: "danger" } },
    })
  );
  assert.equal(emptyHtml, "");

  const warnHtml = renderTree(
    React.createElement(SiteAnnouncementBanner, {
      config: {
        announcement: {
          enabled: true,
          text: "Bảo trì hệ thống AI lúc 23:00 hôm nay",
          tone: "warning",
        },
      },
    })
  );
  assert.match(warnHtml, /data-testid="site-announcement-banner"/);
  assert.match(warnHtml, /data-announcement-tone="warning"/);
  assert.match(warnHtml, /Bảo trì hệ thống AI lúc 23:00 hôm nay/);
  assert.match(warnHtml, /Đóng thông báo này trong phiên hiện tại/);

  const dangerHtml = renderTree(
    React.createElement(SiteAnnouncementBanner, {
      config: {
        announcement: {
          enabled: true,
          text: "Thông báo khẩn toàn hệ thống",
          tone: "danger",
        },
      },
    })
  );
  assert.match(dangerHtml, /data-announcement-tone="danger"/);
  assert.match(dangerHtml, /role="alert"/);

  assert.notEqual(
    buildAnnouncementFingerprint({ tone: "info", text: "A" }),
    buildAnnouncementFingerprint({ tone: "warning", text: "A" })
  );
});

test("4. AdminDashboardView & RTK Query (systemApi / adminApi): render đủ 4 tab & gọi API chuẩn", async () => {
  const { AdminDashboardView } = adminDashboardMod;
  const { createAppStore } = storeMod;
  const { systemApi } = systemApiMod;
  const { adminApi } = adminApiMod;

  const mockFetch = async (input) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.includes("/system/public-config")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            aiEnabled: true,
            announcement: { enabled: true, text: "Thông báo thử nghiệm", tone: "info" },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (url.includes("/admin/overview")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            users: { total: 12, active: 11, suspended: 1, admins: 2, newLast7Days: 3, newLast30Days: 9 },
            readings: { total: 24, byFeature: { sim: 14, kymon: 10 } },
            ai: {
              enabled: true,
              activeProvider: "gemini",
              totalSessions: 5,
              totalCalls: 8,
              totalErrors: 1,
              errorRate: 12.5,
              cacheEntries: 3,
              cacheTotalHits: 6,
              providers: [
                { provider: "gemini", label: "Google Gemini", configured: true, sessions: 4, totalCalls: 6, successCalls: 5, errorCalls: 1, errorRate: 16.67 },
                { provider: "openrouter", label: "OpenRouter", configured: false, sessions: 1, totalCalls: 2, successCalls: 2, errorCalls: 0, errorRate: 0 },
              ],
            },
            system: {
              status: "up",
              uptimeSeconds: 120,
              database: { status: "up", name: "lichphongthuy_dev" },
              redis: { status: "disabled", driver: "memory" },
              ai: { enabled: true, status: "ready", provider: "gemini" },
            },
          },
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

  const pubResult = await store.dispatch(systemApi.endpoints.getPublicConfig.initiate()).unwrap();
  assert.equal(pubResult.aiEnabled, true);
  assert.equal(pubResult.announcement.enabled, true);

  const ovResult = await store.dispatch(adminApi.endpoints.getAdminOverview.initiate()).unwrap();
  assert.equal(ovResult.users.total, 12);
  assert.equal(ovResult.ai.providers.length, 2);

  const dashboardHtml = renderTree(React.createElement(AdminDashboardView, {}), { store });
  assert.match(dashboardHtml, /Bảng điều khiển Quản trị Hệ thống/);
  assert.match(dashboardHtml, /data-admin-tab="overview"/);
  assert.match(dashboardHtml, /data-admin-tab="users"/);
  assert.match(dashboardHtml, /data-admin-tab="controls"/);
  assert.match(dashboardHtml, /data-admin-tab="audit"/);
});
