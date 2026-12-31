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
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-hardening";

let vite;
let engines;

before(async () => {
  engines = await import(sharedEnginesBrowserUrl);
  await engines.ensureEnginesReadyAsync();
  globalThis.__LPT_TEST_ENGINES_HARDENING__ = engines;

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
        name: "test-native-shared-engines-hardening",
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
              "const m = globalThis.__LPT_TEST_ENGINES_HARDENING__;",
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
  });
});

after(async () => {
  if (vite) await vite.close();
  delete globalThis.__LPT_TEST_ENGINES_HARDENING__;
});

test("H5-1. Ca biên Engine Lịch & Mệnh lý: giao năm Dương/Âm, tháng nhuận 2023/2025, giờ Tý sớm/muộn & ngày lỗi", async () => {
  const { LunarEngine, DestinyEngine } = engines;
  const baziCalcMod = await vite.ssrLoadModule("/src/features/bazi/utils/baziCalculator.js");
  const calendarUtilsMod = await vite.ssrLoadModule(
    "/src/features/utilities/utils/calendarUtils.js"
  );

  // 1. Giao năm Dương / Âm: 13/01/1987 DL = 14/12/1986 ÂL (năm Bính Dần)
  const lunar1987 = LunarEngine.convertSolar2Lunar(13, 1, 1987, 7);
  assert.equal(lunar1987.lunarDay, 14);
  assert.equal(lunar1987.lunarMonth, 12);
  assert.equal(lunar1987.lunarYear, 1986);
  assert.equal(lunar1987.lunarLeap, 0);

  const conv1987 = calendarUtilsMod.convertInlineDate({
    day: 13,
    month: 1,
    year: 1987,
    mode: "solar2lunar",
  });
  assert.equal(conv1987.info.lunarYear, 1986);
  assert.equal(conv1987.info.yearCanChi, "Bính Dần");

  // 2. Tháng nhuận 2023 (nhuận tháng 2) & 2025 (nhuận tháng 6)
  const leap2023 = calendarUtilsMod.convertInlineDate({
    day: 15,
    month: 2,
    year: 2023,
    mode: "lunar2solar",
    isLeap: true,
  });
  assert.equal(leap2023.warningMsg, "");
  assert.equal(leap2023.isoDate, "2023-04-05");
  assert.equal(leap2023.info.lunarLeap, 1);

  const leap2025 = calendarUtilsMod.convertInlineDate({
    day: 15,
    month: 6,
    year: 2025,
    mode: "lunar2solar",
    isLeap: true,
  });
  assert.equal(leap2025.warningMsg, "");
  assert.equal(leap2025.isoDate, "2025-08-08");
  assert.equal(leap2025.info.lunarLeap, 1);

  // Năm 2024 không có tháng 6 nhuận -> fallback tháng 6 thường + cảnh báo rõ ràng
  const nonLeap2024 = calendarUtilsMod.convertInlineDate({
    day: 15,
    month: 6,
    year: 2024,
    mode: "lunar2solar",
    isLeap: true,
  });
  assert.match(nonLeap2024.warningMsg, /không có tháng 06 nhuận/i);
  assert.equal(nonLeap2024.info.lunarLeap, 0);

  // 3. Giờ Tý sớm (00:00–00:59) & Giờ Tý muộn (23:00–23:59) trên Bát Tự, Lịch Ngày & Đổi Ngày
  assert.equal(LunarEngine.getBranchIndexFromHour(0), 0);
  assert.equal(LunarEngine.getBranchIndexFromHour(23), 0);
  assert.equal(LunarEngine.getBranchIndexFromHour(23.5), 0);
  assert.equal(LunarEngine.getBranchIndexFromHour(Number.NaN), 0);

  const earlyTy = DestinyEngine.buildDestinyProfile({
    birthDate: "2026-06-15",
    birthHour: 0,
    birthMinute: 30,
    gender: "male",
  });
  const lateTy = DestinyEngine.buildDestinyProfile({
    birthDate: "2026-06-15",
    birthHour: 23,
    birthMinute: 30,
    gender: "male",
  });
  assert.equal(earlyTy.pillars.day.label, "Canh Thân");
  assert.equal(earlyTy.pillars.hour.label, "Bính Tý");
  assert.equal(lateTy.pillars.day.label, "Canh Thân");
  assert.equal(lateTy.pillars.hour.label, "Mậu Tý");

  const baziTyChart = baziCalcMod.calculateBaziChart({
    calendarMode: "solar",
    selectedDay: 13,
    selectedMonth: 1,
    selectedYear: 1987,
    selectedHourKey: "ty",
    selectedGender: "male",
  });
  assert.equal(baziTyChart.baziYear, 1986, "13/01/1987 trước Lập Xuân phải có baziYear = 1986");
  assert.ok(
    baziTyChart.boundaryNotices.some((n) => n.id === "gio-ty"),
    "Chọn giờ Tý phải hiển thị cảnh báo ranh giới Tý sớm / Tý muộn"
  );

  // 4. Ngày không hợp lệ (30/02, 31/04, NaN, ngoài biên 1800 / 2200) -> không trả NaN hay crash
  const invalidFeb30Conv = calendarUtilsMod.convertInlineDate({
    day: 30,
    month: 2,
    year: 2025,
    mode: "solar2lunar",
  });
  assert.equal(invalidFeb30Conv.isoDate, "2025-02-28");
  assert.match(invalidFeb30Conv.warningMsg, /chỉ có 28 ngày/);
  assert.equal(Number.isNaN(invalidFeb30Conv.info.lunarDay), false);

  const invalidApr31Conv = calendarUtilsMod.convertInlineDate({
    day: 31,
    month: 4,
    year: 2025,
    mode: "solar2lunar",
  });
  assert.equal(invalidApr31Conv.isoDate, "2025-04-30");
  assert.match(invalidApr31Conv.warningMsg, /chỉ có 30 ngày/);

  const outOfRangeConv = calendarUtilsMod.convertInlineDate({
    day: 15,
    month: 5,
    year: 1800,
    mode: "solar2lunar",
  });
  assert.equal(outOfRangeConv.sYear, 1900);
  assert.match(outOfRangeConv.warningMsg, /1900–2100/);

  const baziInvalid = baziCalcMod.calculateBaziChart({
    calendarMode: "solar",
    selectedDay: 30,
    selectedMonth: 2,
    selectedYear: 2250,
    selectedHourKey: "ngo",
  });
  assert.equal(baziInvalid.isoDate, "2100-02-28");
  assert.equal(Number.isNaN(baziInvalid.supportPct), false);

  const baziNan = baziCalcMod.calculateBaziChart({
    calendarMode: "solar",
    selectedDay: Number.NaN,
    selectedMonth: Number.NaN,
    selectedYear: Number.NaN,
    selectedHourKey: "ngo",
  });
  assert.ok(baziNan && typeof baziNan.isoDate === "string" && !baziNan.isoDate.includes("NaN"));
});

test("H5-2. Chịu lỗi mạng & Cold-start: AbortController timeout cho AI Stream, httpClient, RTK normalizeError & chống double-submit", async () => {
  const aiStreamMod = await vite.ssrLoadModule("/src/services/aiStreamClient.js");
  const httpClientMod = await vite.ssrLoadModule("/src/services/httpClient.js");
  const normalizeErrMod = await vite.ssrLoadModule("/src/store/api/normalizeError.js");
  const useAiConsultSrc = fs.readFileSync(
    path.join(webRoot, "src/features/ai/hooks/useAiConsult.js"),
    "utf8"
  );

  // 1. aiStreamClient timeout khi server Render cold-start treo kết nối
  const hangingFetch = (_url, opts = {}) =>
    new Promise((_resolve, reject) => {
      opts.signal?.addEventListener("abort", () => {
        const err = new Error("Aborted");
        err.name = "AbortError";
        reject(err);
      });
    });

  await assert.rejects(
    () =>
      aiStreamMod.streamAiConsultation(
        { feature: "sim", question: "Test timeout" },
        { fetchImpl: hangingFetch, connectTimeoutMs: 30 }
      ),
    (err) => {
      assert.equal(err.code, "REQUEST_TIMEOUT");
      assert.equal(err.status, 408);
      assert.match(err.message, /khởi động lại|quá chậm/i);
      return true;
    }
  );

  // 2. httpClient phân biệt REQUEST_TIMEOUT rõ ràng
  await assert.rejects(
    () => httpClientMod.httpClient.get("/health", { fetchImpl: hangingFetch, timeoutMs: 30 }),
    (err) => {
      assert.equal(err.code, "REQUEST_TIMEOUT");
      assert.equal(err.status, 408);
      return true;
    }
  );

  // 3. normalizeRtkError ánh xạ TIMEOUT_ERROR sang REQUEST_TIMEOUT tiếng Việt
  const normTimeout = normalizeErrMod.normalizeRtkError({ status: "TIMEOUT_ERROR" });
  assert.equal(normTimeout.code, "REQUEST_TIMEOUT");
  assert.equal(normTimeout.status, 408);
  assert.match(normTimeout.message, /phản hồi quá lâu/i);

  // 4. useAiConsult có khóa đồng bộ inFlightRef chống double-submit và giới hạn MAX_AI_QUESTION_LENGTH
  assert.match(useAiConsultSrc, /inFlightRef/);
  assert.match(useAiConsultSrc, /MAX_AI_QUESTION_LENGTH\s*=\s*1200/);
});

test("H5-3. Storage an toàn khi trình duyệt chặn localStorage (SecurityError) & Không rò rỉ secret server ở Client", async () => {
  const battrachMod = await vite.ssrLoadModule("/src/features/battrach/utils/battrach-engine.js");
  const dungsuMod = await vite.ssrLoadModule("/src/features/dungsu/utils/dungsu-engine.js");
  const saohanMod = await vite.ssrLoadModule("/src/features/saohan/utils/saohan-engine.js");
  const xemtuoiMod = await vite.ssrLoadModule("/src/features/xemtuoi/utils/xemtuoi-engine.js");
  const xongdatMod = await vite.ssrLoadModule("/src/features/xongdat/utils/xongdat-engine.js");

  const prevWindow = globalThis.window;
  const throwingWindow = {};
  Object.defineProperty(throwingWindow, "localStorage", {
    get() {
      throw new Error("SecurityError: storage blocked");
    },
  });
  globalThis.window = throwingWindow;

  try {
    assert.equal(battrachMod.getProfileAndFamily().isLoggedIn, false);
    assert.equal(dungsuMod.getStoredHost(), null);
    assert.equal(saohanMod.getProfileMembers().isLoggedIn, false);
    assert.equal(xemtuoiMod.getProfileAndFamily().isLoggedIn, false);
    assert.equal(xongdatMod.getProfileAndFamily().isLoggedIn, false);
  } finally {
    if (prevWindow === undefined) {
      delete globalThis.window;
    } else {
      globalThis.window = prevWindow;
    }
  }

  // Quét toàn bộ apps/web/src xác nhận không có bí mật server
  const secretRegex =
    /\b(?:GEMINI_API_KEY|JWT_ACCESS_SECRET|JWT_REFRESH_SECRET|DATABASE_URL|OPENROUTER_API_KEY|SMTP_PASS|R2_SECRET_ACCESS_KEY)\b/;
  const srcRoot = path.join(webRoot, "src");
  const walkFiles = (dir) => {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walkFiles(full));
      else if (/\.(js|jsx|mjs|ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  for (const filePath of walkFiles(srcRoot)) {
    const content = fs.readFileSync(filePath, "utf8");
    assert.equal(
      secretRegex.test(content),
      false,
      `Phát hiện chuỗi bí mật server trong client file: ${path.relative(webRoot, filePath)}`
    );
  }
});

test("H5-4. Đầy đủ trang xử lý lỗi Next.js App Router (not-found.jsx, error.jsx, global-error.jsx) thân thiện & giữ theme Ngũ Hành", async () => {
  const appDir = path.join(webRoot, "src/app");
  for (const file of ["not-found.jsx", "error.jsx", "global-error.jsx"]) {
    assert.ok(fs.existsSync(path.join(appDir, file)), `Thiếu file Next.js App Router: src/app/${file}`);
  }

  const errorSrc = fs.readFileSync(path.join(appDir, "error.jsx"), "utf8");
  const globalErrorSrc = fs.readFileSync(path.join(appDir, "global-error.jsx"), "utf8");
  assert.match(errorSrc, /"use client"/);
  assert.match(errorSrc, /bento-error/);
  assert.match(errorSrc, /Thử tải lại trang/);
  assert.match(errorSrc, /Về Trang chủ/);

  assert.match(globalErrorSrc, /"use client"/);
  assert.match(globalErrorSrc, /buildThemeInitScript/);
  assert.match(globalErrorSrc, /data-theme/);
  assert.match(globalErrorSrc, /Thử lại ngay/);

  // Render kiểm tra AppErrorBoundary & NotFoundView không lỗi
  const notFoundMod = await vite.ssrLoadModule("/src/features/system/views/NotFoundView.jsx");
  const html = renderToStaticMarkup(React.createElement(notFoundMod.NotFoundView));
  assert.match(html, /404/);
  assert.match(html, /Quay về Trang chủ/);
});
