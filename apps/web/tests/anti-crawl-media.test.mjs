import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  FALLBACK_HISTORY_COVER,
  clearHistoricalDayCache,
  resolveHistoryMediaUrl,
} from "../src/lib/historicalDay.js";
import {
  DEFAULT_TILE_GRID,
  buildTileStitchPlan,
  normalizeAspectRatio,
  normalizeTileGrid,
} from "../src/components/media/protectedArtworkUtils.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "../../..");

function countBracesOutsideComments(nginxSource) {
  const lines = nginxSource.split(/\r?\n/);
  let open = 0;
  let close = 0;
  for (const rawLine of lines) {
    const codePart = rawLine.replace(/#.*$/, "");
    for (const ch of codePart) {
      if (ch === "{") open += 1;
      if (ch === "}") close += 1;
    }
  }
  return { open, close };
}

function parseBadScraperMapRules(rateLimitConf) {
  const mapMatch = /map\s+\$http_user_agent\s+\$is_bad_scraper\s*\{([\s\S]*?)\}/.exec(
    rateLimitConf
  );
  assert.ok(mapMatch, "Phải khai báo map $http_user_agent $is_bad_scraper trong rate-limit.conf");

  const body = mapMatch[1];
  let defaultValue = 0;
  const rules = [];

  for (const rawLine of body.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;

    const defaultMatch = /^default\s+(\d+)\s*;$/.exec(line);
    if (defaultMatch) {
      defaultValue = Number(defaultMatch[1]);
      continue;
    }

    const regexMatch = /^(~\*?)\s*(\S+)\s+(\d+)\s*;$/.exec(line);
    if (regexMatch) {
      const flags = regexMatch[1] === "~*" ? "i" : "";
      rules.push({
        regex: new RegExp(regexMatch[2], flags),
        value: Number(regexMatch[3]),
      });
    }
  }

  return (userAgent) => {
    for (const rule of rules) {
      if (rule.regex.test(userAgent)) {
        return rule.value;
      }
    }
    return defaultValue;
  };
}

test("Nginx anti-crawl & hotlink: rate-limit.conf + lichphongthuy.vn.conf bảo vệ đúng chuẩn SEO", () => {
  const rateLimitPath = path.join(REPO_ROOT, "deploy/nginx/rate-limit.conf");
  const siteConfPath = path.join(REPO_ROOT, "deploy/nginx/lichphongthuy.vn.conf");

  assert.ok(fs.existsSync(rateLimitPath), "Thiếu tệp deploy/nginx/rate-limit.conf");
  assert.ok(fs.existsSync(siteConfPath), "Thiếu tệp deploy/nginx/lichphongthuy.vn.conf");

  const rateLimitConf = fs.readFileSync(rateLimitPath, "utf8");
  const siteConf = fs.readFileSync(siteConfPath, "utf8");

  const rateBraces = countBracesOutsideComments(rateLimitConf);
  const siteBraces = countBracesOutsideComments(siteConf);
  assert.equal(rateBraces.open, rateBraces.close, "Dấu ngoặc nhọn {} trong rate-limit.conf phải cân bằng");
  assert.equal(siteBraces.open, siteBraces.close, "Dấu ngoặc nhọn {} trong lichphongthuy.vn.conf phải cân bằng");

  // 1. Kiểm tra limit_req_zone & limit_conn_zone trong ngữ cảnh http {}
  assert.match(
    rateLimitConf,
    /limit_req_zone\s+\$binary_remote_addr\s+zone=lpt_ssr:\d+m\s+rate=15r\/s\s*;/
  );
  assert.match(
    rateLimitConf,
    /limit_req_zone\s+\$binary_remote_addr\s+zone=lpt_media:\d+m\s+rate=25r\/s\s*;/
  );
  assert.match(rateLimitConf, /limit_conn_zone\s+\$binary_remote_addr\s+zone=lpt_conn:\d+m\s*;/);

  // 2. Mô phỏng khớp User-Agent thực tế trên map $is_bad_scraper
  const evaluateScraperUa = parseBadScraperMapRules(rateLimitConf);

  const blockedScrapers = [
    "Mozilla/4.5 (compatible; HTTrack 3.0x; Windows 98)",
    "Scrapy/2.11.1 (+https://scrapy.org)",
    "WebCopier v5.4",
    "SiteSucker/5.2",
    "Wget/1.21.4",
    "python-requests/2.32.3",
    "Go-http-client/2.0",
    "libwww-perl/6.77",
    "curl/8.7.1",
  ];
  for (const badUa of blockedScrapers) {
    assert.equal(evaluateScraperUa(badUa), 1, `Phải chặn công cụ cào hàng loạt: ${badUa}`);
  }

  const allowedBotsAndBrowsers = [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 (compatible; Google-InspectionTool/1.0)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "ZaloPC-win32-24v601",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) Zalo/24.08.01",
    "Twitterbot/1.0",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
  ];
  for (const goodUa of allowedBotsAndBrowsers) {
    assert.equal(evaluateScraperUa(goodUa), 0, `TUYỆT ĐỐI KHÔNG được chặn bot/trình duyệt hợp lệ: ${goodUa}`);
  }

  // 3. Kiểm tra lichphongthuy.vn.conf áp $is_bad_scraper -> 403 (trừ /api/v1/health), rate limit & hotlink
  assert.match(siteConf, /\$is_bad_scraper/);
  assert.match(siteConf, /\/api\/v1\/health/);
  assert.match(siteConf, /return\s+403\s*;/);

  assert.match(siteConf, /location\s+\^~\s+\/uploads\/\s*\{[\s\S]*?limit_req\s+zone=lpt_media/);
  assert.match(siteConf, /location\s+\^~\s+\/uploads\/\s*\{[\s\S]*?limit_conn\s+lpt_conn/);
  assert.match(siteConf, /location\s+\^~\s+\/uploads\/\s*\{[\s\S]*?valid_referers\s+none\s+blocked\s+server_names\s+\*\.lichphongthuy\.vn\s+\*\.google\.com\s+\*\.google\.com\.vn\s+\*\.bing\.com\s+\*\.facebook\.com\s+\*\.zalo\.me\s*;/);
  assert.match(siteConf, /location\s+\^~\s+\/uploads\/\s*\{[\s\S]*?if\s*\(\$invalid_referer\)\s*\{\s*return\s+403\s*;\s*\}/);

  assert.match(siteConf, /location\s+\^~\s+\/images\/\s*\{[\s\S]*?limit_req\s+zone=lpt_media/);
  assert.match(siteConf, /location\s+\^~\s+\/images\/\s*\{[\s\S]*?limit_conn\s+lpt_conn/);
  assert.match(siteConf, /location\s+\^~\s+\/images\/\s*\{[\s\S]*?valid_referers\s+none\s+blocked\s+server_names\s+\*\.lichphongthuy\.vn\s+\*\.google\.com\s+\*\.google\.com\.vn\s+\*\.bing\.com\s+\*\.facebook\.com\s+\*\.zalo\.me\s*;/);
  assert.match(siteConf, /location\s+\^~\s+\/images\/\s*\{[\s\S]*?if\s*\(\$invalid_referer\)\s*\{\s*return\s+403\s*;\s*\}/);

  assert.match(siteConf, /location\s+\/\s*\{[\s\S]*?limit_req\s+zone=lpt_ssr/);
  assert.match(siteConf, /location\s+\/\s*\{[\s\S]*?limit_conn\s+lpt_conn/);
});

test("resolveHistoryMediaUrl: giữ nguyên cơ chế kiểm tra đĩa local và ghép URL CDN R2 sạch khi bật NEXT_PUBLIC_MEDIA_BASE_URL", (t) => {
  const prevMediaBase = process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
  const tempPublicHistory = fs.mkdtempSync(path.join(os.tmpdir(), "lpt-history-media-test-"));
  fs.mkdirSync(path.join(tempPublicHistory, "figures"), { recursive: true });
  fs.writeFileSync(path.join(tempPublicHistory, "fallback-thuy-mac.svg"), "<svg></svg>", "utf8");
  fs.writeFileSync(path.join(tempPublicHistory, "figures", "tran-hung-dao.webp"), "RIFF", "utf8");

  t.after(() => {
    if (prevMediaBase === undefined) {
      delete process.env.NEXT_PUBLIC_MEDIA_BASE_URL;
    } else {
      process.env.NEXT_PUBLIC_MEDIA_BASE_URL = prevMediaBase;
    }
    clearHistoricalDayCache();
    fs.rmSync(tempPublicHistory, { recursive: true, force: true });
  });

  // 1. Chế độ mặc định local (NEXT_PUBLIC_MEDIA_BASE_URL = "")
  process.env.NEXT_PUBLIC_MEDIA_BASE_URL = "";
  clearHistoricalDayCache();

  const localOpts = { publicHistoryDir: tempPublicHistory, bypassCache: true };
  assert.equal(
    resolveHistoryMediaUrl("figures/tran-hung-dao.webp", localOpts),
    "/images/history/figures/tran-hung-dao.webp"
  );
  assert.equal(
    resolveHistoryMediaUrl("figures/chua-co-tren-dia.webp", localOpts),
    FALLBACK_HISTORY_COVER
  );
  assert.equal(
    resolveHistoryMediaUrl("figures/Tran-Hung-Dao.webp", localOpts),
    FALLBACK_HISTORY_COVER,
    "Sai hoa-thường phải rơi về fallback chuẩn Linux VPS"
  );
  assert.equal(resolveHistoryMediaUrl("", localOpts), FALLBACK_HISTORY_COVER);

  // 2. Chế độ Cloudflare R2 CDN (có dấu '/' dư ở cuối để kiểm chứng chống double-slash)
  process.env.NEXT_PUBLIC_MEDIA_BASE_URL = "https://media.lichphongthuy.vn///";

  const cdnUrl1 = resolveHistoryMediaUrl("figures/chua-can-co-local.webp", localOpts);
  assert.equal(
    cdnUrl1,
    "https://media.lichphongthuy.vn/images/history/figures/chua-can-co-local.webp"
  );
  assert.equal(cdnUrl1.replace(/^https?:\/\//, "").includes("//"), false);

  const cdnUrl2 = resolveHistoryMediaUrl("//images/history//events/dien-bien-phu.webp", localOpts);
  assert.equal(
    cdnUrl2,
    "https://media.lichphongthuy.vn/images/history/events/dien-bien-phu.webp"
  );
  assert.equal(cdnUrl2.replace(/^https?:\/\//, "").includes("//"), false);

  // Đường dẫn rỗng, token rỗng hoặc path traversal vẫn fallback an toàn
  assert.equal(resolveHistoryMediaUrl("", localOpts), FALLBACK_HISTORY_COVER);
  assert.equal(resolveHistoryMediaUrl("Không có", localOpts), FALLBACK_HISTORY_COVER);
  assert.equal(resolveHistoryMediaUrl("../../etc/passwd", localOpts), FALLBACK_HISTORY_COVER);
});

test("ProtectedArtwork: thuật toán xé lưới 4x4 lên canvas, chế độ shield SEO, 5 Theme Ngũ Hành & Mobile 390px", () => {
  // 1. Kiểm chứng toán học xé lưới 4x4 = 16 mảnh phủ kín 100% diện tích ảnh không hở khe pixel
  const grid = normalizeTileGrid(DEFAULT_TILE_GRID);
  assert.deepEqual(grid, { cols: 4, rows: 4 });
  assert.deepEqual(normalizeTileGrid("6x5"), { cols: 6, rows: 5 });
  assert.equal(normalizeAspectRatio("3:4"), "3 / 4");
  assert.equal(normalizeAspectRatio(""), "4 / 3");

  const plan = buildTileStitchPlan({
    naturalWidth: 1003,
    naturalHeight: 751,
    canvasWidth: 802,
    canvasHeight: 601,
    tiles: 4,
    seed: "/images/cards/que-thuan-can.webp",
  });

  assert.equal(plan.length, 16);

  // Thứ tự vẽ các mảnh phải được hoán vị (không vẽ tuần tự 0..15)
  const drawnIndices = plan.map((tile) => tile.index);
  const sequentialIndices = Array.from({ length: 16 }, (_, idx) => idx);
  assert.notDeepEqual(drawnIndices, sequentialIndices);
  assert.deepEqual([...drawnIndices].sort((a, b) => a - b), sequentialIndices);

  // Tổng diện tích các mảnh nguồn và đích phải khớp tuyệt đối 100% diện tích khung gốc
  const totalSourceArea = plan.reduce((acc, t) => acc + t.sw * t.sh, 0);
  const totalCanvasArea = plan.reduce((acc, t) => acc + t.dw * t.dh, 0);
  assert.equal(totalSourceArea, 1003 * 751);
  assert.equal(totalCanvasArea, 802 * 601);

  // 2. Kiểm chứng mã nguồn component ProtectedArtwork.jsx & SCSS 7-1 BEM
  const componentPath = path.join(
    REPO_ROOT,
    "apps/web/src/components/media/ProtectedArtwork.jsx"
  );
  const scssPath = path.join(
    REPO_ROOT,
    "apps/web/src/styles/components/_protected-artwork.scss"
  );
  const indexScssPath = path.join(
    REPO_ROOT,
    "apps/web/src/styles/components/_index.scss"
  );

  assert.ok(fs.existsSync(componentPath), "Thiếu ProtectedArtwork.jsx");
  assert.ok(fs.existsSync(scssPath), "Thiếu _protected-artwork.scss");

  const componentSrc = fs.readFileSync(componentPath, "utf8");
  const scssSrc = fs.readFileSync(scssPath, "utf8");
  const indexScssSrc = fs.readFileSync(indexScssPath, "utf8");

  assert.match(componentSrc, /^"use client";/);
  assert.match(componentSrc, /mode\s*=\s*"shield"/);
  assert.match(componentSrc, /draggable=\{false\}/);
  assert.match(componentSrc, /onContextMenu=\{handlePreventExtraction\}/);
  assert.match(componentSrc, /protected-artwork__shield/);
  assert.match(componentSrc, /protected-artwork__watermark/);
  assert.match(componentSrc, /protected-artwork__canvas/);
  assert.match(componentSrc, /setCanvasFailed\(true\)/);
  assert.match(componentSrc, /aspectRatio:\s*safeAspectRatio/);

  assert.match(indexScssSrc, /@forward\s+"\.\/protected-artwork";/);
  for (const theme of ["earth", "metal", "wood", "water", "fire"]) {
    assert.ok(
      scssSrc.includes(`[data-theme="${theme}"]`),
      `_protected-artwork.scss thiếu token cho theme Ngũ Hành "${theme}"`
    );
  }
  assert.match(scssSrc, /\[data-color-mode="dark"\]/);
  assert.match(scssSrc, /@media\s*\(max-width:\s*390px\)/);
});
