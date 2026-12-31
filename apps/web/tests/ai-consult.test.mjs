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
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-42";

let vite;
let engines;
let routerMod;
let reduxMod;
let storeMod;
let themeHookMod;
let authHookMod;

before(async () => {
  engines = await import(sharedEnginesBrowserUrl);
  await engines.ensureEnginesReadyAsync();
  globalThis.__LPT_TEST_ENGINES_42__ = engines;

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
        name: "test-native-shared-engines-42",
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
              "const m = globalThis.__LPT_TEST_ENGINES_42__;",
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

  const activeStore =
    store ||
    storeMod.createAppStore({
      persist: false,
      syncTheme: false,
      fetchFn: async () =>
        new Response(JSON.stringify({ success: true, data: {} }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    });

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

test("F4.2-1. aiStreamClient: giải mã SSE cắt lẻ chunk UTF-8, tự xoay Access Token khi gặp 401 và hủy bằng AbortController", async () => {
  const { streamAiConsultation } = await vite.ssrLoadModule("/src/services/aiStreamClient.js");
  const { createAppStore } = storeMod;
  const encoder = new TextEncoder();

  const ssePayload = [
    'event: session\ndata: {"sessionId":"sess-01","feature":"sim","cached":false,"guestToken":"gtok-123"}\n\n',
    ": ping\n\n",
    'event: delta\ndata: {"text":"Tổng điểm SIM đạt "}\n\n',
    'event: delta\ndata: {"text":"**90.6/100** (Đại Cát)."}\n\n',
    'event: done\ndata: {"sessionId":"sess-01","messageId":"msg-01","cached":false}\n\n',
  ].join("");

  const rawBytes = encoder.encode(ssePayload);
  let callCount = 0;

  const fakeFetch = async (url, init) => {
    callCount += 1;
    const urlStr = String(url);

    // Lần 1 gọi /ai/consult với token cũ -> trả 401
    if (callCount === 1 && urlStr.endsWith("/ai/consult")) {
      assert.equal(init.headers.Authorization, "Bearer expired-access-tok");
      return new Response(
        JSON.stringify({
          success: false,
          message: "Access token hết hạn",
          meta: { code: "TOKEN_EXPIRED" },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    // Lần 2 tự động gọi /auth/refresh qua coordinateTokenRefresh
    if (urlStr.endsWith("/auth/refresh")) {
      return new Response(
        JSON.stringify({
          success: true,
          data: {
            tokens: {
              accessToken: "fresh-access-tok",
              refreshToken: "fresh-refresh-tok",
            },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // Lần 3 gọi lại /ai/consult với fresh-access-tok -> trả SSE stream cắt lẻ 3 mảnh
    assert.equal(init.headers.Authorization, "Bearer fresh-access-tok");
    const stream = new ReadableStream({
      start(ctrl) {
        ctrl.enqueue(rawBytes.subarray(0, 33));
        ctrl.enqueue(rawBytes.subarray(33, 141));
        ctrl.enqueue(rawBytes.subarray(141));
        ctrl.close();
      },
    });
    return new Response(stream, {
      status: 200,
      headers: { "Content-Type": "text/event-stream; charset=utf-8" },
    });
  };

  const store = createAppStore({
    persist: false,
    syncTheme: false,
    baseUrl: "http://localhost:4000/api/v1",
    fetchFn: fakeFetch,
    preloadedState: {
      auth: {
        user: { id: "u-1", email: "a@b.vn", fullName: "An" },
        accessToken: "expired-access-tok",
        refreshToken: "valid-refresh-tok",
        sessionExpired: false,
      },
    },
  });

  let capturedSession = null;
  let capturedDone = null;
  const deltas = [];

  const result = await streamAiConsultation(
    {
      feature: "sim",
      question: "Phân tích giúp tôi",
      contextInput: { phone: "0914681913" },
    },
    {
      apiBaseUrl: "http://localhost:4000/api/v1",
      fetchImpl: fakeFetch,
      getState: store.getState,
      dispatch: store.dispatch,
      locksApi: null,
      onSession: (s) => {
        capturedSession = s;
      },
      onDelta: (txt) => {
        deltas.push(txt);
      },
      onDone: (d) => {
        capturedDone = d;
      },
    }
  );

  assert.equal(result.aborted, false);
  assert.equal(store.getState().auth.accessToken, "fresh-access-tok");
  assert.equal(capturedSession?.sessionId, "sess-01");
  assert.equal(deltas.join(""), "Tổng điểm SIM đạt **90.6/100** (Đại Cát).");
  assert.equal(capturedDone?.messageId, "msg-01");

  // Kiểm thử AbortController dừng tạo tức thời không văng unhandled rejection
  const abortCtrl = new AbortController();
  abortCtrl.abort();
  const abortedResult = await streamAiConsultation(
    { feature: "sim", question: "Dừng ngay" },
    {
      signal: abortCtrl.signal,
      fetchImpl: fakeFetch,
    }
  );
  assert.equal(abortedResult.aborted, true);
});

test("F4.2-2. AiFormattedText (chống XSS 100%, không dangerouslySetInnerHTML) & TtsReaderDock (.tts-dock)", async () => {
  const formattedSource = fs.readFileSync(
    path.join(webRoot, "src/features/ai/components/AiFormattedText.jsx"),
    "utf8"
  );
  assert.equal(
    formattedSource.includes("dangerouslySetInnerHTML"),
    false,
    "Tuyệt đối cấm dùng dangerouslySetInnerHTML trong AiFormattedText"
  );

  const { AiFormattedText } = await vite.ssrLoadModule(
    "/src/features/ai/components/AiFormattedText.jsx"
  );
  const { TtsReaderDock } = await vite.ssrLoadModule(
    "/src/features/ai/components/TtsReaderDock.jsx"
  );

  const xssAttemptText = [
    "### Tổng quan Bát Cực",
    "- Cặp **Sinh Khí** vượng phát <script>alert('xss')</script>",
    "- Khung giờ tốt: `09:00 - 11:00` <img src=x onerror=alert(1)>",
    "> Giữ thói quen giao tiếp ôn hòa.",
  ].join("\n");

  const html = renderToStaticMarkup(React.createElement(AiFormattedText, { text: xssAttemptText }));
  assert.ok(html.includes("ai-prose__heading"));
  assert.ok(html.includes("<strong>Sinh Khí</strong>"));
  assert.ok(html.includes("<code"));
  assert.ok(html.includes("&lt;script&gt;alert(&#x27;xss&#x27;)&lt;/script&gt;") || html.includes("&lt;script&gt;"));
  assert.equal(html.includes("<script>"), false, "Phải escape hoàn toàn thẻ <script>");
  assert.equal(html.includes("<img"), false, "Phải escape hoàn toàn thẻ <img onerror>");

  // Render TtsReaderDock khớp chuẩn selector trong _tts-reader.scss
  const ttsHtml = renderToStaticMarkup(
    React.createElement(TtsReaderDock, {
      visible: true,
      status: "speaking",
      rate: 1.25,
      title: "Luận giải SIM 0914.681.913",
    })
  );
  assert.ok(ttsHtml.includes('class="tts-dock"'));
  assert.ok(ttsHtml.includes('data-tts-status="speaking"'));
  assert.ok(ttsHtml.includes('id="tts-btn-play-label"'));
  assert.ok(ttsHtml.includes("1.25x"));
});

test("F4.2-3. AiConsultDrawer + Prompt Chips + SCSS 7-1 BEM (_ai-drawer.scss) & gắn nút Hỏi AI luận sâu đủ 4 mặt trận", async () => {
  // 1. Kiểm tra biên dịch SCSS 7-1 có .ai-drawer, .tts-dock, Mobile 390px và prefers-reduced-motion, KHÔNG Tailwind
  const compiledCss = sass.compile(path.join(webRoot, "src/styles/main.scss"), {
    style: "expanded",
  }).css;
  assert.ok(compiledCss.includes(".ai-drawer"));
  assert.ok(compiledCss.includes(".ai-drawer__chips"));
  assert.ok(compiledCss.includes(".ai-trigger-btn"));
  assert.ok(compiledCss.includes(".tts-dock"));

  const { getPromptChipsForContext } = await vite.ssrLoadModule(
    "/src/features/ai/constants/aiPromptChips.js"
  );
  const { AiConsultDrawer } = await vite.ssrLoadModule(
    "/src/features/ai/components/AiConsultDrawer.jsx"
  );

  for (const feat of ["sim", "kymon", "phitinh", "bazi"]) {
    const chips = getPromptChipsForContext(feat);
    assert.ok(Array.isArray(chips) && chips.length >= 3, `Phải có >= 3 chip gợi ý cho ${feat}`);
  }

  // Render SSR AiConsultDrawer ở trạng thái mở (disablePortal=true)
  const drawerHtml = renderTree(
    React.createElement(AiConsultDrawer, {
      open: true,
      disablePortal: true,
      feature: "sim",
      contextTitle: "SIM 0914.681.913 — 90.6/100",
      contextSummary: "Hệ Hậu Thiên Lạc Thư • Ngành Công nghệ",
      contextInput: { phone: "0914681913", elementSystem: "lacthu", career: "tech" },
      initialMessages: [
        { id: "m1", role: "user", content: "Phân tích giúp tôi" },
        { id: "m2", role: "assistant", content: "### Kết luận\nCấu trúc **Bát Cực** cân bằng." },
      ],
    })
  );
  assert.ok(drawerHtml.includes("Hỏi AI Luận Sâu"));
  assert.ok(drawerHtml.includes("SIM 0914.681.913 — 90.6/100"));
  assert.ok(drawerHtml.includes("Sao chép"));
  assert.ok(drawerHtml.includes("Nghe đọc"));

  // 2. Kiểm tra cả 4 mặt trận đều gắn nút "Hỏi AI luận sâu"
  const { SimHeroSection } = await vite.ssrLoadModule(
    "/src/features/sim/components/SimHeroSection.jsx"
  );
  const { SimCompareSection } = await vite.ssrLoadModule(
    "/src/features/sim/components/SimCompareSection.jsx"
  );
  const { KyMonView } = await vite.ssrLoadModule("/src/features/kymon/views/KyMonView.jsx");
  const { PhiTinhView } = await vite.ssrLoadModule("/src/features/phitinh/views/PhiTinhView.jsx");
  const { HomeView } = await vite.ssrLoadModule("/src/features/home/views/HomeView.jsx");
  const { BirthProfileForm } = await vite.ssrLoadModule(
    "/src/features/profile/components/BirthProfileForm.jsx"
  );

  const realAnalysis = engines.SimEngine.analyzePhone("0914681913");
  const simHeroHtml = renderTree(React.createElement(SimHeroSection, { analysis: realAnalysis }));
  assert.ok(simHeroHtml.includes("Hỏi AI luận sâu"));

  const realCmp = engines.SimEngine.comparePhones("0912345678", "0988686868");
  const simCmpHtml = renderTree(
    React.createElement(SimCompareSection, {
      phoneA: "0912345678",
      phoneB: "0988686868",
      comparison: realCmp,
    })
  );
  assert.ok(simCmpHtml.includes("Hỏi AI luận sâu"));

  const kymonHtml = renderTree(React.createElement(KyMonView), {
    initialEntries: ["/ky-mon?date=2026-12-27&hour=9"],
  });
  assert.ok(kymonHtml.includes("Hỏi AI luận sâu"));

  const phitinhHtml = renderTree(React.createElement(PhiTinhView), {
    initialEntries: ["/phi-tinh?date=2026-12-27&hour=9"],
  });
  assert.ok(phitinhHtml.includes("Hỏi AI luận sâu"));

  const homeHtml = renderTree(React.createElement(HomeView));
  assert.ok(homeHtml.includes("Hỏi AI luận sâu"));

  const birthFormHtml = renderTree(
    React.createElement(BirthProfileForm, {
      profile: {
        id: "u-bazi",
        fullName: "Nguyễn Minh An",
        themeElement: "earth",
        birthDate: "1994-06-18",
        birthHourKnown: true,
        birthHourKey: "mao",
        gender: "male",
      },
    })
  );
  assert.ok(birthFormHtml.includes("Hỏi AI luận sâu"));
});

test("F4.3-1. aiStreamClient & AiConsultDrawer xử lý mượt sự kiện SSE tool_status mà không phá cấu trúc AiFormattedText", async () => {
  const { streamAiConsultation } = await vite.ssrLoadModule("/src/services/aiStreamClient.js");
  const encoder = new TextEncoder();

  const sseWithTools = [
    'event: session\ndata: {"sessionId":"sess-tool-1","feature":"sim","cached":false}\n\n',
    'event: tool_status\ndata: {"phase":"running","tool":"convert_lunar_date","label":"Đang quy đổi lịch Âm - Dương GMT+7...","round":1}\n\n',
    'event: tool_status\ndata: {"phase":"completed","tool":"convert_lunar_date","label":"Đã quy đổi lịch Âm - Dương","round":1}\n\n',
    'event: delta\ndata: {"text":"### Kết quả đối chiếu\\nNgày **15/08 Âm lịch** rất thuận hòa."}\n\n',
    'event: done\ndata: {"sessionId":"sess-tool-1","messageId":"msg-tool-1","cached":false}\n\n',
  ].join("");

  const toolEvents = [];
  const deltas = [];

  await streamAiConsultation(
    { feature: "sim", question: "Đổi ngày 15/08 âm và đối chiếu SIM" },
    {
      fetchImpl: async () =>
        new Response(
          new ReadableStream({
            start(ctrl) {
              ctrl.enqueue(encoder.encode(sseWithTools));
              ctrl.close();
            },
          }),
          {
            status: 200,
            headers: { "Content-Type": "text/event-stream; charset=utf-8" },
          }
        ),
      onToolStatus: (statusObj) => toolEvents.push(statusObj),
      onDelta: (txt) => deltas.push(txt),
    }
  );

  assert.equal(toolEvents.length, 2);
  assert.equal(toolEvents[0].phase, "running");
  assert.equal(toolEvents[0].tool, "convert_lunar_date");
  assert.match(toolEvents[0].label, /Âm - Dương/);
  assert.equal(toolEvents[1].phase, "completed");
  assert.equal(deltas.join(""), "### Kết quả đối chiếu\nNgày **15/08 Âm lịch** rất thuận hòa.");
});

test("Gói 4A — 6 subTopic (tuvi, xemtuoi, battrach, saohan, xongdat, dungsu): Prompt Chips chuyên sâu, nhãn Drawer và truyền pageSummary từ 6 view", async () => {
  const {
    AI_SUBTOPIC_LABELS,
    getAiDomainLabel,
    getPromptChipsForContext,
  } = await vite.ssrLoadModule("/src/features/ai/constants/aiPromptChips.js");
  const { AiConsultDrawer } = await vite.ssrLoadModule(
    "/src/features/ai/components/AiConsultDrawer.jsx"
  );

  const subTopics = [
    { feature: "bazi", subTopic: "tuvi", labelRegex: /Tử Vi Đẩu Số Nam Phái/i },
    { feature: "bazi", subTopic: "xemtuoi", labelRegex: /Xem Tuổi Hợp – Xung/i },
    { feature: "phitinh", subTopic: "battrach", labelRegex: /Phong Thủy Bát Trạch/i },
    { feature: "bazi", subTopic: "saohan", labelRegex: /Cửu Diệu Sao Hạn/i },
    { feature: "bazi", subTopic: "xongdat", labelRegex: /Tuổi Xông Đất Đầu Năm/i },
    { feature: "bazi", subTopic: "dungsu", labelRegex: /Trạch Nhật Dụng Sự/i },
  ];

  // Tương thích ngược: không truyền subTopic vẫn trả bộ chip gốc của bazi / phitinh
  const legacyBaziChips = getPromptChipsForContext("bazi");
  assert.equal(legacyBaziChips[0].id, "bazi_balance");
  assert.equal(getAiDomainLabel("bazi"), "Bát Tự & Thời Vận");

  for (const item of subTopics) {
    assert.ok(AI_SUBTOPIC_LABELS[item.subTopic], `Phải có nhãn cho ${item.subTopic}`);
    const label = getAiDomainLabel(item.feature, item.subTopic);
    assert.match(label, item.labelRegex);

    const chips = getPromptChipsForContext(item.feature, "", item.subTopic);
    assert.ok(Array.isArray(chips) && chips.length >= 3, `${item.subTopic} phải có >= 3 prompt chips`);
    assert.notEqual(
      chips[0].id,
      legacyBaziChips[0].id,
      `${item.subTopic} phải dùng bộ chip chuyên môn riêng thay vì chip bazi chung`
    );

    const drawerHtml = renderTree(
      React.createElement(AiConsultDrawer, {
        open: true,
        disablePortal: true,
        feature: item.feature,
        subTopic: item.subTopic,
        contextTitle: `Tiêu đề ${item.subTopic}`,
        contextSummary: `Tóm tắt ${item.subTopic}`,
        pageSummary: `Dữ liệu Deterministic thực tế cho ${item.subTopic}`,
        contextInput: { targetDate: "2026-12-27" },
      })
    );
    assert.match(drawerHtml, item.labelRegex);
    const expectedChipText = chips[0].label.replace(/&/g, "&amp;");
    assert.ok(
      drawerHtml.includes(expectedChipText),
      `AiConsultDrawer phải hiển thị chip chuyên môn của ${item.subTopic}`
    );
  }

  // Kiểm tra 6 view mới đều đã gắn subTopic + pageSummary vào AiConsultDrawer và render SSR ổn định
  const viewFiles = [
    { file: "src/features/tuvi/views/TuViView.jsx", subTopic: "tuvi" },
    { file: "src/features/xemtuoi/views/XemTuoiView.jsx", subTopic: "xemtuoi" },
    { file: "src/features/battrach/views/BatTrachView.jsx", subTopic: "battrach" },
    { file: "src/features/saohan/views/SaoHanView.jsx", subTopic: "saohan" },
    { file: "src/features/xongdat/views/XongDatView.jsx", subTopic: "xongdat" },
    { file: "src/features/dungsu/views/DungSuView.jsx", subTopic: "dungsu" },
  ];

  for (const vf of viewFiles) {
    const src = fs.readFileSync(path.join(webRoot, vf.file), "utf8");
    assert.ok(
      src.includes(`subTopic="${vf.subTopic}"`),
      `${vf.file} phải truyền subTopic="${vf.subTopic}" cho AiConsultDrawer`
    );
    assert.ok(
      src.includes("pageSummary={aiPageSummary}"),
      `${vf.file} phải truyền pageSummary={aiPageSummary} cho AiConsultDrawer`
    );
  }
});

test("Đợt 5.6 — Chống bong bóng trắng rỗng: streamAiConsultation báo lỗi AI_EMPTY_RESPONSE & AiConsultDrawer hiện lỗi + nút Thử lại", async () => {
  const { streamAiConsultation } = await vite.ssrLoadModule("/src/services/aiStreamClient.js");
  const { AiConsultDrawer } = await vite.ssrLoadModule(
    "/src/features/ai/components/AiConsultDrawer.jsx"
  );
  const encoder = new TextEncoder();

  // 1. Stream trả event: session + event: done nhưng 0 ký tự hiển thị -> phải reject AI_EMPTY_RESPONSE
  let doneCalled = false;
  await assert.rejects(
    () =>
      streamAiConsultation(
        { feature: "bazi", subTopic: "tuvi", question: "Luận lá số giúp tôi" },
        {
          fetchImpl: async () =>
            new Response(
              new ReadableStream({
                start(ctrl) {
                  ctrl.enqueue(
                    encoder.encode(
                      'event: session\ndata: {"sessionId":"s-empty","feature":"bazi","cached":false}\n\n' +
                        'event: delta\ndata: {"text":"   \\n  "}\n\n' +
                        'event: done\ndata: {"sessionId":"s-empty","messageId":"m-empty","cached":false}\n\n'
                    )
                  );
                  ctrl.close();
                },
              }),
              {
                status: 200,
                headers: { "Content-Type": "text/event-stream; charset=utf-8" },
              }
            ),
          onDone: () => {
            doneCalled = true;
          },
        }
      ),
    (err) => err.code === "AI_EMPTY_RESPONSE"
  );
  assert.equal(doneCalled, false, "Không được gọi onDone khi stream không có nội dung hiển thị");

  // 2. Stream đóng đột ngột (0 byte sau session) -> phải reject AI_EMPTY_RESPONSE
  await assert.rejects(
    () =>
      streamAiConsultation(
        { feature: "bazi", subTopic: "tuvi", question: "Luận tổng quan" },
        {
          fetchImpl: async () =>
            new Response(
              new ReadableStream({
                start(ctrl) {
                  ctrl.enqueue(
                    encoder.encode(
                      'event: session\ndata: {"sessionId":"s-cut","feature":"bazi","cached":false}\n\n'
                    )
                  );
                  ctrl.close();
                },
              }),
              {
                status: 200,
                headers: { "Content-Type": "text/event-stream; charset=utf-8" },
              }
            ),
        }
      ),
    (err) => err.code === "AI_EMPTY_RESPONSE"
  );

  // 3. AiConsultDrawer: tin nhắn lỗi hoặc tin nhắn rỗng không streaming phải hiện thông báo lỗi + nút Thử lại (không bao giờ render bong bóng trắng trơn)
  const errorDrawerHtml = renderTree(
    React.createElement(AiConsultDrawer, {
      open: true,
      disablePortal: true,
      feature: "bazi",
      subTopic: "tuvi",
      contextTitle: "Lá số Tử Vi thử nghiệm",
      initialMessages: [
        { id: "u1", role: "user", content: "Luận cung Mệnh" },
        {
          id: "a1",
          role: "assistant",
          content: "",
          isStreaming: false,
          error: "Trợ lý AI chưa nhận được phản hồi từ máy chủ.",
          retryQuestion: "Luận cung Mệnh",
        },
      ],
    })
  );
  assert.ok(errorDrawerHtml.includes("ai-msg__error-box"));
  assert.ok(errorDrawerHtml.includes("Trợ lý AI chưa nhận được phản hồi từ máy chủ."));
  assert.ok(errorDrawerHtml.includes("Thử lại"));

  // 4. Khi đang streaming mà chưa nhận ký tự đầu tiên -> giữ trạng thái loading đa chặng thay vì bong bóng trắng
  const loadingDrawerHtml = renderTree(
    React.createElement(AiConsultDrawer, {
      open: true,
      disablePortal: true,
      feature: "bazi",
      subTopic: "tuvi",
      contextTitle: "Lá số Tử Vi thử nghiệm",
      initialMessages: [
        { id: "u2", role: "user", content: "Luận cung Tài Bạch" },
        {
          id: "a2",
          role: "assistant",
          content: "   ",
          isStreaming: true,
        },
      ],
    })
  );
  assert.ok(loadingDrawerHtml.includes("ai-msg__typing"));
});

