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
const sharedEnginesBrowserUrl = pathToFileURL(
  path.resolve(webRoot, "..", "..", "packages", "shared-engines", "browser.mjs")
).href;
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-51";

let vite;
let engines;
let routerMod;
let reduxMod;
let storeMod;
let authSliceMod;
let storageMod;
let themeHookMod;
let authHookMod;
let envMod;
let imageFileMod;
let errorMessagesMod;
let baseApiMod;
let profileApiMod;
let uploadApiMod;
let readingApiMod;
let kymonApiMod;
let phitinhApiMod;
let lookupPayloadsMod;
let userAvatarMod;
let avatarUploaderMod;
let headerMod;
let profileBannerMod;
let accountPanelMod;
let floorplanMod;
let kymonCompassTabMod;
let kymonViewMod;
let phitinhHousePanelMod;
let phitinhViewMod;

before(async () => {
  engines = await import(sharedEnginesBrowserUrl);
  await engines.ensureEnginesReadyAsync();
  globalThis.__LPT_TEST_ENGINES_51__ = engines;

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
        name: "test-native-shared-engines-51",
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
              "const m = globalThis.__LPT_TEST_ENGINES_51__;",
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
  authSliceMod = await vite.ssrLoadModule("/src/store/slices/authSlice.js");
  storageMod = await vite.ssrLoadModule("/src/store/storage.js");
  themeHookMod = await vite.ssrLoadModule("/src/hooks/useTheme.js");
  authHookMod = await vite.ssrLoadModule("/src/hooks/useAuth.jsx");
  envMod = await vite.ssrLoadModule("/src/config/env.js");
  imageFileMod = await vite.ssrLoadModule("/src/utils/imageFile.js");
  errorMessagesMod = await vite.ssrLoadModule("/src/utils/errorMessages.js");
  baseApiMod = await vite.ssrLoadModule("/src/store/api/baseApi.js");
  profileApiMod = await vite.ssrLoadModule("/src/store/api/profileApi.js");
  uploadApiMod = await vite.ssrLoadModule("/src/store/api/uploadApi.js");
  readingApiMod = await vite.ssrLoadModule("/src/store/api/readingApi.js");
  kymonApiMod = await vite.ssrLoadModule("/src/store/api/kymonApi.js");
  phitinhApiMod = await vite.ssrLoadModule("/src/store/api/phitinhApi.js");
  lookupPayloadsMod = await vite.ssrLoadModule("/src/store/api/lookupPayloads.js");
  userAvatarMod = await vite.ssrLoadModule("/src/components/common/UserAvatar.jsx");
  avatarUploaderMod = await vite.ssrLoadModule(
    "/src/features/profile/components/AvatarUploader.jsx"
  );
  headerMod = await vite.ssrLoadModule("/src/components/bento/Header.jsx");
  profileBannerMod = await vite.ssrLoadModule(
    "/src/features/profile/components/ProfileBanner.jsx"
  );
  accountPanelMod = await vite.ssrLoadModule("/src/features/profile/components/AccountPanel.jsx");
  floorplanMod = await vite.ssrLoadModule("/src/features/floorplan/index.js");
  kymonCompassTabMod = await vite.ssrLoadModule(
    "/src/features/kymon/components/KyMonCompassFloorTab.jsx"
  );
  kymonViewMod = await vite.ssrLoadModule("/src/features/kymon/views/KyMonView.jsx");
  phitinhHousePanelMod = await vite.ssrLoadModule(
    "/src/features/phitinh/components/PhiTinhHousePanel.jsx"
  );
  phitinhViewMod = await vite.ssrLoadModule("/src/features/phitinh/views/PhiTinhView.jsx");
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

const BASE_URL = "http://localhost:4000/api/v1";
const USER_ID = "9d5c0d5f-7c83-4d28-b9bc-123456789abc";
const AVATAR_UUID = "550e8400-e29b-41d4-a716-446655440000";
const FLOORPLAN_UUID = "7c9e6679-7425-40de-944b-e07fc1f90ae7";

const DEMO_USER = {
  id: USER_ID,
  email: "ngoc@lichphongthuy.vn",
  fullName: "Trần Bảo Ngọc",
  role: "user",
  isVerified: true,
  avatarUrl: null,
  themeElement: "fire",
  birthDate: "1996-05-15",
  birthHourKnown: true,
  birthHourKey: "ty_snake",
  gender: "female",
  isBirthProfileComplete: true,
  createdAt: "2026-12-01T00:00:00.000Z",
};

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function createSilentStore(fetchFn, user = null) {
  const defaultFetch =
    fetchFn ||
    (async () => jsonResponse(200, { success: true, data: { items: [], count: 0, limit: 5 } }));

  return storeMod.createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: BASE_URL,
    fetchFn: defaultFetch,
    storageTarget: storageMod.createMemoryRawStorage(),
    locksApi: null,
    preloadedState: user
      ? {
          auth: {
            user,
            accessToken: "tok-upload-test",
            refreshToken: "ref-upload-test",
            sessionExpired: false,
          },
        }
      : undefined,
  });
}

function renderTree(
  element,
  { initialEntries = ["/"], store = null, initialSession = null } = {}
) {
  const { MemoryRouter } = routerMod;
  const { Provider } = reduxMod;
  const { ThemeProvider } = themeHookMod;
  const { AuthProvider } = authHookMod;

  const activeStore = store || createSilentStore(null, initialSession?.user || null);

  const inner = React.createElement(
    ThemeProvider,
    null,
    React.createElement(
      AuthProvider,
      { initialSession, bootstrapMe: false },
      React.createElement(MemoryRouter, { initialEntries }, element)
    )
  );

  return renderToStaticMarkup(React.createElement(Provider, { store: activeStore }, inner));
}

function findImgElement(node) {
  if (!node || typeof node !== "object") return null;
  if (node.type === "img") return node;
  const children = node.props?.children;
  if (!children) return null;
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = findImgElement(child);
      if (found) return found;
    }
    return null;
  }
  return findImgElement(children);
}

test("U5.1-1. Kiến trúc file Mục 5.1, UPLOAD_LIMITS, resolveMediaUrl, validateImageFile & mã lỗi tiếng Việt", () => {
  const requiredFiles = [
    "src/components/common/UserAvatar.jsx",
    "src/features/profile/components/AvatarUploader.jsx",
    "src/store/api/uploadApi.js",
    "src/utils/imageFile.js",
    "src/features/floorplan/index.js",
    "src/features/floorplan/components/FloorBlueprintSvg.jsx",
    "src/features/floorplan/components/FloorplanCanvas.jsx",
    "src/features/floorplan/components/FloorplanControls.jsx",
    "src/features/floorplan/hooks/useFloorplanManager.js",
  ];
  for (const rel of requiredFiles) {
    assert.equal(fs.existsSync(path.join(webRoot, rel)), true, `Thiếu file Mục 5.1: ${rel}`);
  }

  const { UPLOAD_LIMITS, resolveMediaUrl } = envMod;
  const { validateImageFile } = imageFileMod;
  const { ERROR_CODE_MESSAGES, resolveErrorMessage } = errorMessagesMod;

  assert.equal(UPLOAD_LIMITS.avatarMaxBytes, 2 * 1024 * 1024);
  assert.equal(UPLOAD_LIMITS.floorplanMaxBytes, 5 * 1024 * 1024);
  assert.equal(UPLOAD_LIMITS.floorplanMaxFiles, 5);
  assert.deepEqual(UPLOAD_LIMITS.allowedMimeTypes, ["image/jpeg", "image/png", "image/webp"]);

  // resolveMediaUrl chỉ cho phép /uploads/... không chứa "..", blob: và http(s)://
  assert.equal(
    resolveMediaUrl(`/uploads/avatars/${AVATAR_UUID}.png`),
    `/uploads/avatars/${AVATAR_UUID}.png`
  );
  assert.equal(
    resolveMediaUrl("blob:http://localhost:5173/preview-1"),
    "blob:http://localhost:5173/preview-1"
  );
  assert.equal(
    resolveMediaUrl("https://cdn.lichphongthuy.vn/uploads/avatars/a.webp"),
    "https://cdn.lichphongthuy.vn/uploads/avatars/a.webp"
  );
  assert.equal(resolveMediaUrl("/uploads/avatars/../../.env"), "");
  assert.equal(resolveMediaUrl("javascript:alert(1)"), "");
  assert.equal(resolveMediaUrl("data:image/svg+xml,<svg onload=alert(1)>"), "");
  assert.equal(resolveMediaUrl(""), "");
  assert.equal(resolveMediaUrl(null), "");

  // validateImageFile chặn rỗng, SVG/GIF/HTML và quá dung lượng
  const validPng = new File([new Uint8Array(128)], "avatar.png", { type: "image/png" });
  assert.equal(validateImageFile(validPng, UPLOAD_LIMITS.avatarMaxBytes), "");

  assert.match(validateImageFile(null, UPLOAD_LIMITS.avatarMaxBytes), /chọn một tệp ảnh/i);
  const emptyFile = new File([], "empty.png", { type: "image/png" });
  assert.match(validateImageFile(emptyFile, UPLOAD_LIMITS.avatarMaxBytes), /0 byte/i);

  const svgFile = new File(["<svg/>"], "icon.svg", { type: "image/svg+xml" });
  assert.match(validateImageFile(svgFile, UPLOAD_LIMITS.avatarMaxBytes), /JPEG, PNG hoặc WebP/);

  const tooBigAvatar = new File(
    [new Uint8Array(UPLOAD_LIMITS.avatarMaxBytes + 1024)],
    "huge.jpg",
    { type: "image/jpeg" }
  );
  assert.match(validateImageFile(tooBigAvatar, UPLOAD_LIMITS.avatarMaxBytes), /vượt quá 2MB/);
  assert.equal(validateImageFile(tooBigAvatar, UPLOAD_LIMITS.floorplanMaxBytes), "");

  // Đủ mã lỗi upload chuẩn Backend -> tiếng Việt rõ ràng
  for (const code of [
    "FILE_TOO_LARGE",
    "UNSUPPORTED_MEDIA_TYPE",
    "BLOCKED_FILE_EXTENSION",
    "ACTIVE_CONTENT_DETECTED",
    "IMAGE_TOO_SMALL",
    "IMAGE_DIMENSIONS_TOO_LARGE",
    "IMAGE_CORRUPT",
    "EMPTY_FILE",
    "FILE_REQUIRED",
    "FLOORPLAN_LIMIT_REACHED",
    "FLOORPLAN_NOT_FOUND",
    "FLOORPLAN_URL_INVALID",
  ]) {
    assert.ok(ERROR_CODE_MESSAGES[code], `Thiếu ánh xạ lỗi upload: ${code}`);
    assert.equal(resolveErrorMessage({ code }), ERROR_CODE_MESSAGES[code]);
  }
});

test("U5.1-2. RTK Query Avatar & Floorplans: gửi FormData không ép application/json, đồng bộ authSlice & invalidate Floorplans", async () => {
  const { API_TAG_TYPES, baseApi } = baseApiMod;
  const { profileApi } = profileApiMod;
  const { uploadApi } = uploadApiMod;
  const { extractFloorplanFields, buildSavedReadingInputPayload } = lookupPayloadsMod;

  assert.ok(API_TAG_TYPES.includes("Floorplans"));
  for (const ep of [
    "uploadAvatar",
    "deleteAvatar",
    "getFloorplans",
    "uploadFloorplan",
    "deleteFloorplan",
  ]) {
    assert.ok(baseApi.endpoints[ep], `Thiếu endpoint RTK Query: ${ep}`);
  }

  const floorplansDb = [];
  const seenRequests = [];

  const mockFetch = async (input, init) => {
    const isReq = typeof Request !== "undefined" && input instanceof Request;
    const url = isReq ? input.url : String(input);
    const method = isReq ? input.method : init?.method || "GET";
    const headers = isReq ? input.headers : new Headers(init?.headers || {});
    const contentType = headers.get("content-type") || "";
    const authHeader = headers.get("authorization") || "";

    seenRequests.push({ url, method, contentType, authHeader });

    if (url.endsWith("/profile/avatar") && method === "POST") {
      assert.equal(authHeader, "Bearer tok-upload-test");
      assert.equal(
        contentType.includes("application/json"),
        false,
        "Upload multipart không được ép cứng Content-Type: application/json"
      );
      const nextAvatarUrl = `/uploads/avatars/${AVATAR_UUID}.png`;
      return jsonResponse(200, {
        success: true,
        message: "Cập nhật ảnh đại diện thành công",
        data: { profile: { ...DEMO_USER, avatarUrl: nextAvatarUrl } },
      });
    }

    if (url.endsWith("/profile/avatar") && method === "DELETE") {
      return jsonResponse(200, {
        success: true,
        message: "Đã gỡ ảnh đại diện",
        data: { profile: { ...DEMO_USER, avatarUrl: null } },
      });
    }

    if (url.endsWith("/uploads/floorplans") && method === "GET") {
      return jsonResponse(200, {
        success: true,
        data: {
          items: [...floorplansDb],
          count: floorplansDb.length,
          limit: 5,
          maxBytes: 5 * 1024 * 1024,
        },
      });
    }

    if (url.endsWith("/uploads/floorplans") && method === "POST") {
      assert.equal(contentType.includes("application/json"), false);
      const item = {
        fileName: `${FLOORPLAN_UUID}.webp`,
        url: `/uploads/floorplans/${USER_ID}/${FLOORPLAN_UUID}.webp`,
        mimeType: "image/webp",
        size: 184320,
      };
      floorplansDb.push(item);
      return jsonResponse(201, {
        success: true,
        message: "Tải ảnh mặt bằng thành công",
        data: { floorplan: item, count: floorplansDb.length, limit: 5 },
      });
    }

    const delMatch = url.match(/\/uploads\/floorplans\/([^/]+)$/);
    if (delMatch && method === "DELETE") {
      const targetName = decodeURIComponent(delMatch[1]);
      const idx = floorplansDb.findIndex((it) => it.fileName === targetName);
      if (idx >= 0) floorplansDb.splice(idx, 1);
      return jsonResponse(200, {
        success: true,
        message: "Đã xóa ảnh mặt bằng",
        data: { fileName: targetName },
      });
    }

    return jsonResponse(404, { success: false, meta: { code: "NOT_FOUND" } });
  };

  const store = createSilentStore(mockFetch, DEMO_USER);

  // 1. Upload & Delete Avatar tự động merge vào authSlice.user
  const avatarFile = new File([new Uint8Array(64)], "me.png", { type: "image/png" });
  const uploadedAvatar = await store
    .dispatch(profileApi.endpoints.uploadAvatar.initiate(avatarFile))
    .unwrap();
  assert.equal(uploadedAvatar.profile.avatarUrl, `/uploads/avatars/${AVATAR_UUID}.png`);
  assert.equal(store.getState().auth.user.avatarUrl, `/uploads/avatars/${AVATAR_UUID}.png`);

  await store.dispatch(profileApi.endpoints.deleteAvatar.initiate()).unwrap();
  assert.equal(store.getState().auth.user.avatarUrl, null);

  // 2. Floorplans list -> upload -> auto refetch -> delete -> auto refetch
  const listSub = store.dispatch(uploadApi.endpoints.getFloorplans.initiate());
  assert.equal((await listSub).data.count, 0);

  const planFile = new File([new Uint8Array(256)], "nha.webp", { type: "image/webp" });
  const upRes = await store
    .dispatch(uploadApi.endpoints.uploadFloorplan.initiate(planFile))
    .unwrap();
  assert.equal(upRes.floorplan.fileName, `${FLOORPLAN_UUID}.webp`);

  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(
    uploadApi.endpoints.getFloorplans.select()(store.getState()).data.items.length,
    1
  );

  await store
    .dispatch(uploadApi.endpoints.deleteFloorplan.initiate(`${FLOORPLAN_UUID}.webp`))
    .unwrap();
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(
    uploadApi.endpoints.getFloorplans.select()(store.getState()).data.items.length,
    0
  );

  // 3. lookupPayloads.extractFloorplanFields & buildSavedReadingInputPayload
  const validFpUrl = `/uploads/floorplans/${USER_ID}/${FLOORPLAN_UUID}.webp`;
  assert.deepEqual(
    extractFloorplanFields({ floorplanUrl: validFpUrl, floorplanRotation: 135.04 }),
    { floorplanUrl: validFpUrl, floorplanRotation: 135 }
  );
  assert.deepEqual(
    extractFloorplanFields({ floorplanUrl: "https://evil.example/a.png", floorplanRotation: 90 }),
    {}
  );

  const kmPayload = buildSavedReadingInputPayload("kymon", {
    date: "2026-12-28",
    hour: 9,
    floorplanUrl: validFpUrl,
    floorplanRotation: 270,
  });
  assert.equal(kmPayload.floorplanUrl, validFpUrl);
  assert.equal(kmPayload.floorplanRotation, 270);

  const ptHousePayload = buildSavedReadingInputPayload("phitinh", {
    mode: "house",
    degree: 180,
    period: 9,
    floorplanUrl: validFpUrl,
    floorplanRotation: 90,
  });
  assert.equal(ptHousePayload.floorplanUrl, validFpUrl);
  assert.equal(ptHousePayload.floorplanRotation, 90);

  const ptTimePayload = buildSavedReadingInputPayload("phitinh", {
    mode: "time",
    date: "2026-12-28",
    hour: 9,
    floorplanUrl: validFpUrl,
  });
  assert.equal("floorplanUrl" in ptTimePayload, false);

  const simPayload = buildSavedReadingInputPayload("sim", {
    phone: "0914681913",
    floorplanUrl: validFpUrl,
  });
  assert.equal("floorplanUrl" in simPayload, false);

  listSub.unsubscribe();
});

test("U5.1-3. Giao diện Avatar: UserAvatar (initials vs image vs chặn URL độc hại), Header, ProfileBanner & AvatarUploader", () => {
  const { UserAvatar } = userAvatarMod;
  const { AvatarUploader } = avatarUploaderMod;
  const { Header } = headerMod;
  const { ProfileBanner } = profileBannerMod;
  const { AccountPanel } = accountPanelMod;

  const avatarUrl = `/uploads/avatars/${AVATAR_UUID}.webp`;
  const userWithAvatar = { ...DEMO_USER, avatarUrl };

  // 1. UserAvatar không có ảnh -> hiển thị chữ viết tắt
  const initialsHtml = renderToStaticMarkup(
    React.createElement(UserAvatar, { user: DEMO_USER, className: "header__profile-avatar" })
  );
  assert.ok(initialsHtml.includes('data-avatar-state="initials"'));
  assert.ok(initialsHtml.includes('class="user-avatar__initials"'));
  assert.equal(initialsHtml.includes("<img"), false);

  // 2. UserAvatar có ảnh hợp lệ -> render <img> có class user-avatar__img
  const imgHtml = renderToStaticMarkup(
    React.createElement(UserAvatar, { user: userWithAvatar, className: "header__profile-avatar" })
  );
  assert.ok(imgHtml.includes('data-avatar-state="image"'));
  assert.ok(imgHtml.includes("user-avatar--has-image"));
  assert.ok(imgHtml.includes(`src="${avatarUrl}"`));

  // 3. UserAvatar nhận URL nguy hiểm -> tự động chặn và rơi về initials
  const unsafeHtml = renderToStaticMarkup(
    React.createElement(UserAvatar, {
      user: { ...DEMO_USER, avatarUrl: "javascript:alert(1)" },
    })
  );
  assert.ok(unsafeHtml.includes('data-avatar-state="initials"'));
  assert.equal(unsafeHtml.includes("<img"), false);

  // 4. Header & ProfileBanner đồng bộ ảnh đại diện
  const headerHtml = renderTree(React.createElement(Header), {
    initialSession: { user: userWithAvatar, accessToken: "tok" },
  });
  assert.ok(headerHtml.includes("header__profile-avatar"));
  assert.ok(headerHtml.includes(avatarUrl));

  const bannerHtml = renderTree(
    React.createElement(ProfileBanner, { profile: userWithAvatar, familyMemberCount: 2 })
  );
  assert.ok(bannerHtml.includes("profile-banner__avatar"));
  assert.ok(bannerHtml.includes(avatarUrl));

  // 5. AvatarUploader & AccountPanel đổi nhãn nút theo trạng thái ảnh
  const uploaderEmptyHtml = renderTree(React.createElement(AvatarUploader, { profile: DEMO_USER }));
  assert.ok(uploaderEmptyHtml.includes("Tải ảnh đại diện"));
  assert.equal(uploaderEmptyHtml.includes("Gỡ ảnh"), false);

  const accountWithAvatarHtml = renderTree(
    React.createElement(AccountPanel, { profile: userWithAvatar }),
    { initialSession: { user: userWithAvatar, accessToken: "tok" } }
  );
  assert.ok(accountWithAvatarHtml.includes("Đổi ảnh đại diện"));
  assert.ok(accountWithAvatarHtml.includes("Gỡ ảnh"));
  assert.ok(accountWithAvatarHtml.includes("32×32 đến 4096×4096 px"));
});

test("U5.1-4. Floorplan tích hợp vào KyMonCompassFloorTab & PhiTinhHousePanel: mẫu SVG, ảnh thật, xoay 0°–360°, xóa ảnh, fallback onError & hydrate bản lưu", async () => {
  const {
    FLOOR_TEMPLATES,
    FloorBlueprintSvg,
    FloorplanCanvas,
    FloorplanControls,
    clampRotation,
  } = floorplanMod;
  const { KyMonCompassFloorTab } = kymonCompassTabMod;
  const { KyMonView } = kymonViewMod;
  const { PhiTinhHousePanel } = phitinhHousePanelMod;
  const { PhiTinhView } = phitinhViewMod;
  const { readingApi } = readingApiMod;
  const { kymonApi } = kymonApiMod;
  const { phitinhApi } = phitinhApiMod;

  // 1. clampRotation & 3 mẫu FloorBlueprintSvg
  assert.equal(clampRotation(-20), 0);
  assert.equal(clampRotation(450), 360);
  assert.equal(clampRotation("bad"), 0);
  assert.equal(clampRotation(135.06), 135.1);
  assert.equal(FLOOR_TEMPLATES.length, 3);

  for (const tpl of FLOOR_TEMPLATES) {
    const svgMarkup = renderToStaticMarkup(
      React.createElement(FloorBlueprintSvg, { template: tpl.key })
    );
    assert.ok(svgMarkup.startsWith("<svg"), `Mẫu ${tpl.key} phải render SVG`);
    assert.ok(svgMarkup.includes("km-floor-svg"));
  }

  // 2. Cơ chế xoay 0°–360°, xóa ảnh & fallback onError trên FloorplanCanvas + FloorplanControls
  const remoteUrl = `/uploads/floorplans/${USER_ID}/${FLOORPLAN_UUID}.jpg`;
  const remoteItem = {
    fileName: `${FLOORPLAN_UUID}.jpg`,
    url: remoteUrl,
    mimeType: "image/jpeg",
    size: 524288,
  };

  let errorTriggered = false;
  let removedItem = null;

  const activeRemoteFp = {
    isAuthenticated: true,
    items: [remoteItem],
    count: 1,
    limit: 5,
    isFull: false,
    isUploading: false,
    isDeleting: false,
    isBusy: false,
    template: "apartment",
    selection: { kind: "remote", url: remoteUrl },
    rotation: 270,
    activeSrc: remoteUrl,
    activeKind: "remote",
    brokenUrls: new Set(),
    notice: { type: "info", message: "" },
    handleImageError: () => {
      errorTriggered = true;
    },
    removeRemote: (it) => {
      removedItem = it;
    },
  };

  // Kiểm tra trực tiếp cây React element của FloorplanCanvas gắn đúng onError & góc xoay
  const canvasVnode = FloorplanCanvas({ floorplan: activeRemoteFp, bgClassName: "pt-floor-bg" });
  assert.equal(canvasVnode.props["data-floorplan-kind"], "remote");
  assert.equal(canvasVnode.props["data-floorplan-rotation"], 270);
  assert.equal(canvasVnode.props.style?.transform, "rotate(270deg)");
  const imgVnode = findImgElement(canvasVnode);
  assert.ok(imgVnode, "Phải render thẻ <img> khi có activeSrc");
  assert.equal(imgVnode.props.src, remoteUrl);
  assert.equal(typeof imgVnode.props.onError, "function");
  imgVnode.props.onError();
  assert.equal(errorTriggered, true, "onError trên ảnh mặt bằng phải kích hoạt handleImageError");

  // Kiểm tra nút Xóa ảnh trong FloorplanControls
  const controlsMarkup = renderTree(
    React.createElement(FloorplanControls, {
      floorplan: activeRemoteFp,
      overlayOpacity: 85,
      onChangeOverlayOpacity: () => {},
    })
  );
  assert.ok(controlsMarkup.includes("Đã lưu 1/5"));
  assert.ok(controlsMarkup.includes("Tải ảnh mặt bằng (1/5)"));
  assert.ok(controlsMarkup.includes("Mặt bằng #1"));
  assert.ok(controlsMarkup.includes('aria-label="Xóa ảnh mặt bằng 1"'));
  assert.ok(controlsMarkup.includes('value="270"'));
  assert.equal(removedItem, null);

  // Khi ảnh bị xóa / lỗi tải -> brokenUrls chứa remoteUrl, activeSrc rỗng -> tự động rơi về mẫu SVG
  const brokenRemoteFp = {
    ...activeRemoteFp,
    activeSrc: "",
    activeKind: "template",
    brokenUrls: new Set([remoteUrl]),
    notice: {
      type: "error",
      message: "Không tải được ảnh mặt bằng (có thể đã bị xóa). Đang hiển thị mẫu SVG thay thế.",
    },
  };

  // 3. Tích hợp thực tế vào KyMonCompassFloorTab & PhiTinhHousePanel
  const realKyMonChart = engines.KyMonEngine.buildChart({
    year: 2026,
    month: 12,
    day: 28,
    hour: 9,
    minute: 0,
  });
  const realHouseChart = engines.PhiTinhEngine.buildHouseChart({
    period: 9,
    degree: 180,
    useSubstitute: "auto",
    annualYear: 2026,
  });

  // 3a. Render với ảnh mặt bằng thật xoay 270°
  const kmWithImgHtml = renderTree(
    React.createElement(KyMonCompassFloorTab, {
      chart: realKyMonChart,
      floorplan: activeRemoteFp,
    })
  );
  assert.ok(kmWithImgHtml.includes("floorplan-ctrl"));
  assert.ok(kmWithImgHtml.includes(`src="${remoteUrl}"`));
  assert.ok(kmWithImgHtml.includes("rotate(270deg)"));
  assert.ok(kmWithImgHtml.includes('aria-label="Xóa ảnh mặt bằng 1"'));

  const ptWithImgHtml = renderTree(
    React.createElement(PhiTinhHousePanel, {
      houseState: { degree: 180, periodMode: "period", period: 9, annualYear: 2026 },
      chart: realHouseChart,
      floorplan: activeRemoteFp,
    })
  );
  assert.ok(ptWithImgHtml.includes("pt-floor-card"));
  assert.ok(ptWithImgHtml.includes("pt-floor-viewport"));
  assert.ok(ptWithImgHtml.includes(`src="${remoteUrl}"`));
  assert.ok(ptWithImgHtml.includes("rotate(270deg)"));
  assert.ok(ptWithImgHtml.includes('aria-label="Xóa ảnh mặt bằng 1"'));

  // 3b. Render sau khi onError kích hoạt fallback -> cả 2 panel đều rơi về mẫu SVG "Căn hộ" (BAN CÔNG ĐÓN KHÍ)
  const kmFallbackHtml = renderTree(
    React.createElement(KyMonCompassFloorTab, {
      chart: realKyMonChart,
      floorplan: brokenRemoteFp,
    })
  );
  assert.equal(kmFallbackHtml.includes(`src="${remoteUrl}"`), false);
  assert.ok(kmFallbackHtml.includes("km-floor-svg"));
  assert.ok(kmFallbackHtml.includes("BAN CÔNG ĐÓN KHÍ"));
  assert.ok(kmFallbackHtml.includes("Đang hiển thị mẫu SVG thay thế"));

  const ptFallbackHtml = renderTree(
    React.createElement(PhiTinhHousePanel, {
      houseState: { degree: 180, periodMode: "period", period: 9, annualYear: 2026 },
      chart: realHouseChart,
      floorplan: brokenRemoteFp,
    })
  );
  assert.equal(ptFallbackHtml.includes(`src="${remoteUrl}"`), false);
  assert.ok(ptFallbackHtml.includes("km-floor-svg"));
  assert.ok(ptFallbackHtml.includes("BAN CÔNG ĐÓN KHÍ"));
  assert.ok(ptFallbackHtml.includes("Đang hiển thị mẫu SVG thay thế"));

  // 3c. Chế độ Khách (Guest) xem thử cục bộ qua blob: URL + nút "Xóa ảnh xem thử"
  const guestLocalFp = {
    ...activeRemoteFp,
    isAuthenticated: false,
    items: [],
    count: 0,
    selection: { kind: "local", url: "blob:http://localhost:5173/guest-plan", name: "mat-bang.png" },
    activeSrc: "blob:http://localhost:5173/guest-plan",
    activeKind: "local",
    rotation: 90,
  };
  const guestHtml = renderTree(
    React.createElement(PhiTinhHousePanel, {
      houseState: { degree: 180, periodMode: "period", period: 9, annualYear: 2026 },
      chart: realHouseChart,
      floorplan: guestLocalFp,
    })
  );
  assert.ok(guestHtml.includes("Xem thử ảnh mặt bằng"));
  assert.ok(guestHtml.includes("mat-bang.png"));
  assert.ok(guestHtml.includes("Xóa ảnh xem thử"));
  assert.ok(guestHtml.includes('src="blob:http://localhost:5173/guest-plan"'));

  // 3d. Hydrate ?readingId= có đính kèm floorplanUrl trên cả KyMonView & PhiTinhView không gây lỗi SSR
  const hydrateStore = createSilentStore(async (input) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.includes("/readings/km-fp-1")) {
      return jsonResponse(200, {
        success: true,
        data: {
          reading: {
            id: "km-fp-1",
            feature: "kymon",
            title: "Bàn Kỳ Môn Nhà Phố",
            inputPayload: {
              mode: "chart",
              date: "2026-12-28",
              hour: 9,
              minute: 0,
              floorplanUrl: remoteUrl,
              floorplanRotation: 180,
            },
            resultSnapshot: { chart: realKyMonChart },
          },
        },
      });
    }
    if (url.includes("/readings/pt-fp-1")) {
      return jsonResponse(200, {
        success: true,
        data: {
          reading: {
            id: "pt-fp-1",
            feature: "phitinh",
            title: "Tinh Bàn Nhà Vận 9 Có Mặt Bằng",
            inputPayload: {
              mode: "house",
              degree: 180,
              period: 9,
              floorplanUrl: remoteUrl,
              floorplanRotation: 90,
            },
            resultSnapshot: { chart: realHouseChart },
          },
        },
      });
    }
    if (url.includes("/kymon/chart")) {
      return jsonResponse(200, {
        success: true,
        data: { chart: realKyMonChart, purposeAnalysis: null },
      });
    }
    if (url.includes("/phitinh/house-chart")) {
      return jsonResponse(200, {
        success: true,
        data: { chart: realHouseChart, buildYear: null, personalization: null },
      });
    }
    return jsonResponse(200, {
      success: true,
      data: { items: [remoteItem], count: 1, limit: 5 },
    });
  }, DEMO_USER);

  await Promise.all([
    hydrateStore.dispatch(readingApi.endpoints.getReading.initiate("km-fp-1")).unwrap(),
    hydrateStore.dispatch(readingApi.endpoints.getReading.initiate("pt-fp-1")).unwrap(),
    hydrateStore
      .dispatch(
        kymonApi.endpoints.getKyMonChart.initiate({
          date: "2026-12-28",
          hour: 9,
          minute: 0,
          purposeId: "tai_loc",
        })
      )
      .unwrap(),
    hydrateStore
      .dispatch(
        phitinhApi.endpoints.getPhiTinhHouseChart.initiate({
          degree: 180,
          periodMode: "period",
          period: 9,
          buildYear: undefined,
          useSubstitute: "auto",
          annualYear: 2026,
          _userScope: USER_ID,
        })
      )
      .unwrap(),
  ]);

  const kmHydratedHtml = renderTree(React.createElement(KyMonView), {
    store: hydrateStore,
    initialEntries: ["/ky-mon?readingId=km-fp-1&tab=compass"],
    initialSession: { user: DEMO_USER, accessToken: "tok-upload-test" },
  });
  assert.ok(kmHydratedHtml.includes("Bàn Kỳ Môn Nhà Phố"));
  assert.ok(kmHydratedHtml.includes("floorplan-ctrl"));

  const ptHydratedHtml = renderTree(React.createElement(PhiTinhView), {
    store: hydrateStore,
    initialEntries: ["/phi-tinh?readingId=pt-fp-1&mode=house"],
    initialSession: { user: DEMO_USER, accessToken: "tok-upload-test" },
  });
  assert.ok(ptHydratedHtml.includes("Tinh Bàn Nhà Vận 9 Có Mặt Bằng"));
  assert.ok(ptHydratedHtml.includes("pt-floor-card"));
});

test("U5.1-5. SCSS 7-1 BEM cho Avatar & Floorplan biên dịch sạch 100% với 0 Sass Warning", () => {
  const warnings = [];
  const compiled = sass.compile(path.join(webRoot, "src/styles/main.scss"), {
    style: "expanded",
    logger: {
      warn(message, options) {
        warnings.push({ message, span: options?.span?.url?.pathname || "" });
      },
      debug() {},
    },
  });

  assert.equal(
    warnings.length,
    0,
    `Phát hiện Sass warning: ${JSON.stringify(warnings, null, 2)}`
  );

  const css = compiled.css;
  for (const selector of [
    ".user-avatar",
    ".user-avatar__img",
    ".user-avatar__initials",
    ".header__profile-avatar.user-avatar--has-image",
    ".profile-banner__avatar.user-avatar--has-image",
    ".avatar-uploader",
    ".avatar-uploader__preview",
    ".floorplan-ctrl",
    ".floorplan-ctrl__upload-btn",
    ".floorplan-ctrl__item-del",
    ".floorplan-ctrl__deg-input",
    ".pt-floor-card",
    ".pt-floor-viewport",
    ".pt-fcell",
  ]) {
    assert.ok(css.includes(selector), `Thiếu selector SCSS BEM: ${selector}`);
  }
});
