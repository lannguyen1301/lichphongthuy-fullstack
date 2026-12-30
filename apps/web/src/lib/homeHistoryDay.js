import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  FALLBACK_HISTORY_COVER,
  cleanHistoryText,
  getAllHistoricalFigures,
  getHistoricalDayData,
  getHistoryVietnamTodayIso,
  inspectHistoryImagePath,
  parseHistoricalDateInput,
} from "./historicalDay.js";
import { getRelatedFiguresForEvent } from "./historyRelations.js";

const requireCjs = createRequire(import.meta.url);

export const DEFAULT_HISTORY_QUOTE =
  '"Dân ta phải biết sử ta, cho tường gốc tích nước nhà Việt Nam."';
export const DEFAULT_HISTORY_QUOTE_AUTHOR = "- Chủ tịch Hồ Chí Minh -";

let worldEventsCache = null;

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

function wrapVietnameseQuote(rawText, fallbackText = "") {
  const cleaned = cleanHistoryText(rawText) || cleanHistoryText(fallbackText);
  if (!cleaned) return DEFAULT_HISTORY_QUOTE;
  if (
    cleaned.startsWith('"') ||
    cleaned.startsWith("“") ||
    cleaned.startsWith("'") ||
    cleaned.startsWith("‘")
  ) {
    return cleaned;
  }
  return `“${cleaned}”`;
}

function formatQuoteAuthor(rawAuthor, fallbackAuthor = "Lịch sử Việt Nam") {
  const cleaned = cleanHistoryText(rawAuthor) || fallbackAuthor;
  if (cleaned.startsWith("-") && cleaned.endsWith("-")) {
    return cleaned;
  }
  return `- ${cleaned} -`;
}

function matchesDayMonthText(rawDayMonth, monthNum, dayNum) {
  const dm = cleanHistoryText(rawDayMonth);
  if (!dm) return false;

  const ddSlashMm = `${pad2(dayNum)}/${pad2(monthNum)}`;
  const mmDashDd = `${pad2(monthNum)}-${pad2(dayNum)}`;
  const ddDashMm = `${pad2(dayNum)}-${pad2(monthNum)}`;

  if (dm.startsWith(ddSlashMm) || dm === mmDashDd || dm.startsWith(ddDashMm)) {
    return true;
  }

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dm);
  if (isoMatch) {
    return Number(isoMatch[2]) === monthNum && Number(isoMatch[3]) === dayNum;
  }

  return false;
}

function resolveWorldEventsFilePath() {
  try {
    return requireCjs.resolve("@lichphongthuy/shared-engines/data/world-events.json");
  } catch {
    // Fallback sang đường dẫn monorepo khi chạy trực tiếp từ môi trường chưa link workspace
  }

  const cwd = process.cwd();
  const candidates = [
    path.resolve(cwd, "packages/shared-engines/data/world-events.json"),
    path.resolve(cwd, "../../packages/shared-engines/data/world-events.json"),
  ];

  try {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    candidates.push(
      path.resolve(moduleDir, "../../../../packages/shared-engines/data/world-events.json")
    );
  } catch {
    // Bỏ qua khi bundler ảo hóa import.meta.url
  }

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return filePath;
    }
  }
  return "";
}

export function clearHomeWorldEventsCache() {
  worldEventsCache = null;
}

export function loadWorldEventsCatalog(options = {}) {
  if (!options.bypassCache && Array.isArray(worldEventsCache)) {
    return worldEventsCache;
  }

  const targetPath = options.worldEventsPath || resolveWorldEventsFilePath();
  let list = [];
  if (targetPath) {
    try {
      if (fs.existsSync(targetPath)) {
        const parsed = JSON.parse(fs.readFileSync(targetPath, "utf8"));
        const rawList = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.events)
            ? parsed.events
            : Array.isArray(parsed?.data)
              ? parsed.data
              : [];
        list = rawList.filter((item) => item && typeof item === "object");
      }
    } catch {
      list = [];
    }
  }

  if (!options.bypassCache && !options.worldEventsPath) {
    worldEventsCache = list;
  }
  return list;
}

/**
 * Chuẩn hóa đường dẫn ảnh bìa cho cả bản ghi có đuôi mở rộng lẫn bản ghi Schema v2 chưa gắn đuôi
 * (như `calendar-covers/thang-01/khai-sinh-internet-tcp-ip-01-01-1983`).
 * Luôn kiểm chứng qua `inspectHistoryImagePath` để rơi an toàn về `/images/history/fallback-thuy-mac.svg` (0 lỗi 404).
 */
export function resolveSafeHistoryCover(rawCover, options = {}) {
  const cleaned = cleanHistoryText(rawCover)
    .replace(/^\.?\/?assets\/images\//i, "")
    .replace(/^\/+/, "");

  if (!cleaned) {
    return { src: FALLBACK_HISTORY_COVER, isFallback: true };
  }

  if (/\.(webp|svg|png|jpe?g)$/i.test(cleaned)) {
    const info = inspectHistoryImagePath(cleaned, options);
    return { src: info.src, isFallback: info.isFallback };
  }

  for (const ext of [".webp", ".jpg", ".png"]) {
    const candidate = `${cleaned}${ext}`;
    const info = inspectHistoryImagePath(candidate, options);
    if (!info.isFallback) {
      return { src: info.src, isFallback: false };
    }
  }

  return { src: FALLBACK_HISTORY_COVER, isFallback: true };
}

function buildFigureOccasionCaption(fig, monthNum, dayNum) {
  const isBirth = matchesDayMonthText(fig.ngaySinh, monthNum, dayNum);
  const isDeath = matchesDayMonthText(fig.ngayMat, monthNum, dayNum);

  if (isBirth && isDeath) {
    return `Kỷ niệm ngày sinh & tưởng niệm ngày mất ${fig.ten}`;
  }
  if (isBirth) {
    if (fig.occasions?.birthText) return fig.occasions.birthText;
    return fig.birthText
      ? `Kỷ niệm ngày sinh của ${fig.ten} (${fig.birthText}).`
      : `Kỷ niệm ngày sinh của ${fig.ten}.`;
  }
  if (isDeath) {
    if (fig.occasions?.deathText) return fig.occasions.deathText;
    return fig.deathText
      ? `Tưởng nhớ ngày mất của ${fig.ten} (${fig.deathText}).`
      : `Tưởng nhớ ngày mất của ${fig.ten}.`;
  }
  if (fig.milestoneTag && fig.milestoneTag !== "Nhân vật lịch sử") {
    return `${fig.milestoneTag} — ${fig.ten}`;
  }
  return `Tôn vinh cuộc đời và sự nghiệp của ${fig.ten}.`;
}

/**
 * Xây dựng dữ liệu Tờ Lịch Bloc 16:9 cho một ngày Dương lịch `YYYY-MM-DD`:
 * - `vnEvents`: Sự kiện & Danh nhân Việt Nam từ `historicalDay.js` (`src/data/history/`).
 * - `intlEvents`: Sự kiện Quốc tế cùng ngày từ `packages/shared-engines/data/world-events.json`.
 * - `fallbackItem`: Bản ghi thủy mặc dự phòng khi ngày đó chưa có sự kiện riêng.
 */
export function getHomeBlocHistoryPayload(dateInput, options = {}) {
  const parsed =
    parseHistoricalDateInput(dateInput) ||
    parseHistoricalDateInput(getHistoryVietnamTodayIso());

  const safeYear = Number.isInteger(parsed?.year)
    ? parsed.year
    : Number(getHistoryVietnamTodayIso().slice(0, 4));
  const safeMonth = parsed?.month || 1;
  const safeDay = parsed?.day || 1;
  const monthStr = pad2(safeMonth);
  const dayStr = pad2(safeDay);
  const iso = `${String(safeYear).padStart(4, "0")}-${monthStr}-${dayStr}`;
  const ddmm = `${dayStr}/${monthStr}`;
  const mmdd = `${monthStr}-${dayStr}`;
  const dayDetailHref = `/lich-ngay/${iso}`;

  const dayData = getHistoricalDayData(iso, options);
  const allFigures = getAllHistoricalFigures(options);

  const vnEvents = [];
  const seenFigureSlugs = new Set();

  const pushFigureItem = (fig) => {
    if (!fig || seenFigureSlugs.has(fig.slug)) return;
    seenFigureSlugs.add(fig.slug);

    const coverSrc = !fig.isFallbackCover
      ? fig.cover
      : !dayData.isFallbackCover
        ? dayData.cover
        : FALLBACK_HISTORY_COVER;
    const isFallbackCover = Boolean(fig.isFallbackCover && dayData.isFallbackCover);
    const caption = buildFigureOccasionCaption(fig, safeMonth, safeDay);
    const detailHref = fig.hasProfile && fig.profileHref ? fig.profileHref : dayDetailHref;

    const relatedFigures = getRelatedFiguresForEvent(
      {
        id: fig.id,
        slug: fig.slug,
        kind: "figure",
        title: fig.ten,
        summary: fig.moTa,
        profileHref: fig.profileHref,
      },
      { maxFigures: 4 }
    );

    vnEvents.push({
      itemKey: `vn-figure-${fig.slug}-${mmdd}`,
      kind: "figure",
      isInternational: false,
      title: fig.ten,
      caption,
      cover: coverSrc,
      isFallbackCover,
      detailHref,
      quote: wrapVietnameseQuote(fig.quote || fig.moTa || dayData.summary, caption),
      quoteAuthor: formatQuoteAuthor(fig.quoteAuthor || fig.ten, "Danh nhân Việt Nam"),
      relatedFigures,
    });
  };

  for (const fig of dayData.figures) {
    pushFigureItem(fig);
  }

  for (const fig of allFigures) {
    if (seenFigureSlugs.has(fig.slug)) continue;
    const isBirth = matchesDayMonthText(fig.ngaySinh, safeMonth, safeDay);
    const isDeath = matchesDayMonthText(fig.ngayMat, safeMonth, safeDay);
    const isPinned =
      Number(fig.pinnedDate?.month) === safeMonth && Number(fig.pinnedDate?.day) === safeDay;
    if (isBirth || isDeath || isPinned) {
      pushFigureItem(fig);
    }
  }

  for (const ev of dayData.events) {
    const coverSrc = !ev.isFallbackCover
      ? ev.cover
      : !dayData.isFallbackCover
        ? dayData.cover
        : FALLBACK_HISTORY_COVER;
    const isFallbackCover = Boolean(ev.isFallbackCover && dayData.isFallbackCover);
    const caption = ev.caption || (ev.year ? `${ev.title} (${ev.year})` : ev.title);

    const relatedFigures = getRelatedFiguresForEvent(
      {
        ...ev,
        eventKey: `month-event:${ev.id}`,
      },
      { maxFigures: 4 }
    );

    vnEvents.push({
      itemKey: `vn-event-${ev.id}-${mmdd}`,
      kind: "event",
      isInternational: false,
      title: ev.title,
      caption,
      cover: coverSrc,
      isFallbackCover,
      detailHref: dayDetailHref,
      quote: wrapVietnameseQuote(ev.quote || ev.summary || dayData.summary, caption),
      quoteAuthor: formatQuoteAuthor(ev.category || "Lịch sử Việt Nam"),
      relatedFigures,
    });
  }

  if (vnEvents.length === 0 && dayData.hasData && dayData.summary) {
    const relatedFigures = getRelatedFiguresForEvent(
      {
        title: dayData.title,
        summary: dayData.summary,
        figures: dayData.figures,
      },
      { maxFigures: 4 }
    );

    vnEvents.push({
      itemKey: `vn-day-${mmdd}`,
      kind: "day_summary",
      isInternational: false,
      title: dayData.title,
      caption: dayData.title,
      cover: dayData.cover || FALLBACK_HISTORY_COVER,
      isFallbackCover: Boolean(dayData.isFallbackCover),
      detailHref: dayDetailHref,
      quote: wrapVietnameseQuote(dayData.summary, dayData.title),
      quoteAuthor: formatQuoteAuthor("Tư liệu Lịch sử Việt Nam"),
      relatedFigures,
    });
  }

  const worldCatalog = loadWorldEventsCatalog(options);
  const intlEvents = [];

  for (let idx = 0; idx < worldCatalog.length; idx += 1) {
    const entry = worldCatalog[idx];
    const dt = entry?.date;
    const evDay = Number(dt?.day ?? entry?.day) || 0;
    const evMonth = Number(dt?.month ?? entry?.month) || 0;
    if (evDay !== safeDay || evMonth !== safeMonth) {
      continue;
    }

    const title =
      cleanHistoryText(entry.title ?? entry.name ?? entry.ten) ||
      `Sự kiện quốc tế ngày ${ddmm}`;
    const caption =
      cleanHistoryText(entry.caption ?? entry.hien_thi_nhan_dip) ||
      (dt?.year ? `${title} (${dt.year})` : title);
    const coverInfo = resolveSafeHistoryCover(
      entry.media?.cover ?? entry.cover ?? entry.image_slug,
      options
    );
    const rawQuote = cleanHistoryText(entry.quote ?? entry.danh_ngon ?? entry.summary);
    const rawAuthor = cleanHistoryText(
      entry.quote_author ?? entry.tac_gia ?? "Tư liệu Quốc tế"
    );

    const relatedFigures = getRelatedFiguresForEvent(
      {
        ...entry,
        eventKey: entry.id ? `world-event:${cleanHistoryText(entry.id)}` : undefined,
        title,
        caption,
      },
      { maxFigures: 4 }
    );

    intlEvents.push({
      itemKey: `intl-${cleanHistoryText(entry.id) || idx}-${mmdd}`,
      kind: "world_event",
      isInternational: true,
      title,
      caption,
      cover: coverInfo.src,
      isFallbackCover: coverInfo.isFallback,
      detailHref: dayDetailHref,
      quote: wrapVietnameseQuote(rawQuote, caption),
      quoteAuthor: formatQuoteAuthor(rawAuthor, "Tư liệu Quốc tế"),
      relatedFigures,
    });
  }

  const fallbackItem = {
    itemKey: `fallback-${mmdd}`,
    kind: "fallback",
    isInternational: false,
    title: `Sự kiện & Nhân vật lịch sử ngày ${ddmm}`,
    caption: `Sự kiện & Nhân vật lịch sử ngày ${ddmm}`,
    cover: FALLBACK_HISTORY_COVER,
    isFallbackCover: true,
    detailHref: dayDetailHref,
    quote: DEFAULT_HISTORY_QUOTE,
    quoteAuthor: DEFAULT_HISTORY_QUOTE_AUTHOR,
    relatedFigures: [],
  };

  return {
    iso,
    year: safeYear,
    month: safeMonth,
    day: safeDay,
    ddmm,
    mmdd,
    vnEvents,
    intlEvents,
    fallbackItem,
  };
}
