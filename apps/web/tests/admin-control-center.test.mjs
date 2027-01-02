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
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-admin10";

let vite;
let routerMod;
let reduxMod;
let storeMod;
let themeHookMod;
let authHookMod;
let adminRouteLayoutMod;
let mainLayoutMod;
let adminDashboardMod;
let adminCmsFormModalMod;

before(async () => {
  globalThis.__LPT_TEST_ENGINES_ADMIN10__ = await import(sharedEnginesBrowserUrl);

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
        name: "test-native-shared-engines-admin10",
        enforce: "pre",
        resolveId(source) {
          if (source === "@lichphongthuy/shared-engines") return VIRTUAL_ENGINES_ID;
          return null;
        },
        load(id) {
          if (id === VIRTUAL_ENGINES_ID) {
            return [
              "const m = globalThis.__LPT_TEST_ENGINES_ADMIN10__;",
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
    adminRouteLayoutMod,
    mainLayoutMod,
    adminDashboardMod,
    adminCmsFormModalMod,
  ] = await Promise.all([
    vite.ssrLoadModule("react-router-dom"),
    vite.ssrLoadModule("react-redux"),
    vite.ssrLoadModule("/src/store/index.js"),
    vite.ssrLoadModule("/src/hooks/useTheme.js"),
    vite.ssrLoadModule("/src/hooks/useAuth.jsx"),
    vite.ssrLoadModule("/src/app/admin/layout.jsx"),
    vite.ssrLoadModule("/src/layouts/MainLayout.jsx"),
    vite.ssrLoadModule("/src/features/admin/views/AdminDashboardView.jsx"),
    vite.ssrLoadModule("/src/features/admin/components/AdminCmsFormModal.jsx"),
  ]);
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

function createAdminTestStore() {
  const { createAppStore } = storeMod;
  const mockFetch = async () =>
    new Response(JSON.stringify({ success: true, data: {} }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });

  return createAppStore({
    persist: false,
    syncTheme: false,
    fetchFn: mockFetch,
    baseUrl: "http://mock.local/api/v1",
    preloadedState: {
      auth: {
        user: {
          id: "admin-10",
          email: "admin@lichphongthuy.vn",
          fullName: "Quản Trị Control Center",
          role: "admin",
        },
        accessToken: "mock-admin-token",
        refreshToken: "mock-admin-refresh",
        sessionExpired: false,
      },
    },
  });
}

function renderWithProviders(element, { initialEntries = ["/admin"], store = null } = {}) {
  const { MemoryRouter } = routerMod;
  const { Provider } = reduxMod;
  const { ThemeProvider } = themeHookMod;
  const { AuthProvider } = authHookMod;

  const targetStore = store || createAdminTestStore();

  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries },
      React.createElement(
        Provider,
        { store: targetStore },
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

test("ACC10-1. /admin sử dụng AdminLayout riêng, tuyệt đối không render Header/Footer marketing công khai", () => {
  const AdminRouteLayout = adminRouteLayoutMod.default;
  const { MainLayout } = mainLayoutMod;

  const adminLayoutHtml = renderWithProviders(
    React.createElement(
      AdminRouteLayout,
      null,
      React.createElement("div", { "data-testid": "admin-slot" }, "Admin Workspace")
    )
  );

  assert.match(adminLayoutHtml, /data-admin-layout="control-center"/);
  assert.match(adminLayoutHtml, /data-testid="admin-slot"/);
  // Tuyệt đối không render Footer marketing & Header công khai trên /admin
  assert.equal(adminLayoutHtml.includes("<footer"), false);
  assert.equal(adminLayoutHtml.includes("footer__top-tier"), false);
  assert.equal(adminLayoutHtml.includes("Lịch &amp; Trạch Nhật"), false);
  assert.equal(adminLayoutHtml.includes("Miễn trừ trách nhiệm"), false);
  assert.equal(adminLayoutHtml.includes("header__datetime-wrapper"), false);
  assert.equal(adminLayoutHtml.includes("widget-trigger-btn"), false);

  // Trang công khai (MainLayout) vẫn giữ nguyên Header, Sidebar công khai và Footer marketing
  const publicLayoutHtml = renderWithProviders(
    React.createElement(MainLayout, null, React.createElement("div", null, "Public Page")),
    { initialEntries: ["/"] }
  );
  assert.match(publicLayoutHtml, /<footer/);
  assert.match(publicLayoutHtml, /Lịch &amp; Trạch Nhật/);
  assert.match(publicLayoutHtml, /Miễn trừ trách nhiệm/);
  assert.match(publicLayoutHtml, /widget-trigger-btn/);
});

test("ACC10-2. AdminShell Sidebar 5 mục dọc, Topbar Mobile, chân tài khoản gọn & loại bỏ Hero/Tab ngang cũ", () => {
  const { AdminDashboardView, ADMIN_TABS } = adminDashboardMod;

  // Đúng thứ tự 5 mục trong Sidebar dọc Control Center
  assert.deepEqual(
    ADMIN_TABS.map((t) => t.id),
    ["overview", "users", "cms", "controls", "audit"]
  );

  const overviewHtml = renderWithProviders(
    React.createElement(AdminDashboardView, { initialTab: "overview" })
  );

  // Shell & Sidebar & Topbar
  assert.match(overviewHtml, /data-admin-shell="control-center"/);
  assert.match(overviewHtml, /data-testid="admin-sidebar"/);
  assert.match(overviewHtml, /data-testid="admin-mobile-topbar"/);
  assert.match(overviewHtml, /data-testid="admin-mobile-menu-btn"/);
  assert.match(overviewHtml, /data-testid="admin-topbar-theme-btn"/);
  assert.match(overviewHtml, /Admin Console/);
  assert.match(overviewHtml, /data-testid="admin-back-home"/);
  assert.match(overviewHtml, /href="\/"/);
  assert.match(overviewHtml, /Về trang chủ/);

  // 5 nút điều hướng Sidebar + trạng thái active
  assert.match(overviewHtml, /data-admin-tab="overview"/);
  assert.match(overviewHtml, /data-admin-tab="users"/);
  assert.match(overviewHtml, /data-admin-tab="cms"/);
  assert.match(overviewHtml, /data-admin-tab="controls"/);
  assert.match(overviewHtml, /data-admin-tab="audit"/);
  assert.match(overviewHtml, /id="admin-tab-overview" aria-selected="true"/);

  // Chân Sidebar: Tên + Email + chuyển Light/Dark + Đăng xuất
  assert.match(overviewHtml, /Quản Trị Control Center/);
  assert.match(overviewHtml, /admin@lichphongthuy\.vn/);
  assert.match(overviewHtml, /data-testid="admin-sidebar-theme-btn"/);
  assert.match(overviewHtml, /data-testid="admin-sidebar-logout-btn"/);
  assert.match(overviewHtml, /Đăng xuất/);

  // Đã loại bỏ Hero/badge kỹ thuật & hộp lặp cũ + bỏ thanh 5 tab xếp ngang cũ
  assert.equal(overviewHtml.includes("Phiên quản trị hiện tại"), false);
  assert.equal(overviewHtml.includes("RBAC 2 Lớp"), false);
  assert.equal(overviewHtml.includes("Admin Ops Dashboard"), false);
  assert.equal(overviewHtml.includes('class="admin-tabs"'), false);

  // Kiểm chứng chuyển qua cả 4 tab còn lại + toolbar 1 hàng
  for (const tabId of ["users", "cms", "controls", "audit"]) {
    const html = renderWithProviders(
      React.createElement(AdminDashboardView, { initialTab: tabId })
    );
    assert.match(html, new RegExp(`id="admin-tab-${tabId}" aria-selected="true"`));
    assert.match(html, new RegExp(`data-admin-tab-panel="${tabId}"`));
    if (tabId === "users" || tabId === "cms" || tabId === "audit") {
      assert.match(html, /class="admin-toolbar/);
    }
  }
});

test("ACC10-3. AdminCmsFormModal render dạng Slide-over Drawer trượt từ cạnh phải & SCSS 0 warning", () => {
  const { AdminCmsFormModal } = adminCmsFormModalMod;

  for (const contentType of ["prayers", "figures", "holidays"]) {
    const drawerHtml = renderWithProviders(
      React.createElement(AdminCmsFormModal, {
        open: true,
        contentType,
        disablePortal: true,
        onClose: () => {},
        onSubmit: () => {},
      })
    );

    assert.match(drawerHtml, /data-testid="admin-cms-drawer"/);
    assert.match(drawerHtml, /data-admin-drawer="cms"/);
    assert.match(drawerHtml, /data-cms-editor-mode="slide-over"/);
    assert.match(drawerHtml, /class="admin-drawer__panel"/);
    assert.match(drawerHtml, /role="dialog" aria-modal="true"/);
    assert.match(drawerHtml, /class="admin-drawer__header"/);
    assert.match(drawerHtml, /data-cms-preview-toggle/);
    assert.match(drawerHtml, /Xem trước nhanh/);
    assert.match(drawerHtml, /class="admin-drawer__body"/);
    assert.match(drawerHtml, /class="admin-drawer__footer"/);
    assert.match(drawerHtml, />Hủy</);
    assert.match(drawerHtml, /id="admin-cms-submit-btn"[^>]*>Lưu</);

    // Không còn bọc bằng popup modal giữa màn hình day-term-modal
    assert.equal(drawerHtml.includes("day-term-modal"), false);
  }

  // Biên dịch SCSS toàn site: 0 warning & đủ class Control Center + Drawer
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
  assert.ok(compiled.css.includes(".admin-layout"));
  assert.ok(compiled.css.includes(".admin-shell"));
  assert.ok(compiled.css.includes(".admin-sidebar"));
  assert.ok(compiled.css.includes(".admin-topbar"));
  assert.ok(compiled.css.includes(".admin-toolbar"));
  assert.ok(compiled.css.includes(".admin-drawer__panel"));
  assert.ok(compiled.css.includes("min(680px, 100vw)"));
  assert.ok(compiled.css.includes("100dvh"));
});
