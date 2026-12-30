import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

import {
  ALL_HOLIDAYS_CATALOG,
  BUDDHISM_HOLIDAYS,
  VIETNAM_HOLIDAYS,
  resolveCellHolidayDisplay,
} from "../src/features/home/data/holidaysCatalog.js";
import {
  FALLBACK_HISTORY_COVER,
} from "../src/lib/historicalDay.js";
import {
  DEFAULT_HISTORY_QUOTE,
  getHomeBlocHistoryPayload,
} from "../src/lib/homeHistoryDay.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const sharedEnginesBrowserUrl = pathToFileURL(
  path.resolve(webRoot, "..", "..", "packages", "shared-engines", "browser.mjs")
).href;
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-home";

let vite;
let engines;
let routerMod;
let reduxMod;
let storeMod;
let themeHookMod;
let authHookMod;
let homeViewMod;
let homeCalUtilsMod;
let historyRouteMod;

before(async () => {
  engines = await import(sharedEnginesBrowserUrl);
  await engines.ensureEnginesReadyAsync();
  globalThis.__LPT_TEST_ENGINES_HOME__ = engines;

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
        name: "test-native-shared-engines-home",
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
              "const m = globalThis.__LPT_TEST_ENGINES_HOME__;",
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
  homeViewMod = await vite.ssrLoadModule("/src/features/home/views/HomeView.jsx");
  homeCalUtilsMod = await vite.ssrLoadModule(
    "/src/features/home/utils/homeCalendarUtils.js"
  );
  historyRouteMod = await vite.ssrLoadModule("/src/app/api/history-day/route.js");
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

function renderHome(props = {}, route = "/") {
  const { MemoryRouter } = routerMod;
  const { Provider } = reduxMod;
  const { ThemeProvider } = themeHookMod;
  const { AuthProvider } = authHookMod;
  const store = storeMod.createAppStore({ persist: false, syncTheme: false });

  return renderToStaticMarkup(
    React.createElement(
      Provider,
      { store },
      React.createElement(
        ThemeProvider,
        null,
        React.createElement(
          AuthProvider,
          { initialSession: null, bootstrapMe: false },
          React.createElement(
            MemoryRouter,
            { initialEntries: [route] },
            React.createElement(homeViewMod.HomeView, props)
          )
        )
      )
    )
  );
}

test("HOME-1. Cấu trúc HomeView khớp 1:1 bản gốc v1 (bỏ .bento-workspace, đủ 2 cột col-5 / col-7, .bloc-card, .fengshui-stack & 42 ô .month-cal)", () => {
  const initialHistory = getHomeBlocHistoryPayload("2026-01-01");
  const html = renderHome({ initialHistory });

  // Bỏ hẳn giao diện dashboard tự chế .bento-workspace / .bento-surface
  assert.equal(html.includes("bento-workspace"), false);
  assert.equal(html.includes("home-personal-card"), false);

  // Đúng cấu trúc main.home-page -> .container -> .row.home-page__row -> col-5 / col-7
  assert.ok(html.includes('class="main home-page"'));
  assert.ok(html.includes('class="row home-page__row"'));
  assert.ok(html.includes('class="col-5 col-lg-12 home-page__left"'));
  assert.ok(html.includes('class="col-7 col-lg-12 home-page__right"'));

  // Cột Trái Component 1: Tờ Lịch Bloc 16:9 (.bloc-card) đủ 4 tầng + ProtectedArtwork
  assert.ok(html.includes('class="bloc-card"'));
  assert.ok(html.includes('class="bloc-card__top"'));
  assert.ok(html.includes('id="home-share-btn"'));
  assert.ok(html.includes('class="bloc-card__media"'));
  assert.ok(html.includes("protected-artwork"));
  assert.ok(html.includes('class="bloc-card__overlay"'));
  assert.ok(html.includes('class="bloc-card__caption-badge"'));
  assert.ok(html.includes('class="bloc-card__ribbon"'));
  assert.ok(html.includes('class="bloc-card__bottom"'));

  // Cột Trái Component 2: .fengshui-stack đủ 6 chip Hoàng Đạo + 6 chip Hắc Đạo + 2 .fengshui-card + quote + AI button
  assert.ok(html.includes('class="fengshui-stack"'));
  const goodChipCount = (html.match(/fengshui-hours__chip--good/g) || []).length;
  const badChipCount = (html.match(/fengshui-hours__chip--bad/g) || []).length;
  assert.equal(goodChipCount, 6, "Phải có đúng 6 chip Giờ Hoàng Đạo");
  assert.equal(badChipCount, 6, "Phải có đúng 6 chip Giờ Hắc Đạo");
  assert.ok(html.includes('id="detail-truc-title"'));
  assert.ok(html.includes('id="detail-star-title"'));
  assert.ok(html.includes('id="detail-age-good"'));
  assert.ok(html.includes('id="detail-age-bad"'));
  assert.ok(html.includes('id="detail-do-list"'));
  assert.ok(html.includes('id="detail-dont-list"'));
  assert.ok(html.includes('class="fengshui-quote"'));
  assert.ok(html.includes("Hỏi AI luận sâu"));

  // Cột Phải: Bảng Lịch Tháng Bento (.month-cal) đủ toolbar, 7 thứ, đúng 42 ô ngày & 4 nút lọc legend
  assert.ok(html.includes('class="month-cal"'));
  assert.ok(html.includes('id="cal-prev-month"'));
  assert.ok(html.includes('id="cal-next-month"'));
  assert.ok(html.includes('id="cal-today-btn"'));
  assert.ok(html.includes('id="cal-month-dropdown"'));
  assert.ok(html.includes('id="cal-year-dropdown"'));
  assert.ok(html.includes('class="month-cal__weekdays"'));

  const cellMatches = html.match(/data-solar="\d+"/g) || [];
  assert.equal(cellMatches.length, 42, "Lưới Lịch Tháng phải render đúng 42 ô ngày");

  for (const filterKey of ["good", "bad", "holiday", "today"]) {
    assert.ok(
      html.includes(`data-filter="${filterKey}"`),
      `Thiếu nút lọc legend: ${filterKey}`
    );
  }
});

test("HOME-2. Nguồn dữ liệu lịch sử thật (historicalDay.js 12 tháng + world-events.json), Route Handler /api/history-day & cấm fetch tĩnh public/api", async () => {
  // Kiểm tra 01/01 có Danh nhân VN (/danh-nhan/nguyen-chi-thanh kèm ảnh thật) & Sự kiện Quốc tế (TCP/IP 1983)
  const jan01 = getHomeBlocHistoryPayload("2026-01-01");
  assert.equal(jan01.iso, "2026-01-01");
  assert.ok(jan01.vnEvents.length >= 1);
  assert.equal(jan01.vnEvents[0].detailHref, "/danh-nhan/nguyen-chi-thanh");
  assert.equal(jan01.vnEvents[0].cover, "/images/history/figures/nguyen-chi-thanh.webp");
  assert.ok(jan01.intlEvents.length >= 1);
  assert.match(jan01.intlEvents[0].title, /Internet|TCP\/IP/i);
  assert.equal(jan01.intlEvents[0].detailHref, "/lich-ngay/2026-01-01");
  assert.equal(jan01.intlEvents[0].cover, FALLBACK_HISTORY_COVER);

  // Kiểm tra ngày có sự kiện VN kèm khóa ngoại figure_ids (17/01 — Đồng Khởi Bến Tre)
  const jan17 = getHomeBlocHistoryPayload("2026-01-17");
  assert.ok(jan17.vnEvents.some((ev) => ev.kind === "event" && ev.detailHref === "/lich-ngay/2026-01-17"));

  // Kiểm tra ngày sinh/mất & sự kiện chéo tháng từ đủ 12 tháng (06/07 — ngày mất Nguyễn Chí Thanh; 02/09 — Quốc khánh)
  const jul06 = getHomeBlocHistoryPayload("2026-07-06");
  assert.ok(
    jul06.vnEvents.some((it) => it.detailHref === "/danh-nhan/nguyen-chi-thanh"),
    "Phải tự động khớp ngày mất 06/07 của Nguyễn Chí Thanh từ kho 12 tháng"
  );
  const sep02 = getHomeBlocHistoryPayload("2026-09-02");
  assert.ok(sep02.vnEvents.length >= 1, "Ngày 02/09 phải có dữ liệu lịch sử từ month-09.json");

  // Kiểm tra fallbackItem luôn an toàn (0 lỗi 404)
  const dec29 = getHomeBlocHistoryPayload("2026-12-29");
  assert.equal(dec29.fallbackItem.cover, FALLBACK_HISTORY_COVER);
  assert.equal(dec29.fallbackItem.detailHref, "/lich-ngay/2026-12-29");
  assert.equal(dec29.fallbackItem.quote, DEFAULT_HISTORY_QUOTE);

  // Kiểm tra Route Handler GET /api/history-day?date=...
  const okRes = await historyRouteMod.GET(
    new Request("http://localhost:5173/api/history-day?date=2026-01-09")
  );
  assert.equal(okRes.status, 200);
  const okBody = await okRes.json();
  assert.equal(okBody.success, true);
  assert.equal(okBody.data.iso, "2026-01-09");
  assert.ok(okBody.data.intlEvents.some((ev) => /iPhone/i.test(ev.title)));

  const badRes = await historyRouteMod.GET(
    new Request("http://localhost:5173/api/history-day?date=2025-02-29")
  );
  assert.equal(badRes.status, 400);

  // Đảm bảo không tồn tại thư mục public/api và không có fetch tĩnh /api/*.json trong features/home
  assert.equal(
    fs.existsSync(path.join(webRoot, "public", "api")),
    false,
    "Tuyệt đối không được tạo thư mục public/api"
  );

  const homeDir = path.join(webRoot, "src", "features", "home");
  const walk = (dir) => {
    const out = [];
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) out.push(...walk(full));
      else if (/\.(js|jsx)$/.test(ent.name)) out.push(full);
    }
    return out;
  };
  for (const file of walk(homeDir)) {
    const src = fs.readFileSync(file, "utf8");
    assert.equal(
      /\/api\/(?:holidays|figures|events|world-events|tags)\b/.test(src),
      false,
      `File ${path.basename(file)} không được fetch tĩnh tới /api/*.json`
    );
  }
});

test("HOME-3. Bộ 93 ngày lễ Việt Nam & Phật giáo + Lưới 42 ô ngày hoạt động chuẩn xác", () => {
  assert.equal(VIETNAM_HOLIDAYS.length, 72);
  assert.equal(BUDDHISM_HOLIDAYS.length, 21);
  assert.equal(ALL_HOLIDAYS_CATALOG.length, 93);

  const { LunarEngine } = engines;
  const { buildMonthCalendarCells } = homeCalUtilsMod;

  // 22/12/2026: Ngày thành lập QĐND Việt Nam
  const dec22Info = LunarEngine.getFullDayInfo(22, 12, 2026, 9);
  const dec22Holiday = resolveCellHolidayDisplay(
    22,
    12,
    2026,
    dec22Info,
    LunarEngine.getFullDayInfo
  );
  assert.equal(dec22Holiday.isHoliday, true);
  assert.equal(dec22Holiday.badgeText, "QĐND VN");

  // 31/05/2026 (15/04/2026 Âm lịch): Đại lễ Phật Đản
  const vesakSolar = LunarEngine.convertLunar2Solar(15, 4, 2026, 0);
  const vesakInfo = LunarEngine.getFullDayInfo(
    vesakSolar.sDay,
    vesakSolar.sMonth,
    vesakSolar.sYear,
    9
  );
  const vesakHoliday = resolveCellHolidayDisplay(
    vesakSolar.sDay,
    vesakSolar.sMonth,
    vesakSolar.sYear,
    vesakInfo,
    LunarEngine.getFullDayInfo
  );
  assert.equal(vesakHoliday.isHoliday, true);
  assert.equal(vesakHoliday.badgeText, "Lễ Phật Đản");

  const dec2026Cells = buildMonthCalendarCells({
    year: 2026,
    month: 12,
    selectedDate: { year: 2026, month: 12, day: 29, isoDate: "2026-12-29" },
    todayDate: { year: 2026, month: 12, day: 29, isoDate: "2026-12-29" },
  });
  assert.equal(dec2026Cells.length, 42);
  assert.equal(dec2026Cells[0].isMuted, true); // 30/11/2026 (Thứ 2)
  assert.equal(dec2026Cells[1].day, 1); // 01/12/2026 (Thứ 3)
  const activeCells = dec2026Cells.filter((c) => c.isActive);
  assert.equal(activeCells.length, 1);
  assert.equal(activeCells[0].isoDate, "2026-12-29");
});
