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
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-33";

let vite;
let routerMod;
let reduxMod;
let storeMod;
let themeHookMod;
let authHookMod;
let privateRouteMod;
let guestRouteMod;
let appRoutesMod;
let authLayoutMod;
let signInMod;
let signUpMod;
let verifyEmailMod;
let forgotPwMod;
let resetPwMod;
let profileViewMod;
let profileApiMod;
let familyApiMod;

before(async () => {
  globalThis.__LPT_TEST_ENGINES_33__ = await import(sharedEnginesBrowserUrl);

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
        name: "test-native-shared-engines-33",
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
              "const m = globalThis.__LPT_TEST_ENGINES_33__;",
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
  privateRouteMod = await vite.ssrLoadModule("/src/routes/PrivateRoute.jsx");
  guestRouteMod = await vite.ssrLoadModule("/src/routes/GuestRoute.jsx");
  appRoutesMod = await vite.ssrLoadModule("/src/routes/AppRoutes.jsx");
  authLayoutMod = await vite.ssrLoadModule("/src/layouts/AuthLayout.jsx");
  signInMod = await vite.ssrLoadModule("/src/features/auth/views/SignInView.jsx");
  signUpMod = await vite.ssrLoadModule("/src/features/auth/views/SignUpView.jsx");
  verifyEmailMod = await vite.ssrLoadModule("/src/features/auth/views/VerifyEmailView.jsx");
  forgotPwMod = await vite.ssrLoadModule("/src/features/auth/views/ForgotPasswordView.jsx");
  resetPwMod = await vite.ssrLoadModule("/src/features/auth/views/ResetPasswordView.jsx");
  profileViewMod = await vite.ssrLoadModule("/src/features/profile/views/ProfileView.jsx");
  profileApiMod = await vite.ssrLoadModule("/src/store/api/profileApi.js");
  familyApiMod = await vite.ssrLoadModule("/src/store/api/familyMemberApi.js");
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

function renderTree(element, { initialEntries = ["/"], store = null, initialSession = null } = {}) {
  const { MemoryRouter } = routerMod;
  const { Provider } = reduxMod;
  const { ThemeProvider } = themeHookMod;
  const { AuthProvider } = authHookMod;

  const inner = React.createElement(
    ThemeProvider,
    null,
    React.createElement(
      AuthProvider,
      { initialSession, bootstrapMe: false },
      React.createElement(MemoryRouter, { initialEntries }, element)
    )
  );

  if (store) {
    return renderToStaticMarkup(React.createElement(Provider, { store }, inner));
  }
  return renderToStaticMarkup(inner);
}

test("1. PrivateRoute, GuestRoute (chống Open Redirect) & QueryPreservingRedirect giữ nguyên ?token=", () => {
  const { Navigate } = routerMod;
  const { PrivateRoute } = privateRouteMod;
  const { GuestRoute, sanitizeInternalReturnPath } = guestRouteMod;
  const { QueryPreservingRedirect } = appRoutesMod;

  // Chặn tuyệt đối Open Redirect ra domain ngoài
  assert.equal(sanitizeInternalReturnPath("//evil.example.com/phish"), "/ho-so");
  assert.equal(sanitizeInternalReturnPath("https://evil.example.com"), "/ho-so");
  assert.equal(sanitizeInternalReturnPath("/\\evil.com"), "/ho-so");
  assert.equal(sanitizeInternalReturnPath("/dang-nhap"), "/ho-so");
  assert.equal(sanitizeInternalReturnPath("/ho-so?tab=nguoi-than"), "/ho-so?tab=nguoi-than");

  // Lưu ý: Trong renderToStaticMarkup (SSR), <Navigate /> của React Router không chạy useEffect.
  // Ta kiểm tra trực tiếp React Element mà PrivateRoute / GuestRoute / QueryPreservingRedirect trả về.
  let capturedElement = null;

  function CaptureElement({ renderFn }) {
    capturedElement = renderFn();
    return React.createElement("div", { "data-captured": "true" }, capturedElement);
  }

  // 1a. Khách vào /ho-so?tab=thong-bao -> PrivateRoute trả về <Navigate to="/dang-nhap" state={{ from: "/ho-so?tab=thong-bao" }} />
  const guestBlockedHtml = renderTree(
    React.createElement(CaptureElement, {
      renderFn: () =>
        PrivateRoute({
          children: React.createElement("span", null, "NOI_DUNG_RIENG_TU"),
        }),
    }),
    { initialEntries: ["/ho-so?tab=thong-bao"] }
  );
  assert.equal(guestBlockedHtml.includes("NOI_DUNG_RIENG_TU"), false);
  assert.equal(capturedElement.type, Navigate);
  assert.equal(capturedElement.props.to, "/dang-nhap");
  assert.equal(capturedElement.props.replace, true);
  assert.equal(capturedElement.props.state?.from, "/ho-so?tab=thong-bao");

  // 1b. Người dùng đã đăng nhập vào /ho-so -> PrivateRoute cho phép hiển thị nội dung
  const authedAllowedHtml = renderTree(
    React.createElement(CaptureElement, {
      renderFn: () =>
        PrivateRoute({
          children: React.createElement("span", null, "NOI_DUNG_RIENG_TU"),
        }),
    }),
    {
      initialEntries: ["/ho-so"],
      initialSession: {
        user: { id: "u-ok", email: "ok@lichphongthuy.vn", fullName: "An", isVerified: true },
        accessToken: "tok-ok",
      },
    }
  );
  assert.ok(authedAllowedHtml.includes("NOI_DUNG_RIENG_TU"));

  // 1c. User vừa đăng ký (isVerified = false) ở /dang-ky -> GuestRoute chuyển sang /xac-thuc-email
  renderTree(
    React.createElement(CaptureElement, {
      renderFn: () =>
        GuestRoute({
          unverifiedRedirectTo: "/xac-thuc-email",
          children: React.createElement("span", null, "FORM_DANG_KY"),
        }),
    }),
    {
      initialEntries: ["/dang-ky"],
      initialSession: {
        user: { id: "u-new", email: "new@lichphongthuy.vn", fullName: "Mới", isVerified: false },
        accessToken: "tok-new",
      },
    }
  );
  assert.equal(capturedElement.type, Navigate);
  assert.equal(capturedElement.props.to, "/xac-thuc-email");
  assert.equal(capturedElement.props.state?.email, "new@lichphongthuy.vn");
  assert.equal(capturedElement.props.state?.justRegistered, true);

  // 1d. Link trong email Backend /verify-email?token=abc_123 -> giữ nguyên query sang /xac-thuc-email?token=abc_123
  renderTree(
    React.createElement(CaptureElement, {
      renderFn: () => QueryPreservingRedirect({ to: "/xac-thuc-email" }),
    }),
    { initialEntries: ["/verify-email?token=abc_123"] }
  );
  assert.equal(capturedElement.type, Navigate);
  assert.equal(capturedElement.props.to, "/xac-thuc-email?token=abc_123");

  // 1e. Link trong email Backend /reset-password?token=xyz_999 -> giữ nguyên query sang /dat-lai-mat-khau?token=xyz_999
  renderTree(
    React.createElement(CaptureElement, {
      renderFn: () => QueryPreservingRedirect({ to: "/dat-lai-mat-khau" }),
    }),
    { initialEntries: ["/reset-password?token=xyz_999"] }
  );
  assert.equal(capturedElement.type, Navigate);
  assert.equal(capturedElement.props.to, "/dat-lai-mat-khau?token=xyz_999");
});

test("2. Toàn bộ 5 màn hình Auth & AuthLayout xuất đúng cấu trúc BEM, ẩn OAuth mặc định theo NEXT_PUBLIC_OAUTH_ENABLED & hỗ trợ bật lại", async () => {
  const { AuthLayout } = authLayoutMod;
  const { SignInView } = signInMod;
  const { SignUpView } = signUpMod;
  const { VerifyEmailView } = verifyEmailMod;
  const { ForgotPasswordView } = forgotPwMod;
  const { ResetPasswordView } = resetPwMod;
  const { SocialAuthButtons } = await vite.ssrLoadModule(
    "/src/features/auth/components/SocialAuthButtons.jsx"
  );

  const signInShellHtml = renderTree(
    React.createElement(AuthLayout, null, React.createElement(SignInView)),
    {
      initialEntries: [{ pathname: "/dang-nhap", state: { sessionExpired: true } }],
    }
  );
  assert.ok(signInShellHtml.includes('id="widget-trigger-btn"'));
  assert.ok(signInShellHtml.includes('id="calendar-sidebar"'));
  assert.ok(signInShellHtml.includes("main auth-page"));
  assert.ok(signInShellHtml.includes('class="auth-bento"'));
  assert.ok(signInShellHtml.includes("footer__top-tier"));
  assert.ok(signInShellHtml.includes('class="auth-card"'));
  assert.ok(signInShellHtml.includes("Phiên đăng nhập trước đó đã hết hạn"));
  assert.ok(signInShellHtml.includes('href="/quen-mat-khau"'));
  assert.ok(signInShellHtml.includes("auth-form__eye-btn"));
  assert.ok(signInShellHtml.includes('id="signin-remember"'));
  assert.ok(signInShellHtml.includes("Ghi nhớ phiên đăng nhập trên thiết bị này"));
  // Mặc định NEXT_PUBLIC_OAUTH_ENABLED="false" -> ẩn sạch 3 nút MXH chưa gắn OAuth thật
  assert.equal(signInShellHtml.includes('data-oauth-provider="google"'), false);
  assert.equal(signInShellHtml.includes('data-oauth-provider="facebook"'), false);
  assert.equal(signInShellHtml.includes('data-oauth-provider="x"'), false);
  assert.equal(signInShellHtml.includes("auth-social__row"), false);

  // Khi bật SocialAuthButtons enabled={true} -> hiển thị đủ 3 nút Google / Facebook / X
  const socialEnabledHtml = renderTree(
    React.createElement(SocialAuthButtons, { mode: "signin", enabled: true }),
    { initialEntries: ["/dang-nhap"] }
  );
  assert.ok(socialEnabledHtml.includes("Hoặc tiếp tục với"));
  assert.ok(socialEnabledHtml.includes("Tiếp tục với Google"));
  assert.ok(socialEnabledHtml.includes("auth-social__row"));
  assert.ok(socialEnabledHtml.includes("Facebook"));
  assert.ok(socialEnabledHtml.includes("X (Twitter)"));
  assert.ok(socialEnabledHtml.includes('data-oauth-provider="google"'));
  assert.ok(socialEnabledHtml.includes('data-oauth-provider="facebook"'));
  assert.ok(socialEnabledHtml.includes('data-oauth-provider="x"'));

  const signUpShellHtml = renderTree(
    React.createElement(AuthLayout, null, React.createElement(SignUpView)),
    {
      initialEntries: ["/dang-ky"],
    }
  );
  assert.ok(signUpShellHtml.includes('data-auth-view="signup"'));
  assert.ok(signUpShellHtml.includes("auth-strength"));
  assert.ok(signUpShellHtml.includes('id="signup-terms"'));
  assert.ok(signUpShellHtml.includes('href="/dieu-khoan-su-dung"'));
  assert.ok(signUpShellHtml.includes('href="/chinh-sach-bao-mat"'));
  assert.ok(signUpShellHtml.includes("Tạo tài khoản &amp; Thiết lập Hồ sơ"));
  assert.equal(signUpShellHtml.includes('data-oauth-provider="google"'), false);

  // Kiểm chứng Sidebar active state khi truy cập /dang-nhap?redirect=/ho-so hoặc /dang-nhap?from=/ho-so
  const redirectSidebarHtml = renderTree(
    React.createElement(AuthLayout, null, React.createElement(SignInView)),
    {
      initialEntries: ["/dang-nhap?redirect=/ho-so"],
    }
  );
  assert.match(
    redirectSidebarHtml,
    /sidebar__link sidebar__link--active[^>]*href="\/bat-tu"/,
    "Khi bị chuyển hướng từ /ho-so sang /dang-nhap?redirect=/ho-so, trụ cột Mệnh lý phải active"
  );
  assert.match(
    redirectSidebarHtml,
    /sidebar__sublink sidebar__sublink--active[^>]*href="\/ho-so"/,
    "Mục con Hồ Sơ Bản Mệnh phải active khi redirect=/ho-so"
  );

  // Khi vào thẳng /dang-nhap (không redirect), không đánh active nhầm vào Trang chủ
  const directLoginSidebarHtml = renderTree(
    React.createElement(AuthLayout, null, React.createElement(SignInView)),
    {
      initialEntries: ["/dang-nhap"],
    }
  );
  assert.equal(
    /sidebar__link sidebar__link--active[^>]*href="\/"/.test(directLoginSidebarHtml),
    false,
    "Vào thẳng /dang-nhap không được đánh active nhầm vào Trang chủ"
  );

  const verifyInboxHtml = renderTree(React.createElement(VerifyEmailView), {
    initialEntries: [{ pathname: "/xac-thuc-email", state: { email: "test@lichphongthuy.vn", justRegistered: true } }],
    initialSession: {
      user: { id: "u-1", email: "test@lichphongthuy.vn", fullName: "Test", isVerified: false },
      accessToken: "tok-1",
    },
  });
  assert.ok(verifyInboxHtml.includes("Kiểm tra hộp thư Email của bạn"));
  assert.ok(verifyInboxHtml.includes("Gửi lại email xác thực"));

  const verifyTokenLoadingHtml = renderTree(React.createElement(VerifyEmailView), {
    initialEntries: ["/xac-thuc-email?token=raw_email_token_64"],
  });
  assert.ok(verifyTokenLoadingHtml.includes("Đang kiểm tra liên kết xác thực"));

  const forgotHtml = renderTree(React.createElement(ForgotPasswordView), {
    initialEntries: ["/quen-mat-khau"],
  });
  assert.ok(forgotHtml.includes("Gửi liên kết đặt lại mật khẩu"));

  const resetMissingTokenHtml = renderTree(React.createElement(ResetPasswordView), {
    initialEntries: ["/dat-lai-mat-khau"],
  });
  assert.ok(resetMissingTokenHtml.includes("Thiếu mã xác thực đặt lại mật khẩu"));

  const resetWithTokenHtml = renderTree(React.createElement(ResetPasswordView), {
    initialEntries: ["/dat-lai-mat-khau?token=valid_reset_token"],
  });
  assert.ok(resetWithTokenHtml.includes("Thiết lập mật khẩu mới"));
  assert.ok(resetWithTokenHtml.includes("Lưu mật khẩu mới"));
});

test("3. Trang Hồ sơ (/ho-so) render đủ Banner Bản mệnh (Can Chi/Nạp Âm/Dụng Thần từ shared-engines) và cả 4 Tab", async () => {
  const { createAppStore } = storeMod;
  const { ProfileView } = profileViewMod;
  const { profileApi } = profileApiMod;
  const { familyMemberApi } = familyApiMod;

  const demoProfile = {
    id: "u-profile-01",
    email: "ankhang@lichphongthuy.vn",
    fullName: "Phạm An Khang",
    role: "user",
    isVerified: false,
    themeElement: "water",
    birthDate: "1996-05-15",
    birthHourKnown: true,
    birthHourKey: "ty_snake",
    gender: "male",
    isBirthProfileComplete: true,
    createdAt: "2026-12-01T00:00:00.000Z",
  };

  const mockFetch = async (input) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.includes("/profile/overview")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            profile: demoProfile,
            familyMemberCount: 1,
            notificationSettings: {
              dailyFortuneEnabled: true,
              lunarReminderEnabled: true,
              enabled: true,
              mode: "custom",
              days: [1, 15],
              isVerified: false,
              willReceiveEmails: false,
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (url.includes("/family-members/stats")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            stats: {
              total: 1,
              byRelation: [{ relation: "Vợ / Chồng", count: 1 }],
              byGender: [{ gender: "female", count: 1 }],
              withKnownBirthHour: 1,
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          items: [
            {
              id: "11111111-2222-3333-4444-555555555555",
              fullName: "Lê Thu Hà",
              relation: "Vợ / Chồng",
              birthDate: "1997-10-12",
              birthHourKnown: true,
              birthHourKey: "mao",
              gender: "female",
              note: "Hợp mệnh",
            },
          ],
        },
        meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  const store = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: mockFetch,
    preloadedState: {
      auth: {
        user: demoProfile,
        accessToken: "valid-token",
        refreshToken: "valid-refresh",
        sessionExpired: false,
      },
    },
  });

  // Nạp sẵn cache RTK Query trước khi SSR render
  await Promise.all([
    store.dispatch(profileApi.endpoints.getProfileOverview.initiate()).unwrap(),
    store.dispatch(familyMemberApi.endpoints.getFamilyMemberStats.initiate()).unwrap(),
    store
      .dispatch(
        familyMemberApi.endpoints.listFamilyMembers.initiate({
          page: 1,
          limit: 20,
          relation: undefined,
          sort: "createdAt_desc",
        })
      )
      .unwrap(),
  ]);

  // Tab 1: Hồ sơ Bản mệnh + Banner Deterministic (1996-05-15 -> Bính Tý • Giản Hạ Thủy)
  const tab1Html = renderTree(React.createElement(ProfileView), {
    store,
    initialEntries: ["/ho-so"],
  });
  assert.ok(tab1Html.includes("profile-banner"));
  assert.ok(tab1Html.includes("Phạm An Khang"));
  assert.ok(tab1Html.includes("Bính Tý"));
  assert.ok(tab1Html.includes("Giản Hạ Thủy"));
  assert.ok(tab1Html.includes("profile-completeness"));
  assert.ok(tab1Html.includes("profile-digest"), "Tài khoản chưa verify phải hiện thanh nhắc xác thực");
  assert.ok(tab1Html.includes("Lưu Hồ sơ Bản mệnh"));

  // Tab 2: Người thân
  const tab2Html = renderTree(React.createElement(ProfileView), {
    store,
    initialEntries: ["/ho-so?tab=nguoi-than"],
  });
  assert.ok(tab2Html.includes("Quản lý Hồ sơ Người thân (1/20)"));
  assert.ok(tab2Html.includes("Lê Thu Hà"));
  assert.ok(tab2Html.includes("Đinh Sửu"));

  // Tab 3: Ăn chay & Thông báo
  const tab3Html = renderTree(React.createElement(ProfileView), {
    store,
    initialEntries: ["/ho-so?tab=thong-bao"],
  });
  assert.ok(tab3Html.includes("Lịch Ăn chay"));
  assert.ok(tab3Html.includes("profile-custom-days__grid"));
  assert.ok(tab3Html.includes("Lưu cấu hình Thông báo"));

  // Tab 4: Tài khoản & Bảo mật
  const tab4Html = renderTree(React.createElement(ProfileView), {
    store,
    initialEntries: ["/ho-so?tab=tai-khoan"],
  });
  assert.ok(tab4Html.includes("Đăng xuất mọi thiết bị"));
  assert.ok(tab4Html.includes("ankhang@lichphongthuy.vn"));
});
