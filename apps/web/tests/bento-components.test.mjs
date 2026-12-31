import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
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
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines";

let vite;
let MemoryRouter;
let bentoMod;
let themeHookMod;
let debounceHookMod;
let authHookMod;
let mainLayoutMod;

before(async () => {
  globalThis.__LPT_TEST_ENGINES__ = await import(sharedEnginesBrowserUrl);

  vite = await createServer({
    root: webRoot,
    server: { middlewareMode: true },
    appType: "custom",
    logLevel: "error",
    optimizeDeps: {
      noDiscovery: true,
      include: [],
    },
    plugins: [
      {
        // Engine CJS/UMD không chạy được trong module runner của Vite SSR → nạp bằng Node native
        // (đúng cách test #2 trong web.smoke.test.mjs) rồi cấp lại qua virtual module.
        name: "test-native-shared-engines",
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
              "const m = globalThis.__LPT_TEST_ENGINES__;",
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

  const routerMod = await vite.ssrLoadModule("react-router-dom");
  MemoryRouter = routerMod.MemoryRouter;
  bentoMod = await vite.ssrLoadModule("/src/components/bento/index.js");
  themeHookMod = await vite.ssrLoadModule("/src/hooks/useTheme.js");
  debounceHookMod = await vite.ssrLoadModule("/src/hooks/useDebounce.js");
  authHookMod = await vite.ssrLoadModule("/src/hooks/useAuth.jsx");
  mainLayoutMod = await vite.ssrLoadModule("/src/layouts/MainLayout.jsx");
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

function renderWithProviders(element, { route = "/", initialSession = null } = {}) {
  const { ThemeProvider } = themeHookMod;
  const { AuthProvider } = authHookMod;

  return renderToStaticMarkup(
    React.createElement(
      ThemeProvider,
      null,
      React.createElement(
        AuthProvider,
        { initialSession },
        React.createElement(MemoryRouter, { initialEntries: [route] }, element)
      )
    )
  );
}

test("1. Kiến trúc file Chặng 3.2 đủ 4 hooks + 7 Shared Bento Components & MainLayout đã bỏ .bento-mobile-dock tạm", () => {
  const requiredFiles = [
    "src/hooks/useTheme.js",
    "src/hooks/useDebounce.js",
    "src/hooks/useAuth.jsx",
    "src/hooks/useDismissibleLayer.js",
    "src/components/bento/BentoPicker.jsx",
    "src/components/bento/SlidingPills.jsx",
    "src/components/bento/GenderToggle.jsx",
    "src/components/bento/BentoModal.jsx",
    "src/components/bento/ShareModal.jsx",
    "src/components/bento/ConverterModal.jsx",
    "src/components/bento/Footer.jsx",
    "src/components/bento/Sidebar.jsx",
    "src/components/bento/Header.jsx",
    "src/components/bento/index.js",
  ];

  for (const relPath of requiredFiles) {
    const absPath = path.join(webRoot, relPath);
    assert.equal(fs.existsSync(absPath), true, `Thiếu file bắt buộc: ${relPath}`);
  }

  const mainLayoutSource = fs.readFileSync(
    path.join(webRoot, "src/layouts/MainLayout.jsx"),
    "utf8"
  );
  assert.equal(
    mainLayoutSource.includes("bento-mobile-dock"),
    false,
    "MainLayout phải bỏ thanh .bento-mobile-dock tạm của Chặng 3.1"
  );
  assert.equal(
    mainLayoutSource.includes("bento-topbar"),
    false,
    "MainLayout phải thay .bento-topbar tạm bằng <Header /> và <Sidebar /> chính thức"
  );
  assert.equal(
    mainLayoutSource.includes("bento-shell-footer"),
    false,
    "MainLayout phải bỏ hẳn .bento-shell-footer tự chế và dùng <Footer /> chuẩn bản gốc"
  );
});

test("2. Custom Hooks (useTheme, useDebounce, useAuth) chạy an toàn trên SSR & chuẩn hóa đúng dữ liệu Ngũ Hành / User", () => {
  const { normalizeElementThemeKey, useTheme } = themeHookMod;
  const { useDebounce, useDebouncedCallback } = debounceHookMod;
  const { computeUserInitials, resolveUserElementMeta, useAuth } = authHookMod;

  assert.equal(normalizeElementThemeKey("Mệnh Mộc"), "wood");
  assert.equal(normalizeElementThemeKey("Thủy"), "water");
  assert.equal(normalizeElementThemeKey("Hỏa"), "fire");
  assert.equal(normalizeElementThemeKey("KIM"), "metal");
  assert.equal(normalizeElementThemeKey("earth"), "earth");
  assert.equal(normalizeElementThemeKey("khong-hop-le"), null);

  assert.equal(computeUserInitials({ fullName: "Nguyễn Văn An" }), "NA");
  assert.equal(computeUserInitials({ fullName: "Minh" }), "MI");
  assert.equal(computeUserInitials({ email: "thanh@lichphongthuy.vn" }), "TH");
  assert.equal(computeUserInitials(null), "LP");
  assert.equal(resolveUserElementMeta({ themeElement: "fire" })?.label, "Mệnh Hỏa");

  let captured = null;
  function HookProbe() {
    const themeState = useTheme();
    const authState = useAuth();
    const debouncedVal = useDebounce("0914681913", 250);
    const debouncedFn = useDebouncedCallback(() => {}, 200);
    captured = { themeState, authState, debouncedVal, debouncedFn };
    return React.createElement("div", { "data-probe": "ok" }, authState.userInitials);
  }

  const html = renderWithProviders(React.createElement(HookProbe), {
    initialSession: {
      user: {
        id: "u-01",
        fullName: "Trần Bảo Ngọc",
        email: "ngoc@lichphongthuy.vn",
        themeElement: "wood",
        isVerified: true,
      },
      accessToken: "jwt-access-demo",
    },
  });

  assert.ok(html.includes("TN"));
  assert.equal(captured.themeState.theme, "earth");
  assert.equal(typeof captured.themeState.syncElementTheme, "function");
  assert.equal(captured.debouncedVal, "0914681913");
  assert.equal(typeof captured.debouncedFn.cancel, "function");
  assert.equal(captured.authState.isAuthenticated, true);
  assert.equal(captured.authState.status, "authenticated");
  assert.equal(captured.authState.userElementMeta?.key, "wood");
});

test("3. BentoPicker xuất đúng cấu trúc BEM, phân trang năm (years), lưới Canh Giờ (hours) và chuẩn ARIA listbox", () => {
  const { BentoPicker } = bentoMod;

  const yearOptions = Array.from({ length: 24 }, (_, idx) => {
    const year = 1990 + idx;
    return { value: year, label: `Năm ${year}` };
  });

  const closedHtml = renderWithProviders(
    React.createElement(BentoPicker, {
      value: 1996,
      options: yearOptions,
      variant: "years",
      ariaLabel: "Chọn năm sinh",
    })
  );

  assert.ok(closedHtml.includes('class="bento-picker"'));
  assert.ok(closedHtml.includes('aria-haspopup="listbox"'));
  assert.ok(closedHtml.includes('aria-expanded="false"'));
  assert.ok(closedHtml.includes("Năm 1996"));

  const openYearsHtml = renderWithProviders(
    React.createElement(BentoPicker, {
      value: 1996,
      options: yearOptions,
      variant: "years",
      size: "sm",
      headerTitle: "Chọn Năm Sinh Dương Lịch",
      defaultOpen: true,
    })
  );

  assert.ok(openYearsHtml.includes("bento-picker--sm"));
  assert.ok(openYearsHtml.includes('aria-expanded="true"'));
  assert.ok(openYearsHtml.includes("bento-picker__popover--years"));
  assert.ok(openYearsHtml.includes("bento-picker__search"));
  assert.ok(openYearsHtml.includes("bento-picker__nav"));
  assert.ok(openYearsHtml.includes('role="listbox"'));
  assert.ok(openYearsHtml.includes('role="option"'));
  assert.ok(openYearsHtml.includes('aria-selected="true"'));

  const hourOptions = [
    { value: "unknown", label: "Không rõ giờ sinh", fullRow: true, dashed: true },
    { value: "ty", label: "Giờ Tý", subLabel: "23:00 – 00:59" },
    { value: "suu", label: "Giờ Sửu", subLabel: "01:00 – 02:59" },
  ];

  const openHoursHtml = renderWithProviders(
    React.createElement(BentoPicker, {
      value: "ty",
      options: hourOptions,
      variant: "hours",
      align: "right",
      defaultOpen: true,
    })
  );

  assert.ok(openHoursHtml.includes("bento-picker__popover--hours"));
  assert.ok(openHoursHtml.includes("bento-picker__popover--align-right"));
  assert.ok(openHoursHtml.includes("bento-picker__full-row"));
  assert.ok(openHoursHtml.includes("bento-picker__option--dashed"));
  assert.ok(openHoursHtml.includes("bento-picker__option--stack"));
  assert.ok(openHoursHtml.includes("<small>23:00 – 00:59</small>"));
});

test("4. SlidingPills & GenderToggle tuân thủ chuẩn BEM và WAI-ARIA tablist / radiogroup + roving tabindex", () => {
  const { SlidingPills, GenderToggle } = bentoMod;

  const pillsHtml = renderWithProviders(
    React.createElement(SlidingPills, {
      value: "kymon",
      fullWidth: true,
      size: "sm",
      ariaLabel: "Chọn trường phái",
      options: [
        { value: "sim", label: "Bát Cực" },
        { value: "kymon", label: "Kỳ Môn" },
        { value: "phitinh", label: "Phi Tinh", disabled: true },
      ],
    })
  );

  assert.ok(pillsHtml.includes("bento-pills bento-pills--full bento-pills--sm"));
  assert.ok(pillsHtml.includes("bento-pills__indicator"));
  assert.ok(pillsHtml.includes('role="tablist"'));
  assert.ok(pillsHtml.includes('role="tab"'));
  assert.ok(pillsHtml.includes('aria-selected="true"'));
  assert.ok(pillsHtml.includes('tabindex="0"'));
  assert.ok(pillsHtml.includes('tabindex="-1"'));

  const genderHtml = renderWithProviders(
    React.createElement(GenderToggle, {
      value: "female",
      size: "sm",
      pill: true,
    })
  );

  assert.ok(
    genderHtml.includes(
      "segmented-control bento-gender segmented-control--sm segmented-control--pill"
    )
  );
  assert.ok(genderHtml.includes('role="radiogroup"'));
  assert.ok(genderHtml.includes("--seg-index:1"));
  assert.ok(genderHtml.includes("segmented-control__icon--male"));
  assert.ok(genderHtml.includes("segmented-control__icon--female"));
  assert.ok(genderHtml.includes('aria-checked="true"'));
});

test("5. BentoModal (2 cột visual & 1 cột --single) và ShareModal đạt chuẩn ARIA dialog & đủ kênh chia sẻ", () => {
  const { BentoModal, ShareModal } = bentoMod;

  const closedModalHtml = renderWithProviders(
    React.createElement(BentoModal, { open: false, title: "Ẩn" })
  );
  assert.equal(closedModalHtml, "");

  const visualModalHtml = renderWithProviders(
    React.createElement(
      BentoModal,
      {
        open: true,
        disablePortal: true,
        category: "Tiết Đông Chí",
        title: "Giải nghĩa Tiết Khí",
        visual: {
          iconSrc: "/assets/icons/zodiac/horse.svg",
          label: "Bính Ngọ",
          isZodiacFiltered: true,
        },
        metaPills: [{ label: "Hoàng Đạo", highlight: true }],
        primaryAction: { label: "Mở chi tiết", to: "/ky-mon" },
      },
      React.createElement("p", null, "Nội dung luận giải trung lập, thực dụng.")
    )
  );

  assert.ok(visualModalHtml.includes('role="dialog"'));
  assert.ok(visualModalHtml.includes('aria-modal="true"'));
  assert.ok(visualModalHtml.includes("day-term-modal__visual is-zodiac-filtered"));
  assert.ok(visualModalHtml.includes("day-term-modal__pill--highlight"));
  assert.ok(visualModalHtml.includes("day-term-modal__btn-seo"));
  assert.equal(visualModalHtml.includes("day-term-modal__body--single"), false);

  const singleColModalHtml = renderWithProviders(
    React.createElement(
      BentoModal,
      {
        open: true,
        disablePortal: true,
        title: "Hộp thoại 1 cột",
      },
      React.createElement("p", null, "Nội dung 1 cột gọn gàng.")
    )
  );
  assert.ok(singleColModalHtml.includes("day-term-modal__body--single"));

  const shareHtml = renderWithProviders(
    React.createElement(ShareModal, {
      open: true,
      disablePortal: true,
      url: "https://lichphongthuy.vn/phong-thuy-sim",
      title: "Chia sẻ SIM 0914681913",
    })
  );

  assert.ok(shareHtml.includes("bento-share-modal__dialog"));
  assert.ok(shareHtml.includes('role="dialog"'));
  assert.ok(shareHtml.includes('aria-modal="true"'));
  for (const label of ["Thiết bị", "Facebook", "Zalo", "Threads", "X / Twitter"]) {
    assert.ok(shareHtml.includes(label), `ShareModal phải có kênh: ${label}`);
  }
  assert.ok(shareHtml.includes("https://lichphongthuy.vn/phong-thuy-sim"));
  assert.ok(shareHtml.includes('aria-live="polite"'));
});

test("6. Header, ConverterModal, Sidebar 6 trụ cột, Footer 3 tầng & MainLayout đồng bộ LunarEngine 0ms", () => {
  const {
    ConverterModal,
    DEFAULT_SIDEBAR_ITEMS,
    buildDeterministicLunarNotifications,
  } = bentoMod;
  const { MainLayout } = mainLayoutMod;

  assert.equal(DEFAULT_SIDEBAR_ITEMS.length, 6, "Sidebar phải giữ gọn đúng 6 trụ cột chính");
  assert.deepEqual(
    DEFAULT_SIDEBAR_ITEMS.map((it) => [it.label, it.to]),
    [
      ["Trang chủ", "/"],
      ["Lịch", "/lich-ngay"],
      ["Mệnh lý", "/bat-tu"],
      ["Phong thủy", "/phi-tinh"],
      ["Sao hạn", "/sao-han"],
      ["Tiện ích", "/tien-ich"],
    ]
  );
  const calendarItem = DEFAULT_SIDEBAR_ITEMS.find((it) => it.key === "calendar");
  assert.ok(
    calendarItem?.matchPrefixes?.includes("/dung-su"),
    "Trụ cột Lịch phải bao gồm /dung-su trong matchPrefixes"
  );
  assert.deepEqual(
    calendarItem?.subItems?.map((sub) => [sub.label, sub.to || null, Boolean(sub.comingSoon)]),
    [
      ["Lịch Ngày", "/lich-ngay", false],
      ["Đồng Hồ & Giờ", "/dong-ho", false],
      ["Lịch Tuần", "/lich-tuan", false],
      ["Lịch Tháng", "/lich-thang", false],
      ["Lịch Năm", "/lich-nam", false],
      ["Ngày Lễ", "/ngay-le", false],
      ["Lịch Dụng Sự", "/dung-su", false],
    ]
  );
  const vanHanItem = DEFAULT_SIDEBAR_ITEMS.find((it) => it.key === "vanhan");
  assert.ok(
    vanHanItem?.matchPrefixes?.includes("/sao-han") &&
      vanHanItem?.matchPrefixes?.includes("/xong-dat"),
    "Trụ cột Sao hạn phải bao gồm /sao-han và /xong-dat trong matchPrefixes"
  );
  assert.deepEqual(
    vanHanItem?.subItems?.map((sub) => [sub.label, sub.to || null, Boolean(sub.comingSoon)]),
    [
      ["Xem Sao Hạn", "/sao-han", false],
      ["Tuổi Xông Đất", "/xong-dat", false],
      ["Văn Khấn", "/van-khan", false],
      ["Danh Nhân & Sử Việt", "/danh-nhan", false],
    ]
  );
  const utilitiesItem = DEFAULT_SIDEBAR_ITEMS.find((it) => it.key === "utilities");
  assert.ok(
    utilitiesItem?.matchPrefixes?.includes("/tien-ich") &&
      utilitiesItem?.matchPrefixes?.includes("/kinh-dich"),
    "Trụ cột Tiện ích phải mở khóa /tien-ich và giữ nguyên /kinh-dich trong matchPrefixes"
  );
  const menhLyItem = DEFAULT_SIDEBAR_ITEMS.find((it) => it.key === "menhly");
  assert.equal(Boolean(menhLyItem?.submenuOnly), false, "Trụ cột Mệnh lý đã mở khóa điều hướng tới /bat-tu");
  assert.deepEqual(
    menhLyItem?.subItems?.map((sub) => [sub.label, sub.to || null, Boolean(sub.comingSoon)]),
    [
      ["Lá Số Bát Tự", "/bat-tu", false],
      ["Hồ Sơ Bản Mệnh", "/ho-so", false],
      ["Tử Vi Nam Phái", "/tu-vi", false],
      ["Hợp Tuổi", "/hop-tuoi", false],
    ]
  );
  assert.ok(
    menhLyItem?.matchPrefixes?.includes("/hop-tuoi"),
    "Trụ cột Mệnh lý phải bao gồm /hop-tuoi trong matchPrefixes"
  );
  const phongThuyItem = DEFAULT_SIDEBAR_ITEMS.find((it) => it.key === "phongthuy");
  assert.ok(
    phongThuyItem?.matchPrefixes?.includes("/bat-trach"),
    "Trụ cột Phong thủy phải bao gồm /bat-trach trong matchPrefixes"
  );
  assert.deepEqual(
    phongThuyItem?.subItems?.map((sub) => [sub.label, sub.to || null, Boolean(sub.comingSoon)]),
    [
      ["Huyền Không Phi Tinh", "/phi-tinh", false],
      ["Kỳ Môn Độn Giáp", "/ky-mon", false],
      ["Phong Thủy SIM", "/phong-thuy-sim", false],
      ["Hướng Nhà & Bát Trạch", "/bat-trach", false],
    ]
  );

  const { todaySnap, notifications } = buildDeterministicLunarNotifications(
    new Date(2026, 11, 26, 9, 0, 0)
  );
  assert.equal(todaySnap.sDay, 26);
  assert.equal(todaySnap.sMonth, 12);
  assert.equal(todaySnap.sYear, 2026);
  assert.ok(todaySnap.ageHarmony?.tamHop && todaySnap.ageHarmony.tamHop !== "—");
  assert.ok(todaySnap.ageHarmony?.lucHop && todaySnap.ageHarmony.lucHop !== "—");
  assert.ok(todaySnap.ageHarmony?.xung && todaySnap.ageHarmony.xung !== "—");
  assert.ok(notifications.length >= 1, "Phải sinh ít nhất 1 thông báo thời vận từ LunarEngine");

  const guestLayoutHtml = renderWithProviders(React.createElement(MainLayout), {
    route: "/phong-thuy-sim",
  });

  assert.ok(guestLayoutHtml.includes("app-shell__skip-link"));
  assert.ok(guestLayoutHtml.includes('class="header"'));
  assert.ok(guestLayoutHtml.includes('id="widget-trigger-btn"'));
  assert.ok(guestLayoutHtml.includes("Đổi Âm/Dương"));
  assert.ok(guestLayoutHtml.includes("header__datetime-wrapper"));
  assert.ok(guestLayoutHtml.includes("header__weather-group"));
  assert.ok(guestLayoutHtml.includes("header__lang-group"));
  assert.ok(guestLayoutHtml.includes("header__theme-summary"));
  assert.ok(guestLayoutHtml.includes("header__burger"));
  assert.ok(guestLayoutHtml.includes("Ctrl K"));
  assert.ok(guestLayoutHtml.includes("header__notif-badge"));
  assert.ok(guestLayoutHtml.includes("header__auth-guest"));
  assert.ok(guestLayoutHtml.includes("sidebar__link sidebar__link--active"));
  assert.ok(guestLayoutHtml.includes("sidebar__mobile-themes"));
  assert.equal(guestLayoutHtml.includes("bento-shell-footer"), false);
  assert.ok(guestLayoutHtml.includes("footer__top-tier"));
  assert.ok(guestLayoutHtml.includes("footer__top-box--newsletter"));
  assert.ok(guestLayoutHtml.includes("footer__top-box--elements"));
  assert.ok(guestLayoutHtml.includes("footer__bento-row"));
  assert.ok(guestLayoutHtml.includes("footer__legal"));
  assert.ok(guestLayoutHtml.includes("footer__bottom-bar"));

  // Kiểm chứng SSR ConverterModal quy đổi chuẩn ngày 21/12/2026 -> 13/11/2026 Âm lịch (Năm Bính Ngọ)
  const converterHtml = renderWithProviders(
    React.createElement(ConverterModal, {
      open: true,
      disablePortal: true,
      initialDate: "2026-12-21",
    })
  );
  assert.ok(converterHtml.includes('id="converter-modal"'));
  assert.ok(converterHtml.includes('role="dialog"'));
  assert.ok(converterHtml.includes("21/12/2026"));
  assert.ok(converterHtml.includes("13/11/2026"));
  assert.ok(converterHtml.includes("Năm Bính Ngọ"));
  assert.ok(converterHtml.includes("6 Khung Giờ Hoàng Đạo Trong Ngày"));
  assert.ok(converterHtml.includes('id="conv-btn-today"'));
  assert.ok(converterHtml.includes('id="conv-btn-jump"'));

  const authedLayoutHtml = renderWithProviders(React.createElement(MainLayout), {
    route: "/ho-so",
    initialSession: {
      user: {
        id: "u-99",
        fullName: "Lê Minh Khôi",
        email: "khoi@lichphongthuy.vn",
        themeElement: "metal",
      },
      accessToken: "token-ok",
    },
  });

  assert.equal(authedLayoutHtml.includes("header__auth-guest"), false);
  assert.ok(authedLayoutHtml.includes("header__profile-summary"));
  assert.ok(authedLayoutHtml.includes("LK"));
  assert.ok(authedLayoutHtml.includes("Lê Minh Khôi"));
  assert.ok(authedLayoutHtml.includes("Mệnh Kim"));
});

test("7. HomeView hiển thị đầy đủ Tam hợp / Lục hợp / Xung và loại bỏ hoàn toàn nhãn nháp kỹ thuật", async () => {
  const homeMod = await vite.ssrLoadModule("/src/features/home/views/HomeView.jsx");
  const reduxMod = await vite.ssrLoadModule("react-redux");
  const storeMod = await vite.ssrLoadModule("/src/store/index.js");
  const store = storeMod.createAppStore({ persist: false, syncTheme: false });

  const homeHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(homeMod.HomeView)
    ),
    { route: "/" }
  );

  assert.match(homeHtml, /Tam hợp:\s*[^<—\s]/);
  assert.match(homeHtml, /Lục hợp:\s*[^<—•\s]+.*•\s*Xung:\s*[^<—\s]+/);
  assert.equal(homeHtml.includes("SCSS 7-1"), false);
  assert.equal(homeHtml.includes("Shared Engines Browser Bundle"), false);
  assert.equal(homeHtml.includes("Kiểm tra nạp Shared Engines"), false);
  assert.equal(homeHtml.includes("apps/api"), false);
});

test("8. BaziView (/bat-tu) tính chuẩn Tứ Trụ, Dụng Thần, 8 Đại Vận & render SSR an toàn không cần đăng nhập", async () => {
  const baziCalcMod = await vite.ssrLoadModule("/src/features/bazi/utils/baziCalculator.js");
  const baziViewMod = await vite.ssrLoadModule("/src/features/bazi/views/BaziView.jsx");
  const reduxMod = await vite.ssrLoadModule("react-redux");
  const storeMod = await vite.ssrLoadModule("/src/store/index.js");
  const store = storeMod.createAppStore({ persist: false, syncTheme: false });

  const chart = baziCalcMod.calculateBaziChart({
    calendarMode: "solar",
    selectedDay: 13,
    selectedMonth: 11,
    selectedYear: 2026,
    selectedHourKey: "hoi",
    selectedGender: "male",
    selectedLongitude: 106.6,
    referenceYear: 2026,
  });

  assert.ok(chart, "calculateBaziChart phải trả về kết quả hợp lệ");
  assert.equal(chart.pillars.length, 4);
  assert.equal(chart.pillars[0].canchi, "Bính Ngọ");
  assert.equal(chart.pillars[2].tenGod, "Nhật Chủ");
  assert.equal(chart.luckCycles8.length, 8);
  assert.equal(chart.remedies.length, 4);

  const baziHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(baziViewMod.BaziView)
    ),
    { route: "/bat-tu?date=2026-11-13&hour=hoi&gender=male" }
  );

  assert.ok(baziHtml.includes("bazi-page"));
  assert.ok(baziHtml.includes("Lập Lá Số Bát Tự &amp; Cân Bằng Ngũ Hành"));
  assert.ok(baziHtml.includes("bazi-pillars-grid"));
  assert.ok(baziHtml.includes("bazi-wuxing-card"));
  assert.ok(baziHtml.includes("bazi-yongshin-card"));
  assert.ok(baziHtml.includes("bazi-luck-grid"));
  assert.ok(baziHtml.includes("Đại Vận 8"));
});

test("9. TuViView (/tu-vi) lập chuẩn lá số 12 cung 110 sao, Tam Phương Tứ Chính, Tứ Hóa & render SSR an toàn không cần đăng nhập", async () => {
  const tuviEngineMod = await vite.ssrLoadModule("/src/features/tuvi/utils/tuvi-engine.js");
  const tuviNarratorMod = await vite.ssrLoadModule("/src/features/tuvi/utils/tuvi-narrator.js");
  const tuviViewMod = await vite.ssrLoadModule("/src/features/tuvi/views/TuViView.jsx");
  const reduxMod = await vite.ssrLoadModule("react-redux");
  const storeMod = await vite.ssrLoadModule("/src/store/index.js");
  const store = storeMod.createAppStore({ persist: false, syncTheme: false });

  const chart = tuviEngineMod.TuViEngine.buildChart({
    name: "Nguyễn Văn An",
    gender: "male",
    calendarMode: "solar",
    day: 13,
    month: 1,
    year: 1987,
    hourChiIdx: 9,
    viewYear: 2026,
  });

  assert.ok(chart, "TuViEngine.buildChart phải trả về lá số hợp lệ");
  assert.equal(chart.palaces.length, 12, "Lá số Tử Vi phải có đủ 12 cung địa bàn");
  assert.equal(chart.tuHoa.length, 4, "Lá số Tử Vi phải có đủ 4 sao Tứ Hóa");
  assert.equal(chart.meta.luuNienStarCount, 9, "Phải an đủ 9 sao Lưu Niên");

  const plain = tuviNarratorMod.TuViNarrator.buildPlainReading(chart);
  assert.equal(plain.pillars.length, 6, "Trình đọc luận giải phải có đủ 6 trụ cột cuộc đời");
  assert.equal(plain.chapters.length, 5, "Trình đọc luận giải phải có đủ 5 chương luận giải");

  const tuviHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(tuviViewMod.TuViView)
    ),
    { route: "/tu-vi?name=Nguyen%20Van%20An&date=1987-01-13&hour=dau&gender=male&view=2026" }
  );

  assert.ok(tuviHtml.includes("tuvi-page"));
  assert.ok(tuviHtml.includes("Lập Lá Số Tử Vi"));
  assert.ok(tuviHtml.includes("tuvi-plain-container"));
  assert.ok(tuviHtml.includes("tuvi-board-grid"));
  assert.ok(tuviHtml.includes("tuvi-tamhop-svg"));
  assert.ok(tuviHtml.includes("tuvi-daivan-timeline"));
  assert.ok(tuviHtml.includes("BẢN ĐỒ TỬ VI NAM PHÁI"));
  assert.ok(tuviHtml.includes("Tổng Quan Dễ Hiểu"));
  assert.ok(tuviHtml.includes("Bàn Lá Số 12 Cung (110 Sao)"));
  assert.ok(tuviHtml.includes('id="tuvi-quick-switch"'), "Trang /tu-vi phải có khối Chuyển nhanh Lá số");
  assert.ok(tuviHtml.includes("Chuyển nhanh Lá số"));
  assert.ok(tuviHtml.includes("tuvi-pillars-slider-nav"), "Trang /tu-vi phải có thanh điều hướng slider 6 cung cho Mobile");
});

test("10. XemTuoiView (/hop-tuoi) xử lý chuẩn sinh trước Tết, 3 chế độ Vợ Chồng / Làm Ăn / Sinh Con & render SSR an toàn không cần đăng nhập", async () => {
  const xemTuoiEngineMod = await vite.ssrLoadModule(
    "/src/features/xemtuoi/utils/xemtuoi-engine.js"
  );
  const xemTuoiViewMod = await vite.ssrLoadModule(
    "/src/features/xemtuoi/views/XemTuoiView.jsx"
  );
  const reduxMod = await vite.ssrLoadModule("react-redux");
  const storeMod = await vite.ssrLoadModule("/src/store/index.js");
  const store = storeMod.createAppStore({ persist: false, syncTheme: false });

  // 13/01/1987 dương lịch sinh trước Tết Đinh Mão (29/01/1987) -> phải quy về năm Âm lịch 1986 (Bính Dần)
  const beforeTet = xemTuoiEngineMod.parseBirthInput("13/01/1987");
  assert.ok(beforeTet, "parseBirthInput phải đọc được ngày dd/mm/yyyy");
  assert.equal(beforeTet.lunarYear, 1986);
  assert.equal(beforeTet.beforeTet, true);
  assert.equal(beforeTet.canChi, "Bính Dần");

  const marriageRes = xemTuoiEngineMod.evaluatePair({
    yearA: 1986,
    genderA: "male",
    yearB: 1990,
    genderB: "female",
    mode: "marriage",
  });
  assert.equal(marriageRes.criteria.length, 5, "Chế độ Vợ Chồng phải chấm đủ 5 tiêu chí");
  assert.ok(marriageRes.score >= 0 && marriageRes.score <= 100);

  const bizRes = xemTuoiEngineMod.evaluatePair({
    yearA: 1986,
    genderA: "male",
    yearB: 1990,
    genderB: "female",
    mode: "business",
  });
  assert.equal(bizRes.criteria.length, 4, "Chế độ Làm Ăn phải chấm đủ 4 tiêu chí");

  const babyList = xemTuoiEngineMod.scanBabyYears(1986, 1990, 2027, 10);
  assert.equal(babyList.length, 10, "scanBabyYears phải quét đủ 10 năm liên tiếp");
  assert.equal(babyList[0].details.length, 6, "Mỗi năm sinh con phải có đủ 6 tiêu chí Cha–Con & Mẹ–Con");

  const pairHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(xemTuoiViewMod.XemTuoiView)
    ),
    { route: "/hop-tuoi?mode=marriage&a=1986&ga=male&b=1990&gb=female" }
  );

  assert.ok(pairHtml.includes("xt-page"));
  assert.ok(pairHtml.includes("Xem Tuổi"));
  assert.ok(pairHtml.includes("Vợ Chồng"));
  assert.ok(pairHtml.includes("Làm Ăn"));
  assert.ok(pairHtml.includes("Sinh Con"));
  assert.ok(pairHtml.includes("xt-score-hero"));
  assert.ok(pairHtml.includes("Phân Tích Chi Tiết 5 Tiêu Chí"));
  assert.ok(pairHtml.includes("Lời Khuyên Ứng Dụng"));

  const babyHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(xemTuoiViewMod.XemTuoiView)
    ),
    { route: "/hop-tuoi?mode=baby&dad=1986&mom=1990&start=2027" }
  );

  assert.ok(babyHtml.includes("Quét Năm Sinh Con Hợp Cả Cha"));
  assert.ok(babyHtml.includes("Bảng Xếp Hạng Năm Sinh Con"));
  assert.ok(babyHtml.includes("xt-baby-card"));
});

test("11. UtilitiesView (/tien-ich) port chuẩn 1:1 Khung 10 Tiện ích, Đồng hồ (Stopwatch/Timer/Alarm), Đổi ngày, 24 Tiết Khí & Tính thời gian SSR-safe", async () => {
  const utilCoreMod = await vite.ssrLoadModule("/src/features/utilities/utils/utilCore.js");
  const calendarUtilsMod = await vite.ssrLoadModule(
    "/src/features/utilities/utils/calendarUtils.js"
  );
  const clockUtilsMod = await vite.ssrLoadModule("/src/features/utilities/utils/clockUtils.js");
  const utilitiesViewMod = await vite.ssrLoadModule(
    "/src/features/utilities/views/UtilitiesView.jsx"
  );

  // 1. Kiểm chứng route parser (?tab, ?tool, ?term, #hash)
  assert.equal(utilCoreMod.UTILITY_CATEGORIES.length, 10, "Phải giữ đủ 10 chuyên mục trên thanh điều hướng chính");
  assert.deepEqual(
    utilCoreMod.resolveUtilityRoute(new URLSearchParams("tab=clock&tool=timer")),
    { cat: "clock", sub: "timer", highlight: "", hasExplicitUrl: true }
  );
  assert.deepEqual(
    utilCoreMod.resolveUtilityRoute(new URLSearchParams("tab=datediff&tool=add")),
    { cat: "datediff", sub: "add", highlight: "", hasExplicitUrl: true }
  );
  assert.deepEqual(
    utilCoreMod.resolveUtilityRoute(new URLSearchParams("term=lap-xuan")),
    { cat: "solarterm", sub: "", highlight: "lap-xuan", hasExplicitUrl: true }
  );
  assert.ok(utilCoreMod.WORLD_CITIES.length > 0, "Phải nạp được world-cities.json từ @lichphongthuy/shared-engines");

  // 2. Kiểm chứng logic Lịch & Đồng hồ deterministic
  const convRes = calendarUtilsMod.convertInlineDate({
    day: 21,
    month: 12,
    year: 2026,
    mode: "solar2lunar",
    isLeap: false,
  });
  assert.equal(convRes.cards.length, 6, "Đổi ngày tại chỗ phải xuất đủ 6 thẻ Bento kết quả");
  assert.equal(convRes.cards[1].title, "13/11/2026");

  const terms2026 = calendarUtilsMod.getTermsForYear(2026);
  assert.equal(terms2026.length, 24, "Phải tính đủ 24 Tiết khí chuẩn thiên văn UTC+7");

  const diffReport = calendarUtilsMod.computeDateDiffReport({
    start: { day: 1, month: 1, year: 2026 },
    end: { day: 31, month: 1, year: 2026 },
    includeEnd: true,
    workweek: "mon-fri",
    excludeHolidays: true,
  });
  assert.equal(diffReport.totalDays, 31);
  assert.ok(diffReport.office.workdays > 0 && diffReport.office.workdays < 31);
  assert.ok(diffReport.office.holidaysHit.length >= 1, "Tháng 1/2026 phải ghi nhận Tết Dương lịch 01/01");

  const addWorkRes = calendarUtilsMod.computeDateAddSubReport({
    base: { day: 1, month: 1, year: 2026 },
    mode: "add",
    unitMode: "workdays",
    workweek: "mon-fri",
    weeks: 0,
    days: 5,
  });
  assert.ok(addWorkRes.isoDate && addWorkRes.lunarText.includes("Âm lịch"));

  assert.deepEqual(clockUtilsMod.computeAlarmBentoSpans(1), [12]);
  assert.deepEqual(clockUtilsMod.computeAlarmBentoSpans(2), [7, 5]);
  assert.equal(clockUtilsMod.formatStopwatch(65430).main, "00:01:05");
  assert.equal(clockUtilsMod.formatStopwatch(65430).ms, ".43");

  // 3. Kiểm chứng SSR cho các tab chính & slot 3D-2/3D-3
  const defaultHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich" }
  );
  assert.ok(defaultHtml.includes("util-page"));
  assert.ok(defaultHtml.includes("Tiện Ích Vạn Niên Đa Năng"));
  assert.ok(defaultHtml.includes("Đồng Hồ Bấm Giờ Trực Tuyến (Stopwatch)"));
  assert.ok(defaultHtml.includes("Đồng hồ đếm ngược"));
  assert.ok(defaultHtml.includes("Đồng hồ báo thức"));
  assert.ok(defaultHtml.includes("Kinh Dịch &amp; Tarot"));
  assert.ok(defaultHtml.includes("Từ điển Cổ học"));

  const converterHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=converter" }
  );
  assert.ok(converterHtml.includes("Công Cụ Quy Đổi Ngày Dương Lịch"));
  assert.ok(converterHtml.includes("6 Giờ Hoàng Đạo"));

  const solarTermHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=solarterm" }
  );
  assert.ok(solarTermHtml.includes("Tra Cứu 24 Tiết Khí Năm"));
  assert.ok(solarTermHtml.includes("Tiết Lập Xuân"));

  const dateDiffHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=datediff&tool=diff" }
  );
  assert.ok(dateDiffHtml.includes("Tính Thời Gian Giữa 2 Mốc Ngày"));
  assert.ok(dateDiffHtml.includes("Ngày Quan Trọng &amp; Lễ Tết"));

  const addSubHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=datediff&tool=add" }
  );
  assert.ok(addSubHtml.includes("Cộng Thêm Ngày &amp; Tra Cứu Âm Lịch Ngày Đích"));
  assert.ok(addSubHtml.includes("100 ngày (Bách nhật)"));

  const divinationSlotHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=divination&tool=iching" }
  );
  assert.ok(divinationSlotHtml.includes("Rút Quẻ Kinh Dịch"));
  assert.ok(divinationSlotHtml.includes('href="/kinh-dich"'));
});

test("12. Gói 3D-2: Kinh Dịch 64 Quẻ, Tarot 78 Lá & Thần Số Học Pythagoras chạy chuẩn thuật toán & SSR an toàn (0 link chết .html)", async () => {
  const divUtilsMod = await vite.ssrLoadModule(
    "/src/features/utilities/utils/divinationUtils.js"
  );
  const utilitiesViewMod = await vite.ssrLoadModule(
    "/src/features/utilities/views/UtilitiesView.jsx"
  );

  // 1. Thuật toán Kinh Dịch 64 quẻ: Quẻ Chủ – Quẻ Hỗ – Quẻ Biến + bộ lọc không dấu
  assert.equal(divUtilsMod.ICHING_HEXAGRAMS.length, 64, "Phải nạp đủ 64 quẻ Kinh Dịch");
  const mockThrows = [
    { hao: 1, bit: 1, score: 9, moving: true, coins: ["yang", "yang", "yang"] },
    { hao: 2, bit: 1, score: 7, moving: false, coins: ["yang", "yin", "yin"] },
    { hao: 3, bit: 1, score: 7, moving: false, coins: ["yang", "yin", "yin"] },
    { hao: 4, bit: 1, score: 7, moving: false, coins: ["yang", "yin", "yin"] },
    { hao: 5, bit: 0, score: 8, moving: false, coins: ["yang", "yang", "yin"] },
    { hao: 6, bit: 1, score: 7, moving: false, coins: ["yang", "yin", "yin"] },
  ];
  const session = divUtilsMod.resolveIchingCastSession(mockThrows);
  assert.equal(session.primaryHex.id, 14, "Mã hào 111101 phải ứng Quẻ #14 Hỏa Thiên Đại Hữu");
  assert.ok(session.nuclearHex, "Phải tính được Quẻ Hỗ từ Hào 2-3-4 & 3-4-5");
  assert.equal(session.changedHex.lineCode, "011101", "Hào 1 Lão Dương (9) phải đổi 1 -> 0 ở Quẻ Biến");
  assert.ok(
    divUtilsMod.filterIchingHexagrams(divUtilsMod.ICHING_HEXAGRAMS, { query: "dai huu" }).some(
      (h) => h.id === 14
    ),
    "Tìm kiếm không dấu phải tìm thấy Quẻ Đại Hữu"
  );

  // 2. Thuật toán Tarot 78 lá
  assert.equal(divUtilsMod.TAROT_DECK.length, 78, "Phải nạp đủ 78 lá bài Tarot");
  const fan9 = divUtilsMod.dealTarotFanSpread(divUtilsMod.TAROT_DECK, 9);
  assert.equal(fan9.length, 9, "Quạt Tarot phải chia đủ 9 lá");
  assert.equal(new Set(fan9.map((f) => f.card.id)).size, 9, "9 lá trên quạt phải không trùng nhau");
  assert.equal(
    divUtilsMod.filterTarotDeck(divUtilsMod.TAROT_DECK, { suit: "major" }).length,
    22,
    "Bộ Ẩn Chính phải có đúng 22 lá"
  );

  // 3. Thuật toán Thần Số Học Pythagoras (Ngày sinh + Họ tên tiếng Việt + 4 Đỉnh cao + 60 lá)
  assert.equal(divUtilsMod.NUMEROLOGY_CARDS.length, 60, "Phải nạp đủ 60 lá Thần Số Học");
  assert.equal(divUtilsMod.reduceNumerologyNumber(29, true), 11, "Phải bảo toàn Master Number 11");
  const numProfile = divUtilsMod.computeNumerologyProfile({
    day: 13,
    month: 1,
    year: 1987,
    fullName: "Nguyễn Đặng Mỹ Linh",
    anchorParts: { year: 2026, month: 12, day: 30 },
  });
  assert.equal(numProfile.lifePath, 3, "13/01/1987 (tổng 30) phải ra Số Chủ Đạo 3");
  assert.equal(numProfile.pinnacles.length, 4, "Phải tính đủ 4 Đỉnh cao cuộc đời");
  assert.ok(numProfile.nameIndices, "Phải tính được chỉ số Họ tên tiếng Việt");
  assert.equal(numProfile.nameIndices.normalizedName, "NGUYEN DANG MY LINH");
  assert.ok(numProfile.nameIndices.destiny >= 1 && numProfile.nameIndices.destiny <= 33);

  // 4. Kiểm chứng SSR cho Kinh Dịch, Tarot, Thần Số Học (cá nhân + lịch tháng) và 0 link chết .html
  const ichingHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=divination&tool=iching" }
  );
  assert.ok(ichingHtml.includes("Gieo Quẻ Kinh Dịch (3 Đồng Xu Lục Hào)"));
  assert.ok(ichingHtml.includes("util-iching-bento"));
  assert.ok(ichingHtml.includes("/assets/icons/iching/coin-yang.svg"));
  assert.ok(ichingHtml.includes("/assets/images/iching/14-hoa-thien-dai-huu.webp"));
  assert.equal(ichingHtml.includes("iching-detail.html"), false, "Không được có link chết iching-detail.html");

  const tarotHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=divination&tool=tarot" }
  );
  assert.ok(tarotHtml.includes("Rút Bài Tarot Nhận Thông Điệp"));
  assert.ok(tarotHtml.includes("util-tarot-fan"));
  assert.ok(tarotHtml.includes("/assets/images/tarot/back.png"));
  assert.ok(tarotHtml.includes("Trải 3 lá"));
  assert.equal(tarotHtml.includes("tarot-detail.html"), false, "Không được có link chết tarot-detail.html");

  const numPersonalHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    {
      route: "/tien-ich?tab=numerology&tool=num-personal",
      initialSession: {
        user: {
          id: "u-num",
          fullName: "Trần Bảo Ngọc",
          birthDate: "1992-08-15",
          email: "ngoc@lichphongthuy.vn",
        },
        accessToken: "jwt-demo",
      },
    }
  );
  assert.ok(numPersonalHtml.includes("Con Số Chủ Đạo (Đường Đời)"));
  assert.ok(numPersonalHtml.includes("util-pythagoras-grid"));
  assert.ok(numPersonalHtml.includes("4 Đỉnh Cao Cuộc Đời"));
  assert.ok(numPersonalHtml.includes("Nạp từ Hồ sơ"), "User đăng nhập phải thấy nút nạp nhanh từ Hồ sơ");
  assert.equal(numPersonalHtml.includes("numerology-detail.html"), false, "Không được có link chết numerology-detail.html");

  const numCalHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=numerology&tool=num-calendar" }
  );
  assert.ok(numCalHtml.includes("Tính Con Số Năng Lượng Của Ngày"));
  assert.ok(numCalHtml.includes("util-num-month-grid"));
  assert.ok(numCalHtml.includes("/lich-ngay/"));
  assert.equal(numCalHtml.includes("day.html"), false, "Không được có link chết day.html");
});

test("13. Gói 3D-3: Ngày Này Năm Xưa, 12 Cung Hoàng Đạo, Nhịp Sinh Học & Từ Điển Cổ Học hoàn tất 10/10 chuyên mục /tien-ich (SSR-safe, 0 link chết .html)", async () => {
  const exploreUtilsMod = await vite.ssrLoadModule(
    "/src/features/utilities/utils/exploreUtils.js"
  );
  const utilitiesViewMod = await vite.ssrLoadModule(
    "/src/features/utilities/views/UtilitiesView.jsx"
  );

  // 0. Đảm bảo đã xóa sạch khung chờ UpcomingUtilitySlot.jsx & ảnh bìa mặc định tồn tại trên đĩa
  assert.equal(
    fs.existsSync(
      path.join(webRoot, "src/features/utilities/components/UpcomingUtilitySlot.jsx")
    ),
    false,
    "UpcomingUtilitySlot.jsx phải được xóa sau khi hoàn tất 10/10 chuyên mục"
  );
  assert.equal(
    fs.existsSync(
      path.join(
        webRoot,
        "public/assets/images/calendar-covers/thang-11/nguyen-thi-minh-khai-01-11-1910-28-08-1941.jpg"
      )
    ),
    true,
    "Ảnh bìa mặc định calendar-covers phải tồn tại trong apps/web/public/assets/images"
  );

  // 1. Kiểm chứng thuật toán Ngày Này Năm Xưa (Mục 5)
  const janItems = exploreUtilsMod.buildHistoryItemsForMonth(1, 2026);
  assert.ok(janItems.length >= 10, "Tháng 01 phải có nhiều tư liệu danh nhân & sự kiện");
  const janIntl = exploreUtilsMod.filterHistoryItems(janItems, { scope: "intl" });
  const janVn = exploreUtilsMod.filterHistoryItems(janItems, { scope: "vn" });
  assert.ok(janIntl.length >= 1, "Phải lọc được sự kiện Quốc tế trong tháng 01");
  assert.ok(janVn.length >= 1, "Phải lọc được danh nhân/sự kiện Việt Nam trong tháng 01");
  const page7 = exploreUtilsMod.arrangeHistoryBentoPage(
    janItems.slice(0, 7).map((item, idx) => ({ item, globalIdx: idx }))
  );
  assert.equal(page7.length, 7);
  assert.equal(page7[0].isFeatured, true, "Trang 7 thẻ phải nổi bật ô 0 (span 2)");
  assert.equal(page7[6].isFeatured, true, "Trang 7 thẻ phải nổi bật ô 6 (span 2)");

  // 2. Kiểm chứng thuật toán 12 Cung Hoàng Đạo (Mục 6)
  const anchor = { year: 2026, month: 12, day: 30 };
  const signs = exploreUtilsMod.getHoroscopeSigns(anchor);
  assert.equal(signs.length, 12, "Phải nạp đủ 12 Cung Hoàng Đạo từ horoscope.json");
  assert.equal(exploreUtilsMod.getMaxDayOfMonth(2), 29, "Tháng 2 phải cho phép chọn ngày sinh 29/02");
  assert.equal(
    exploreUtilsMod.getSignByMonthDay(signs, 1, 13)?.key,
    "capricorn",
    "13/01 phải thuộc cung Ma Kết (capricorn)"
  );
  assert.equal(
    exploreUtilsMod.getSignByMonthDay(signs, 2, 29)?.key,
    "pisces",
    "29/02 phải thuộc cung Song Ngư (pisces)"
  );

  // 3. Kiểm chứng thuật toán Nhịp Sinh Học (Mục 9)
  const bioModel = exploreUtilsMod.computeBiorhythmChartModel({
    birth: { day: 13, month: 1, year: 1987 },
    anchorParts: anchor,
    dayOffset: 0,
  });
  assert.equal(bioModel.activeSnap.items.length, 4, "Phải tính đủ 4 chu kỳ Thể chất/Tình cảm/Trí tuệ/Trực giác");
  assert.equal(bioModel.svg.wavePaths.length, 4, "Biểu đồ SVG phải vẽ đủ 4 đường sóng sin");
  assert.equal(bioModel.svg.cursorDots.length, 4, "Phải vẽ đủ 4 điểm nút tại ngày đang chọn");
  assert.ok(bioModel.activeSnap.daysAlive > 10000);

  // 4. Kiểm chứng Từ Điển Cổ Học (Mục 10)
  assert.equal(exploreUtilsMod.FENGSHUI_DICT.length, 44, "Từ điển Cổ học phải có đủ 44 mục");
  assert.equal(
    exploreUtilsMod.filterFengShuiDict({ filterKey: "fs-napam" }).length,
    30,
    "Nhóm Nạp Âm Ngũ Hành phải có đủ 30 mục"
  );
  assert.equal(
    exploreUtilsMod.filterFengShuiDict({ filterKey: "fs-lucdieu" }).length,
    6,
    "Nhóm Khổng Minh Lục Diệu phải có đủ 6 mục"
  );
  assert.equal(
    exploreUtilsMod.filterFengShuiDict({ filterKey: "fs-bagua" }).length,
    8,
    "Nhóm Bát Quái Hậu Thiên phải có đủ 8 mục"
  );
  assert.ok(
    exploreUtilsMod
      .filterFengShuiDict({ filterKey: "fs-all", query: "lu trung hoa" })
      .some((x) => x.title === "Lư Trung Hỏa"),
    "Tìm kiếm không dấu phải tìm thấy Lư Trung Hỏa"
  );
  assert.equal(
    exploreUtilsMod.findNapAmByYear(1987)?.title,
    "Lư Trung Hỏa",
    "Năm 1987 (Đinh Mão) phải ứng Nạp Âm Lư Trung Hỏa"
  );

  // 5. Kiểm chứng SSR cho cả 4 tab mới & nút Nạp từ Hồ sơ (0 link chết .html)
  const demoSession = {
    user: {
      id: "u-exp",
      fullName: "Nguyễn Minh Khôi",
      birthDate: "1987-01-13",
      email: "khoi@lichphongthuy.vn",
    },
    accessToken: "jwt-demo",
  };

  const historyHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=history" }
  );
  assert.ok(historyHtml.includes("panel-history"));
  assert.ok(historyHtml.includes("Ngày Này Năm Xưa • Sự Kiện &amp; Danh Nhân Lịch Sử"));
  assert.ok(historyHtml.includes("util-history-card"));
  assert.equal(historyHtml.includes("detail.html"), false, "Không được có link chết detail.html");

  const horoscopeHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=horoscope", initialSession: demoSession }
  );
  assert.ok(horoscopeHtml.includes("panel-horoscope"));
  assert.ok(horoscopeHtml.includes("Khám Phá 12 Cung Hoàng Đạo (Horoscope)"));
  assert.ok(horoscopeHtml.includes("/assets/icons/horoscope/capricorn.svg"));
  assert.ok(horoscopeHtml.includes("Nạp từ Hồ sơ"), "User đăng nhập phải thấy nút Nạp từ Hồ sơ ở Cung Hoàng Đạo");
  assert.equal(horoscopeHtml.includes("bazi.html"), false, "Không được có link chết bazi.html");

  const bioHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=biorhythm", initialSession: demoSession }
  );
  assert.ok(bioHtml.includes("panel-biorhythm"));
  assert.ok(bioHtml.includes("Phân Tích Nhịp Sinh Học (Biorhythm)"));
  assert.ok(bioHtml.includes("bio-interactive-svg"));
  assert.ok(bioHtml.includes("util-bio-wave-path"));
  assert.ok(bioHtml.includes("Nạp từ Hồ sơ"), "User đăng nhập phải thấy nút Nạp từ Hồ sơ ở Nhịp Sinh Học");
  assert.equal(bioHtml.includes("day.html"), false, "Không được có link chết day.html");

  const fsHtml = renderWithProviders(
    React.createElement(utilitiesViewMod.UtilitiesView),
    { route: "/tien-ich?tab=fengshui&tool=fs-all", initialSession: demoSession }
  );
  assert.ok(fsHtml.includes("panel-fengshui"));
  assert.ok(fsHtml.includes("Từ Điển Bách Khoa Phong Thủy &amp; Lục Thập Hoa Giáp"));
  assert.ok(fsHtml.includes("44 mục"));
  assert.ok(fsHtml.includes("Hải Trung Kim"));
  assert.ok(fsHtml.includes("Cung Đại An"));
  assert.ok(fsHtml.includes("Quẻ Càn"));
  assert.ok(fsHtml.includes("Nạp từ Hồ sơ"), "User đăng nhập phải thấy nút Nạp từ Hồ sơ ở Từ điển Cổ học");
  assert.equal(fsHtml.includes("bazi.html"), false, "Không được có link chết bazi.html");
});

test("14. Gói 3E-1: BatTrachEngine & BatTrachView (/bat-trach) tính chuẩn Cung Phi, 8 Du Niên, 24 Sơn, 6 không gian & SSR an toàn (0 link chết .html)", async () => {
  const btEngineMod = await vite.ssrLoadModule(
    "/src/features/battrach/utils/battrach-engine.js"
  );
  const btViewMod = await vite.ssrLoadModule(
    "/src/features/battrach/views/BatTrachView.jsx"
  );
  const reduxMod = await vite.ssrLoadModule("react-redux");
  const storeMod = await vite.ssrLoadModule("/src/store/index.js");
  const store = storeMod.createAppStore({ persist: false, syncTheme: false });

  // 1. Kiểm chứng thuật toán Cung Phi (kể cả Nam 5 -> Khôn, Nữ 5 -> Cấn & sinh trước Tết)
  const beforeTet = btEngineMod.parseBirthInput("13/01/1987");
  assert.ok(beforeTet, "parseBirthInput phải nhận diện ngày Dương dd/mm/yyyy");
  assert.equal(beforeTet.lunarYear, 1986);
  assert.equal(beforeTet.beforeTet, true);
  assert.equal(beforeTet.canChi, "Bính Dần");

  const kuaMale1986 = btEngineMod.getKuaInfo(1986, "male");
  assert.equal(kuaMale1986.kua, 2, "Nam sinh 1986 quy số 5 phải chuyển về Cung Khôn (2)");
  assert.equal(kuaMale1986.name, "Khôn");
  assert.equal(kuaMale1986.groupLabel, "Tây Tứ Mệnh");

  const kuaFemale1990 = btEngineMod.getKuaInfo(1990, "female");
  assert.equal(kuaFemale1990.kua, 8, "Nữ sinh 1990 quy số 5 phải chuyển về Cung Cấn (8)");
  assert.equal(kuaFemale1990.name, "Cấn");

  // 2. Kiểm chứng 24 Sơn & ma trận 8 Du Niên + 6 không gian
  const deg180 = btEngineMod.getDirectionByDegree(180);
  assert.equal(deg180.facingDir.code, "S");
  assert.equal(deg180.facingMtn, "Ngọ");
  assert.equal(deg180.sittingMtn, "Tý");

  const analysisNE = btEngineMod.analyzeBatTrach(1986, "male", 45);
  assert.equal(analysisNE.sectors.length, 8, "Phải có đủ 8 phương vị Bát Trạch");
  assert.equal(analysisNE.goodSectors.length, 4, "Phải có đủ 4 hướng Cát");
  assert.equal(analysisNE.badSectors.length, 4, "Phải có đủ 4 hướng Hung");
  assert.equal(analysisNE.rooms.length, 6, "Phải phối đủ 6 không gian thực tế");
  assert.equal(analysisNE.facingResult.starName, "Sinh Khí");
  assert.equal(analysisNE.facingResult.isGood, true);

  // 3. Kiểm chứng SSR cho khách chưa đăng nhập (tự do 100%, 0 link chết .html)
  const guestHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(btViewMod.BatTrachView)
    ),
    { route: "/bat-trach?year=1986&gender=male&deg=45" }
  );

  assert.ok(guestHtml.includes("bt-page"));
  assert.ok(guestHtml.includes("Xem Hướng Nhà"));
  assert.ok(guestHtml.includes("La Bàn Bát Trạch"));
  assert.ok(guestHtml.includes('id="bt-wheel-svg"'));
  assert.ok(guestHtml.includes("Cung Khôn (Thổ)"));
  assert.ok(guestHtml.includes("Tây Tứ Mệnh"));
  assert.ok(guestHtml.includes("Sinh Khí"));
  assert.ok(guestHtml.includes("/phi-tinh?mode=house&amp;deg=45"));
  assert.ok(guestHtml.includes("Phối Bố Cục 6 Không Gian Chuẩn Bát Trạch Minh Cảnh"));
  assert.ok(guestHtml.includes("Bếp Nấu (Táo)"));
  assert.ok(guestHtml.includes("/dang-nhap"));
  assert.equal(guestHtml.includes("phitinh.html"), false, "Không được có link chết phitinh.html");
  assert.equal(guestHtml.includes("sign-in.html"), false, "Không được có link chết sign-in.html");
  assert.equal(guestHtml.includes("profile.html"), false, "Không được có link chết profile.html");

  // 4. Kiểm chứng SSR cho thành viên đã đăng nhập (nút nạp nhanh Hồ sơ)
  const authedHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(btViewMod.BatTrachView)
    ),
    {
      route: "/bat-trach",
      initialSession: {
        user: {
          id: "u-bt",
          fullName: "Nguyễn Văn An",
          birthDate: "1987-01-13",
          gender: "male",
          email: "an@lichphongthuy.vn",
        },
        accessToken: "jwt-demo",
      },
    }
  );

  assert.ok(authedHtml.includes("Lấy từ Hồ sơ"), "User đăng nhập phải thấy nút Lấy từ Hồ sơ");
  assert.ok(authedHtml.includes("Nạp nhanh từ Hồ sơ"), "User đăng nhập phải thấy thanh nạp nhanh Hồ sơ");
});

test("15. Gói 3E-2: SaoHanEngine, XongDatEngine cùng SSR cho SaoHanView (/sao-han) & XongDatView (/xong-dat) chạy chuẩn thuật toán (0 link chết .html)", async () => {
  const shEngineMod = await vite.ssrLoadModule(
    "/src/features/saohan/utils/saohan-engine.js"
  );
  const shViewMod = await vite.ssrLoadModule(
    "/src/features/saohan/views/SaoHanView.jsx"
  );
  const xdEngineMod = await vite.ssrLoadModule(
    "/src/features/xongdat/utils/xongdat-engine.js"
  );
  const xdViewMod = await vite.ssrLoadModule(
    "/src/features/xongdat/views/XongDatView.jsx"
  );
  const reduxMod = await vite.ssrLoadModule("react-redux");
  const storeMod = await vite.ssrLoadModule("/src/store/index.js");
  const store = storeMod.createAppStore({ persist: false, syncTheme: false });

  // 1. Kiểm chứng thuật toán SaoHanEngine (sinh trước Tết, Cửu Diệu Nam/Nữ, Bát Hạn, Tam Tai, Kim Lâu, Hoang Ốc, Thái Tuế)
  const shBeforeTet = shEngineMod.parseBirthInput("20/01/1987");
  assert.ok(shBeforeTet, "SaoHanEngine.parseBirthInput phải đọc được ngày Dương dd/mm/yyyy");
  assert.equal(shBeforeTet.lunarYear, 1986, "20/01/1987 (trước Tết Đinh Mão) phải quy về năm Âm 1986");
  assert.equal(shBeforeTet.beforeTet, true);

  const evalMale1986 = shEngineMod.evaluatePerson(
    { name: "Nguyễn Văn An", birthInput: "1986", gender: "male" },
    2026
  );
  assert.equal(evalMale1986.tuoiMu, 41);
  assert.equal(evalMale1986.star.id, "thaiduong", "Nam 41 tuổi mụ (41 % 9 = 5) phải gặp sao Thái Dương");
  assert.equal(evalMale1986.han.id, "toan_tan", "Nam 41 tuổi mụ (4+1-1=4) phải gặp hạn Toán Tận");
  assert.equal(evalMale1986.kimLau.has, false, "41 % 9 = 5 không phạm Kim Lâu");
  assert.equal(evalMale1986.hoangOc.label, "Ngũ Thọ Tử");
  assert.equal(evalMale1986.hoangOc.has, true);
  assert.equal(evalMale1986.thaiTue.has, false);

  const evalFemale1986 = shEngineMod.evaluatePerson(
    { name: "Trần Thị Bình", birthInput: "1986", gender: "female" },
    2026
  );
  assert.equal(evalFemale1986.star.id, "thotu", "Nữ 41 tuổi mụ (41 % 9 = 5) phải gặp sao Thổ Tú");

  const evalThaiTue = shEngineMod.evaluatePerson(
    { name: "Tuổi Tý", birthInput: "1996", gender: "male" },
    2026
  );
  assert.equal(evalThaiTue.thaiTue.has, true, "Tuổi Tý năm Ngọ 2026 phải phạm Xung Thái Tuế");
  assert.equal(evalThaiTue.thaiTue.label, "Xung Thái Tuế");

  // 2. Kiểm chứng thuật toán XongDatEngine (6 tiêu chí, Top 10 ứng viên & Mùng 1 Tết)
  const xdBeforeTet = xdEngineMod.parseBirthInput("13/01/1987");
  assert.equal(xdBeforeTet.lunarYear, 1986);
  assert.equal(xdBeforeTet.beforeTet, true);
  assert.equal(xdBeforeTet.meta.canChi, "Bính Dần");

  const tet2027 = xdEngineMod.getTetOpeningInfo(2027);
  assert.equal(tet2027.year, 2027);
  assert.equal(tet2027.canChi, "Đinh Mùi");
  assert.equal(tet2027.solarStr, "06/02/2027", "Mùng 1 Tết Đinh Mùi 2027 phải là 06/02/2027");
  assert.ok(tet2027.goodMorningHours.length >= 1, "Phải tính được Giờ Hoàng Đạo sáng Mùng 1 Tết");

  const xdEval = xdEngineMod.evaluateGuestForHost(1986, 1990, 2027);
  assert.equal(xdEval.criteria.length, 6, "XongDatEngine phải chấm đủ 6 tiêu chí");
  assert.ok(xdEval.score >= 0 && xdEval.score <= 100);

  const xdTop = xdEngineMod.getTopCandidates(1986, 2027, { limit: 10 });
  assert.equal(xdTop.length, 10, "getTopCandidates phải trả về đủ Top 10 tuổi đẹp nhất");
  assert.ok(xdTop[0].score >= xdTop[9].score, "Danh sách Top 10 phải xếp hạng giảm dần theo điểm");

  // 3. Kiểm chứng SSR SaoHanView (/sao-han) cho khách & thành viên đăng nhập (0 link chết .html)
  const shGuestHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(shViewMod.SaoHanView)
    ),
    { route: "/sao-han?year=2026&birth=1986&gender=male&name=Gia%20Chu" }
  );
  assert.ok(shGuestHtml.includes("sh-page"));
  assert.ok(shGuestHtml.includes("Bảng Sao Hạn Gia Đình"));
  assert.ok(shGuestHtml.includes("Năm 2026 (Bính Ngọ)"));
  assert.ok(shGuestHtml.includes("Thái Dương"));
  assert.ok(shGuestHtml.includes("Toán Tận"));
  assert.ok(shGuestHtml.includes("Ngũ Thọ Tử"));
  assert.ok(shGuestHtml.includes("Xuất PDF"));
  assert.ok(shGuestHtml.includes("Xuất Word"));
  assert.ok(shGuestHtml.includes("/dang-nhap"));
  assert.equal(shGuestHtml.includes("vankhan-detail.html"), false, "Không được có link chết vankhan-detail.html");
  assert.equal(shGuestHtml.includes("profile.html"), false, "Không được có link chết profile.html");
  assert.equal(shGuestHtml.includes("sign-in.html"), false, "Không được có link chết sign-in.html");

  const shAuthedHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(shViewMod.SaoHanView)
    ),
    {
      route: "/sao-han?year=2026",
      initialSession: {
        user: {
          id: "u-sh",
          fullName: "Nguyễn Văn An",
          birthDate: "1987-01-13",
          gender: "male",
          email: "an@lichphongthuy.vn",
        },
        accessToken: "jwt-demo",
      },
    }
  );
  assert.ok(shAuthedHtml.includes("Đã tự động đồng bộ"), "User đăng nhập phải thấy đồng bộ Hồ sơ");
  assert.ok(shAuthedHtml.includes("Nguyễn Văn An"));
  assert.ok(shAuthedHtml.includes("Thái Dương"));
  assert.ok(shAuthedHtml.includes("Lưu luôn vào Danh sách Người thân trên Hồ sơ"));

  // 4. Kiểm chứng SSR XongDatView (/xong-dat) cho khách & thành viên đăng nhập (0 link chết .html)
  const xdGuestHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(xdViewMod.XongDatView)
    ),
    { route: "/xong-dat?year=2027&host=1986" }
  );
  assert.ok(xdGuestHtml.includes("xd-page"));
  assert.ok(xdGuestHtml.includes("Xem Tuổi Xông Đất"));
  assert.ok(xdGuestHtml.includes("Năm 2027 (Đinh Mùi)"));
  assert.ok(xdGuestHtml.includes("06/02/2027"));
  assert.ok(xdGuestHtml.includes("1986 — Bính Dần"));
  assert.ok(xdGuestHtml.includes("Top Tuổi Xông Đất Đẹp Nhất"));
  assert.ok(xdGuestHtml.includes("xd-cand-card"));
  assert.ok(xdGuestHtml.includes('href="/sao-han"'));
  assert.equal(xdGuestHtml.includes("saohan.html"), false, "Không được có link chết saohan.html");
  assert.equal(xdGuestHtml.includes("sign-in.html"), false, "Không được có link chết sign-in.html");
  assert.equal(xdGuestHtml.includes("profile.html"), false, "Không được có link chết profile.html");

  const xdAuthedHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(xdViewMod.XongDatView)
    ),
    {
      route: "/xong-dat?year=2027",
      initialSession: {
        user: {
          id: "u-xd",
          fullName: "Nguyễn Văn An",
          birthDate: "1987-01-13",
          gender: "male",
          email: "an@lichphongthuy.vn",
        },
        accessToken: "jwt-demo",
      },
    }
  );
  assert.ok(xdAuthedHtml.includes("Lấy từ Hồ sơ"), "User đăng nhập phải thấy nút Lấy từ Hồ sơ ở Xông Đất");
  assert.ok(xdAuthedHtml.includes("Nạp nhanh từ Hồ sơ"), "User đăng nhập phải thấy thanh nạp nhanh Hồ sơ");
});

test("16. Gói 3E-3: DungSuEngine, SSR DungSuView (/dung-su) & mở khóa 100% điều hướng (0 mục comingSoon trên Sidebar, 0 link chết .html)", async () => {
  const { DEFAULT_SIDEBAR_ITEMS } = bentoMod;
  const dsEngineMod = await vite.ssrLoadModule(
    "/src/features/dungsu/utils/dungsu-engine.js"
  );
  const dsViewMod = await vite.ssrLoadModule(
    "/src/features/dungsu/views/DungSuView.jsx"
  );
  const reduxMod = await vite.ssrLoadModule("react-redux");
  const storeMod = await vite.ssrLoadModule("/src/store/index.js");
  const store = storeMod.createAppStore({ persist: false, syncTheme: false });

  // 1. Xác nhận 0 mục comingSoon còn sót trên toàn bộ Sidebar
  const comingSoonItems = [];
  for (const item of DEFAULT_SIDEBAR_ITEMS) {
    if (item.comingSoon) comingSoonItems.push(item.label);
    for (const sub of item.subItems || []) {
      if (sub.comingSoon || !sub.to) comingSoonItems.push(sub.label);
    }
  }
  assert.deepEqual(
    comingSoonItems,
    [],
    "Toàn bộ Sidebar phải mở khóa 100%, không còn mục comingSoon nào"
  );

  // 2. Kiểm chứng thuật toán DungSuEngine (8 mục đích, sinh trước Tết, quét 45 ngày & bấm cung Trùng Tang)
  assert.equal(Object.keys(dsEngineMod.PURPOSES).length, 8, "Phải có đủ 8 mục đích dụng sự");

  const hostBeforeTet = dsEngineMod.parseHostBirth("13/01/1987");
  assert.ok(hostBeforeTet, "parseHostBirth phải đọc được ngày Dương dd/mm/yyyy");
  assert.equal(hostBeforeTet.lunarYear, 1986, "13/01/1987 (trước Tết) phải quy về năm Âm 1986");
  assert.equal(hostBeforeTet.meta.canChi, "Bính Dần");

  const scanned = dsEngineMod.scanDateRange({
    startDate: new Date(2026, 11, 30),
    daysCount: 45,
    purposeId: "cuoihoi",
    hostMeta: hostBeforeTet.meta,
  });
  assert.equal(scanned.length, 45, "scanDateRange phải quét đủ 45 ngày liên tiếp");
  assert.ok(scanned[0].dayCanChi && scanned[0].trucName && scanned[0].isoDate === "2026-12-30");
  assert.ok(scanned.every((r) => r.score >= 0 && r.score <= 100));

  const ttMale = dsEngineMod.calculateTrungTang({
    gender: "male",
    tuoiMu: 75,
    deathMonth: 11,
    deathDay: 15,
    deathHourIdx: 0,
  });
  assert.equal(ttMale.steps.length, 4, "Tính Trùng Tang phải trả về đủ 4 cung Tuổi–Tháng–Ngày–Giờ");
  assert.ok(ttMale.verdictTitle && ttMale.verdictDesc);

  const ttFemale = dsEngineMod.calculateTrungTang({
    gender: "female",
    tuoiMu: 68,
    deathMonth: 6,
    deathDay: 12,
    deathHourIdx: 6,
  });
  assert.equal(ttFemale.steps.length, 4);
  assert.notEqual(
    ttFemale.steps[0].branchIdx,
    ttMale.steps[0].branchIdx,
    "Nam thuận từ Dần và Nữ nghịch từ Thân phải cho cung Tuổi khác nhau"
  );

  // 3. Kiểm chứng SSR DungSuView (Chế độ 1: Lọc Ngày Tốt — Khách dùng tự do 100%)
  const guestPickerHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(dsViewMod.DungSuView)
    ),
    { route: "/dung-su?purpose=cuoihoi&date=2026-12-30&days=45&host=1986" }
  );
  assert.ok(guestPickerHtml.includes("ds-page"));
  assert.ok(guestPickerHtml.includes("Lịch Dụng Sự"));
  assert.ok(guestPickerHtml.includes("Cưới hỏi / Ăn hỏi"));
  assert.ok(guestPickerHtml.includes("Bính Dần"));
  assert.ok(guestPickerHtml.includes("ds-day-card"));
  assert.ok(guestPickerHtml.includes("Đại Cát"));
  assert.equal(guestPickerHtml.includes("day.html"), false, "Không được có link chết day.html");
  assert.equal(guestPickerHtml.includes("dungsu.html"), false, "Không được có link chết dungsu.html");

  // 4. Kiểm chứng SSR DungSuView (Chế độ 2: Tính Trùng Tang)
  const trungTangHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(dsViewMod.DungSuView)
    ),
    { route: "/dung-su?mode=trungtang" }
  );
  assert.ok(trungTangHtml.includes("Bấm Đốt Tính Trùng Tang"));
  assert.ok(trungTangHtml.includes("Kết Quả Bấm Cung"));
  assert.ok(trungTangHtml.includes("ds-tt-step-card"));
  assert.ok(trungTangHtml.includes("Cung Tuổi mụ"));

  // 5. Kiểm chứng SSR DungSuView cho thành viên đăng nhập (Nạp nhanh từ Hồ sơ)
  const authedHtml = renderWithProviders(
    React.createElement(
      reduxMod.Provider,
      { store },
      React.createElement(dsViewMod.DungSuView)
    ),
    {
      route: "/dung-su?date=2026-12-30",
      initialSession: {
        user: {
          id: "u-ds",
          fullName: "Nguyễn Văn An",
          birthDate: "1987-01-13",
          gender: "male",
          email: "an@lichphongthuy.vn",
        },
        accessToken: "jwt-demo",
      },
    }
  );
  assert.ok(authedHtml.includes("Nạp nhanh từ Hồ sơ"), "User đăng nhập phải thấy thanh nạp nhanh Hồ sơ");
  assert.ok(authedHtml.includes("Nguyễn Văn An"));
  assert.ok(authedHtml.includes("Bính Dần (1986)"));
});
