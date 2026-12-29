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
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-34";

let vite;
let engines;
let routerMod;
let reduxMod;
let storeMod;
let themeHookMod;
let authHookMod;
let headerMod;
let profileViewMod;
let profileApiMod;
let readingApiMod;
let kymonApiMod;
let phitinhApiMod;
let readingSchemaMod;
let saveReadingModalMod;
let savedReadingsDrawerMod;
let simViewMod;
let simHeroMod;
let simPracticalMod;
let simAcademicMod;
let simCompareMod;
let kymonViewMod;
let kymonPalaceModalMod;
let phitinhViewMod;
let phitinhArtworkMod;
let phitinhCatalogMod;

before(async () => {
  engines = await import(sharedEnginesBrowserUrl);
  await engines.ensureEnginesReadyAsync();
  globalThis.__LPT_TEST_ENGINES_34__ = engines;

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
        name: "test-native-shared-engines-34",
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
              "const m = globalThis.__LPT_TEST_ENGINES_34__;",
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
  headerMod = await vite.ssrLoadModule("/src/components/bento/Header.jsx");
  profileViewMod = await vite.ssrLoadModule("/src/features/profile/views/ProfileView.jsx");
  profileApiMod = await vite.ssrLoadModule("/src/store/api/profileApi.js");
  readingApiMod = await vite.ssrLoadModule("/src/store/api/readingApi.js");
  kymonApiMod = await vite.ssrLoadModule("/src/store/api/kymonApi.js");
  phitinhApiMod = await vite.ssrLoadModule("/src/store/api/phitinhApi.js");
  readingSchemaMod = await vite.ssrLoadModule("/src/features/readings/schemas/reading.schema.js");
  saveReadingModalMod = await vite.ssrLoadModule(
    "/src/features/readings/components/SaveReadingModal.jsx"
  );
  savedReadingsDrawerMod = await vite.ssrLoadModule(
    "/src/features/readings/components/SavedReadingsDrawer.jsx"
  );
  simViewMod = await vite.ssrLoadModule("/src/features/sim/views/SimView.jsx");
  simHeroMod = await vite.ssrLoadModule("/src/features/sim/components/SimHeroSection.jsx");
  simPracticalMod = await vite.ssrLoadModule(
    "/src/features/sim/components/SimPracticalSection.jsx"
  );
  simAcademicMod = await vite.ssrLoadModule(
    "/src/features/sim/components/SimAcademicAccordions.jsx"
  );
  simCompareMod = await vite.ssrLoadModule("/src/features/sim/components/SimCompareSection.jsx");
  kymonViewMod = await vite.ssrLoadModule("/src/features/kymon/views/KyMonView.jsx");
  kymonPalaceModalMod = await vite.ssrLoadModule(
    "/src/features/kymon/components/KyMonPalaceModal.jsx"
  );
  phitinhViewMod = await vite.ssrLoadModule("/src/features/phitinh/views/PhiTinhView.jsx");
  phitinhArtworkMod = await vite.ssrLoadModule(
    "/src/features/phitinh/components/PhiTinhStarArtwork.jsx"
  );
  phitinhCatalogMod = await vite.ssrLoadModule(
    "/src/features/phitinh/components/PhiTinhStarCatalog.jsx"
  );
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

const DEMO_PROFILE = {
  id: "u-ssr-01",
  email: "ngoc@lichphongthuy.vn",
  fullName: "Trần Bảo Ngọc",
  role: "user",
  isVerified: true,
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

test("1. Kiến trúc file Chặng 3.4, Header QuickSearch & Tab 5 Lịch sử đã lưu (/ho-so?tab=lich-su)", async () => {
  const requiredFiles = [
    "src/store/api/lookupPayloads.js",
    "src/store/api/simApi.js",
    "src/store/api/kymonApi.js",
    "src/store/api/phitinhApi.js",
    "src/store/api/readingApi.js",
    "src/features/readings/schemas/reading.schema.js",
    "src/features/readings/components/PersonalizationBar.jsx",
    "src/features/readings/components/SaveReadingModal.jsx",
    "src/features/readings/components/RenameReadingModal.jsx",
    "src/features/readings/components/SavedReadingsDrawer.jsx",
    "src/features/readings/components/SavedReadingsPanel.jsx",
    "src/features/sim/views/SimView.jsx",
    "src/features/kymon/views/KyMonView.jsx",
    "src/features/phitinh/views/PhiTinhView.jsx",
    "src/styles/components/_saved-readings.scss",
  ];

  for (const rel of requiredFiles) {
    assert.equal(fs.existsSync(path.join(webRoot, rel)), true, `Thiếu file Chặng 3.4: ${rel}`);
  }

  // Header đã nối tới /ho-so?tab=lich-su và 3 trang lõi
  const headerSource = fs.readFileSync(
    path.join(webRoot, "src/components/bento/Header.jsx"),
    "utf8"
  );
  assert.ok(headerSource.includes("/ho-so?tab=lich-su"));
  assert.ok(headerSource.includes("/phong-thuy-sim"));
  assert.ok(headerSource.includes("/ky-mon"));
  assert.ok(headerSource.includes("/phi-tinh"));

  const { Header } = headerMod;
  const headerHtml = renderTree(React.createElement(Header), {
    initialEntries: ["/phong-thuy-sim"],
    initialSession: { user: DEMO_PROFILE, accessToken: "tok-ssr" },
  });
  assert.ok(headerHtml.includes("Trần Bảo Ngọc"));

  // ProfileView Tab 5: /ho-so?tab=lich-su
  const { createAppStore } = storeMod;
  const { ProfileView, PROFILE_TABS } = profileViewMod;
  const { profileApi } = profileApiMod;
  const { readingApi } = readingApiMod;

  assert.equal(PROFILE_TABS.length, 5);
  assert.equal(PROFILE_TABS.some((t) => t.key === "lich-su"), true);

  const savedItems = [
    {
      id: "read-sim-01",
      feature: "sim",
      title: "SIM 0914.681.913 — 90.6/100 (Đại Cát)",
      isPinned: true,
      inputPayload: { mode: "analyze", phone: "0914681913", elementSystem: "lacthu" },
      createdAt: "2026-12-26T10:00:00.000Z",
    },
    {
      id: "read-km-02",
      feature: "kymon",
      title: "Bàn Kỳ Môn 2026-12-27 09:00",
      isPinned: false,
      inputPayload: { mode: "chart", date: "2026-12-27", hour: 9, minute: 0 },
      createdAt: "2026-12-26T11:30:00.000Z",
    },
  ];

  const mockFetch = async (input) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.includes("/profile/overview")) {
      return jsonResponse(200, {
        success: true,
        data: { profile: DEMO_PROFILE, familyMemberCount: 2, notificationSettings: null },
      });
    }
    if (url.includes("/readings/stats")) {
      return jsonResponse(200, {
        success: true,
        data: {
          stats: {
            total: 2,
            pinnedCount: 1,
            byFeature: [
              { feature: "sim", count: 1 },
              { feature: "kymon", count: 1 },
            ],
          },
          limits: { maxTotal: 100, maxPinned: 20 },
        },
      });
    }
    if (url.includes("/readings")) {
      return jsonResponse(200, {
        success: true,
        data: { items: savedItems },
        meta: { page: 1, limit: 10, total: 2, totalPages: 1 },
      });
    }
    return jsonResponse(200, { success: true, data: { items: [] } });
  };

  const store = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: mockFetch,
    preloadedState: {
      auth: {
        user: DEMO_PROFILE,
        accessToken: "tok-ssr",
        refreshToken: "ref-ssr",
        sessionExpired: false,
      },
    },
  });

  await Promise.all([
    store.dispatch(profileApi.endpoints.getProfileOverview.initiate()).unwrap(),
    store.dispatch(readingApi.endpoints.getReadingStats.initiate()).unwrap(),
    store
      .dispatch(
        readingApi.endpoints.listReadings.initiate({
          page: 1,
          limit: 10,
          feature: undefined,
          isPinned: undefined,
          q: undefined,
          sort: "pinnedFirst",
        })
      )
      .unwrap(),
  ]);

  const html = renderTree(React.createElement(ProfileView), {
    store,
    initialEntries: ["/ho-so?tab=lich-su"],
  });

  assert.ok(html.includes("Lịch sử Tra cứu &amp; Lá số Đã lưu"));
  assert.ok(html.includes("/ 100"));
  assert.ok(html.includes("/ 20"));
  assert.ok(html.includes("SIM: 1 • Kỳ Môn: 1 • Phi Tinh: 0"));
  assert.ok(html.includes("SIM 0914.681.913 — 90.6/100 (Đại Cát)"));
  assert.ok(html.includes("★ Yêu thích"));
  assert.ok(html.includes('href="/phong-thuy-sim?readingId=read-sim-01"'));
  assert.ok(html.includes('href="/ky-mon?readingId=read-km-02"'));
});

test("2. Trang Phong Thủy SIM (/phong-thuy-sim): 4 tầng + 3 trường phái + 5 ngành nghề + 4 ô hóa giải + Đối chiếu 2 SIM & Hydrate ?readingId=", async () => {
  const { SimView } = simViewMod;
  const { SimHeroSection } = simHeroMod;
  const { SimPracticalSection } = simPracticalMod;
  const { SimAcademicAccordions } = simAcademicMod;
  const { SimCompareSection } = simCompareMod;
  const { createAppStore } = storeMod;
  const { readingApi } = readingApiMod;

  // 2a. Guest render /phong-thuy-sim & /phong-thuy-sim?mode=compare
  const guestAnalyzeHtml = renderTree(React.createElement(SimView), {
    initialEntries: ["/phong-thuy-sim?phone=0914681913"],
  });
  assert.ok(guestAnalyzeHtml.includes('class="sim-page"'));
  assert.ok(guestAnalyzeHtml.includes("Tra Cứu &amp; Chấm Điểm Phong Thủy SIM"));
  assert.ok(guestAnalyzeHtml.includes("sim-profile-strip"));
  assert.ok(guestAnalyzeHtml.includes("Nhập nhanh ngày sinh"));

  const guestCompareHtml = renderTree(React.createElement(SimView), {
    initialEntries: ["/phong-thuy-sim?mode=compare&phoneA=0912345678&phoneB=0988686868"],
  });
  assert.ok(guestCompareHtml.includes("Đối chiếu 2 SIM"));
  assert.ok(guestCompareHtml.includes("0988686868"));

  // 2b. Render trực tiếp kết quả thực từ SimEngine (4 tầng + 3 trường phái + 5 ngành + 4 ô hóa giải + Compare)
  const realAnalysis = engines.SimEngine.analyzePhone("0914681913", {
    elementSystem: "lacthu",
    career: "tech",
  });
  assert.equal(realAnalysis.valid, true);

  const heroHtml = renderTree(
    React.createElement(SimHeroSection, {
      analysis: realAnalysis,
      personalization: { subject: { fullName: "Trần Bảo Ngọc" } },
    })
  );
  assert.ok(heroHtml.includes("90.6"));
  assert.ok(heroHtml.includes("1. Bát Cực Linh Số"));
  assert.ok(heroHtml.includes("2. Ngũ Hành &amp; Âm Dương"));
  assert.ok(heroHtml.includes("3. Quẻ Kinh Dịch Mai Hoa"));
  assert.ok(heroHtml.includes("4. Vận 9 &amp; 80 Linh Động"));
  assert.ok(heroHtml.includes("Góc nhìn 3 Trường phái Cổ học"));
  assert.ok(heroHtml.includes("/ky-mon?tab=purpose&amp;phone=0914681913"));

  const practicalHtml = renderTree(
    React.createElement(SimPracticalSection, {
      analysis: realAnalysis,
      selectedCareer: "finance",
    })
  );
  assert.equal(engines.SimEngine.CAREER_PROFILES.length, 5);
  assert.ok(practicalHtml.includes("Ốp lưng &amp; Dây đeo"));
  assert.ok(practicalHtml.includes("Hình nền màn hình khóa"));
  assert.ok(practicalHtml.includes("Bàn làm việc &amp; Thói quen"));
  assert.ok(practicalHtml.includes("Mật khẩu &amp; SIM 2 / eSIM"));

  const academicHtml = renderTree(
    React.createElement(SimAcademicAccordions, {
      analysis: realAnalysis,
      elementSystem: "lacthu",
    })
  );
  assert.ok(academicHtml.includes("Bát Cực Linh Số &amp; Quy Tắc Chế Hóa Kẹp 0/5"));
  assert.ok(academicHtml.includes("Quẻ Chủ • Nền tảng"));
  assert.ok(academicHtml.includes("Quẻ Hỗ • Quá trình"));
  assert.ok(academicHtml.includes("Quẻ Biến • Xu hướng"));
  assert.ok(academicHtml.includes("Hậu Thiên Lạc Thư"));
  assert.ok(academicHtml.includes("Tiên Thiên Hà Đồ"));
  assert.ok(academicHtml.includes("80 Linh Động Số"));

  const realComparison = engines.SimEngine.comparePhones("0912345678", "0988686868");
  const compareResultHtml = renderTree(
    React.createElement(SimCompareSection, {
      phoneA: "0912345678",
      phoneB: "0988686868",
      comparison: realComparison,
    })
  );
  assert.ok(compareResultHtml.includes("Bàn cân 4 tầng học thuật"));
  assert.ok(compareResultHtml.includes("Tổng điểm quy chuẩn"));

  // 2c. Hydrate bản lưu ?readingId= từ cache RTK Query ngay trên SSR
  const store = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: async () =>
      jsonResponse(200, {
        success: true,
        data: {
          reading: {
            id: "sim-hydrate-1",
            feature: "sim",
            title: "SIM Chủ Lực 0914.681.913",
            inputPayload: { mode: "analyze", phone: "0914681913", elementSystem: "lacthu" },
            resultSnapshot: { analysis: realAnalysis, personalization: null },
          },
        },
      }),
    preloadedState: {
      auth: {
        user: DEMO_PROFILE,
        accessToken: "tok-ssr",
        refreshToken: "ref-ssr",
        sessionExpired: false,
      },
    },
  });

  await store.dispatch(readingApi.endpoints.getReading.initiate("sim-hydrate-1")).unwrap();

  const hydratedSimHtml = renderTree(React.createElement(SimView), {
    store,
    initialEntries: ["/phong-thuy-sim?readingId=sim-hydrate-1"],
  });
  assert.ok(hydratedSimHtml.includes("reading-hydrate-banner"));
  assert.ok(hydratedSimHtml.includes("SIM Chủ Lực 0914.681.913"));
  assert.ok(hydratedSimHtml.includes("90.6"));
});

test("3. Trang Kỳ Môn Độn Giáp (/ky-mon): đủ cả 4 Tab Bento (Bàn 3x3, 10 Dụng Thần & SĐT, La bàn 24 Sơn & Mặt bằng, Luận giải 4 tầng)", async () => {
  const { KyMonView, KYMON_TABS } = kymonViewMod;
  const { KyMonPalaceModal } = kymonPalaceModalMod;
  const { createAppStore } = storeMod;
  const { kymonApi } = kymonApiMod;

  assert.equal(KYMON_TABS.length, 4);

  const realChart = engines.KyMonEngine.buildChart({
    year: 2026,
    month: 12,
    day: 27,
    hour: 9,
    minute: 0,
  });
  const realPurpose = engines.KyMonEngine.analyzePurpose(realChart, "tai_loc");

  const store = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: async () =>
      jsonResponse(200, {
        success: true,
        data: { chart: realChart, purposeAnalysis: realPurpose },
      }),
  });

  await store
    .dispatch(
      kymonApi.endpoints.getKyMonChart.initiate({
        date: "2026-12-27",
        hour: 9,
        minute: 0,
        purposeId: "tai_loc",
      })
    )
    .unwrap();

  // Tab 1: Bàn Cửu Cung 3x3
  const tab1Html = renderTree(React.createElement(KyMonView), {
    store,
    initialEntries: ["/ky-mon?date=2026-12-27&hour=9"],
  });
  assert.ok(tab1Html.includes('class="km-page"'));
  assert.ok(tab1Html.includes("Kỳ Môn Độn Giáp — Định Cục Thiên Văn GMT+7"));
  assert.ok(tab1Html.includes("Bàn Cửu Cung Kỳ Môn Độn Giáp"));
  assert.ok(tab1Html.includes("Trung Cung 5"));
  assert.ok(tab1Html.includes("Xếp Hạng Bát Môn &amp; Phương Vị"));

  // Tab 2: Dụng Thần & SĐT
  const tab2Html = renderTree(React.createElement(KyMonView), {
    store,
    initialEntries: ["/ky-mon?date=2026-12-27&hour=9&tab=purpose"],
  });
  assert.ok(tab2Html.includes("Chọn Mục Đích &amp; Soi Dụng Thần"));
  assert.ok(tab2Html.includes("Đối Chiếu Số Điện Thoại Với Bàn Hiện Tại"));
  assert.ok(tab2Html.includes(realPurpose.purpose.label.replace(/&/g, "&amp;")));
  assert.ok(tab2Html.includes(realPurpose.verdictLabel.replace(/&/g, "&amp;")));

  // Tab 3: La Bàn 24 Sơn & Mặt Bằng
  const tab3Html = renderTree(React.createElement(KyMonView), {
    store,
    initialEntries: ["/ky-mon?date=2026-12-27&hour=9&tab=compass"],
  });
  assert.ok(tab3Html.includes("La bàn 24 Sơn hướng"));
  assert.ok(tab3Html.includes("Hướng Ngọ • Tọa Tý"));
  assert.ok(tab3Html.includes("Nhà phố"));
  assert.ok(tab3Html.includes("Căn hộ"));
  assert.ok(tab3Html.includes("Văn phòng"));

  // Tab 4: Luận Giải Chuyên Sâu 4 Tầng
  const tab4Html = renderTree(React.createElement(KyMonView), {
    store,
    initialEntries: ["/ky-mon?date=2026-12-27&hour=9&tab=reading"],
  });
  assert.ok(tab4Html.includes("Bản Luận Giải 4 Tầng"));
  assert.ok(tab4Html.includes("Vị Trí Tam Cát Môn (Khai • Hưu • Sinh)"));
  assert.ok(tab4Html.includes("Chiến Lược Hành Động Cho Khung Giờ Này"));

  // Modal chi tiết cung ngoại vi
  const outerCell = realChart.cells.find((c) => !c.isCenter);
  const modalHtml = renderTree(
    React.createElement(KyMonPalaceModal, {
      open: true,
      cell: outerCell,
      chart: realChart,
    })
  );
  assert.ok(modalHtml.includes("Thập Can Khắc Ứng") || modalHtml.includes("Chi tiết Cung Kỳ Môn"));
});

test("4. Trang Huyền Không Phi Tinh (/phi-tinh): Thời Không 4 Lớp, Tinh Bàn Nhà Ở 24 Sơn, 9 Thẻ Bài SVG + Fallback & Drawer/Modal", async () => {
  const { PhiTinhView } = phitinhViewMod;
  const { PhiTinhStarArtwork } = phitinhArtworkMod;
  const { getPhiTinhStarsCatalog } = phitinhCatalogMod;
  const { SaveReadingModal } = saveReadingModalMod;
  const { SavedReadingsDrawer } = savedReadingsDrawerMod;
  const { getVietnamNowParts } = readingSchemaMod;
  const { createAppStore } = storeMod;
  const { phitinhApi } = phitinhApiMod;

  const nowVn = getVietnamNowParts();
  const activeLayers = { year: true, month: true, day: true, hour: true };

  const realTimeChart = engines.PhiTinhEngine.buildTimeChart(
    { year: 2026, month: 12, day: 27 },
    9,
    0,
    null,
    activeLayers,
    {}
  );
  const realHouseChart = engines.PhiTinhEngine.buildHouseChart({
    period: 9,
    degree: 180,
    useSubstitute: "auto",
    annualYear: nowVn.year,
  });

  const store = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: async (input) => {
      const url = typeof input === "string" ? input : input.url;
      if (url.includes("/phitinh/house-chart")) {
        return jsonResponse(200, {
          success: true,
          data: { chart: realHouseChart, buildYear: null, personalization: null },
        });
      }
      return jsonResponse(200, {
        success: true,
        data: { chart: realTimeChart, personalization: null },
      });
    },
  });

  await Promise.all([
    store
      .dispatch(
        phitinhApi.endpoints.getPhiTinhTimeChart.initiate({
          date: "2026-12-27",
          hour: 9,
          minute: 0,
          activeLayers,
          _userScope: "guest",
        })
      )
      .unwrap(),
    store
      .dispatch(
        phitinhApi.endpoints.getPhiTinhHouseChart.initiate({
          degree: 180,
          periodMode: "period",
          period: 9,
          buildYear: undefined,
          useSubstitute: "auto",
          annualYear: nowVn.year,
          _userScope: "guest",
        })
      )
      .unwrap(),
  ]);

  // Chế độ 1: Thời Không 4 Lớp + Kho 9 thẻ bài Cửu Tinh SVG
  const timeHtml = renderTree(React.createElement(PhiTinhView), {
    store,
    initialEntries: ["/phi-tinh?date=2026-12-27&hour=9"],
  });
  assert.ok(timeHtml.includes('class="phitinh-page"'));
  assert.ok(timeHtml.includes("Huyền Không Phi Tinh"));
  assert.ok(timeHtml.includes("pt-bazi-pickers"));
  assert.ok(timeHtml.includes("Tinh bàn Huyền Không Phi Tinh 9 cung theo thời gian"));
  assert.ok(timeHtml.includes("Bộ 9 Thẻ Bài Huyền Không Phi Tinh"));
  assert.ok(timeHtml.includes('/assets/images/phitinh/01-nhat-bach-tham-lang.svg'));
  assert.ok(timeHtml.includes('/assets/images/phitinh/09-cuu-tu-huu-bat.svg'));

  // Chế độ 2: Tinh Bàn Nhà Ở 24 Sơn (mặc định 180° — Tọa Tý Hướng Ngọ)
  const houseHtml = renderTree(React.createElement(PhiTinhView), {
    store,
    initialEntries: ["/phi-tinh?mode=house"],
  });
  assert.ok(houseHtml.includes("Tọa Tý"));
  assert.ok(houseHtml.includes("Hướng Ngọ"));
  assert.ok(houseHtml.includes("pt-board--house"));
  assert.ok(houseHtml.includes("Tinh bàn Huyền Không Phi Tinh nhà ở 9 cung"));

  // PhiTinhStarArtwork fallback vector khi thiếu/lỗi ảnh
  const stars = getPhiTinhStarsCatalog();
  assert.equal(stars.length, 9);
  const fallbackSvgHtml = renderToStaticMarkup(
    React.createElement(PhiTinhStarArtwork, { star: stars[8], forceFallback: true })
  );
  assert.ok(fallbackSvgHtml.startsWith("<svg"));
  assert.ok(fallbackSvgHtml.includes("Cửu Tử Hữu Bật"));

  // SaveReadingModal & SavedReadingsDrawer (disablePortal trên SSR)
  const saveModalHtml = renderTree(
    React.createElement(SaveReadingModal, {
      open: true,
      disablePortal: true,
      feature: "phitinh",
      defaultTitle: "Tinh Bàn Nhà Vận 9",
      inputPayload: { mode: "house", degree: 180, period: 9 },
    }),
    { store }
  );
  assert.ok(saveModalHtml.includes("Lưu kết quả vào Hồ sơ cá nhân"));
  assert.ok(saveModalHtml.includes("100 bản ghi"));

  const guestDrawerHtml = renderTree(
    React.createElement(SavedReadingsDrawer, {
      open: true,
      disablePortal: true,
      feature: "sim",
    }),
    { store }
  );
  assert.ok(guestDrawerHtml.includes("Đăng nhập ngay"));
});

test("5. SCSS Animation mượt (.is-anim-in), tôn trọng prefers-reduced-motion & Responsive Mobile 390px", () => {
  const compiled = sass.compile(path.join(webRoot, "src/styles/main.scss"), {
    style: "expanded",
  }).css;

  // Đủ hiệu ứng chuyển cảnh mượt cho cả 3 trang + banner hydrate
  assert.ok(compiled.includes(".sim-panel.is-anim-in"));
  assert.ok(compiled.includes(".km-panel.is-anim-in"));
  assert.ok(compiled.includes(".pt-panel.is-anim-in"));
  assert.ok(compiled.includes(".reading-hydrate-banner"));
  assert.ok(compiled.includes(".saved-reading-card"));

  // Bắt buộc tôn trọng prefers-reduced-motion
  assert.ok(compiled.includes("prefers-reduced-motion: reduce"));

  // Bắt buộc có media query cho màn hình Mobile nhỏ (<= 575.98px bao phủ chuẩn 390px)
  assert.ok(/max-width:\s*575\.98px/.test(compiled));
  assert.ok(compiled.includes(".sim-profile-strip__picker"));
});
