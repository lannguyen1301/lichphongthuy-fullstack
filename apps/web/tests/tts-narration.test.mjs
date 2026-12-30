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
const VIRTUAL_ENGINES_ID = "\0virtual:lpt-test-shared-engines-5a";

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
  globalThis.__LPT_TEST_ENGINES_5A__ = engines;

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
        name: "test-native-shared-engines-5a",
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
              "const m = globalThis.__LPT_TEST_ENGINES_5A__;",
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

function renderWithProviders(element, { initialEntries = ["/tien-ich"] } = {}) {
  const { MemoryRouter } = routerMod;
  const { Provider } = reduxMod;
  const { ThemeProvider } = themeHookMod;
  const { AuthProvider } = authHookMod;

  const store = storeMod.createAppStore({
    persist: false,
    syncTheme: false,
    fetchFn: async () =>
      new Response(JSON.stringify({ success: true, data: {} }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  });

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
          React.createElement(MemoryRouter, { initialEntries }, element)
        )
      )
    )
  );
}

test("Gói 5A-1. normalizeTtsText, buildReadableNarration & splitNarrationIntoChunks làm sạch Markdown/HTML/URL/ký tự rác chuẩn xác", async () => {
  const {
    normalizeTtsText,
    buildReadableNarration,
    splitNarrationIntoChunks,
  } = await vite.ssrLoadModule("/src/features/ai/utils/ttsTextNormalizer.js");

  const dirty = [
    "### **Quẻ Thuần Càn** — #KhởiSinh",
    "====================",
    "> <p>Càn: <strong>Nguyên, Hanh, Lợi, Trinh</strong> &amp; tự cường.</p>",
    "- Tham khảo thêm tại [Lịch Phong Thủy](https://lichphongthuy.vn/kinh-dich/01-can)",
    "• Tránh link trần https://example.com/test?a=1 và www.demo.vn",
    "---",
    "Nội dung `sạch sẽ` <script>alert('xss')</script> ••• Hết đoạn",
  ].join("\n");

  const cleaned = normalizeTtsText(dirty);
  assert.ok(cleaned.includes("Quẻ Thuần Càn"));
  assert.ok(cleaned.includes("Nguyên, Hanh, Lợi, Trinh và tự cường"));
  assert.ok(cleaned.includes("Lịch Phong Thủy"));
  assert.ok(cleaned.includes("sạch sẽ"));
  assert.equal(cleaned.includes("**"), false, "Không còn ký tự Markdown bold");
  assert.equal(cleaned.includes("###"), false, "Không còn ký tự Markdown heading");
  assert.equal(cleaned.includes("==="), false, "Không còn ký tự trang trí ===");
  assert.equal(cleaned.includes("---"), false, "Không còn ký tự trang trí ---");
  assert.equal(cleaned.includes("•"), false, "Không còn ký tự bullet •");
  assert.equal(cleaned.includes("https://"), false, "Không còn URL https");
  assert.equal(cleaned.includes("www."), false, "Không còn URL www");
  assert.equal(cleaned.includes("<p>"), false, "Không còn thẻ HTML <p>");
  assert.equal(cleaned.includes("alert"), false, "Loại bỏ hoàn toàn nội dung <script>");
  assert.equal(cleaned.includes("#KhởiSinh"), false, "Bỏ dấu # trước hashtag");

  const built = buildReadableNarration([
    { heading: "Bài Khấn Giao Thừa", text: "Dịp cuối năm" },
    "Nam mô A Di Đà Phật!",
    { heading: "Các mốc chính", items: ["Mốc 1: Dâng hương", "Mốc 2: Khấn nguyện"] },
    null,
    "",
  ]);
  assert.match(built, /^Bài Khấn Giao Thừa: Dịp cuối năm\./);
  assert.ok(built.includes("Nam mô A Di Đà Phật!"));
  assert.ok(built.includes("Các mốc chính: Mốc 1: Dâng hương. Mốc 2: Khấn nguyện."));

  const longParagraph = Array.from(
    { length: 8 },
    (_, i) => `Đây là câu văn khấn số ${i + 1} có độ dài vừa đủ để kiểm chứng tách đoạn mượt mà.`
  ).join(" ");
  const chunks = splitNarrationIntoChunks(longParagraph, 180);
  assert.ok(chunks.length >= 3, "Văn bản dài phải được tách thành nhiều chunk <= 180 ký tự");
  for (const chunk of chunks) {
    assert.ok(chunk.length <= 180, `Chunk không được vượt quá giới hạn: ${chunk.length}`);
  }
});

test("Gói 5A-2. ArticleTtsBar render SSR an toàn 100% (không lỗi window is not defined), hỗ trợ compact + audioUrl và SCSS 0 warning", async () => {
  assert.equal(typeof window, "undefined", "Môi trường Node SSR không có window");

  const { ArticleTtsBar } = await vite.ssrLoadModule(
    "/src/components/bento/ArticleTtsBar.jsx"
  );

  // 1. Default mode (Web Speech API)
  const defaultHtml = renderToStaticMarkup(
    React.createElement(ArticleTtsBar, {
      title: "Văn Khấn Giao Thừa Ngoài Trời",
      text: "Nam mô A Di Đà Phật. Hôm nay là ngày cuối năm.",
      label: "Nghe bài văn khấn",
      sourceKey: "van-khan-giao-thua",
    })
  );
  assert.ok(defaultHtml.includes('class="article-tts-bar"'));
  assert.ok(defaultHtml.includes('data-tts-status="idle"'));
  assert.ok(defaultHtml.includes('data-tts-mode="speech"'));
  assert.ok(defaultHtml.includes("Nghe bài văn khấn"));
  assert.equal(defaultHtml.includes("<audio"), false);

  // 2. Compact mode + audioUrl sẵn sàng
  const audioHtml = renderToStaticMarkup(
    React.createElement(ArticleTtsBar, {
      compact: true,
      title: "Quẻ #01: Thuần Càn",
      text: "Nguyên, Hanh, Lợi, Trinh.",
      audioUrl: "https://cdn.lichphongthuy.vn/audio/que-01.mp3",
      label: "Nghe luận giải thẻ bài",
      sourceKey: "iching-1",
    })
  );
  assert.ok(audioHtml.includes("article-tts-bar--compact"));
  assert.ok(audioHtml.includes('data-tts-mode="audio"'));
  assert.ok(audioHtml.includes("<audio"));
  assert.ok(audioHtml.includes("https://cdn.lichphongthuy.vn/audio/que-01.mp3"));
  assert.ok(audioHtml.includes("Nghe luận giải thẻ bài"));

  // 3. Empty content -> không render DOM rỗng
  const emptyHtml = renderToStaticMarkup(
    React.createElement(ArticleTtsBar, { title: "Rỗng", text: "   " })
  );
  assert.equal(emptyHtml, "");

  // 4. Biên dịch SCSS 7-1 không có warning nào và có đủ selector .article-tts-bar
  const sassWarnings = [];
  const compiled = sass.compile(path.join(webRoot, "src/styles/main.scss"), {
    style: "expanded",
    logger: {
      warn(message) {
        sassWarnings.push(message);
      },
    },
  });
  assert.equal(
    sassWarnings.length,
    0,
    `SCSS phải biên dịch với 0 warning, phát hiện: ${sassWarnings.join("; ")}`
  );
  assert.ok(compiled.css.includes(".article-tts-bar"));
  assert.ok(compiled.css.includes(".article-tts-bar--compact"));
  assert.ok(compiled.css.includes(".tts-dock--elevated"));
});

test("Gói 5A-3. Ba trang SEO [slug] giữ nguyên Server Component (không 'use client') và đã nhúng ArticleTtsBar", () => {
  const seoPages = [
    {
      file: "src/app/(main)/van-khan/[slug]/page.jsx",
      expectedLabel: "Nghe bài văn khấn",
    },
    {
      file: "src/app/(main)/kinh-dich/[slug]/page.jsx",
      expectedLabel: "Nghe luận giải quẻ",
    },
    {
      file: "src/app/(main)/danh-nhan/[slug]/page.jsx",
      expectedLabel: "Nghe tiểu sử danh nhân",
    },
  ];

  for (const page of seoPages) {
    const src = fs.readFileSync(path.join(webRoot, page.file), "utf8");
    assert.equal(
      /^\s*["']use client["']/.test(src),
      false,
      `${page.file} tuyệt đối không được gắn "use client"`
    );
    assert.ok(
      src.includes("ArticleTtsBar"),
      `${page.file} phải import và nhúng ArticleTtsBar`
    );
    assert.ok(
      src.includes("buildReadableNarration"),
      `${page.file} phải chuẩn hóa nội dung qua buildReadableNarration`
    );
    assert.ok(
      src.includes(page.expectedLabel),
      `${page.file} phải hiển thị nhãn "${page.expectedLabel}"`
    );
  }
});

test("Gói 5A-4. Cụm thẻ bài Kinh Dịch, Tarot và Thần Số Học trong /tien-ich tích hợp ArticleTtsBar compact SSR-safe", async () => {
  const { IChingPanel } = await vite.ssrLoadModule(
    "/src/features/utilities/components/IChingPanel.jsx"
  );
  const { TarotPanel } = await vite.ssrLoadModule(
    "/src/features/utilities/components/TarotPanel.jsx"
  );
  const { NumerologyPanel } = await vite.ssrLoadModule(
    "/src/features/utilities/components/NumerologyPanel.jsx"
  );

  const ichingHtml = renderWithProviders(React.createElement(IChingPanel));
  assert.ok(ichingHtml.includes("article-tts-bar--compact"));
  assert.ok(ichingHtml.includes("Nghe luận giải quẻ"));

  const tarotHtml = renderWithProviders(React.createElement(TarotPanel));
  assert.ok(tarotHtml.includes("article-tts-bar--compact"));
  assert.ok(tarotHtml.includes("Nghe luận giải thẻ bài"));

  const numPersonalHtml = renderWithProviders(
    React.createElement(NumerologyPanel, {
      activeSub: "num-personal",
      anchorParts: { year: 2026, month: 12, day: 30, isoDate: "2026-12-30", hour: 9 },
    })
  );
  assert.ok(numPersonalHtml.includes("article-tts-bar--compact"));
  assert.ok(numPersonalHtml.includes("Nghe luận giải thẻ bài"));

  const numCalHtml = renderWithProviders(
    React.createElement(NumerologyPanel, {
      activeSub: "num-calendar",
      anchorParts: { year: 2026, month: 12, day: 30, isoDate: "2026-12-30", hour: 9 },
    })
  );
  assert.ok(numCalHtml.includes("article-tts-bar--compact"));
  assert.ok(numCalHtml.includes("Nghe luận giải thẻ bài"));
});
