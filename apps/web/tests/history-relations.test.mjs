import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import { getAllHistoricalFigures, getHistoricalDayData } from "../src/lib/historicalDay.js";
import { getHomeBlocHistoryPayload, loadWorldEventsCatalog } from "../src/lib/homeHistoryDay.js";
import {
  buildAnchoredDayHref,
  buildHistoryUtilityHref,
  clearHistoryRelationsCache,
  extractFigureMatchTerms,
  getHistoryRelationGraphStats,
  getRelatedEventsForFigure,
  getRelatedFiguresForEvent,
  getValidFigureSlugSet,
} from "../src/lib/historyRelations.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WEB_ROOT = path.resolve(__dirname, "..");

function readWebFile(relPath) {
  return fs.readFileSync(path.join(WEB_ROOT, relPath), "utf8");
}

function assertValidDayHref(href) {
  assert.match(
    href,
    /^\/lich-ngay\/(\d{4})-(\d{2})-(\d{2})$/,
    `Link Lịch Ngày không đúng định dạng YYYY-MM-DD: ${href}`
  );
  const [, yStr, mStr, dStr] = /^\/lich-ngay\/(\d{4})-(\d{2})-(\d{2})$/.exec(href);
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const probe = new Date(Date.UTC(y, m - 1, d));
  assert.equal(probe.getUTCFullYear(), y, `Năm không hợp lệ trong ${href}`);
  assert.equal(probe.getUTCMonth() + 1, m, `Tháng không hợp lệ trong ${href}`);
  assert.equal(probe.getUTCDate(), d, `Ngày không hợp lệ trong ${href}`);
}

describe("Gói 5C — Đồ thị Liên kết chéo 2 chiều Nhiều-Nhiều (Danh Nhân ⇄ Sự kiện Lịch sử)", () => {
  it("0 link 404: Mọi slug danh nhân sinh ra từ getRelatedFiguresForEvent đều tồn tại 100% trong kho /danh-nhan/[slug]", () => {
    clearHistoryRelationsCache();

    const catalogFigures = getAllHistoricalFigures({ bypassCache: true });
    const catalogSlugs = new Set(catalogFigures.map((fig) => fig.slug));
    const relationValidSlugs = getValidFigureSlugSet();

    assert.deepEqual(
      Array.from(relationValidSlugs).sort(),
      Array.from(catalogSlugs).sort(),
      "Tập slug hợp lệ của historyRelations.js phải khớp 100% với historicalDay.js"
    );

    // 1. Quét toàn bộ sự kiện từ month-01.json và các ngày đã biên tập
    for (const dateIso of ["2026-01-01", "2026-01-05", "2026-07-06", "2026-05-19"]) {
      const dayData = getHistoricalDayData(dateIso);
      for (const ev of dayData.events) {
        const figs = getRelatedFiguresForEvent(ev);
        assert.ok(figs.length <= 4, "Tối đa 4 danh nhân liên quan cho mỗi sự kiện");
        for (const fig of figs) {
          assert.ok(catalogSlugs.has(fig.slug), `Slug 404 từ sự kiện ${ev.id}: ${fig.slug}`);
          assert.equal(fig.href, `/danh-nhan/${fig.slug}`);
        }
      }

      const blocPayload = getHomeBlocHistoryPayload(dateIso);
      for (const item of [...blocPayload.vnEvents, ...blocPayload.intlEvents]) {
        assert.ok(Array.isArray(item.relatedFigures), "Mọi thẻ Bloc phải có mảng relatedFigures");
        for (const fig of item.relatedFigures) {
          assert.ok(catalogSlugs.has(fig.slug), `Slug 404 trong HomeBloc (${item.itemKey}): ${fig.slug}`);
          assert.equal(fig.href, `/danh-nhan/${fig.slug}`);
        }
      }
    }

    // 2. Quét toàn bộ 48 sự kiện thế giới trong world-events.json
    const worldEvents = loadWorldEventsCatalog();
    assert.ok(worldEvents.length > 0);
    for (const ev of worldEvents) {
      const figs = getRelatedFiguresForEvent(ev);
      for (const fig of figs) {
        assert.ok(catalogSlugs.has(fig.slug), `Slug 404 từ world-event ${ev.id}: ${fig.slug}`);
        assert.equal(fig.href, `/danh-nhan/${fig.slug}`);
      }
    }

    // 3. Sự kiện tham chiếu ID/slug không tồn tại trong kho -> phải bị lọc bỏ (0 link 404)
    const ghostMatched = getRelatedFiguresForEvent({
      id: "su-kien-gia-lap",
      title: "Sự kiện tham chiếu nhân vật chưa có hồ sơ",
      figureIds: ["khong-ton-tai-404", "../etc/passwd", "nhan-vat", "nguyen-chi-thanh"],
    });
    assert.deepEqual(
      ghostMatched.map((f) => f.slug),
      ["nguyen-chi-thanh"],
      "Chỉ giữ lại danh nhân thực sự tồn tại trong kho /danh-nhan/[slug]"
    );
  });

  it("Đối xứng 2 chiều Nhiều-Nhiều giữa getRelatedFiguresForEvent và getRelatedEventsForFigure", () => {
    // 1. Kiểm tra trên dữ liệu thực tế hiện tại
    const allFigures = getAllHistoricalFigures();
    for (const fig of allFigures) {
      const events = getRelatedEventsForFigure(fig.slug, { referenceYear: 2026 });
      assert.ok(events.length >= 1, `Danh nhân ${fig.slug} phải có ít nhất 1 dấu mốc/sự kiện liên quan`);
      for (const ev of events) {
        assertValidDayHref(ev.dayHref);
        assert.match(ev.utilityHref, /^\/tien-ich\?tab=history&month=\d{1,2}&day=\d{1,2}$/);
        const reverseFigures = getRelatedFiguresForEvent(ev);
        assert.ok(
          reverseFigures.some((item) => item.slug === fig.slug),
          `Chiều ngược getRelatedFiguresForEvent(${ev.eventKey}) phải chứa ${fig.slug}`
        );
      }
    }

    // Kiểm tra Đại tướng Nguyễn Chí Thanh có đủ mốc Ngày sinh (01/01) và Ngày mất (06/07)
    const nctEvents = getRelatedEventsForFigure("nguyen-chi-thanh", { referenceYear: 2026 });
    assert.ok(
      nctEvents.some(
        (ev) =>
          ev.milestoneLabel === "Ngày sinh" &&
          ev.month === 1 &&
          ev.day === 1 &&
          ev.year === 1914 &&
          ev.dayHref === "/lich-ngay/2026-01-01" &&
          ev.utilityHref === "/tien-ich?tab=history&month=1&day=1"
      ),
      "Phải có mốc Ngày sinh 01/01/1914 nối tới /lich-ngay/2026-01-01 và /tien-ich?tab=history&month=1&day=1"
    );
    assert.ok(
      nctEvents.some(
        (ev) =>
          ev.milestoneLabel === "Ngày mất" &&
          ev.month === 7 &&
          ev.day === 6 &&
          ev.year === 1967 &&
          ev.dayHref === "/lich-ngay/2026-07-06" &&
          ev.utilityHref === "/tien-ich?tab=history&month=7&day=6"
      ),
      "Phải có mốc Ngày mất 06/07/1967 nối tới /lich-ngay/2026-07-06 và /tien-ich?tab=history&month=7&day=6"
    );

    // 2. Kiểm tra đồ thị Nhiều-Nhiều (1 sự kiện gắn 2+ danh nhân, 1 danh nhân gắn nhiều sự kiện)
    const fixtureOptions = {
      referenceYear: 2026,
      figures: [
        {
          id: "tran-hung-dao",
          slug: "tran-hung-dao",
          ten: "Hưng Đạo Đại Vương Trần Quốc Tuấn",
          ngay_sinh: "Không có",
          nam_sinh: 1228,
          ngay_mat: "20/08",
          nam_mat: 1300,
          cover: "fallback-thuy-mac.svg",
          mo_ta: "Danh tướng kiệt xuất thời Trần.",
        },
        {
          id: "pham-ngu-lao",
          slug: "pham-ngu-lao",
          ten: "Tướng quân Phạm Ngũ Lão",
          ngay_sinh: "Không có",
          nam_sinh: 1255,
          ngay_mat: "01/11",
          nam_mat: 1320,
          cover: "fallback-thuy-mac.svg",
          mo_ta: "Danh tướng thời Trần, môn khách xuất sắc của Trần Quốc Tuấn.",
        },
      ],
      monthsData: {
        "04": {
          month: "04",
          days: {
            "04-09": {
              title: "Chiến thắng Bạch Đằng lịch sử năm 1288",
              figureIds: ["tran-hung-dao", "pham-ngu-lao"],
              events: [
                {
                  id: "chien-thang-bach-dang-1288",
                  year: 1288,
                  title: "Chiến thắng Bạch Đằng dưới sự chỉ huy của Trần Quốc Tuấn và Phạm Ngũ Lão",
                  summary:
                    "Quân dân nhà Trần đại phá thủy quân Nguyên Mông trên sông Bạch Đằng.",
                  category: "Lịch sử Việt Nam",
                },
              ],
            },
          },
        },
      },
      worldEvents: [],
    };

    const bachDangEv = fixtureOptions.monthsData["04"].days["04-09"].events[0];
    const matchedFigs = getRelatedFiguresForEvent(bachDangEv, fixtureOptions);
    assert.deepEqual(
      matchedFigs.map((f) => f.slug).sort(),
      ["pham-ngu-lao", "tran-hung-dao"],
      "1 sự kiện nhắc tới 2 danh nhân phải liên kết đủ cả 2 danh nhân"
    );

    for (const fig of matchedFigs) {
      const figEvents = getRelatedEventsForFigure(fig.slug, fixtureOptions);
      assert.ok(
        figEvents.some((ev) => ev.id === "chien-thang-bach-dang-1288"),
        `Đối xứng 2 chiều: Trang danh nhân ${fig.slug} phải nhìn thấy sự kiện chien-thang-bach-dang-1288`
      );
      for (const ev of figEvents) {
        const backFigs = getRelatedFiguresForEvent(ev, fixtureOptions);
        assert.ok(
          backFigs.some((bf) => bf.slug === fig.slug),
          `Chiều ngược từ ${ev.eventKey} phải chứa lại ${fig.slug}`
        );
      }
    }

    const stats = getHistoryRelationGraphStats(fixtureOptions);
    assert.equal(stats.figureCount, 2);
    assert.equal(stats.figureToEventLinks, stats.eventToFigureLinks);
  });

  it("Chống khớp nhầm chuỗi con, tên 1 từ, sai dấu tiếng Việt và sai chữ hoa–thường", () => {
    const terms = extractFigureMatchTerms({ ten: "Đại tướng Nguyễn Chí Thanh" });
    assert.ok(terms.length >= 2);
    assert.ok(
      terms.every((t) => t.wordCount >= 2),
      "Tuyệt đối không sinh từ khóa 1 từ gây khớp nhầm"
    );

    const falsePositiveEvents = [
      { id: "fp-1", title: "Kỷ niệm ngày thành lập đoàn Thanh niên", summary: "Phong trào thanh niên." },
      { id: "fp-2", title: "Hội nghị bùi kỹ thuật nông nghiệp", summary: "Sai dấu tiếng Việt: Bùi Kỹ." },
      { id: "fp-3", title: "Công trình Bùi Kỷm tại miền Bắc", summary: "Chuỗi con dính liền chữ cái." },
      { id: "fp-4", title: "Tình trạng thiếu sơn phủ tường cũ", summary: "Cụm từ thường viết thường." },
      { id: "fp-5", title: "Dãy núi Thiệu Sơn và sông Mã", summary: "Sai dấu tiếng Việt." },
      { id: "fp-6", title: "Khu phố Nguyễn Chí Thanhh mở rộng", summary: "Vi phạm ranh giới từ Unicode." },
    ];

    for (const ev of falsePositiveEvents) {
      const matched = getRelatedFiguresForEvent(ev);
      assert.equal(
        matched.length,
        0,
        `Không được khớp nhầm sự kiện "${ev.title}", nhưng lại khớp: ${matched.map((m) => m.slug).join(", ")}`
      );
    }

    // Các trường hợp chuẩn xác phải khớp đúng trên kho dữ liệu 246 nhân vật thật (cả tên đầy đủ, alias trong ngoặc và khóa ngoại tường minh)
    const validMatches = [
      {
        ev: { id: "ok-1", title: "Hội thảo khoa học về Đại tướng Nguyễn Chí Thanh, nhân dịp kỷ niệm" },
        expected: "nguyen-chi-thanh",
      },
      {
        ev: { id: "ok-2", title: "Tọa đàm văn học về kiệt tác Truyện Kiều của “Nguyễn Du”" },
        expected: "nguyen-du",
      },
      {
        ev: { id: "ok-3", title: "Kỷ niệm cuộc đời và sự nghiệp của Nguyễn Vịnh (1914–1967)" },
        expected: "nguyen-chi-thanh",
      },
      {
        ev: { id: "ok-4", title: "ĐẠI TƯỚNG VÕ NGUYÊN GIÁP VÀ CHIẾN THẮNG ĐIỆN BIÊN PHỦ" },
        expected: "vo-nguyen-giap",
      },
      {
        ev: {
          id: "ok-5",
          title: "Sự kiện gắn khóa ngoại figure_ids tường minh",
          figure_ids: ["nguyen-thi-dinh"],
        },
        expected: "nguyen-thi-dinh",
      },
    ];

    for (const { ev, expected } of validMatches) {
      const matched = getRelatedFiguresForEvent(ev);
      assert.ok(
        matched.some((m) => m.slug === expected),
        `Phải khớp đúng danh nhân ${expected} cho sự kiện "${ev.title}"`
      );
    }

    // Kiểm chứng đồ thị nạp trọn bộ 12 tháng: sự kiện từ các tháng khác nhau đều nối 2 chiều về trang danh nhân
    const ntdEvents = getRelatedEventsForFigure("nguyen-thi-dinh", { referenceYear: 2026 });
    assert.ok(
      ntdEvents.some((ev) => ev.id === "phong-trao-dong-khoi-ben-tre-1960"),
      "Nguyễn Thị Định phải liên kết với sự kiện Đồng Khởi Bến Tre từ month-01.json qua figure_ids"
    );
    const vngEvents = getRelatedEventsForFigure("vo-nguyen-giap", { referenceYear: 2026 });
    assert.ok(
      vngEvents.some((ev) => ev.source === "month_event" && ev.month !== 1),
      "Võ Nguyên Giáp phải có sự kiện liên kết từ các tệp tháng 02..12 ngoài tháng 01"
    );
  });

  it("buildAnchoredDayHref và buildHistoryUtilityHref sinh đường dẫn hợp lệ kể cả năm thường với 29/02", () => {
    assertValidDayHref(buildAnchoredDayHref(1, 5, { referenceYear: 2026 }));
    assert.equal(buildAnchoredDayHref(1, 5, { referenceYear: 2026 }), "/lich-ngay/2026-01-05");
    // 29/02 ở năm không nhuận 2026 -> clamp an toàn về 2026-02-28 (không tạo ngày 404)
    assertValidDayHref(buildAnchoredDayHref(2, 29, { referenceYear: 2026 }));
    assert.equal(buildAnchoredDayHref(2, 29, { referenceYear: 2026 }), "/lich-ngay/2026-02-28");
    // 29/02 ở năm nhuận 2028 -> giữ nguyên 2028-02-29
    assert.equal(buildAnchoredDayHref(2, 29, { referenceYear: 2028 }), "/lich-ngay/2028-02-29");
    assert.equal(buildAnchoredDayHref(13, 40, { referenceYear: 2026 }), "");

    assert.equal(
      buildHistoryUtilityHref({ month: 1, day: 5 }),
      "/tien-ich?tab=history&month=1&day=5"
    );
    assert.equal(buildHistoryUtilityHref({ month: 7 }), "/tien-ich?tab=history&month=7");
  });

  it("Giữ nguyên Server Component SSG cho /danh-nhan/[slug] & OnThisDaySection, tích hợp đầy đủ 2 chiều & ArticleTtsBar", () => {
    const detailPageSrc = readWebFile("src/app/(main)/danh-nhan/[slug]/page.jsx");
    assert.doesNotMatch(
      detailPageSrc,
      /^\s*["']use client["']/m,
      "/danh-nhan/[slug]/page.jsx PHẢI giữ nguyên Server Component"
    );
    assert.match(detailPageSrc, /export\s+const\s+dynamic\s*=\s*["']force-static["']/);
    assert.match(detailPageSrc, /export\s+const\s+dynamicParams\s*=\s*false/);
    assert.match(detailPageSrc, /<ArticleTtsBar\b/);
    assert.match(detailPageSrc, /buildDanhNhanDetailJsonLd/);
    assert.match(detailPageSrc, /getRelatedEventsForFigure/);
    assert.match(detailPageSrc, /readSsrAnchoredVietnamParts/);
    assert.match(detailPageSrc, /Dấu mốc &amp; Sự kiện Lịch sử liên quan/);

    const onThisDaySrc = readWebFile("src/components/history/OnThisDaySection.jsx");
    assert.doesNotMatch(
      onThisDaySrc,
      /^\s*["']use client["']/m,
      "OnThisDaySection.jsx PHẢI giữ nguyên Server Component"
    );
    assert.match(onThisDaySrc, /getRelatedFiguresForEvent/);
    assert.match(onThisDaySrc, /on-this-day__figure-chip/);

    const blocCardSrc = readWebFile("src/features/home/components/HomeBlocCard.jsx");
    assert.match(blocCardSrc, /bloc-card__figure-chips/);
    assert.match(blocCardSrc, /bloc-card__figure-chip/);

    const historyPanelSrc = readWebFile("src/features/utilities/components/HistoryPanel.jsx");
    assert.match(historyPanelSrc, /util-history-card__figure-chip/);
    assert.match(historyPanelSrc, /initialMonth/);
    assert.match(historyPanelSrc, /initialDay/);

    const utilCoreSrc = readWebFile("src/features/utilities/utils/utilCore.js");
    assert.match(utilCoreSrc, /tabParam\s*===\s*["']history["']\s*\|\|\s*toolParam\s*===\s*["']history["']/);
  });
});
