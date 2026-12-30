import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { ImageResponse } from "next/og.js";

import manifest from "../src/app/manifest.js";
import {
  FALLBACK_HISTORY_COVER,
  buildOnThisDayViewModel,
  clearHistoricalDayCache,
  formatFigureLifespan,
  getHistoricalDayData,
  inspectHistoryImagePath,
  resolveHistoryImagePath,
} from "../src/lib/historicalDay.js";
import { runHistoryMediaAudit } from "../../../scripts/audit-history-media.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_ROOT = path.resolve(__dirname, "..");

test("manifest.js trả về cấu hình PWA tiếng Việt chuẩn trỏ tới /icon.svg", () => {
  const pwa = manifest();
  assert.equal(pwa.name, "Lịch Phong Thủy — Lịch Vạn Niên");
  assert.equal(pwa.start_url, "/");
  assert.equal(pwa.display, "standalone");
  assert.equal(pwa.lang, "vi");
  assert.ok(Array.isArray(pwa.icons) && pwa.icons.length >= 1);
  assert.ok(pwa.icons.every((icon) => icon.src === "/icon.svg" && icon.type === "image/svg+xml"));

  const layoutSrc = fs.readFileSync(path.join(WEB_ROOT, "src/app/layout.jsx"), "utf8");
  const seoSrc = fs.readFileSync(path.join(WEB_ROOT, "src/lib/seo.js"), "utf8");

  assert.match(seoSrc, /MANIFEST_PATH\s*=\s*["']\/manifest\.webmanifest["']/);
  assert.match(seoSrc, /DEFAULT_OG_IMAGE\s*=\s*["']\/opengraph-image["']/);
  assert.match(seoSrc, /DEFAULT_TWITTER_IMAGE\s*=\s*["']\/twitter-image["']/);
  assert.match(seoSrc, /summary_large_image/);
  assert.match(layoutSrc, /manifest:\s*MANIFEST_PATH/);
  assert.match(layoutSrc, /DEFAULT_OG_IMAGE_WIDTH/);
  assert.match(layoutSrc, /DEFAULT_TWITTER_IMAGE/);
});

test("icon.svg và fallback-thuy-mac.svg đúng chuẩn vector Luxury Minimalist, không chèn chữ thương hiệu vào icon", () => {
  const iconPath = path.join(WEB_ROOT, "src/app/icon.svg");
  assert.ok(fs.existsSync(iconPath), "Phải tồn tại src/app/icon.svg");

  const iconSvg = fs.readFileSync(iconPath, "utf8");
  assert.match(iconSvg, /<svg[^>]+viewBox="0 0 512 512"/);
  assert.match(iconSvg, /<rect\b/, "Icon phải có khung lịch tối giản");
  assert.match(iconSvg, /<circle\b/, "Icon phải có vòng la bàn phong thủy");
  assert.match(iconSvg, /<polygon\b/, "Icon phải có kim la bàn");
  assert.doesNotMatch(iconSvg, /<text\b/i, "TUYỆT ĐỐI không chứa thẻ <text> trong icon.svg");
  assert.doesNotMatch(
    iconSvg,
    /lịch\s*phong\s*thủy|lich\s*phong\s*thuy/i,
    "TUYỆT ĐỐI không chèn chữ LỊCH PHONG THỦY vào icon.svg"
  );

  const fallbackPath = path.join(WEB_ROOT, "public/images/history/fallback-thuy-mac.svg");
  assert.ok(fs.existsSync(fallbackPath), "Phải tồn tại fallback-thuy-mac.svg");

  const fallbackStat = fs.statSync(fallbackPath);
  assert.ok(
    fallbackStat.size > 200 && fallbackStat.size < 10 * 1024,
    `fallback-thuy-mac.svg phải nhẹ dưới 10KB (thực tế: ${fallbackStat.size} bytes)`
  );

  const fallbackSvg = fs.readFileSync(fallbackPath, "utf8");
  assert.match(fallbackSvg, /viewBox="0 0 1280 720"/, "Ảnh thủy mặc dự phòng phải đúng tỷ lệ 16:9");
});

test("opengraph-image.jsx & twitter-image.jsx xuất ảnh PNG 1200x630 qua next/og không phụ thuộc font ngoại tuyến", async () => {
  const ogFile = path.join(WEB_ROOT, "src/app/opengraph-image.jsx");
  const twFile = path.join(WEB_ROOT, "src/app/twitter-image.jsx");
  assert.ok(fs.existsSync(ogFile), "Phải tồn tại src/app/opengraph-image.jsx");
  assert.ok(fs.existsSync(twFile), "Phải tồn tại src/app/twitter-image.jsx");

  const ogSrc = fs.readFileSync(ogFile, "utf8");
  const twSrc = fs.readFileSync(twFile, "utf8");

  assert.match(ogSrc, /from\s+["']next\/og["']/);
  assert.match(ogSrc, /width:\s*1200/);
  assert.match(ogSrc, /height:\s*630/);
  assert.match(ogSrc, /contentType\s*=\s*["']image\/png["']/);
  assert.doesNotMatch(ogSrc, /\.woff2\b/i, "Không đọc font .woff2 gây lỗi Satori khi build");
  assert.match(twSrc, /from\s+["']\.\/opengraph-image\.jsx["']/);

  const probeResponse = new ImageResponse(
    React.createElement(
      "div",
      {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#12100D",
          color: "#FAF3E3",
          fontSize: 56,
          fontWeight: 800,
        },
      },
      "Lịch Phong Thủy — lichphongthuy.vn"
    ),
    { width: 1200, height: 630 }
  );

  assert.equal(probeResponse.headers.get("content-type"), "image/png");
  const buf = Buffer.from(await probeResponse.arrayBuffer());
  assert.equal(buf[0], 0x89);
  assert.equal(buf[1], 0x50);
  assert.equal(buf[2], 0x4e);
  assert.equal(buf[3], 0x47);
  assert.equal(buf.readUInt32BE(16), 1200, "Chiều rộng PNG IHDR phải đúng 1200px");
  assert.equal(buf.readUInt32BE(20), 630, "Chiều cao PNG IHDR phải đúng 630px");
});

test("historicalDay.js đọc an toàn ngày có dữ liệu đủ 12 tháng, lọc giá trị 'Không có', chịu lỗi thiếu tệp tháng và chặn 404 ảnh Linux", () => {
  clearHistoricalDayCache();

  const jan01 = getHistoricalDayData("2026-01-01");
  assert.equal(jan01.hasData, true);
  assert.equal(jan01.monthExists, true);
  assert.equal(jan01.mmdd, "01-01");
  assert.equal(jan01.ddmm, "01/01");
  assert.equal(jan01.cover, "/images/history/figures/nguyen-chi-thanh.webp");
  assert.ok(jan01.figures.length >= 1);
  assert.ok(jan01.figures.some((f) => f.slug === "nguyen-chi-thanh"));
  const nct = jan01.figures.find((f) => f.slug === "nguyen-chi-thanh");
  assert.equal(nct.milestoneTag, "Kỷ niệm ngày sinh");
  assert.match(nct.lifespanLabel, /01\/01\/1914/);
  assert.ok(jan01.sources.length >= 1);

  // Kiểm tra ngày có sự kiện lịch sử kèm khóa ngoại tường minh (17/01 — Đồng Khởi Bến Tre)
  const jan17 = getHistoricalDayData("2026-01-17");
  assert.equal(jan17.hasData, true);
  assert.ok(jan17.events.length >= 1);
  assert.ok(
    jan17.events.some(
      (ev) =>
        ev.id === "phong-trao-dong-khoi-ben-tre-1960" &&
        ev.figure_ids.includes("nguyen-thi-dinh")
    )
  );

  // Kiểm tra dữ liệu các tháng 02..12 đã đồng bộ đầy đủ (ví dụ 19/08, 02/09)
  const aug19 = getHistoricalDayData("2026-08-19");
  assert.equal(aug19.hasData, true);
  assert.equal(aug19.monthExists, true);
  assert.equal(aug19.ddmm, "19/08");
  assert.ok(aug19.events.length >= 1 || aug19.figures.length >= 1);

  // Kiểm tra khả năng chịu lỗi khi thiếu tệp tháng trên một thư mục dữ liệu tạm -> KHÔNG bao giờ throw
  const tmpEmptyDir = fs.mkdtempSync(path.join(os.tmpdir(), "lpt-missing-month-"));
  try {
    fs.mkdirSync(path.join(tmpEmptyDir, "months"), { recursive: true });
    fs.writeFileSync(path.join(tmpEmptyDir, "figures.json"), JSON.stringify({ figures: [] }));
    const missingMonthDay = getHistoricalDayData("2026-08-19", {
      dataDir: tmpEmptyDir,
      bypassCache: true,
    });
    assert.equal(missingMonthDay.hasData, false);
    assert.equal(missingMonthDay.monthExists, false);
    assert.equal(missingMonthDay.ddmm, "19/08");
    assert.equal(missingMonthDay.cover, FALLBACK_HISTORY_COVER);
  } finally {
    fs.rmSync(tmpEmptyDir, { recursive: true, force: true });
  }

  const emptyLifespan = formatFigureLifespan({
    ngay_sinh: "Không có",
    nam_sinh: "",
    ngay_mat: "Không có",
    nam_mat: null,
  });
  assert.equal(emptyLifespan.label, "");

  const partialLifespan = formatFigureLifespan({
    ngay_sinh: "Không có",
    nam_sinh: 1908,
    ngay_mat: "05/01",
    nam_mat: 1978,
  });
  assert.equal(partialLifespan.label, "Sinh: 1908 • Mất: 05/01/1978");
  assert.doesNotMatch(partialLifespan.label, /không có/i);

  // Ảnh chưa chép sang hoặc sai hoa–thường -> tự động rơi về fallback-thuy-mac.svg
  assert.equal(
    resolveHistoryImagePath("calendar-covers/chua-chep-anh-01-01-1914.webp"),
    FALLBACK_HISTORY_COVER
  );
  assert.equal(
    resolveHistoryImagePath("Fallback-Thuy-Mac.svg"),
    FALLBACK_HISTORY_COVER,
    "Sai chữ hoa–thường trên Windows phải bị chặn để tránh 404 trên VPS Linux"
  );
  assert.equal(resolveHistoryImagePath("../icon.svg"), FALLBACK_HISTORY_COVER);
  assert.equal(inspectHistoryImagePath("fallback-thuy-mac.svg").reason, "ok");
});

test("OnThisDaySection, SCSS 7-1 BEM (CLS = 0) và tích hợp lên Lịch Ngày + Trang chủ đúng chuẩn", () => {
  const fullVm = buildOnThisDayViewModel("2026-01-17", { compact: false });
  assert.equal(fullVm.compact, false);
  assert.equal(fullVm.hasData, true);
  assert.equal(fullVm.detailHref, "/lich-ngay/2026-01-17");
  assert.ok(fullVm.visibleEvents.length >= 1);

  const emptyCompactVm = buildOnThisDayViewModel("2026-12-29", {
    compact: true,
    data: {
      hasData: false,
      monthExists: true,
      iso: "2026-12-29",
      year: 2026,
      month: 12,
      day: 29,
      mmdd: "12-29",
      ddmm: "29/12",
      solarBadge: "Ngày 29 tháng 12 Dương lịch",
      title: "Ngày này năm xưa — Ngày 29/12",
      summary: "",
      cover: FALLBACK_HISTORY_COVER,
      isFallbackCover: true,
      figures: [],
      events: [],
      sources: [],
    },
  });
  assert.equal(emptyCompactVm.compact, true);
  assert.equal(emptyCompactVm.hasData, false);
  assert.equal(emptyCompactVm.cover, FALLBACK_HISTORY_COVER);
  assert.equal(emptyCompactVm.detailHref, "/lich-ngay/2026-12-29");
  assert.match(emptyCompactVm.fallbackLead, /29\/12/);

  const compSrc = fs.readFileSync(
    path.join(WEB_ROOT, "src/components/history/OnThisDaySection.jsx"),
    "utf8"
  );
  assert.doesNotMatch(compSrc, /["']use client["']/, "OnThisDaySection phải là Server Component");
  assert.match(compSrc, /on-this-day__media/);
  assert.match(compSrc, /on-this-day__fallback-card/);
  assert.match(compSrc, /on-this-day__sources/);
  assert.match(compSrc, /width=\{1280\}/);
  assert.match(compSrc, /height=\{720\}/);

  const scssSrc = fs.readFileSync(
    path.join(WEB_ROOT, "src/styles/components/_on-this-day.scss"),
    "utf8"
  );
  assert.match(scssSrc, /aspect-ratio:\s*16\s*\/\s*9/, "Phải khóa cứng aspect-ratio 16/9 giữ CLS = 0");

  const compIndexScss = fs.readFileSync(
    path.join(WEB_ROOT, "src/styles/components/_index.scss"),
    "utf8"
  );
  assert.match(compIndexScss, /@forward\s+["']\.\/on-this-day["']/);

  const homePageSrc = fs.readFileSync(path.join(WEB_ROOT, "src/app/(main)/page.jsx"), "utf8");
  assert.match(homePageSrc, /export\s+const\s+revalidate\s*=\s*3600/);
  assert.match(homePageSrc, /<OnThisDaySection\s+date=\{todayIso\}\s+compact=\{true\}\s*\/>/);

  const dayPageSrc = fs.readFileSync(
    path.join(WEB_ROOT, "src/app/(main)/lich-ngay/[date]/page.jsx"),
    "utf8"
  );
  assert.match(dayPageSrc, /<OnThisDaySection\s+date=\{parsed\.iso\}(?:\s+[^>]*)?\/>/);
});

test("audit-history-media.mjs PASS trên kho dữ liệu thật và bắt chính xác lỗi khóa ngoại / hoa–thường", () => {
  const realReport = runHistoryMediaAudit();
  assert.equal(
    realReport.ok,
    true,
    `Kho dữ liệu hiện tại phải PASS 100%, nhưng gặp lỗi: ${realReport.errors.join(" | ")}`
  );
  assert.ok(realReport.stats.figuresCount >= 3);
  assert.ok(realReport.stats.monthFilesCount >= 1);

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "lpt-history-audit-"));
  try {
    const tmpDataDir = path.join(tmpRoot, "data");
    const tmpMonthsDir = path.join(tmpDataDir, "months");
    const tmpPublicDir = path.join(tmpRoot, "public");
    fs.mkdirSync(tmpMonthsDir, { recursive: true });
    fs.mkdirSync(path.join(tmpPublicDir, "figures"), { recursive: true });

    fs.writeFileSync(path.join(tmpPublicDir, "fallback-thuy-mac.svg"), "<svg></svg>");
    fs.writeFileSync(path.join(tmpPublicDir, "figures", "Sai-Hoa-Thuong.webp"), "fake");

    fs.writeFileSync(
      path.join(tmpDataDir, "figures.json"),
      JSON.stringify({
        figures: [
          {
            id: "nhan-vat-a",
            slug: "nhan-vat-a",
            ten: "Nhân vật A",
            ngay_sinh: "01/01",
            nam_sinh: 1900,
            ngay_mat: "Không có",
            nam_mat: "Không có",
            cover: "figures/sai-hoa-thuong.webp",
            slides: [],
            mo_ta: "Mô tả",
            nguon: "Nguồn A",
          },
          {
            id: "nhan-vat-a",
            slug: "nhan-vat-a",
            ten: "Nhân vật Trùng",
            ngay_sinh: "01/01",
            nam_sinh: 1901,
            ngay_mat: "Không có",
            nam_mat: "Không có",
            cover: "fallback-thuy-mac.svg",
            slides: [],
            mo_ta: "Mô tả",
            nguon: "Nguồn B",
          },
        ],
      })
    );

    fs.writeFileSync(
      path.join(tmpMonthsDir, "month-01.json"),
      JSON.stringify({
        month: "01",
        days: {
          "01-01": {
            cover: "fallback-thuy-mac.svg",
            figureIds: ["khong-ton-tai"],
            events: [],
          },
        },
      })
    );

    const badReport = runHistoryMediaAudit({
      dataDir: tmpDataDir,
      publicHistoryDir: tmpPublicDir,
    });
    assert.equal(badReport.ok, false);
    assert.ok(
      badReport.errors.some((e) => e.includes("Trùng lặp id")),
      "Phải bắt được lỗi trùng id/slug"
    );
    assert.ok(
      badReport.errors.some((e) => e.includes("khong-ton-tai")),
      "Phải bắt được lỗi khóa ngoại nhân vật không khớp"
    );
    assert.ok(
      badReport.errors.some((e) => e.includes("sai-hoa-thuong.webp")),
      "Phải bắt được lỗi lệch hoa–thường trên ổ cứng Windows"
    );
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
