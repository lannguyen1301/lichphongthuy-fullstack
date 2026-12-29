import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as sass from "sass";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(webRoot, "..", "..");

test("1. Kiến trúc packages & cấm tuyệt đối Tailwind/Bootstrap/Shadcn trong apps/web", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(webRoot, "package.json"), "utf8"));
  const allDeps = {
    ...(pkg.dependencies || {}),
    ...(pkg.devDependencies || {}),
  };

  const forbidden = ["tailwindcss", "@tailwindcss/vite", "bootstrap", "shadcn-ui"];
  for (const banned of forbidden) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(allDeps, banned),
      false,
      `Không được cài đặt gói bị cấm: ${banned}`
    );
  }

  assert.ok(allDeps.react, "Phải có react");
  assert.ok(allDeps["react-router-dom"], "Phải có react-router-dom");
  assert.ok(allDeps.sass, "Phải có Dart Sass");
  assert.ok(allDeps["@lichphongthuy/shared-engines"], "Phải nối @lichphongthuy/shared-engines");
});

test("2. Browser entrypoint của @lichphongthuy/shared-engines chạy thuần ESM không dùng fs/path", async () => {
  const browserEntryPath = path.join(repoRoot, "packages", "shared-engines", "browser.js");
  const source = fs.readFileSync(browserEntryPath, "utf8");

  assert.equal(/\brequire\s*\(\s*["']fs["']\s*\)/.test(source), false);
  assert.equal(/\bfrom\s+["']node:fs["']/.test(source), false);

  const browserEngines = await import("@lichphongthuy/shared-engines/browser");
  assert.equal(typeof browserEngines.LunarEngine?.getFullDayInfo, "function");
  assert.equal(typeof browserEngines.DestinyEngine?.buildDestinyProfile, "function");
  assert.equal(typeof browserEngines.ensureEnginesReadyAsync, "function");

  const snap = browserEngines.LunarEngine.getFullDayInfo(26, 12, 2026, 14);
  assert.equal(snap.sDay, 26);
  assert.equal(snap.sMonth, 12);
  assert.equal(snap.sYear, 2026);
  assert.ok(snap.dayCanChi && snap.yearCanChi && snap.solarTerm);

  await browserEngines.ensureEnginesReadyAsync();
  const simCheck = browserEngines.SimEngine.analyzePhone("0914681913");
  assert.equal(simCheck.valid, true);
  assert.equal(simCheck.totalScore, 90.6);
});

test("3. SCSS 7-1 biên dịch sạch đủ 5 Theme Ngũ Hành, Dark Mode tay/tự động, Plus Jakarta Sans weight 800 & không còn ../icons/", () => {
  const mainScssPath = path.join(webRoot, "src", "styles", "main.scss");
  const compiled = sass.compile(mainScssPath, { style: "compressed" });
  const cssContent = compiled.css;

  for (const el of ["earth", "fire", "metal", "water", "wood"]) {
    assert.ok(
      cssContent.includes(`data-theme=${el}`) ||
        cssContent.includes(`data-theme="${el}"`) ||
        cssContent.includes(`data-theme='${el}'`),
      `CSS phải chứa selector cho theme Ngũ Hành: ${el}`
    );
  }

  assert.ok(
    cssContent.includes("data-color-mode=dark") || cssContent.includes('data-color-mode="dark"'),
    "CSS phải hỗ trợ chuyển tay Dark Mode qua data-color-mode=dark"
  );
  assert.ok(
    cssContent.includes(":not([data-color-mode=light])") ||
      cssContent.includes(':not([data-color-mode="light"])'),
    "CSS phải cho phép khóa Light Mode khi HĐH đang ở Dark Mode"
  );
  assert.ok(cssContent.includes("Plus Jakarta Sans"), "CSS phải khai báo font Plus Jakarta Sans");
  assert.ok(
    cssContent.includes("PlusJakartaSans-ExtraBold.woff2"),
    "CSS phải nạp file PlusJakartaSans-ExtraBold.woff2"
  );
  assert.equal(
    cssContent.includes("../icons/"),
    false,
    "CSS đã biên dịch không được còn đường dẫn tương đối lỗi ../icons/"
  );
  assert.ok(
    cssContent.includes(".bento-shell-footer__grid"),
    "CSS phải biên dịch đầy đủ bố cục cột cho .bento-shell-footer"
  );

  const rootLayoutSource = fs.readFileSync(
    path.join(webRoot, "src", "app", "layout.jsx"),
    "utf8"
  );
  assert.equal(
    rootLayoutSource.includes("PRELOAD_LOCAL_FONTS"),
    false,
    "RootLayout không được preload cứng 4 font gây cảnh báo vàng trên Chrome"
  );
  assert.ok(
    rootLayoutSource.includes("data-ssr-date"),
    "RootLayout phải neo mốc data-ssr-date GMT+7 chống lệch hydration #418"
  );
});

test("4. Cấu hình định tuyến AppRoutes khớp đủ URL tiếng Việt chuẩn SEO và Redirect tương thích", () => {
  const routesSource = fs.readFileSync(
    path.join(webRoot, "src", "routes", "AppRoutes.jsx"),
    "utf8"
  );

  const expectedSlugs = [
    "phong-thuy-sim",
    "ky-mon",
    "phi-tinh",
    "ho-so",
    "dang-nhap",
    "dang-ky",
  ];
  for (const slug of expectedSlugs) {
    assert.ok(routesSource.includes(`path="${slug}"`), `AppRoutes phải định nghĩa slug /${slug}`);
  }

  const expectedRedirects = [
    ['path="sim"', 'to="/phong-thuy-sim"'],
    ['path="kymon"', 'to="/ky-mon"'],
    ['path="sign-in"', 'to="/dang-nhap"'],
    ['path="sign-up"', 'to="/dang-ky"'],
  ];
  for (const [fromAttr, toAttr] of expectedRedirects) {
    assert.ok(routesSource.includes(fromAttr) && routesSource.includes(toAttr));
  }

  // Kiểm chứng kiến trúc Chặng 5.4b: gỡ hoàn toàn LegacyRouterBridge, tách sạch useSearchParams ngoài <Suspense>
  // và không còn bất kỳ import react-router-dom nào trong app/, layouts/, components/, features/
  const walkFiles = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    const out = [];
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walkFiles(fullPath));
      else if (/\.(js|jsx|mjs)$/.test(entry.name)) out.push(fullPath);
    }
    return out;
  };

  const nextTreeDirs = ["app", "layouts", "components", "features"].map((d) =>
    path.join(webRoot, "src", d)
  );
  for (const dir of nextTreeDirs) {
    for (const file of walkFiles(dir)) {
      const content = fs.readFileSync(file, "utf8");
      const rel = path.relative(webRoot, file).replace(/\\/g, "/");
      assert.equal(
        /from\s+["']react-router-dom["']/.test(content),
        false,
        `File Next.js ${rel} không được import react-router-dom`
      );
      assert.equal(
        content.includes("LegacyRouterBridge"),
        false,
        `File ${rel} không được còn chứa LegacyRouterBridge`
      );
    }
  }

  const navSource = fs.readFileSync(path.join(webRoot, "src", "lib", "navigation.jsx"), "utf8");
  assert.equal(navSource.includes("LegacyRouterBridge"), false);

  const bridgeSource = fs.readFileSync(path.join(webRoot, "src", "app", "next-bridge.jsx"), "utf8");
  const nextAppBridgeFn =
    (bridgeSource.split("export function NextAppBridge")[1] || "").split(
      "function SuspendedRouteBridgeInner"
    )[0] || "";
  assert.equal(
    /\buseSearchParams\s*\(/.test(nextAppBridgeFn),
    false,
    "NextAppBridge ở nhánh gốc ngoài <Suspense> không được gọi useSearchParams()"
  );

  const aiDrawerSource = fs.readFileSync(
    path.join(webRoot, "src", "features", "ai", "components", "AiConsultDrawer.jsx"),
    "utf8"
  );
  assert.ok(aiDrawerSource.includes("useAppPathname"));
  assert.ok(aiDrawerSource.includes("prevPathnameRef"));
  assert.equal(/\buseSearchParams\b|\buseAppSearchParams\b/.test(aiDrawerSource), false);
});
