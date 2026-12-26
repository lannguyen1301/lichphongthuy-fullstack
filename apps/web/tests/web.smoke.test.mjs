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
});
