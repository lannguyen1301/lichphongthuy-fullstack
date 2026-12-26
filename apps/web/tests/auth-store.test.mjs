import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");

let vite;
let storeMod;
let authApiMod;
let profileApiMod;
let familyApiMod;
let authSliceMod;
let storageMod;
let httpClientMod;
let formErrorsMod;

before(async () => {
  vite = await createServer({
    root: webRoot,
    configFile: false,
    resolve: {
      alias: {
        "@": path.resolve(webRoot, "src"),
      },
    },
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
    logLevel: "error",
    optimizeDeps: { noDiscovery: true, include: [] },
  });

  storeMod = await vite.ssrLoadModule("/src/store/index.js");
  authApiMod = await vite.ssrLoadModule("/src/store/api/authApi.js");
  profileApiMod = await vite.ssrLoadModule("/src/store/api/profileApi.js");
  familyApiMod = await vite.ssrLoadModule("/src/store/api/familyMemberApi.js");
  authSliceMod = await vite.ssrLoadModule("/src/store/slices/authSlice.js");
  storageMod = await vite.ssrLoadModule("/src/store/storage.js");
  httpClientMod = await vite.ssrLoadModule("/src/services/httpClient.js");
  formErrorsMod = await vite.ssrLoadModule("/src/utils/formErrors.js");
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function readAuthHeader(input, init) {
  const headers =
    init?.headers ||
    (typeof Request !== "undefined" && input instanceof Request ? input.headers : null);
  if (!headers) return null;
  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    return headers.get("Authorization") || headers.get("authorization");
  }
  return headers.Authorization || headers.authorization || null;
}

function readUrl(input) {
  if (typeof input === "string") return input;
  if (input && typeof input.url === "string") return input.url;
  return String(input);
}

function createMockWebLocks() {
  let queue = Promise.resolve();
  return {
    request(_name, callback) {
      const run = queue.then(() => callback());
      queue = run.catch(() => {});
      return run;
    },
  };
}

const DEMO_USER = {
  id: "9d5c0d5f-7c83-4d28-b9bc-123456789abc",
  email: "minh@lichphongthuy.vn",
  fullName: "Nguyễn Nhật Minh",
  role: "user",
  isVerified: false,
  themeElement: "wood",
  birthDate: "1996-05-15",
  birthHourKnown: true,
  birthHourKey: "ty_snake",
  gender: "male",
  veganSchedule: { enabled: true, mode: "2", days: [] },
};

test("1. httpClient & applyServerErrors đọc đúng envelope lỗi { meta: { code, errors } } của apps/api", async () => {
  const { httpClient, HttpClientError } = httpClientMod;
  const { applyServerErrors } = formErrorsMod;

  const mockFetch = async () =>
    jsonResponse(400, {
      success: false,
      data: null,
      message: "Dữ liệu đầu vào không hợp lệ",
      meta: {
        code: "VALIDATION_ERROR",
        errors: [
          { field: "email", issue: "Định dạng email không hợp lệ" },
          { field: "birthHourKey", issue: "birthHourKey là bắt buộc khi birthHourKnown = true" },
          { field: "body", issue: "Cần gửi ít nhất 1 trường để cập nhật" },
        ],
      },
    });

  let caught = null;
  try {
    await httpClient.patch("http://localhost:4000/api/v1/profile", {}, { fetchImpl: mockFetch });
  } catch (err) {
    caught = err;
  }

  assert.ok(caught instanceof HttpClientError);
  assert.equal(caught.status, 400);
  assert.equal(caught.code, "VALIDATION_ERROR");
  assert.equal(caught.fieldErrors.email, "Định dạng email không hợp lệ");
  assert.equal(
    caught.fieldErrors.birthHourKey,
    "birthHourKey là bắt buộc khi birthHourKnown = true"
  );
  assert.deepEqual(caught.formErrors, ["Cần gửi ít nhất 1 trường để cập nhật"]);

  const fieldCalls = {};
  const mapped = applyServerErrors(
    caught,
    (name, errObj) => {
      fieldCalls[name] = errObj.message;
    },
    ["email", "fullName"]
  );

  assert.equal(mapped.hasFieldErrors, true);
  assert.equal(fieldCalls.email, "Định dạng email không hợp lệ");
  assert.ok(mapped.formMessage.includes("birthHourKey là bắt buộc"));
  assert.ok(mapped.formMessage.includes("Cần gửi ít nhất 1 trường"));

  const conflictCalls = {};
  const conflictRes = applyServerErrors(
    { status: 409, code: "EMAIL_ALREADY_EXISTS", message: "Email này đã được sử dụng" },
    (name, errObj) => {
      conflictCalls[name] = errObj.message;
    },
    ["fullName", "email", "password"]
  );
  assert.equal(conflictRes.hasFieldErrors, true);
  assert.equal(conflictRes.formMessage, null);
  assert.equal(conflictCalls.email, "Email này đã được sử dụng");
});

test("2. migrateLegacyAuthSession di cư khóa cũ lpt_auth_session_v2 sang persist:lpt_auth và loại bỏ veganSchedule", () => {
  const {
    CROSS_TAB_SYNC_KEY,
    LEGACY_AUTH_STORAGE_KEY,
    PERSIST_STORAGE_KEY,
    createMemoryRawStorage,
    migrateLegacyAuthSession,
  } = storageMod;

  const rawStorage = createMemoryRawStorage({
    [LEGACY_AUTH_STORAGE_KEY]: JSON.stringify({
      user: DEMO_USER,
      accessToken: "legacy-access-01",
      refreshToken: "legacy-refresh-01",
    }),
  });

  const migrated = migrateLegacyAuthSession(rawStorage);
  assert.ok(migrated);
  assert.equal(migrated.accessToken, "legacy-access-01");
  assert.equal(migrated.refreshToken, "legacy-refresh-01");
  assert.equal(migrated.user.email, DEMO_USER.email);
  assert.equal("veganSchedule" in migrated.user, false, "Phải loại bỏ veganSchedule khỏi auth.user");

  assert.equal(rawStorage.getItem(LEGACY_AUTH_STORAGE_KEY), null, "Phải xóa khóa cũ sau khi di cư");
  assert.ok(rawStorage.getItem(PERSIST_STORAGE_KEY), "Phải ghi khóa persist:lpt_auth");
  assert.ok(rawStorage.getItem(CROSS_TAB_SYNC_KEY), "Phải ghi bản đồng bộ đa tab");
});

test("3. Luồng 401 ACCESS_TOKEN_EXPIRED tự gọi /auth/refresh, giữ nguyên auth.user và retry thành công", async () => {
  const { createAppStore } = storeMod;
  const { profileApi } = profileApiMod;
  const { selectAccessToken, selectRefreshToken, selectUser, setCredentials } = authSliceMod;
  const { createMemoryRawStorage } = storageMod;

  let refreshCallCount = 0;
  let profileCallCount = 0;

  const mockFetch = async (input, init) => {
    const url = readUrl(input);
    const authHeader = readAuthHeader(input, init);

    if (url.endsWith("/auth/refresh")) {
      refreshCallCount += 1;
      return jsonResponse(200, {
        success: true,
        data: {
          tokens: {
            accessToken: "fresh-access-v2",
            refreshToken: "fresh-refresh-v2",
            expiresIn: 900,
          },
        },
        message: "Làm mới phiên đăng nhập thành công",
      });
    }

    if (url.endsWith("/profile")) {
      profileCallCount += 1;
      if (authHeader === "Bearer expired-access-v1") {
        return jsonResponse(401, {
          success: false,
          data: null,
          message: "Access Token đã hết hạn",
          meta: { code: "ACCESS_TOKEN_EXPIRED", errors: null },
        });
      }
      if (authHeader === "Bearer fresh-access-v2") {
        return jsonResponse(200, {
          success: true,
          data: {
            profile: {
              ...DEMO_USER,
              veganSchedule: undefined,
              isBirthProfileComplete: true,
            },
          },
          message: "OK",
        });
      }
    }

    return jsonResponse(404, { success: false, message: "Not found" });
  };

  const store = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: mockFetch,
    storageTarget: createMemoryRawStorage(),
    locksApi: null,
  });

  store.dispatch(
    setCredentials({
      user: DEMO_USER,
      tokens: {
        accessToken: "expired-access-v1",
        refreshToken: "valid-refresh-v1",
      },
    })
  );

  const profileRes = await store
    .dispatch(profileApi.endpoints.getProfile.initiate())
    .unwrap();

  assert.equal(refreshCallCount, 1, "Chỉ được gọi /auth/refresh đúng 1 lần");
  assert.equal(profileCallCount, 2, "Gọi /profile lần 1 bị 401 và retry lần 2 thành công");
  assert.equal(profileRes.fullName, "Nguyễn Nhật Minh");
  assert.equal(selectAccessToken(store.getState()), "fresh-access-v2");
  assert.equal(selectRefreshToken(store.getState()), "fresh-refresh-v2");
  assert.equal(
    selectUser(store.getState())?.id,
    DEMO_USER.id,
    "Phải giữ nguyên auth.user khi /auth/refresh chỉ trả tokens"
  );
});

test("4. Single-flight: 5 request song song cùng gặp 401 chỉ kích hoạt đúng 1 lần gọi /auth/refresh", async () => {
  const { createAppStore } = storeMod;
  const { authApi } = authApiMod;
  const { profileApi } = profileApiMod;
  const { familyMemberApi } = familyApiMod;
  const { selectUser, setCredentials } = authSliceMod;
  const { createMemoryRawStorage } = storageMod;

  let refreshCallCount = 0;

  const mockFetch = async (input, init) => {
    const url = readUrl(input);
    const authHeader = readAuthHeader(input, init);

    if (url.endsWith("/auth/refresh")) {
      refreshCallCount += 1;
      await new Promise((r) => setTimeout(r, 15));
      return jsonResponse(200, {
        success: true,
        data: {
          tokens: {
            accessToken: "singleflight-access-v2",
            refreshToken: "singleflight-refresh-v2",
            expiresIn: 900,
          },
        },
      });
    }

    if (authHeader !== "Bearer singleflight-access-v2") {
      return jsonResponse(401, {
        success: false,
        data: null,
        message: "Hết hạn",
        meta: { code: "ACCESS_TOKEN_EXPIRED" },
      });
    }

    if (url.includes("/profile/overview")) {
      return jsonResponse(200, {
        success: true,
        data: {
          profile: { ...DEMO_USER, isBirthProfileComplete: true },
          familyMemberCount: 2,
          notificationSettings: {
            dailyFortuneEnabled: true,
            lunarReminderEnabled: true,
            enabled: false,
            mode: null,
            days: [],
          },
        },
      });
    }
    if (url.includes("/profile/notification-settings")) {
      return jsonResponse(200, {
        success: true,
        data: {
          notificationSettings: {
            dailyFortuneEnabled: true,
            lunarReminderEnabled: true,
            enabled: false,
            mode: null,
            days: [],
          },
        },
      });
    }
    if (url.includes("/family-members/stats")) {
      return jsonResponse(200, {
        success: true,
        data: { stats: { total: 2, byRelation: [], byGender: [], withKnownBirthHour: 1 } },
      });
    }
    if (url.includes("/family-members")) {
      return jsonResponse(200, {
        success: true,
        data: { items: [] },
        meta: { page: 1, limit: 20, total: 0, totalPages: 1 },
      });
    }
    if (url.includes("/auth/me")) {
      return jsonResponse(200, {
        success: true,
        data: { user: { ...DEMO_USER, isVerified: true } },
      });
    }

    return jsonResponse(200, { success: true, data: {} });
  };

  const store = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: mockFetch,
    storageTarget: createMemoryRawStorage(),
    locksApi: null,
  });

  store.dispatch(
    setCredentials({
      user: DEMO_USER,
      accessToken: "old-access-v1",
      refreshToken: "old-refresh-v1",
    })
  );

  const results = await Promise.all([
    store.dispatch(profileApi.endpoints.getProfileOverview.initiate()).unwrap(),
    store.dispatch(profileApi.endpoints.getNotificationSettings.initiate()).unwrap(),
    store.dispatch(familyMemberApi.endpoints.listFamilyMembers.initiate({})).unwrap(),
    store.dispatch(familyMemberApi.endpoints.getFamilyMemberStats.initiate()).unwrap(),
    store.dispatch(authApi.endpoints.getMe.initiate()).unwrap(),
  ]);

  assert.equal(refreshCallCount, 1, "5 request 401 đồng thời chỉ được gọi /auth/refresh đúng 1 lần");
  assert.equal(results.length, 5);
  assert.equal(selectUser(store.getState())?.isVerified, true);
});

test("5. Đa tab (Web Locks): 2 tab cùng hết hạn không bao giờ gửi trùng refreshToken cũ gây REFRESH_TOKEN_REUSED", async () => {
  const { createAppStore } = storeMod;
  const { profileApi } = profileApiMod;
  const { selectAccessToken, selectRefreshToken, setCredentials } = authSliceMod;
  const { createMemoryRawStorage } = storageMod;

  const sharedStorage = createMemoryRawStorage();
  const sharedLocks = createMockWebLocks();
  let usedRefreshTokenOnce = false;
  let refreshCalls = 0;

  const strictRotationBackendFetch = async (input, init) => {
    const url = readUrl(input);
    const authHeader = readAuthHeader(input, init);

    if (url.endsWith("/auth/refresh")) {
      refreshCalls += 1;
      const bodyStr =
        typeof init?.body === "string"
          ? init.body
          : typeof Request !== "undefined" && input instanceof Request
            ? await input.clone().text()
            : "{}";
      const parsedBody = JSON.parse(bodyStr || "{}");

      if (parsedBody.refreshToken === "shared-refresh-v1") {
        if (usedRefreshTokenOnce) {
          return jsonResponse(401, {
            success: false,
            message: "Phát hiện tái sử dụng Refresh Token bất thường",
            meta: { code: "REFRESH_TOKEN_REUSED" },
          });
        }
        usedRefreshTokenOnce = true;
        await new Promise((r) => setTimeout(r, 15));
        return jsonResponse(200, {
          success: true,
          data: {
            tokens: {
              accessToken: "rotated-access-v2",
              refreshToken: "rotated-refresh-v2",
              expiresIn: 900,
            },
          },
        });
      }
    }

    if (authHeader === "Bearer rotated-access-v2") {
      return jsonResponse(200, {
        success: true,
        data: { profile: { ...DEMO_USER, isBirthProfileComplete: true } },
      });
    }

    return jsonResponse(401, {
      success: false,
      message: "Access Token hết hạn",
      meta: { code: "ACCESS_TOKEN_EXPIRED" },
    });
  };

  const tabAStore = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: strictRotationBackendFetch,
    storageTarget: sharedStorage,
    locksApi: sharedLocks,
  });

  const tabBStore = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: strictRotationBackendFetch,
    storageTarget: sharedStorage,
    locksApi: sharedLocks,
  });

  const initialSession = {
    user: DEMO_USER,
    accessToken: "shared-access-v1",
    refreshToken: "shared-refresh-v1",
  };
  tabAStore.dispatch(setCredentials(initialSession));
  tabBStore.dispatch(setCredentials(initialSession));

  const [resA, resB] = await Promise.all([
    tabAStore.dispatch(profileApi.endpoints.getProfile.initiate()).unwrap(),
    tabBStore.dispatch(profileApi.endpoints.getProfile.initiate()).unwrap(),
  ]);

  assert.equal(refreshCalls, 1, "Tab B phải nhận biết token mới từ Tab A trong Web Lock và bỏ qua gọi API");
  assert.equal(resA.id, DEMO_USER.id);
  assert.equal(resB.id, DEMO_USER.id);
  assert.equal(selectAccessToken(tabAStore.getState()), "rotated-access-v2");
  assert.equal(selectAccessToken(tabBStore.getState()), "rotated-access-v2");
  assert.equal(selectRefreshToken(tabBStore.getState()), "rotated-refresh-v2");
});

test("6. Phân biệt chuẩn: INVALID_CREDENTIALS không refresh; Refresh 401 xóa phiên; Refresh lỗi mạng giữ phiên", async () => {
  const { createAppStore } = storeMod;
  const { authApi } = authApiMod;
  const { profileApi } = profileApiMod;
  const {
    clearSession,
    selectIsAuthenticated,
    selectSessionExpired,
    selectUser,
    setCredentials,
  } = authSliceMod;
  const { createMemoryRawStorage } = storageMod;

  let refreshCount = 0;

  // 6a. Login sai mật khẩu (401 INVALID_CREDENTIALS) -> KHÔNG bao giờ gọi /auth/refresh
  const loginFailStore = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    storageTarget: createMemoryRawStorage(),
    locksApi: null,
    fetchFn: async (input) => {
      const url = readUrl(input);
      if (url.endsWith("/auth/refresh")) {
        refreshCount += 1;
      }
      return jsonResponse(401, {
        success: false,
        message: "Email hoặc mật khẩu không chính xác",
        meta: { code: "INVALID_CREDENTIALS" },
      });
    },
  });

  loginFailStore.dispatch(
    setCredentials({ user: DEMO_USER, accessToken: "tok-1", refreshToken: "ref-1" })
  );

  let loginErr = null;
  try {
    await loginFailStore
      .dispatch(authApi.endpoints.login.initiate({ email: "a@b.com", password: "wrong" }))
      .unwrap();
  } catch (err) {
    loginErr = err;
  }
  assert.equal(refreshCount, 0);
  assert.equal(loginErr.code, "INVALID_CREDENTIALS");

  // 6b. Refresh gặp lỗi 503 tạm thời -> GIỮ NGUYÊN phiên để người dùng thử lại
  const transientStore = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    storageTarget: createMemoryRawStorage(),
    locksApi: null,
    fetchFn: async (input) => {
      const url = readUrl(input);
      if (url.endsWith("/auth/refresh")) {
        return jsonResponse(503, {
          success: false,
          message: "Bảo trì tạm thời",
          meta: { code: "SERVICE_UNAVAILABLE" },
        });
      }
      return jsonResponse(401, {
        success: false,
        message: "Hết hạn",
        meta: { code: "ACCESS_TOKEN_EXPIRED" },
      });
    },
  });

  transientStore.dispatch(
    setCredentials({ user: DEMO_USER, accessToken: "tok-1", refreshToken: "ref-1" })
  );

  await assert.rejects(() =>
    transientStore.dispatch(profileApi.endpoints.getProfile.initiate()).unwrap()
  );
  assert.equal(selectIsAuthenticated(transientStore.getState()), true);

  // 6c. Refresh gặp 401 REFRESH_TOKEN_EXPIRED -> XÓA PHIÊN & bật cờ sessionExpired = true
  const expiredStore = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    storageTarget: createMemoryRawStorage(),
    locksApi: null,
    fetchFn: async (input) => {
      const url = readUrl(input);
      if (url.endsWith("/auth/refresh")) {
        return jsonResponse(401, {
          success: false,
          message: "Refresh Token đã hết hạn",
          meta: { code: "REFRESH_TOKEN_EXPIRED" },
        });
      }
      return jsonResponse(401, {
        success: false,
        message: "Hết hạn",
        meta: { code: "ACCESS_TOKEN_EXPIRED" },
      });
    },
  });

  expiredStore.dispatch(
    setCredentials({ user: DEMO_USER, accessToken: "tok-1", refreshToken: "ref-expired" })
  );

  await assert.rejects(() =>
    expiredStore.dispatch(profileApi.endpoints.getProfile.initiate()).unwrap()
  );
  assert.equal(selectIsAuthenticated(expiredStore.getState()), false);
  assert.equal(selectSessionExpired(expiredStore.getState()), true);

  // 6d. updateProfile merge ngược vào auth.user để Header cập nhật tức thì
  const mergeStore = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    storageTarget: createMemoryRawStorage(),
    locksApi: null,
    fetchFn: async () =>
      jsonResponse(200, {
        success: true,
        data: {
          profile: {
            ...DEMO_USER,
            fullName: "Nguyễn Nhật Minh (Mới)",
            themeElement: "fire",
          },
        },
        message: "Cập nhật thành công",
      }),
  });

  mergeStore.dispatch(
    setCredentials({ user: DEMO_USER, accessToken: "tok-ok", refreshToken: "ref-ok" })
  );

  await mergeStore
    .dispatch(
      profileApi.endpoints.updateProfile.initiate({
        fullName: "Nguyễn Nhật Minh (Mới)",
        themeElement: "fire",
      })
    )
    .unwrap();

  assert.equal(selectUser(mergeStore.getState())?.fullName, "Nguyễn Nhật Minh (Mới)");
  assert.equal(selectUser(mergeStore.getState())?.themeElement, "fire");

  mergeStore.dispatch(clearSession({ expired: false }));
  assert.equal(selectIsAuthenticated(mergeStore.getState()), false);
});
