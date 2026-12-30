import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { appConfig, normalizeMediaBaseUrl } from "../config/env.js";

export const FALLBACK_HISTORY_COVER_FILE = "fallback-thuy-mac.svg";
export const FALLBACK_HISTORY_COVER = `/images/history/${FALLBACK_HISTORY_COVER_FILE}`;
export const HISTORY_FILENAME_RE = /^[a-z0-9-]+\.(webp|svg|png|jpe?g)$/;
export const HISTORY_SEGMENT_RE = /^[a-z0-9-]+$/;

const EMPTY_TOKENS = new Set([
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

const figuresCache = new Map();
const monthCache = new Map();
const dirEntriesCache = new Map();

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

/**
 * Lấy ngày hiện tại chuẩn múi giờ Việt Nam `Asia/Ho_Chi_Minh` (UTC+7),
 * tự chủ không phụ thuộc alias `@/` để tương thích cả Next.js Server lẫn `node --test`.
 */
export function getHistoryVietnamTodayIso(now = new Date()) {
  const base = now instanceof Date ? now : new Date(now);
  const vnMillis = base.getTime() + 7 * 3600 * 1000;
  const vnDate = new Date(vnMillis);
  const y = vnDate.getUTCFullYear();
  const m = pad2(vnDate.getUTCMonth() + 1);
  const d = pad2(vnDate.getUTCDate());
  return `${y}-${m}-${d}`;
}

export function clearHistoricalDayCache() {
  figuresCache.clear();
  monthCache.clear();
  dirEntriesCache.clear();
}

export function resolveHistoryDirectories(options = {}) {
  if (options.dataDir && options.publicHistoryDir) {
    return {
      dataDir: path.resolve(options.dataDir),
      publicHistoryDir: path.resolve(options.publicHistoryDir),
    };
  }

  const cwd = process.cwd();
  const candidates = [
    {
      dataDir: path.resolve(cwd, "src/data/history"),
      publicHistoryDir: path.resolve(cwd, "public/images/history"),
    },
    {
      dataDir: path.resolve(cwd, "apps/web/src/data/history"),
      publicHistoryDir: path.resolve(cwd, "apps/web/public/images/history"),
    },
  ];

  try {
    const moduleDir = path.dirname(fileURLToPath(import.meta.url));
    candidates.push({
      dataDir: path.resolve(moduleDir, "../data/history"),
      publicHistoryDir: path.resolve(moduleDir, "../../public/images/history"),
    });
  } catch {
    // Bỏ qua khi bundler ảo hóa import.meta.url
  }

  let detected = candidates[0];
  for (const item of candidates) {
    if (fs.existsSync(item.dataDir) || fs.existsSync(item.publicHistoryDir)) {
      detected = item;
      break;
    }
  }

  return {
    dataDir: options.dataDir ? path.resolve(options.dataDir) : detected.dataDir,
    publicHistoryDir: options.publicHistoryDir
      ? path.resolve(options.publicHistoryDir)
      : detected.publicHistoryDir,
  };
}

export function isEmptyHistoryValue(raw) {
  if (raw === null || raw === undefined || raw === false) return true;
  if (typeof raw === "number") return !Number.isFinite(raw);
  const text = String(raw).trim();
  if (!text) return true;
  return EMPTY_TOKENS.has(text.toLowerCase());
}

export function cleanHistoryText(raw) {
  if (isEmptyHistoryValue(raw)) return "";
  return String(raw).trim();
}

export function normalizeHistorySources(rawSource) {
  if (!rawSource) return [];
  const rawList = Array.isArray(rawSource)
    ? rawSource
    : String(rawSource)
        .split(/\s*[•;|]\s*/)
        .filter(Boolean);

  const seen = new Set();
  const output = [];
  for (const item of rawList) {
    const cleaned = cleanHistoryText(item);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      output.push(cleaned);
    }
  }
  return output;
}

function readDirectoryEntriesExact(dirPath, bypassCache = false) {
  const normalizedDir = path.resolve(dirPath);
  if (!bypassCache && dirEntriesCache.has(normalizedDir)) {
    return dirEntriesCache.get(normalizedDir);
  }

  let entriesSet = null;
  try {
    if (fs.existsSync(normalizedDir) && fs.statSync(normalizedDir).isDirectory()) {
      entriesSet = new Set(fs.readdirSync(normalizedDir));
    }
  } catch {
    entriesSet = null;
  }

  if (!bypassCache) {
    dirEntriesCache.set(normalizedDir, entriesSet);
  }
  return entriesSet;
}

function getEffectiveHistoryMediaBaseUrl(options = {}) {
  const raw =
    options && options.mediaBaseUrl !== undefined
      ? options.mediaBaseUrl
      : typeof process !== "undefined" &&
          process.env &&
          process.env.NEXT_PUBLIC_MEDIA_BASE_URL !== undefined
        ? process.env.NEXT_PUBLIC_MEDIA_BASE_URL
        : appConfig.mediaBaseUrl;

  return normalizeMediaBaseUrl(raw);
}

function normalizeHistoryRelativePath(rawPath) {
  const cleaned = cleanHistoryText(rawPath);
  if (!cleaned) {
    return { ok: false, normalizedRel: "", reason: "empty" };
  }

  if (/^https?:\/\//i.test(cleaned) || cleaned.includes("\\") || cleaned.includes("..")) {
    return { ok: false, normalizedRel: "", reason: "unsafe-path" };
  }

  const rel = cleaned
    .replace(/^\/+/, "")
    .replace(/^public\/+/i, "")
    .replace(/^(?:images\/+history\/+)+/, "")
    .replace(/^\.\/+/, "");

  if (!rel || rel.includes("..")) {
    return { ok: false, normalizedRel: "", reason: "invalid-relative" };
  }

  const segments = rel.split("/").filter(Boolean);
  if (segments.length === 0 || segments.length > 3) {
    return { ok: false, normalizedRel: "", reason: "invalid-depth" };
  }

  const fileName = segments[segments.length - 1];
  const folderSegments = segments.slice(0, -1);

  for (const seg of folderSegments) {
    if (!HISTORY_SEGMENT_RE.test(seg)) {
      return { ok: false, normalizedRel: "", reason: "invalid-folder-case" };
    }
  }

  if (!HISTORY_FILENAME_RE.test(fileName)) {
    return { ok: false, normalizedRel: "", reason: "invalid-filename-case" };
  }

  return {
    ok: true,
    segments,
    normalizedRel: segments.join("/"),
    reason: "ok",
  };
}

/**
 * Kiểm tra đường dẫn ảnh tư liệu lịch sử:
 * - Khi `mediaBaseUrl` rỗng (mặc định): kiểm tra thực tế sự tồn tại của tệp trên `public/images/history/`
 *   với so khớp phân biệt hoa–thường nghiêm ngặt (chuẩn Linux VPS); thiếu tệp rơi về `/images/history/fallback-thuy-mac.svg`.
 * - Khi `NEXT_PUBLIC_MEDIA_BASE_URL` (hoặc `options.mediaBaseUrl`) được cấu hình (ví dụ `https://media.lichphongthuy.vn`):
 *   ghép URL CDN Cloudflare R2 sạch không bị double slash, vẫn fallback an toàn nếu đường dẫn rỗng hoặc sai chuẩn.
 */
export function inspectHistoryImagePath(rawPath, options = {}) {
  const parsedPath = normalizeHistoryRelativePath(rawPath);
  if (!parsedPath.ok) {
    return { src: FALLBACK_HISTORY_COVER, isFallback: true, reason: parsedPath.reason };
  }

  const { segments, normalizedRel } = parsedPath;
  const mediaBaseUrl = getEffectiveHistoryMediaBaseUrl(options);

  if (mediaBaseUrl) {
    if (normalizedRel === FALLBACK_HISTORY_COVER_FILE) {
      return {
        src: FALLBACK_HISTORY_COVER,
        isFallback: true,
        reason: "ok",
      };
    }
    return {
      src: `${mediaBaseUrl}/images/history/${normalizedRel}`,
      isFallback: false,
      reason: "cdn",
    };
  }

  const { publicHistoryDir } = resolveHistoryDirectories(options);
  const bypassCache = Boolean(options.bypassCache);

  let currentDir = publicHistoryDir;
  for (const seg of segments) {
    const entries = readDirectoryEntriesExact(currentDir, bypassCache);
    if (!entries || !entries.has(seg)) {
      return { src: FALLBACK_HISTORY_COVER, isFallback: true, reason: "missing-on-disk" };
    }
    currentDir = path.join(currentDir, seg);
  }

  try {
    if (!fs.statSync(currentDir).isFile()) {
      return { src: FALLBACK_HISTORY_COVER, isFallback: true, reason: "not-a-file" };
    }
  } catch {
    return { src: FALLBACK_HISTORY_COVER, isFallback: true, reason: "stat-failed" };
  }

  return {
    src: `/images/history/${normalizedRel}`,
    isFallback: normalizedRel === FALLBACK_HISTORY_COVER_FILE,
    reason: "ok",
  };
}

export function resolveHistoryMediaUrl(relativePath, optionsOrBaseUrl = {}) {
  const options =
    typeof optionsOrBaseUrl === "string"
      ? { mediaBaseUrl: optionsOrBaseUrl }
      : optionsOrBaseUrl || {};
  return inspectHistoryImagePath(relativePath, options).src;
}

export function resolveHistoryImagePath(rawPath, options = {}) {
  return resolveHistoryMediaUrl(rawPath, options);
}

function combineDayMonthAndYear(rawDayMonth, rawYear) {
  const dm = cleanHistoryText(rawDayMonth);
  const yr = cleanHistoryText(rawYear);

  if (!dm && !yr) return "";
  if (!dm) return yr;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dm);
  if (isoMatch) {
    return `${pad2(isoMatch[3])}/${pad2(isoMatch[2])}/${isoMatch[1]}`;
  }

  const slashOrDashFull = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(dm);
  if (slashOrDashFull) {
    return `${pad2(slashOrDashFull[1])}/${pad2(slashOrDashFull[2])}/${slashOrDashFull[3]}`;
  }

  let normalizedDm = dm;
  const twoPart = /^(\d{1,2})[/-](\d{1,2})$/.exec(dm);
  if (twoPart) {
    normalizedDm = `${pad2(twoPart[1])}/${pad2(twoPart[2])}`;
  }

  if (!yr || normalizedDm.includes(yr)) {
    return normalizedDm;
  }
  return `${normalizedDm}/${yr}`;
}

function buildIsoDateFromDayMonthYear(rawDayMonth, rawYear) {
  const dm = cleanHistoryText(rawDayMonth);
  const yr = cleanHistoryText(rawYear);

  if (dm) {
    const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dm);
    if (isoMatch) {
      return `${isoMatch[1]}-${pad2(isoMatch[2])}-${pad2(isoMatch[3])}`;
    }

    const fullSlashMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(dm);
    if (fullSlashMatch) {
      return `${fullSlashMatch[3]}-${pad2(fullSlashMatch[2])}-${pad2(fullSlashMatch[1])}`;
    }

    const twoPartMatch = /^(\d{1,2})[/-](\d{1,2})$/.exec(dm);
    if (twoPartMatch && /^\d{3,4}$/.test(yr)) {
      return `${yr.padStart(4, "0")}-${pad2(twoPartMatch[2])}-${pad2(twoPartMatch[1])}`;
    }
  }

  if (/^\d{3,4}$/.test(yr)) {
    return yr.padStart(4, "0");
  }

  return "";
}

/**
 * Định dạng linh hoạt mốc Sinh / Mất cho nhân vật lịch sử,
 * tự động ẩn hoàn toàn các trường có giá trị `"Không có"` hoặc chuỗi rỗng.
 */
export function formatFigureLifespan(rawFigure = {}) {
  const ngaySinh = cleanHistoryText(
    rawFigure.ngay_sinh ?? rawFigure.ngaySinh ?? rawFigure.birth_date ?? rawFigure.birthDate
  );
  const namSinh = cleanHistoryText(
    rawFigure.nam_sinh ?? rawFigure.namSinh ?? rawFigure.birth_year ?? rawFigure.birthYear
  );
  const ngayMat = cleanHistoryText(
    rawFigure.ngay_mat ?? rawFigure.ngayMat ?? rawFigure.death_date ?? rawFigure.deathDate
  );
  const namMat = cleanHistoryText(
    rawFigure.nam_mat ?? rawFigure.namMat ?? rawFigure.death_year ?? rawFigure.deathYear
  );

  const birthText = combineDayMonthAndYear(ngaySinh, namSinh);
  const deathText = combineDayMonthAndYear(ngayMat, namMat);
  const birthIso = buildIsoDateFromDayMonthYear(ngaySinh, namSinh);
  const deathIso = buildIsoDateFromDayMonthYear(ngayMat, namMat);

  let label = "";
  if (birthText && deathText) {
    label = `Sinh: ${birthText} • Mất: ${deathText}`;
  } else if (birthText) {
    label = `Sinh: ${birthText}`;
  } else if (deathText) {
    label = `Mất: ${deathText}`;
  }

  return {
    ngaySinh,
    namSinh,
    ngayMat,
    namMat,
    birthText,
    deathText,
    birthIso,
    deathIso,
    label,
  };
}

function matchesDayMonth(rawDayMonth, monthNum, dayNum) {
  const dm = cleanHistoryText(rawDayMonth);
  if (!dm) return false;

  const ddSlashMm = `${pad2(dayNum)}/${pad2(monthNum)}`;
  const mmDashDd = `${pad2(monthNum)}-${pad2(dayNum)}`;
  const ddDashMm = `${pad2(dayNum)}-${pad2(monthNum)}`;

  if (dm.startsWith(ddSlashMm) || dm === mmDashDd || dm.startsWith(`${ddDashMm}`)) {
    return true;
  }

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dm);
  if (isoMatch) {
    return Number(isoMatch[2]) === monthNum && Number(isoMatch[3]) === dayNum;
  }

  return false;
}

function extractFiguresArray(parsedJson) {
  if (!parsedJson) return [];
  if (Array.isArray(parsedJson)) return parsedJson;
  if (Array.isArray(parsedJson.figures)) return parsedJson.figures;
  if (Array.isArray(parsedJson.items)) return parsedJson.items;
  if (Array.isArray(parsedJson.data)) return parsedJson.data;
  if (typeof parsedJson === "object") {
    return Object.entries(parsedJson)
      .filter(([key, val]) => key !== "version" && key !== "updatedAt" && val && typeof val === "object")
      .map(([key, val]) => ({ id: val.id || key, slug: val.slug || key, ...val }));
  }
  return [];
}

function loadFiguresIndex(dataDir, bypassCache = false) {
  const cacheKey = path.resolve(dataDir);
  if (!bypassCache && figuresCache.has(cacheKey)) {
    return figuresCache.get(cacheKey);
  }

  const byKey = new Map();
  const list = [];
  const figuresPath = path.join(cacheKey, "figures.json");

  try {
    if (fs.existsSync(figuresPath)) {
      const rawContent = fs.readFileSync(figuresPath, "utf8");
      const parsed = JSON.parse(rawContent);
      const rawList = extractFiguresArray(parsed);

      for (const item of rawList) {
        if (!item || typeof item !== "object") continue;
        const id = cleanHistoryText(item.id || item.slug);
        const slug = cleanHistoryText(item.slug || item.id);
        if (!id && !slug) continue;

        list.push(item);
        if (id) byKey.set(id, item);
        if (slug) byKey.set(slug, item);
      }
    }
  } catch {
    // Không bao giờ throw lỗi ở Server runtime khi tệp thiếu hoặc đang ghi dở
  }

  const result = { list, byKey };
  if (!bypassCache) {
    figuresCache.set(cacheKey, result);
  }
  return result;
}

function extractMonthDaysMap(parsedMonthJson, monthStr) {
  const map = new Map();
  if (!parsedMonthJson || typeof parsedMonthJson !== "object") return map;

  const rawDays =
    parsedMonthJson.days ??
    parsedMonthJson.ngay ??
    parsedMonthJson.items ??
    parsedMonthJson;

  if (Array.isArray(rawDays)) {
    for (const entry of rawDays) {
      if (!entry || typeof entry !== "object") continue;
      const rawKey = cleanHistoryText(entry.dateKey || entry.date || entry.mmdd || entry.ngay);
      if (!rawKey) continue;
      map.set(rawKey, entry);
    }
    return map;
  }

  if (rawDays && typeof rawDays === "object") {
    for (const [key, val] of Object.entries(rawDays)) {
      if (key === "month" || key === "version" || key === "updatedAt") continue;
      if (!val || typeof val !== "object") continue;
      if (/^\d{1,2}$/.test(key)) {
        map.set(`${monthStr}-${pad2(key)}`, val);
      } else {
        map.set(key.trim(), val);
      }
    }
  }

  return map;
}

function loadMonthData(dataDir, monthStr, bypassCache = false) {
  const resolvedDir = path.resolve(dataDir);
  const cacheKey = `${resolvedDir}::${monthStr}`;
  if (!bypassCache && monthCache.has(cacheKey)) {
    return monthCache.get(cacheKey);
  }

  const monthFilePath = path.join(resolvedDir, "months", `month-${monthStr}.json`);
  let result = { exists: false, daysMap: new Map() };

  try {
    if (fs.existsSync(monthFilePath)) {
      const rawContent = fs.readFileSync(monthFilePath, "utf8");
      const parsed = JSON.parse(rawContent);
      result = {
        exists: true,
        daysMap: extractMonthDaysMap(parsed, monthStr),
      };
    }
  } catch {
    result = { exists: false, daysMap: new Map() };
  }

  if (!bypassCache) {
    monthCache.set(cacheKey, result);
  }
  return result;
}

export function parseHistoricalDateInput(dateInput) {
  if (dateInput === undefined || dateInput === null || dateInput === "") {
    return parseHistoricalDateInput(getHistoryVietnamTodayIso());
  }

  if (dateInput instanceof Date) {
    if (Number.isNaN(dateInput.getTime())) return null;
    return parseHistoricalDateInput(getHistoryVietnamTodayIso(dateInput));
  }

  if (typeof dateInput === "object") {
    const year = dateInput.year ? Number(dateInput.year) : null;
    const month = Number(dateInput.month);
    const day = Number(dateInput.day);
    if (!Number.isInteger(month) || !Number.isInteger(day)) return null;
    const probeYear = Number.isInteger(year) ? year : 2024;
    const probe = new Date(Date.UTC(probeYear, month - 1, day));
    if (probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) return null;

    const monthStr = pad2(month);
    const dayStr = pad2(day);
    return {
      year: Number.isInteger(year) ? year : null,
      month,
      day,
      monthStr,
      dayStr,
      mmdd: `${monthStr}-${dayStr}`,
      ddmm: `${dayStr}/${monthStr}`,
      iso: Number.isInteger(year) ? `${String(year).padStart(4, "0")}-${monthStr}-${dayStr}` : null,
    };
  }

  if (typeof dateInput === "string") {
    const trimmed = dateInput.trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (isoMatch) {
      return parseHistoricalDateInput({
        year: Number(isoMatch[1]),
        month: Number(isoMatch[2]),
        day: Number(isoMatch[3]),
      });
    }

    const mmddMatch = /^(\d{2})-(\d{2})$/.exec(trimmed);
    if (mmddMatch) {
      return parseHistoricalDateInput({
        month: Number(mmddMatch[1]),
        day: Number(mmddMatch[2]),
      });
    }
  }

  return null;
}

function normalizeSlides(rawSlides, options) {
  if (!Array.isArray(rawSlides)) return [];
  const normalized = [];

  for (const slide of rawSlides) {
    if (!slide) continue;
    const rawSrc =
      typeof slide === "string"
        ? slide
        : slide.src ?? slide.image ?? slide.url ?? slide.cover ?? "";
    const caption =
      typeof slide === "object"
        ? cleanHistoryText(slide.caption ?? slide.mo_ta ?? slide.title)
        : "";
    if (isEmptyHistoryValue(rawSrc)) continue;

    const check = inspectHistoryImagePath(rawSrc, options);
    const resolvedUrl = resolveHistoryMediaUrl(rawSrc, options);
    normalized.push({
      src: resolvedUrl,
      url: resolvedUrl,
      isFallback: check.isFallback,
      caption,
    });
  }

  return normalized;
}

function normalizeFigureRecord(rawFigure, parsedDate, options = {}) {
  const id = cleanHistoryText(rawFigure.id || rawFigure.slug) || "nhan-vat";
  const slug = cleanHistoryText(rawFigure.slug || rawFigure.id) || id;
  const ten =
    cleanHistoryText(rawFigure.ten ?? rawFigure.ho_ten ?? rawFigure.name ?? rawFigure.title) ||
    slug;
  const danhHieu = cleanHistoryText(
    rawFigure.danh_hieu ?? rawFigure.vai_tro ?? rawFigure.chuc_danh ?? rawFigure.subtitle
  );
  const lifespan = formatFigureLifespan(rawFigure);
  const rawCover = rawFigure.cover ?? rawFigure.anh_bia ?? rawFigure.image;
  const coverInfo = inspectHistoryImagePath(rawCover, options);
  const coverUrl = resolveHistoryMediaUrl(rawCover, options);
  const slides = normalizeSlides(rawFigure.slides, options);
  const slideUrls = slides.map((item) => item.src);
  const moTa = cleanHistoryText(
    rawFigure.mo_ta ?? rawFigure.tom_tat ?? rawFigure.summary ?? rawFigure.description
  );
  const quote = cleanHistoryText(rawFigure.quote ?? rawFigure.danh_ngon);
  const quoteAuthor = cleanHistoryText(rawFigure.quote_author ?? rawFigure.quoteAuthor);
  const scope = cleanHistoryText(rawFigure.scope) || "vn";
  const tags = Array.isArray(rawFigure.tags)
    ? rawFigure.tags.map((t) => cleanHistoryText(t)).filter(Boolean)
    : [];
  const occasions =
    rawFigure.occasions && typeof rawFigure.occasions === "object"
      ? {
          birthText: cleanHistoryText(rawFigure.occasions.birth_text ?? rawFigure.occasions.birthText),
          deathText: cleanHistoryText(rawFigure.occasions.death_text ?? rawFigure.occasions.deathText),
        }
      : { birthText: "", deathText: "" };
  const pinnedDate =
    rawFigure.pinned_date && typeof rawFigure.pinned_date === "object"
      ? {
          day: Number(rawFigure.pinned_date.day) || null,
          month: Number(rawFigure.pinned_date.month) || null,
          ...(rawFigure.pinned_date.year ? { year: Number(rawFigure.pinned_date.year) } : {}),
        }
      : null;
  const nguonList = normalizeHistorySources(rawFigure.nguon ?? rawFigure.source ?? rawFigure.sources);
  const nguonText = nguonList.join(" • ");

  let milestoneTag = cleanHistoryText(rawFigure.loai_ky_niem ?? rawFigure.milestone);
  if (!milestoneTag && parsedDate) {
    const isBirth = matchesDayMonth(lifespan.ngaySinh, parsedDate.month, parsedDate.day);
    const isDeath = matchesDayMonth(lifespan.ngayMat, parsedDate.month, parsedDate.day);
    if (isBirth && isDeath) {
      milestoneTag = "Kỷ niệm ngày sinh & ngày mất";
    } else if (isBirth) {
      milestoneTag = "Kỷ niệm ngày sinh";
    } else if (isDeath) {
      milestoneTag = "Tưởng niệm ngày mất";
    }
  }
  if (!milestoneTag) {
    milestoneTag = "Nhân vật lịch sử";
  }

  const hasValidSlug = HISTORY_SEGMENT_RE.test(slug) && slug !== "nhan-vat";
  const hasProfile =
    options.catalogSlugs instanceof Set
      ? hasValidSlug && options.catalogSlugs.has(slug)
      : hasValidSlug;
  const profileHref = hasProfile ? `/danh-nhan/${slug}` : "";

  return {
    id,
    slug,
    href: profileHref,
    hasProfile,
    profileHref,
    ten,
    danhHieu,
    ...lifespan,
    lifespanLabel: lifespan.label,
    milestoneTag,
    cover: coverUrl,
    coverUrl,
    isFallbackCover: coverInfo.isFallback,
    slides,
    slideUrls,
    moTa,
    quote,
    quoteAuthor,
    scope,
    tags,
    occasions,
    pinnedDate,
    nguon: nguonText,
    nguonList,
    nguonText,
  };
}

function normalizeEventRecord(rawEvent, index, options) {
  const id =
    cleanHistoryText(rawEvent.id || rawEvent.slug) || `su-kien-${index + 1}`;
  const rawYear = cleanHistoryText(rawEvent.year ?? rawEvent.nam);
  const yearNum = /^\d{1,4}$/.test(rawYear) ? Number(rawYear) : null;
  const yearLabel = rawYear ? `Năm ${rawYear}` : "Dấu mốc lịch sử";
  const title =
    cleanHistoryText(rawEvent.title ?? rawEvent.ten ?? rawEvent.tieu_de) ||
    `Sự kiện lịch sử #${index + 1}`;
  const summary = cleanHistoryText(
    rawEvent.summary ?? rawEvent.mo_ta ?? rawEvent.noi_dung ?? rawEvent.description
  );
  const caption = cleanHistoryText(rawEvent.caption);
  const quote = cleanHistoryText(rawEvent.quote ?? rawEvent.danh_ngon);
  const category = cleanHistoryText(
    rawEvent.category ?? rawEvent.loai ?? rawEvent.phan_loai
  );
  const scope = cleanHistoryText(rawEvent.scope) || "vn";
  const tags = Array.isArray(rawEvent.tags)
    ? rawEvent.tags.map((t) => cleanHistoryText(t)).filter(Boolean)
    : [];
  const rawFigureIds = [];
  for (const field of ["figureIds", "figure_ids", "figureSlugs"]) {
    if (Array.isArray(rawEvent[field])) {
      for (const fk of rawEvent[field]) {
        const cleanedFk = cleanHistoryText(fk);
        if (cleanedFk && !rawFigureIds.includes(cleanedFk)) {
          rawFigureIds.push(cleanedFk);
        }
      }
    }
  }
  const coverInfo = inspectHistoryImagePath(
    rawEvent.cover ?? rawEvent.anh_bia ?? rawEvent.image,
    options
  );
  const slides = normalizeSlides(rawEvent.slides, options);
  const nguonList = normalizeHistorySources(rawEvent.nguon ?? rawEvent.source ?? rawEvent.sources);

  return {
    id,
    year: yearNum,
    yearLabel,
    title,
    summary,
    caption,
    quote,
    category,
    scope,
    tags,
    figureIds: rawFigureIds,
    figure_ids: rawFigureIds,
    cover: coverInfo.src,
    isFallbackCover: coverInfo.isFallback,
    slides,
    nguonList,
    nguonText: nguonList.join(" • "),
  };
}

/**
 * Đọc an toàn dữ liệu "Ngày này năm xưa" phía Server:
 * - Có cache theo bộ nhớ tiến trình.
 * - Thiếu file tháng `02..12` hoặc ngày chưa biên tập -> trả về trạng thái fallback văn hóa rỗng an toàn.
 * - Kiểm tra tồn tại thực tế ảnh trên ổ cứng (exact case cho Linux VPS), thiếu ảnh rơi về `/images/history/fallback-thuy-mac.svg`.
 */
export function getHistoricalDayData(dateInput, options = {}) {
  const parsed = parseHistoricalDateInput(dateInput);
  if (!parsed) {
    return {
      hasData: false,
      monthExists: false,
      iso: null,
      year: null,
      month: null,
      day: null,
      mmdd: "",
      ddmm: "",
      solarBadge: "Ngày này năm xưa",
      title: "Ngày này năm xưa — Tư liệu Lịch sử & Văn hóa",
      summary: "",
      cover: FALLBACK_HISTORY_COVER,
      isFallbackCover: true,
      figures: [],
      events: [],
      sources: [],
    };
  }

  const dirs = resolveHistoryDirectories(options);
  const bypassCache = Boolean(options.bypassCache);
  const figuresIndex = loadFiguresIndex(dirs.dataDir, bypassCache);
  const catalogSlugs = new Set(
    figuresIndex.list
      .map((item) => cleanHistoryText(item?.slug || item?.id))
      .filter((s) => s && HISTORY_SEGMENT_RE.test(s))
  );
  const resolvedOpts = { ...options, ...dirs, bypassCache, catalogSlugs };

  const monthInfo = loadMonthData(dirs.dataDir, parsed.monthStr, bypassCache);

  const dayEntry =
    monthInfo.daysMap.get(parsed.mmdd) ||
    monthInfo.daysMap.get(`${parsed.dayStr}-${parsed.monthStr}`) ||
    null;

  const solarBadge = `Ngày ${parsed.dayStr} tháng ${parsed.monthStr} Dương lịch`;

  if (!dayEntry) {
    return {
      hasData: false,
      monthExists: monthInfo.exists,
      iso: parsed.iso,
      year: parsed.year,
      month: parsed.month,
      day: parsed.day,
      mmdd: parsed.mmdd,
      ddmm: parsed.ddmm,
      solarBadge,
      title: `Ngày này năm xưa — Ngày ${parsed.ddmm}`,
      summary: "",
      cover: FALLBACK_HISTORY_COVER,
      isFallbackCover: true,
      figures: [],
      events: [],
      sources: [],
    };
  }

  const rawFigureRefs = [];
  if (Array.isArray(dayEntry.figureIds)) rawFigureRefs.push(...dayEntry.figureIds);
  if (Array.isArray(dayEntry.figures)) rawFigureRefs.push(...dayEntry.figures);
  if (Array.isArray(dayEntry.nhan_vat)) rawFigureRefs.push(...dayEntry.nhan_vat);

  const seenFigures = new Set();
  const figures = [];
  for (const ref of rawFigureRefs) {
    let rawRecord = null;
    if (typeof ref === "string") {
      const refKey = cleanHistoryText(ref);
      if (refKey && figuresIndex.byKey.has(refKey)) {
        rawRecord = figuresIndex.byKey.get(refKey);
      }
    } else if (ref && typeof ref === "object") {
      const refKey = cleanHistoryText(ref.id ?? ref.slug ?? ref.figureId ?? ref.figure_id);
      const baseRecord = refKey && figuresIndex.byKey.has(refKey) ? figuresIndex.byKey.get(refKey) : {};
      rawRecord = { ...baseRecord, ...ref };
    }

    if (!rawRecord) continue;
    const normalized = normalizeFigureRecord(rawRecord, parsed, resolvedOpts);
    if (seenFigures.has(normalized.slug)) continue;
    seenFigures.add(normalized.slug);
    figures.push(normalized);
  }

  const rawEvents = Array.isArray(dayEntry.events)
    ? dayEntry.events
    : Array.isArray(dayEntry.su_kien)
      ? dayEntry.su_kien
      : [];

  const events = rawEvents
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => normalizeEventRecord(item, idx, resolvedOpts));

  const dayCoverInfo = inspectHistoryImagePath(
    dayEntry.cover ?? dayEntry.anh_bia ?? dayEntry.image,
    resolvedOpts
  );

  let chosenCover = dayCoverInfo;
  if (chosenCover.isFallback) {
    const figureWithRealCover = figures.find((fig) => !fig.isFallbackCover);
    const eventWithRealCover = events.find((ev) => !ev.isFallbackCover);
    if (figureWithRealCover) {
      chosenCover = { src: figureWithRealCover.cover, isFallback: false };
    } else if (eventWithRealCover) {
      chosenCover = { src: eventWithRealCover.cover, isFallback: false };
    }
  }

  const sourceBuckets = [
    ...normalizeHistorySources(dayEntry.nguon ?? dayEntry.source ?? dayEntry.sources),
    ...figures.flatMap((fig) => fig.nguonList),
    ...events.flatMap((ev) => ev.nguonList),
  ];
  const sources = normalizeHistorySources(sourceBuckets);

  const summary = cleanHistoryText(dayEntry.summary ?? dayEntry.mo_ta ?? dayEntry.description);
  const title =
    cleanHistoryText(dayEntry.title ?? dayEntry.tieu_de) ||
    `Ngày này năm xưa — Ngày ${parsed.ddmm} Dương lịch`;

  const hasData = figures.length > 0 || events.length > 0 || Boolean(summary);

  return {
    hasData,
    monthExists: monthInfo.exists,
    iso: parsed.iso,
    year: parsed.year,
    month: parsed.month,
    day: parsed.day,
    mmdd: parsed.mmdd,
    ddmm: parsed.ddmm,
    solarBadge,
    title,
    summary,
    cover: chosenCover.src || FALLBACK_HISTORY_COVER,
    isFallbackCover: Boolean(chosenCover.isFallback),
    figures,
    events,
    sources,
  };
}

/**
 * Chuẩn bị ViewModel cho Server Component `<OnThisDaySection />`
 * hỗ trợ cả chế độ đầy đủ trên `/lich-ngay/[date]` lẫn chế độ rút gọn `compact` trên Trang chủ `/`.
 */
export function buildOnThisDayViewModel(dateInput, { compact = false, data = null } = {}) {
  const record = data || getHistoricalDayData(dateInput);
  const todayIso = getHistoryVietnamTodayIso();
  const detailIso =
    record.iso ||
    (record.mmdd ? `${todayIso.slice(0, 4)}-${record.mmdd}` : todayIso);
  const detailHref = `/lich-ngay/${detailIso}`;

  const maxFigures = compact ? 2 : record.figures.length;
  const maxEvents = compact ? 2 : record.events.length;

  const visibleFigures = record.figures.slice(0, maxFigures);
  const visibleEvents = record.events.slice(0, maxEvents);
  const hiddenCount =
    Math.max(0, record.figures.length - visibleFigures.length) +
    Math.max(0, record.events.length - visibleEvents.length);

  const fallbackLead = record.ddmm
    ? `Tư liệu nhân vật và sự kiện lịch sử tiêu biểu của ngày ${record.ddmm} Dương lịch đang được biên tập, đối chiếu chéo từ lưu trữ lịch sử quốc gia trước khi xuất bản.`
    : "Tư liệu nhân vật và sự kiện lịch sử tiêu biểu trong ngày đang được biên tập và đối chiếu nguồn lưu trữ trước khi xuất bản.";

  const fallbackHint =
    "Bạn vẫn có thể tra cứu đầy đủ Can Chi, 24 Tiết Khí, Giờ Hoàng Đạo, Kỳ Môn và Phi Tinh chuẩn GMT+7 cho mốc ngày này.";

  return {
    ...record,
    compact: Boolean(compact),
    detailHref,
    visibleFigures,
    visibleEvents,
    hiddenCount,
    coverAlt: record.hasData
      ? `${record.title} (${record.solarBadge})`
      : `Tranh thủy mặc văn hóa — ${record.solarBadge}`,
    fallbackLead,
    fallbackHint,
  };
}

function extractMonthFromDayMonth(rawDayMonth) {
  const dm = cleanHistoryText(rawDayMonth);
  if (!dm) return null;
  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dm);
  if (isoMatch) return Number(isoMatch[2]);
  const slashMatch = /^(\d{1,2})[/-](\d{1,2})(?:[/-]\d{4})?$/.exec(dm);
  if (slashMatch) return Number(slashMatch[2]);
  return null;
}

function parseMonthDayEntryKey(rawKey, fallbackMonthStr) {
  const key = cleanHistoryText(rawKey);
  if (!key) return null;

  const direct = parseHistoricalDateInput(key);
  if (direct) return direct;

  const twoPart = /^(\d{1,2})-(\d{1,2})$/.exec(key);
  if (twoPart) {
    const first = Number(twoPart[1]);
    const second = Number(twoPart[2]);
    const expectedMonth = Number(fallbackMonthStr);
    if (second === expectedMonth) {
      return parseHistoricalDateInput({ month: second, day: first });
    }
    return parseHistoricalDateInput({ month: first, day: second });
  }

  return null;
}

/**
 * Lấy toàn bộ danh sách Danh nhân lịch sử từ `figures.json` đã chuẩn hóa:
 * - Resolve sẵn `coverUrl` và mảng `slideUrls` qua `resolveHistoryMediaUrl`
 *   (tự động tương thích cả ổ cứng local lẫn Cloudflare R2 khi bật `NEXT_PUBLIC_MEDIA_BASE_URL`).
 * - Tự ẩn mọi giá trị `"Không có"` hoặc chuỗi rỗng ở ngày/năm sinh mất.
 */
export function getAllHistoricalFigures(options = {}) {
  const dirs = resolveHistoryDirectories(options);
  const bypassCache = Boolean(options.bypassCache);
  const figuresIndex = loadFiguresIndex(dirs.dataDir, bypassCache);

  const catalogSlugs = new Set(
    figuresIndex.list
      .map((item) => cleanHistoryText(item?.slug || item?.id))
      .filter((s) => s && HISTORY_SEGMENT_RE.test(s))
  );

  const resolvedOpts = { ...options, ...dirs, bypassCache, catalogSlugs };
  const seenSlugs = new Set();
  const normalizedList = [];

  for (const rawItem of figuresIndex.list) {
    const candidateSlug = cleanHistoryText(rawItem?.slug || rawItem?.id);
    if (!candidateSlug || !HISTORY_SEGMENT_RE.test(candidateSlug)) continue;
    if (seenSlugs.has(candidateSlug)) continue;

    seenSlugs.add(candidateSlug);
    normalizedList.push(normalizeFigureRecord(rawItem, null, resolvedOpts));
  }

  return normalizedList;
}

/**
 * Tra cứu chính xác Danh nhân lịch sử theo `slug`:
 * - Kèm `relatedDays`: các ngày kỷ niệm liên quan có thực trong `months/month-*.json`.
 * - Kèm `relatedFigures`: gợi ý tối đa 3–4 nhân vật liên quan nhất.
 * - Trả về `null` nếu `slug` rỗng, sai định dạng hoặc không tồn tại.
 */
export function getHistoricalFigureBySlug(slug, options = {}) {
  const cleanSlug = cleanHistoryText(slug);
  if (!cleanSlug || !HISTORY_SEGMENT_RE.test(cleanSlug)) {
    return null;
  }

  const allFigures = getAllHistoricalFigures(options);
  const target = allFigures.find((fig) => fig.slug === cleanSlug);
  if (!target) {
    return null;
  }

  const dirs = resolveHistoryDirectories(options);
  const bypassCache = Boolean(options.bypassCache);
  const referenceYear =
    /^\d{4}$/.test(String(options.referenceYear || ""))
      ? String(options.referenceYear)
      : getHistoryVietnamTodayIso().slice(0, 4);

  const relatedDaysMap = new Map();
  const coOccurringKeys = new Set();

  for (let monthNum = 1; monthNum <= 12; monthNum += 1) {
    const monthStr = pad2(monthNum);
    const monthInfo = loadMonthData(dirs.dataDir, monthStr, bypassCache);
    if (!monthInfo.exists) continue;

    for (const [rawKey, dayEntry] of monthInfo.daysMap.entries()) {
      if (!dayEntry || typeof dayEntry !== "object") continue;
      const parsedDate = parseMonthDayEntryKey(rawKey, monthStr);
      if (!parsedDate) continue;

      const rawFigureRefs = [];
      if (Array.isArray(dayEntry.figureIds)) rawFigureRefs.push(...dayEntry.figureIds);
      if (Array.isArray(dayEntry.figures)) rawFigureRefs.push(...dayEntry.figures);
      if (Array.isArray(dayEntry.nhan_vat)) rawFigureRefs.push(...dayEntry.nhan_vat);

      let matchedRef = null;
      const dayRefKeys = [];

      for (const ref of rawFigureRefs) {
        const refKey =
          typeof ref === "string"
            ? cleanHistoryText(ref)
            : ref && typeof ref === "object"
              ? cleanHistoryText(ref.id ?? ref.slug ?? ref.figureId ?? ref.figure_id)
              : "";
        if (!refKey) continue;
        dayRefKeys.push(refKey);
        if (refKey === target.slug || refKey === target.id) {
          matchedRef = ref;
        }
      }

      if (!matchedRef || relatedDaysMap.has(parsedDate.mmdd)) {
        continue;
      }

      for (const key of dayRefKeys) {
        if (key !== target.slug && key !== target.id) {
          coOccurringKeys.add(key);
        }
      }

      let milestoneTag =
        typeof matchedRef === "object"
          ? cleanHistoryText(matchedRef.loai_ky_niem ?? matchedRef.milestone)
          : "";
      if (!milestoneTag) {
        const isBirth = matchesDayMonth(target.ngaySinh, parsedDate.month, parsedDate.day);
        const isDeath = matchesDayMonth(target.ngayMat, parsedDate.month, parsedDate.day);
        if (isBirth && isDeath) {
          milestoneTag = "Kỷ niệm ngày sinh & ngày mất";
        } else if (isBirth) {
          milestoneTag = "Kỷ niệm ngày sinh";
        } else if (isDeath) {
          milestoneTag = "Tưởng niệm ngày mất";
        } else {
          milestoneTag = "Ngày kỷ niệm lịch sử";
        }
      }

      const iso = parsedDate.iso || `${referenceYear}-${parsedDate.mmdd}`;
      relatedDaysMap.set(parsedDate.mmdd, {
        mmdd: parsedDate.mmdd,
        ddmm: parsedDate.ddmm,
        month: parsedDate.month,
        day: parsedDate.day,
        iso,
        href: `/lich-ngay/${iso}`,
        solarBadge: `Ngày ${parsedDate.dayStr} tháng ${parsedDate.monthStr} Dương lịch`,
        milestoneTag,
        title:
          cleanHistoryText(dayEntry.title ?? dayEntry.tieu_de) ||
          `Ngày này năm xưa — Ngày ${parsedDate.ddmm} Dương lịch`,
        summary: cleanHistoryText(dayEntry.summary ?? dayEntry.mo_ta ?? dayEntry.description),
      });
    }
  }

  const relatedDays = Array.from(relatedDaysMap.values()).sort((a, b) =>
    a.mmdd.localeCompare(b.mmdd)
  );

  const targetSources = new Set(target.nguonList.map((s) => s.toLowerCase()));
  const targetMonths = new Set(
    [extractMonthFromDayMonth(target.ngaySinh), extractMonthFromDayMonth(target.ngayMat)].filter(
      Boolean
    )
  );
  const targetCentury = /^\d{4}$/.test(target.namSinh)
    ? Math.floor(Number(target.namSinh) / 100)
    : null;

  const maxRelated = Number.isInteger(options.maxRelated)
    ? Math.max(1, Math.min(4, options.maxRelated))
    : 4;

  const relatedFigures = allFigures
    .filter((item) => item.slug !== target.slug)
    .map((item, idx) => {
      let score = 0;
      if (coOccurringKeys.has(item.slug) || coOccurringKeys.has(item.id)) {
        score += 4;
      }
      if (item.nguonList.some((src) => targetSources.has(src.toLowerCase()))) {
        score += 3;
      }
      const itemMonths = [
        extractMonthFromDayMonth(item.ngaySinh),
        extractMonthFromDayMonth(item.ngayMat),
      ].filter(Boolean);
      if (itemMonths.some((m) => targetMonths.has(m))) {
        score += 2;
      }
      if (
        targetCentury !== null &&
        /^\d{4}$/.test(item.namSinh) &&
        Math.floor(Number(item.namSinh) / 100) === targetCentury
      ) {
        score += 1;
      }
      return { item, score, idx };
    })
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .slice(0, maxRelated)
    .map((entry) => entry.item);

  return {
    ...target,
    relatedDays,
    relatedFigures,
  };
}
