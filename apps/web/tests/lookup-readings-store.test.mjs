import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(webRoot, "..", "..");

let vite;
let storeMod;
let authSliceMod;
let storageMod;
let payloadsMod;
let simApiMod;
let kymonApiMod;
let phitinhApiMod;
let readingApiMod;
let readingSchemaMod;
let baseApiMod;

before(async () => {
  vite = await createServer({
    root: webRoot,
    configFile: false,
    resolve: { alias: { "@": path.resolve(webRoot, "src") } },
    server: { middlewareMode: true, hmr: false, ws: false },
    appType: "custom",
    logLevel: "error",
    optimizeDeps: { noDiscovery: true, include: [] },
  });

  storeMod = await vite.ssrLoadModule("/src/store/index.js");
  authSliceMod = await vite.ssrLoadModule("/src/store/slices/authSlice.js");
  storageMod = await vite.ssrLoadModule("/src/store/storage.js");
  baseApiMod = await vite.ssrLoadModule("/src/store/api/baseApi.js");
  payloadsMod = await vite.ssrLoadModule("/src/store/api/lookupPayloads.js");
  simApiMod = await vite.ssrLoadModule("/src/store/api/simApi.js");
  kymonApiMod = await vite.ssrLoadModule("/src/store/api/kymonApi.js");
  phitinhApiMod = await vite.ssrLoadModule("/src/store/api/phitinhApi.js");
  readingApiMod = await vite.ssrLoadModule("/src/store/api/readingApi.js");
  readingSchemaMod = await vite.ssrLoadModule("/src/features/readings/schemas/reading.schema.js");
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

const BASE_URL = "http://localhost:4000/api/v1";

const DEMO_USER = {
  id: "9d5c0d5f-7c83-4d28-b9bc-123456789abc",
  email: "minh@lichphongthuy.vn",
  fullName: "Nguyễn Nhật Minh",
  role: "user",
  isVerified: true,
  themeElement: "wood",
  birthDate: "1996-05-15",
  birthHourKnown: true,
  birthHourKey: "ty_snake",
  gender: "male",
};

function jsonResponse(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function readRequest(input, init) {
  if (typeof Request !== "undefined" && input instanceof Request) {
    const text = await input.clone().text();
    return {
      url: input.url,
      method: input.method,
      body: text ? JSON.parse(text) : null,
    };
  }
  return {
    url: typeof input === "string" ? input : String(input?.url ?? input),
    method: init?.method || "GET",
    body: init?.body ? JSON.parse(init.body) : null,
  };
}

function createTestStore(mockFetch) {
  const { createAppStore } = storeMod;
  const { setCredentials } = authSliceMod;
  const store = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: BASE_URL,
    fetchFn: mockFetch,
    storageTarget: storageMod.createMemoryRawStorage(),
    locksApi: null,
  });
  store.dispatch(
    setCredentials({
      user: DEMO_USER,
      tokens: { accessToken: "access-ok", refreshToken: "refresh-ok" },
    })
  );
  return store;
}

test("1. lookupPayloads: tối đa 1 nguồn bản mệnh, date XOR (y,m,d), period XOR buildYear", () => {
  const {
    buildAnalyzeSimBody,
    buildCompareSimBody,
    buildKyMonChartBody,
    buildPhiTinhHouseChartBody,
    buildPhiTinhTimeChartBody,
    extractSinglePersonalizationField,
    extractCleanSolarDateTimeFields,
    buildSavedReadingInputPayload,
  } = payloadsMod;

  // Ưu tiên useMyProfile, không gửi đồng thời nhiều nguồn
  const single = extractSinglePersonalizationField({
    useMyProfile: true,
    familyMemberId: "fam-1",
    birthInfo: { birthDate: "1996-05-15" },
  });
  assert.deepEqual(single, { useMyProfile: true });

  const fam = extractSinglePersonalizationField({ familyMemberId: " fam-1 ", birthInfo: { birthDate: "1996-05-15" } });
  assert.deepEqual(fam, { familyMemberId: "fam-1" });

  const inline = extractSinglePersonalizationField({
    birthInfo: { birthDate: "1996-05-15", birthHourKnown: false, birthHourKey: "ty_snake", gender: "female", fullName: "  An " },
  });
  assert.equal(inline.birthInfo.birthHourKnown, false);
  assert.equal(inline.birthInfo.birthHourKey, null);
  assert.equal(inline.birthInfo.gender, "female");
  assert.equal(inline.birthInfo.fullName, "An");

  // userProfile chỉ cho phép khi allowExplicitElements
  const rawElements = { userProfile: { dungThan: " Thủy ", hyThan: "Kim", bad: "x" } };
  assert.deepEqual(extractSinglePersonalizationField(rawElements), {});
  assert.deepEqual(extractSinglePersonalizationField(rawElements, { allowExplicitElements: true }), {
    userProfile: { dungThan: "thủy", hyThan: "kim" },
  });

  // date XOR (year, month, day)
  const dateWins = extractCleanSolarDateTimeFields({ date: "2026-12-27", year: 2026, month: 12, day: 27, hour: "6", minute: 30 });
  assert.deepEqual(dateWins, { date: "2026-12-27", hour: 6, minute: 30 });
  const ymd = extractCleanSolarDateTimeFields({ year: "2026", month: "1", day: "5" });
  assert.deepEqual(ymd, { year: 2026, month: 1, day: 5 });

  // SIM
  const sim = buildAnalyzeSimBody({ phone: " 0914681913 ", elementSystem: "xyz", useMyProfile: true });
  assert.equal(sim.phone, "0914681913");
  assert.equal(sim.elementSystem, "lacthu");
  assert.equal(sim.career, "sales");
  assert.equal(sim.useMyProfile, true);
  assert.equal(buildCompareSimBody({ phoneA: "a", phoneB: "b", elementSystem: "hado", career: "it" }).elementSystem, "hado");

  // Kỳ Môn
  assert.deepEqual(buildKyMonChartBody({ date: "2026-12-27", hour: 6, purposeId: " cong-viec " }), {
    date: "2026-12-27",
    hour: 6,
    purposeId: "cong-viec",
  });

  // Phi Tinh time: 4 lớp mặc định bật
  const time = buildPhiTinhTimeChartBody({ date: "2026-12-27", activeLayers: { hour: false } });
  assert.deepEqual(time.activeLayers, { year: true, month: true, day: true, hour: false });

  // Phi Tinh house: không bao giờ gửi cả period và buildYear
  const byYear = buildPhiTinhHouseChartBody({ degree: 175, buildYear: 2010, period: 8, periodMode: "buildYear" });
  assert.equal(byYear.buildYear, 2010);
  assert.equal("period" in byYear, false);
  const byPeriod = buildPhiTinhHouseChartBody({ degree: 175, period: 8 });
  assert.equal(byPeriod.period, 8);
  assert.equal("buildYear" in byPeriod, false);
  assert.equal(byPeriod.useSubstitute, "auto");
  assert.equal(buildPhiTinhHouseChartBody({}).degree, 180);

  // Saved reading input payload
  assert.equal(buildSavedReadingInputPayload("sim", { phone: "0914681913" }).mode, "analyze");
  assert.equal(buildSavedReadingInputPayload("sim", { phoneA: "a", phoneB: "b" }).mode, "compare");
  assert.equal(buildSavedReadingInputPayload("kymon", { date: "2026-12-27", phone: "0914681913" }).mode, "match_phone");
  assert.equal(buildSavedReadingInputPayload("kymon", { date: "2026-12-27", purposeId: "x" }).mode, "purpose");
  const kmChart = buildSavedReadingInputPayload("kymon", { date: "2026-12-27", hour: 6 });
  assert.equal(kmChart.mode, "chart");
  assert.equal("purposeId" in kmChart, false);
  assert.equal(buildSavedReadingInputPayload("phitinh", { degree: 180 }).mode, "house");
  assert.equal(buildSavedReadingInputPayload("phitinh", { date: "2026-12-27" }).mode, "time");

  // 3 phân hệ mở khóa mới: bazi, tuvi, iching
  const baziPayload = buildSavedReadingInputPayload("bazi", {
    year: 1994,
    month: 6,
    day: 18,
    hourKey: "mao",
    gender: "male",
    calendarMode: "solar",
    longitude: 106.6,
    fullName: "  Minh An ",
  });
  assert.equal(baziPayload.calendarType, "solar");
  assert.equal(baziPayload.hourKey, "mao");
  assert.equal(baziPayload.fullName, "Minh An");

  const tuviPayload = buildSavedReadingInputPayload("tuvi", {
    year: 1987,
    month: 1,
    day: 13,
    hourChiIdx: 9,
    gender: "female",
    calendarMode: "lunar",
    isLeap: true,
    viewYear: 2026,
    summaryPreview: { cuc: "Hỏa Lục Cục", mainStars: "Tử Vi" },
  });
  assert.equal(tuviPayload.calendarType, "lunar");
  assert.equal(tuviPayload.isLeap, true);
  assert.equal(tuviPayload.summaryPreview.cuc, "Hỏa Lục Cục");

  const ichingPayload = buildSavedReadingInputPayload("iching", {
    lines: [9, 7, 8, 6, 7, 8],
    castMode: "step",
    question: "  Hỏi công việc ",
  });
  assert.deepEqual(ichingPayload.lines, [9, 7, 8, 6, 7, 8]);
  assert.equal(ichingPayload.castMode, "step");
  assert.equal(ichingPayload.question, "Hỏi công việc");
});

test("2. buildReadingsQueryParams: giới hạn limit ≤ 50, bỏ filter 'all', cắt q 100 ký tự", () => {
  const { buildReadingsQueryParams, MAX_SAVED_READINGS, MAX_PINNED_READINGS } = readingApiMod;
  assert.equal(MAX_SAVED_READINGS, 100);
  assert.equal(MAX_PINNED_READINGS, 20);

  const params = new URLSearchParams(
    buildReadingsQueryParams({ page: -3, limit: 999, feature: "all", isPinned: true, q: `  ${"a".repeat(150)} ` })
  );
  assert.equal(params.get("page"), "1");
  assert.equal(params.get("limit"), "50");
  assert.equal(params.has("feature"), false);
  assert.equal(params.get("isPinned"), "true");
  assert.equal(params.get("q").length, 100);
  assert.equal(params.get("sort"), "pinnedFirst");

  const p2 = new URLSearchParams(buildReadingsQueryParams({ feature: "sim", isPinned: false, includeSnapshot: true }));
  assert.equal(p2.get("feature"), "sim");
  assert.equal(p2.get("isPinned"), "false");
  assert.equal(p2.get("includeSnapshot"), "true");
});

test("3. baseApi khai báo tag SavedReading/ReadingStats & 4 slice nối đủ endpoint tra cứu", () => {
  const { API_TAG_TYPES, baseApi } = baseApiMod;
  assert.ok(API_TAG_TYPES.includes("SavedReading"));
  assert.ok(API_TAG_TYPES.includes("ReadingStats"));

  const endpoints = baseApi.endpoints;
  for (const name of [
    "analyzeSim",
    "compareSim",
    "getKyMonChart",
    "analyzeKyMonPurpose",
    "matchKyMonPhone",
    "getPhiTinhTimeChart",
    "getPhiTinhHouseChart",
    "listReadings",
    "getReadingStats",
    "getReading",
    "createReading",
    "updateReading",
    "deleteReading",
  ]) {
    assert.ok(endpoints[name], `Thiếu endpoint RTK Query: ${name}`);
  }

  assert.equal(typeof simApiMod.useAnalyzeSimMutation, "function");
  assert.equal(typeof kymonApiMod.useGetKyMonChartQuery, "function");
  assert.equal(typeof phitinhApiMod.useGetPhiTinhHouseChartQuery, "function");
  assert.equal(typeof readingApiMod.useDeleteReadingMutation, "function");
});

test("4. RTK Query SIM / Kỳ Môn / Phi Tinh gọi đúng URL, body sạch và bóc đúng envelope", async () => {
  const calls = [];
  const mockFetch = async (input, init) => {
    const req = await readRequest(input, init);
    calls.push(req);

    if (req.url.endsWith("/sim/analyze")) {
      return jsonResponse(200, { success: true, message: "OK", data: { analysis: { totalScore: 90.6 }, personalization: null } });
    }
    if (req.url.endsWith("/sim/compare")) {
      return jsonResponse(200, { success: true, data: { comparison: { winner: "A" } } });
    }
    if (req.url.endsWith("/kymon/chart")) {
      return jsonResponse(200, { success: true, data: { chart: { cuc: "Dương 5" }, purposeAnalysis: null } });
    }
    if (req.url.endsWith("/kymon/purpose")) {
      return jsonResponse(200, { success: true, data: { chart: {}, purposeAnalysis: { purposeId: "cong-viec" } } });
    }
    if (req.url.endsWith("/kymon/match-phone")) {
      return jsonResponse(200, { success: true, data: { chart: {}, phoneMatch: { score: 7 } } });
    }
    if (req.url.endsWith("/phitinh/time-chart")) {
      return jsonResponse(200, { success: true, data: { chart: { layers: 4 } } });
    }
    if (req.url.endsWith("/phitinh/house-chart")) {
      return jsonResponse(200, { success: true, data: { chart: { palaces: 9 }, buildYear: 2010 } });
    }
    return jsonResponse(404, { success: false, message: "not found", meta: { code: "NOT_FOUND" } });
  };

  const store = createTestStore(mockFetch);

  const analysis = await store.dispatch(
    simApiMod.simApi.endpoints.analyzeSim.initiate({ phone: " 0914681913 ", useMyProfile: true, familyMemberId: "ignored" })
  ).unwrap();
  assert.equal(analysis.analysis.totalScore, 90.6);
  const analyzeCall = calls.find((c) => c.url.endsWith("/sim/analyze"));
  assert.equal(analyzeCall.method, "POST");
  assert.equal(analyzeCall.body.phone, "0914681913");
  assert.equal(analyzeCall.body.useMyProfile, true);
  assert.equal("familyMemberId" in analyzeCall.body, false);

  const compare = await store.dispatch(
    simApiMod.simApi.endpoints.compareSim.initiate({ phoneA: "0914681913", phoneB: "0987654321" })
  ).unwrap();
  assert.equal(compare.comparison.winner, "A");

  const chart = await store.dispatch(
    kymonApiMod.kymonApi.endpoints.getKyMonChart.initiate({ date: "2026-12-27", hour: 6, minute: 30 })
  ).unwrap();
  assert.equal(chart.chart.cuc, "Dương 5");

  const purpose = await store.dispatch(
    kymonApiMod.kymonApi.endpoints.analyzeKyMonPurpose.initiate({ date: "2026-12-27", hour: 6, purposeId: "cong-viec" })
  ).unwrap();
  assert.equal(purpose.purposeAnalysis.purposeId, "cong-viec");

  const match = await store.dispatch(
    kymonApiMod.kymonApi.endpoints.matchKyMonPhone.initiate({ date: "2026-12-27", hour: 6, phone: "0914681913" })
  ).unwrap();
  assert.equal(match.phoneMatch.score, 7);

  const time = await store.dispatch(
    phitinhApiMod.phitinhApi.endpoints.getPhiTinhTimeChart.initiate({ date: "2026-12-27", hour: 6 })
  ).unwrap();
  assert.equal(time.chart.layers, 4);

  const house = await store.dispatch(
    phitinhApiMod.phitinhApi.endpoints.getPhiTinhHouseChart.initiate({ degree: 175, buildYear: 2010, period: 8, periodMode: "buildYear" })
  ).unwrap();
  assert.equal(house.buildYear, 2010);
  const houseCall = calls.find((c) => c.url.endsWith("/phitinh/house-chart"));
  assert.equal(houseCall.body.buildYear, 2010);
  assert.equal("period" in houseCall.body, false);

  // Mọi request đều đã gắn Bearer token ở baseQuery → không có 401 / refresh
  assert.equal(calls.some((c) => c.url.endsWith("/auth/refresh")), false);
});

test("5. Saved Readings CRUD: invalidate tag → refetch danh sách & thống kê, payload create sạch", async () => {
  const db = [];
  const calls = [];
  let seq = 0;

  const mockFetch = async (input, init) => {
    const req = await readRequest(input, init);
    calls.push(req);
    const { pathname, searchParams } = new URL(req.url);
    const rel = pathname.replace(/^\/api\/v1/, "");

    if (rel === "/readings" && req.method === "POST") {
      const item = {
        id: `r-${++seq}`,
        feature: req.body.feature,
        title: req.body.title || "Tự đặt tên",
        isPinned: Boolean(req.body.isPinned),
        inputPayload: req.body.inputPayload,
      };
      db.push(item);
      return jsonResponse(201, { success: true, message: "Đã lưu", data: { reading: item } });
    }
    if (rel === "/readings" && req.method === "GET") {
      const feature = searchParams.get("feature");
      const items = db.filter((r) => !feature || r.feature === feature);
      return jsonResponse(200, {
        success: true,
        data: { items },
        meta: { page: 1, limit: 20, total: items.length, totalPages: 1 },
      });
    }
    if (rel === "/readings/stats") {
      return jsonResponse(200, {
        success: true,
        data: {
          stats: { total: db.length, pinnedCount: db.filter((r) => r.isPinned).length, byFeature: [] },
          limits: { maxTotal: 100, maxPinned: 20 },
        },
      });
    }
    const idMatch = rel.match(/^\/readings\/([^/]+)$/);
    if (idMatch && req.method === "PATCH") {
      const item = db.find((r) => r.id === idMatch[1]);
      Object.assign(item, req.body);
      return jsonResponse(200, { success: true, data: { reading: item } });
    }
    if (idMatch && req.method === "DELETE") {
      const idx = db.findIndex((r) => r.id === idMatch[1]);
      db.splice(idx, 1);
      return jsonResponse(200, { success: true, data: { id: idMatch[1] } });
    }
    return jsonResponse(404, { success: false, meta: { code: "NOT_FOUND" } });
  };

  const store = createTestStore(mockFetch);
  const { readingApi } = readingApiMod;

  const listSub = store.dispatch(readingApi.endpoints.listReadings.initiate({ page: 1, limit: 20 }));
  const statsSub = store.dispatch(readingApi.endpoints.getReadingStats.initiate());
  assert.equal((await listSub).data.items.length, 0);
  assert.equal((await statsSub).data.stats.total, 0);
  assert.equal((await statsSub).data.limits.maxTotal, 100);

  const created = await store
    .dispatch(
      readingApi.endpoints.createReading.initiate({
        feature: "sim",
        title: "  SIM đại cát  ",
        isPinned: true,
        inputPayload: { phone: "0914681913", useMyProfile: true, familyMemberId: "bo-qua" },
      })
    )
    .unwrap();
  assert.equal(created.reading.title, "SIM đại cát");

  const createCall = calls.find((c) => c.method === "POST" && c.url.endsWith("/readings"));
  assert.equal(createCall.body.inputPayload.mode, "analyze");
  assert.equal(createCall.body.inputPayload.useMyProfile, true);
  assert.equal("familyMemberId" in createCall.body.inputPayload, false);
  assert.equal(createCall.body.isPinned, true);

  // Tag invalidation → cache tự refetch
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(readingApi.endpoints.listReadings.select({ page: 1, limit: 20 })(store.getState()).data.items.length, 1);
  assert.equal(readingApi.endpoints.getReadingStats.select()(store.getState()).data.stats.total, 1);
  assert.equal(readingApi.endpoints.getReadingStats.select()(store.getState()).data.stats.pinnedCount, 1);

  const updated = await store
    .dispatch(readingApi.endpoints.updateReading.initiate({ id: created.reading.id, patch: { title: " Tên mới ", isPinned: false, ignored: 1 } }))
    .unwrap();
  assert.equal(updated.reading.title, "Tên mới");
  const patchCall = calls.find((c) => c.method === "PATCH");
  assert.deepEqual(patchCall.body, { title: "Tên mới", isPinned: false });

  await store.dispatch(readingApi.endpoints.deleteReading.initiate(created.reading.id)).unwrap();
  await new Promise((resolve) => setTimeout(resolve, 80));
  assert.equal(readingApi.endpoints.listReadings.select({ page: 1, limit: 20 })(store.getState()).data.items.length, 0);
  assert.equal(readingApi.endpoints.getReadingStats.select()(store.getState()).data.stats.total, 0);
});

test("6. reading.schema: validate tiêu đề, replay URL, tóm tắt input & dịch giờ GMT+7", () => {
  const {
    saveReadingFormSchema,
    renameReadingFormSchema,
    buildReadingReplayUrl,
    summarizeSavedReadingInput,
    shiftSolarDateTimeByHours,
    resolvePersonalizationSelection,
    READING_FEATURE_META,
    READING_FILTER_PILLS,
  } = readingSchemaMod;

  assert.equal(saveReadingFormSchema.isValidSync({ title: "", isPinned: false }), true);
  assert.equal(saveReadingFormSchema.isValidSync({ title: "<script>alert(1)</script>" }), false);
  assert.equal(saveReadingFormSchema.isValidSync({ title: "a".repeat(181) }), false);
  assert.equal(renameReadingFormSchema.isValidSync({ title: "   " }), false);
  assert.equal(renameReadingFormSchema.isValidSync({ title: "Tên hợp lệ" }), true);

  // Đủ 6/6 phân hệ trong meta + bộ lọc + replay URL chuẩn
  assert.deepEqual(Object.keys(READING_FEATURE_META), ["sim", "kymon", "phitinh", "bazi", "tuvi", "iching"]);
  assert.deepEqual(
    READING_FILTER_PILLS.map((p) => p.value),
    ["all", "sim", "kymon", "phitinh", "bazi", "tuvi", "iching"]
  );

  assert.equal(buildReadingReplayUrl({ id: "abc 1", feature: "kymon" }), `${READING_FEATURE_META.kymon.route}?readingId=abc%201`);
  assert.equal(buildReadingReplayUrl({ id: "x1", feature: "phitinh" }), "/phi-tinh?readingId=x1");
  assert.equal(buildReadingReplayUrl({ id: "x1", feature: "sim" }), "/phong-thuy-sim?readingId=x1");
  assert.equal(buildReadingReplayUrl({ id: "b1", feature: "bazi" }), "/bat-tu?readingId=b1");
  assert.equal(buildReadingReplayUrl({ id: "t1", feature: "tuvi" }), "/tu-vi?readingId=t1");
  assert.equal(
    buildReadingReplayUrl({ id: "i1", feature: "iching" }),
    "/tien-ich?tab=divination&tool=iching&readingId=i1"
  );
  assert.equal(buildReadingReplayUrl(null), "/");

  assert.ok(
    summarizeSavedReadingInput({ feature: "sim", inputPayload: { mode: "analyze", phone: "0914681913", elementSystem: "hado" } }).includes("Hà Đồ")
  );
  assert.ok(
    summarizeSavedReadingInput({ feature: "sim", inputPayload: { mode: "compare", phoneA: "A1", phoneB: "B2" } }).includes("A1 vs B2")
  );
  assert.ok(
    summarizeSavedReadingInput({ feature: "phitinh", inputPayload: { mode: "house", degree: 175, buildYear: 2010 } }).includes("Xây năm 2010")
  );
  assert.ok(
    summarizeSavedReadingInput({ feature: "kymon", inputPayload: { mode: "chart", date: "2026-12-27", hour: 6, minute: 5 } }).includes("06:05")
  );
  assert.ok(
    summarizeSavedReadingInput({
      feature: "bazi",
      inputPayload: { year: 1994, month: 6, day: 18, hourKey: "mao", gender: "male", calendarType: "solar" },
    }).includes("18/06/1994")
  );
  assert.ok(
    summarizeSavedReadingInput({
      feature: "tuvi",
      inputPayload: {
        year: 1987,
        month: 1,
        day: 13,
        hourChiIdx: 9,
        gender: "male",
        calendarType: "solar",
        viewYear: 2026,
        summaryPreview: { cuc: "Hỏa Lục Cục", mainStars: "Tử Vi" },
      },
    }).includes("Hỏa Lục Cục")
  );
  assert.ok(
    summarizeSavedReadingInput({
      feature: "iching",
      inputPayload: { lines: [9, 7, 8, 6, 7, 8], question: "Công việc" },
    }).includes("Động H1, H4")
  );

  // +2h qua nửa đêm sang ngày kế
  const shifted = shiftSolarDateTimeByHours({ date: "2026-12-31", hour: 23, minute: 0 }, 2);
  assert.deepEqual(shifted, { date: "2027-01-01", year: 2027, month: 1, day: 1, hour: 1, minute: 0 });

  // Chọn bản mệnh: chưa đăng nhập → không gửi trường nào
  assert.deepEqual(resolvePersonalizationSelection({ mode: "self" }, { isAuthenticated: false }).payloadFields, {});
  const inlineSel = resolvePersonalizationSelection({
    mode: "inline",
    inlineBirth: { birthDate: "1996-05-15", gender: "female", birthHourKnown: false },
  });
  assert.equal(inlineSel.isReady, true);
  assert.equal(inlineSel.payloadFields.birthInfo.gender, "female");
  assert.equal(resolvePersonalizationSelection({ mode: "inline", inlineBirth: { birthDate: "2026-02-31" } }).isReady, false);
});

test("7. Assets Phi Tinh: đủ 9 thẻ SVG trong public/ khớp bản v1 & mọi cardSvg trỏ đúng file tồn tại", () => {
  const publicDir = path.join(webRoot, "public", "assets", "images", "phitinh");
  assert.equal(fs.existsSync(publicDir), true, "Thiếu thư mục public/assets/images/phitinh");

  const files = fs.readdirSync(publicDir).filter((f) => f.endsWith(".svg")).sort();
  assert.equal(files.length, 9);
  for (const f of files) {
    const content = fs.readFileSync(path.join(publicDir, f), "utf8");
    assert.ok(content.includes("<svg"), `${f} không phải SVG hợp lệ`);
  }

  const v1Dir = path.join("E:\\", "lichphongthuy2", "assets", "images", "phitinh");
  if (fs.existsSync(v1Dir)) {
    const v1Files = fs.readdirSync(v1Dir).filter((f) => f.endsWith(".svg")).sort();
    assert.deepEqual(files, v1Files);
  }

  const ptData = JSON.parse(
    fs.readFileSync(path.join(repoRoot, "packages", "shared-engines", "data", "phitinh-data.json"), "utf8")
  );
  assert.equal(ptData.stars.length, 9);
  for (const st of ptData.stars) {
    const iconRel = st.icon.replace(/^\.\//, "");
    const cardRel = st.cardSvg.replace(/^\.\//, "");
    assert.equal(
      fs.existsSync(path.join(webRoot, "public", iconRel)),
      true,
      `Thiếu icon sao Phi Tinh: ${iconRel}`
    );
    assert.equal(
      fs.existsSync(path.join(webRoot, "public", cardRel)),
      true,
      `Thiếu thẻ SVG sao Phi Tinh: ${cardRel}`
    );
  }

  const artworkSource = fs.readFileSync(
    path.join(webRoot, "src", "features", "phitinh", "components", "PhiTinhStarArtwork.jsx"),
    "utf8"
  );
  assert.ok(artworkSource.includes("onError"), "PhiTinhStarArtwork phải có fallback onError");
  assert.ok(artworkSource.includes("forceFallback"));
});
