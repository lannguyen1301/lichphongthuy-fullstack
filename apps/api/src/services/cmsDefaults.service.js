const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { loadEngineData } = require("@lichphongthuy/shared-engines");
const prismaConfig = require("#config/prisma.js");

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..", "..");
const WEB_FIGURES_JSON_PATH = path.join(REPO_ROOT, "apps", "web", "src", "data", "history", "figures.json");
const SHARED_FIGURES_JSON_PATH = path.join(
  REPO_ROOT,
  "packages",
  "shared-engines",
  "data",
  "figures.json"
);
const WEB_HOLIDAYS_CATALOG_PATH = path.join(
  REPO_ROOT,
  "apps",
  "web",
  "src",
  "features",
  "home",
  "data",
  "holidaysCatalog.js"
);

const EMPTY_VALUE_TOKENS = new Set([
  "",
  "không có",
  "khong co",
  "chưa rõ",
  "chua ro",
  "chưa cập nhật",
  "chua cap nhat",
  "không rõ",
  "khong ro",
  "n/a",
  "na",
  "none",
  "null",
  "undefined",
  "-",
  "—",
  "?",
]);

function cleanNullableText(raw, maxLen = 0) {
  if (raw === null || raw === undefined) return null;
  const text = String(raw).trim();
  if (!text || EMPTY_VALUE_TOKENS.has(text.toLowerCase())) return null;
  return maxLen > 0 ? text.slice(0, maxLen) : text;
}

function toSafeSlug(raw) {
  return String(raw || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 160);
}

function parseNullableInt(raw, min = -5000, max = 3000) {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number.parseInt(String(raw).trim(), 10);
  if (!Number.isInteger(num) || num < min || num > max) return null;
  return num;
}

function extractMonthFromDateStr(rawDate) {
  const cleaned = cleanNullableText(rawDate);
  if (!cleaned) return null;
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(cleaned);
  if (isoMatch) {
    const m = Number(isoMatch[2]);
    return m >= 1 && m <= 12 ? m : null;
  }
  const dmMatch = /^(\d{1,2})[/-](\d{1,2})(?:[/-]\d{4})?$/.exec(cleaned);
  if (dmMatch) {
    const m = Number(dmMatch[2]);
    return m >= 1 && m <= 12 ? m : null;
  }
  return null;
}

/**
 * Đọc danh sách Văn khấn gốc từ `packages/shared-engines/data/vankhan-data.json`.
 */
function loadDefaultPrayers() {
  const raw = loadEngineData("vankhan-data.json");
  const items = Array.isArray(raw?.items) ? raw.items : [];
  const seen = new Set();
  const out = [];

  items.forEach((item, idx) => {
    const slug = toSafeSlug(item?.slug || item?.title);
    const title = cleanNullableText(item?.title, 250);
    if (!slug || !title || seen.has(slug)) return;
    seen.add(slug);

    const prayerLines = Array.isArray(item?.prayer)
      ? item.prayer.map((line) => String(line || "").trim()).filter(Boolean)
      : [];
    const content = prayerLines.join("\n\n") || title;
    const offerings = Array.isArray(item?.offerings)
      ? item.offerings.map((o) => String(o || "").trim()).filter(Boolean)
      : [];

    out.push({
      slug,
      title,
      category: cleanNullableText(item?.category, 80) || "khac",
      occasion: cleanNullableText(item?.occasion, 250),
      summary: cleanNullableText(item?.shortDesc),
      content,
      offerings,
      status: "PUBLISHED",
      // Đánh bậc 10, 20, 30... để bài Admin tạo mới với sortOrder = 0 nổi lên đầu một cách tự nhiên
      sortOrder: (idx + 1) * 10,
    });
  });

  return out;
}

/**
 * Đọc danh sách Danh nhân gốc từ `apps/web/src/data/history/figures.json`
 * (fallback về `packages/shared-engines/data/figures.json` nếu tách repo deploy).
 */
function loadDefaultFigures() {
  let rawItems = [];

  if (fs.existsSync(WEB_FIGURES_JSON_PATH)) {
    const parsed = JSON.parse(fs.readFileSync(WEB_FIGURES_JSON_PATH, "utf8"));
    rawItems = Array.isArray(parsed?.figures)
      ? parsed.figures
      : Array.isArray(parsed)
        ? parsed
        : [];
  } else if (fs.existsSync(SHARED_FIGURES_JSON_PATH)) {
    const parsed = JSON.parse(fs.readFileSync(SHARED_FIGURES_JSON_PATH, "utf8"));
    rawItems = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.figures) ? parsed.figures : [];
  }

  const seen = new Set();
  const out = [];

  for (const item of rawItems) {
    if (!item || typeof item !== "object") continue;
    const slug = toSafeSlug(item.slug || item.id || item.ten || item.name);
    const name = cleanNullableText(item.ten || item.name, 200);
    if (!slug || !name || seen.has(slug)) continue;
    seen.add(slug);

    const birthDate = cleanNullableText(item.ngay_sinh || item.birth?.display, 40);
    const birthYear = parseNullableInt(item.nam_sinh ?? item.birth?.year);
    const deathDate = cleanNullableText(item.ngay_mat || item.death?.display, 40);
    const deathYear = parseNullableInt(item.nam_mat ?? item.death?.year);

    const birthMonth =
      parseNullableInt(item.birth?.month, 1, 12) ??
      extractMonthFromDateStr(birthDate) ??
      parseNullableInt(item.pinned_date?.month, 1, 12);

    const tags = Array.isArray(item.tags)
      ? item.tags.map((t) => String(t || "").trim()).filter(Boolean)
      : [];

    const summary = cleanNullableText(item.summary || item.mo_ta);
    const rawBioText = cleanNullableText(item.mo_ta || item.summary);
    const biography = Array.isArray(item.biography)
      ? item.biography.map((p) => String(p || "").trim()).filter(Boolean)
      : rawBioText
        ? rawBioText
            .split(/\n+/)
            .map((p) => p.trim())
            .filter(Boolean)
        : [];

    const otherNames = [];
    if (Array.isArray(item.other_names)) {
      for (const alias of item.other_names) {
        const cleaned = cleanNullableText(alias, 120);
        if (cleaned && !otherNames.includes(cleaned)) otherNames.push(cleaned);
      }
    }

    let sourceNote = cleanNullableText(item.nguon, 500);
    if (!sourceNote && Array.isArray(item.sources)) {
      const joined = item.sources
        .map((s) => (typeof s === "string" ? s : s?.name))
        .map((s) => String(s || "").trim())
        .filter(Boolean)
        .join(" • ");
      sourceNote = cleanNullableText(joined, 500);
    }

    const coverImage = cleanNullableText(item.cover || item.media?.cover, 500);
    const field = cleanNullableText(item.danh_hieu || tags.join(", "), 200);
    const categoryId = cleanNullableText(tags[0] || item.scope || "vn", 80);

    out.push({
      slug,
      name,
      otherNames,
      birthDate,
      birthYear,
      deathDate,
      deathYear,
      birthMonth,
      hometown: cleanNullableText(item.hometown || item.que_quan, 200),
      field,
      categoryId,
      summary,
      biography,
      quote: cleanNullableText(item.quote),
      coverImage,
      sourceNote,
      status: "PUBLISHED",
    });
  }

  return out;
}

function mapHolidayCategory(item) {
  if (item?.tradition === "buddhism") return "RELIGIOUS";
  if (item?.calendar_type === "solar_term") return "SEASONAL";
  if (item?.is_day_off || item?.category === "public_holiday" || item?.category === "commemorative") {
    return "NATIONAL";
  }
  return "TRADITIONAL";
}

/**
 * Đọc danh sách Ngày lễ / Sự kiện gốc từ `apps/web/src/features/home/data/holidaysCatalog.js`.
 * Bỏ qua các mục có quy tắc ngày động `nth_weekday` không có ngày cố định (`day: null`)
 * để giữ nguyên công thức tính động chính xác cho Ngày của Mẹ / Ngày của Cha.
 */
async function loadDefaultHolidays() {
  if (!fs.existsSync(WEB_HOLIDAYS_CATALOG_PATH)) {
    return [];
  }

  const mod = await import(pathToFileURL(WEB_HOLIDAYS_CATALOG_PATH).href);
  const catalog = Array.isArray(mod?.ALL_HOLIDAYS_CATALOG) ? mod.ALL_HOLIDAYS_CATALOG : [];

  const seen = new Set();
  const out = [];

  for (const item of catalog) {
    if (!item || typeof item !== "object") continue;
    const rawDay = Number(item.day);
    const rawMonth = Number(item.month);
    if (!Number.isInteger(rawDay) || rawDay < 1 || rawDay > 31) continue;
    if (!Number.isInteger(rawMonth) || rawMonth < 1 || rawMonth > 12) continue;

    const title = cleanNullableText(item.name?.vi || item.short_label, 250);
    const slug = toSafeSlug(item.slug || title);
    if (!slug || !title || seen.has(slug)) continue;
    seen.add(slug);

    const calendarType = item.calendar_type === "lunar" ? "LUNAR" : "SOLAR";

    out.push({
      slug,
      title,
      calendarType,
      day: rawDay,
      month: rawMonth,
      category: mapHolidayCategory(item),
      isPublicHoliday: Boolean(item.is_day_off),
      description: cleanNullableText(item.summary),
      ritualGuide: null,
      status: "PUBLISHED",
    });
  }

  return out;
}

/**
 * Đồng bộ dữ liệu gốc idempotent cho 1 bảng CMS:
 * Chỉ `create` các `slug` chưa tồn tại trong PostgreSQL — TUYỆT ĐỐI KHÔNG ghi đè bản ghi đã có.
 */
async function importMissingRecords(delegate, records, updatedById = null) {
  if (!Array.isArray(records) || records.length === 0) {
    return { created: 0, skipped: 0, totalSource: 0 };
  }

  const existingRows = await delegate.findMany({
    select: { slug: true },
  });
  const existingSlugs = new Set(existingRows.map((row) => row.slug));

  const toCreate = [];
  let skipped = 0;

  for (const record of records) {
    if (existingSlugs.has(record.slug)) {
      skipped += 1;
      continue;
    }
    toCreate.push({
      ...record,
      updatedById: updatedById || null,
    });
  }

  let created = 0;
  if (toCreate.length > 0) {
    const result = await delegate.createMany({
      data: toCreate,
      skipDuplicates: true,
    });
    created = Number(result?.count) || 0;
    // Nếu xảy ra race condition tạo trùng ở tiến trình khác, phần chênh tính vào skipped
    const duplicateDuringInsert = Math.max(0, toCreate.length - created);
    skipped += duplicateDuringInsert;
  }

  return {
    created,
    skipped,
    totalSource: records.length,
  };
}

const ALL_CMS_TYPES = Object.freeze(["prayers", "figures", "holidays"]);

/**
 * Đồng bộ dữ liệu JSON gốc vào 3 bảng CMS theo kiểu Idempotent 100%.
 * Có thể dùng từ CLI (`npm run seed:cms`) lẫn endpoint `POST /api/v1/admin/cms/import-defaults`.
 *
 * @param {{ prisma?: import('@prisma/client').PrismaClient, types?: string[], updatedById?: string | null }} [options]
 */
async function importDefaultCmsContent({
  prisma = null,
  types = ALL_CMS_TYPES,
  updatedById = null,
} = {}) {
  const client = prisma || prismaConfig.getPrismaClient();
  const requestedSet = new Set(
    Array.isArray(types) && types.length > 0
      ? types.map((t) => String(t).trim().toLowerCase())
      : ALL_CMS_TYPES
  );

  const summary = {
    created: 0,
    skipped: 0,
    prayers: { created: 0, skipped: 0, totalSource: 0 },
    figures: { created: 0, skipped: 0, totalSource: 0 },
    holidays: { created: 0, skipped: 0, totalSource: 0 },
  };

  if (requestedSet.has("prayers")) {
    const prayerDefaults = loadDefaultPrayers();
    summary.prayers = await importMissingRecords(client.cmsPrayer, prayerDefaults, updatedById);
    summary.created += summary.prayers.created;
    summary.skipped += summary.prayers.skipped;
  }

  if (requestedSet.has("figures")) {
    const figureDefaults = loadDefaultFigures();
    summary.figures = await importMissingRecords(client.cmsFigure, figureDefaults, updatedById);
    summary.created += summary.figures.created;
    summary.skipped += summary.figures.skipped;
  }

  if (requestedSet.has("holidays")) {
    const holidayDefaults = await loadDefaultHolidays();
    summary.holidays = await importMissingRecords(client.cmsHoliday, holidayDefaults, updatedById);
    summary.created += summary.holidays.created;
    summary.skipped += summary.holidays.skipped;
  }

  return summary;
}

module.exports = {
  ALL_CMS_TYPES,
  toSafeSlug,
  loadDefaultPrayers,
  loadDefaultFigures,
  loadDefaultHolidays,
  importDefaultCmsContent,
};
