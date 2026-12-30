import webFiguresRaw from "../data/history/figures.json" with { type: "json" };
import month01Raw from "../data/history/months/month-01.json" with { type: "json" };
import month02Raw from "../data/history/months/month-02.json" with { type: "json" };
import month03Raw from "../data/history/months/month-03.json" with { type: "json" };
import month04Raw from "../data/history/months/month-04.json" with { type: "json" };
import month05Raw from "../data/history/months/month-05.json" with { type: "json" };
import month06Raw from "../data/history/months/month-06.json" with { type: "json" };
import month07Raw from "../data/history/months/month-07.json" with { type: "json" };
import month08Raw from "../data/history/months/month-08.json" with { type: "json" };
import month09Raw from "../data/history/months/month-09.json" with { type: "json" };
import month10Raw from "../data/history/months/month-10.json" with { type: "json" };
import month11Raw from "../data/history/months/month-11.json" with { type: "json" };
import month12Raw from "../data/history/months/month-12.json" with { type: "json" };
import worldEventsRaw from "@lichphongthuy/shared-engines/data/world-events.json" with { type: "json" };
import { readSsrAnchoredVietnamParts } from "../utils/lunarHarmony.js";

export const HISTORY_SLUG_RE = /^[a-z0-9-]+$/;
export const FALLBACK_FIGURE_AVATAR = "/images/history/fallback-thuy-mac.svg";
const DEFAULT_MAX_RELATED_FIGURES = 4;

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

/**
 * Danh sách tiền tố danh xưng / học hàm / chức tước phổ biến trong dữ liệu danh nhân Việt Nam
 * dùng để tách tên chính (ví dụ: "Đại tướng Nguyễn Chí Thanh" -> "Nguyễn Chí Thanh",
 * "Học giả Bùi Kỷ" -> "Bùi Kỷ").
 */
const HONORIFIC_PREFIXES = [
  "hưng đạo đại vương",
  "tây định vương",
  "phật hoàng",
  "nghệ sĩ nhân dân",
  "nhà giáo nhân dân",
  "phó thủ tướng",
  "đại thi hào",
  "chủ tịch nước",
  "chủ tịch",
  "thủ tướng",
  "tổng bí thư",
  "đại tướng",
  "thượng tướng",
  "trung tướng",
  "thiếu tướng",
  "tướng quân",
  "danh tướng",
  "anh hùng dân tộc",
  "anh hùng",
  "danh nhân văn hóa",
  "danh nhân",
  "nhà văn hóa",
  "nhà cách mạng",
  "nhà sử học",
  "nhà nghiên cứu",
  "nhà phê bình",
  "nhà báo",
  "nhà văn",
  "nhà thơ",
  "thi sĩ",
  "văn sĩ",
  "triết gia",
  "học giả",
  "chí sĩ",
  "tiến sĩ",
  "giáo sư",
  "bác sĩ",
  "kỹ sư",
  "nhạc sĩ",
  "họa sĩ",
  "nghệ sĩ",
  "đạo diễn",
  "phò mã",
  "hoàng đế",
  "thái tổ",
  "thái tông",
  "vua",
  "chúa",
  "công chúa",
  "hoàng hậu",
  "bà",
  "ông",
];

const BUNDLED_MONTH_DATA = {
  "01": month01Raw,
  "02": month02Raw,
  "03": month03Raw,
  "04": month04Raw,
  "05": month05Raw,
  "06": month06Raw,
  "07": month07Raw,
  "08": month08Raw,
  "09": month09Raw,
  "10": month10Raw,
  "11": month11Raw,
  "12": month12Raw,
};

const graphCache = new Map();
let defaultGraphCache = null;

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

function isEmptyToken(raw) {
  if (raw === null || raw === undefined || raw === false) return true;
  if (typeof raw === "number") return !Number.isFinite(raw);
  const text = String(raw).trim();
  if (!text) return true;
  return EMPTY_VALUE_TOKENS.has(text.toLowerCase());
}

function cleanText(raw) {
  if (isEmptyToken(raw)) return "";
  return String(raw).trim();
}

function collapseSpaces(raw) {
  return String(raw ?? "")
    .normalize("NFC")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeViLower(raw) {
  return collapseSpaces(raw).toLocaleLowerCase("vi-VN");
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isUnicodeWordChar(ch) {
  if (!ch) return false;
  return /[\p{L}\p{N}\p{M}]/u.test(ch);
}

function isTitleOrUpperCaseWords(matchedSlice) {
  const words = collapseSpaces(matchedSlice)
    .split(/\s+/)
    .filter(Boolean);
  if (words.length < 2) return false;
  return words.every((word) => {
    const firstChar = Array.from(word)[0] || "";
    if (!/\p{L}/u.test(firstChar)) return false;
    return firstChar === firstChar.toLocaleUpperCase("vi-VN") && firstChar !== firstChar.toLocaleLowerCase("vi-VN");
  });
}

function normalizeSafeCoverUrl(rawCover) {
  const cleaned = cleanText(rawCover);
  if (!cleaned) return FALLBACK_FIGURE_AVATAR;
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  if (cleaned.startsWith("/images/history/")) return cleaned;
  if (cleaned.startsWith("/assets/")) return cleaned;
  if (cleaned.includes("..") || cleaned.includes("\\")) return FALLBACK_FIGURE_AVATAR;
  const rel = cleaned
    .replace(/^\/+/, "")
    .replace(/^public\/+/i, "")
    .replace(/^(?:images\/+history\/+)+/, "");
  if (!rel || !/^[a-z0-9/_-]+\.(webp|svg|png|jpe?g)$/i.test(rel)) {
    return FALLBACK_FIGURE_AVATAR;
  }
  return `/images/history/${rel}`;
}

function parseMonthDayFromRaw(rawDate, rawYear) {
  const dm = cleanText(rawDate);
  const yrStr = cleanText(rawYear);
  const parsedYear = /^\d{3,4}$/.test(yrStr) ? Number(yrStr) : null;

  if (!dm) {
    return { month: null, day: null, year: parsedYear };
  }

  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dm);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    if (isValidMonthDay(month, day)) {
      return { month, day, year };
    }
  }

  match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{3,4})$/.exec(dm);
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    if (isValidMonthDay(month, day)) {
      return { month, day, year };
    }
  }

  match = /^(\d{1,2})[/-](\d{1,2})$/.exec(dm);
  if (match) {
    const day = Number(match[1]);
    const month = Number(match[2]);
    if (isValidMonthDay(month, day)) {
      return { month, day, year: parsedYear };
    }
  }

  return { month: null, day: null, year: parsedYear };
}

function isValidMonthDay(month, day) {
  if (!Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(2024, month - 1, day));
  return probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
}

function clampDayForYear(year, month, day) {
  const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Math.max(1, Math.min(day, maxDay));
}

function resolveAnchorYear(options = {}) {
  const raw = options?.referenceYear ?? options?.anchorYear;
  if (raw !== undefined && raw !== null && /^\d{4}$/.test(String(raw))) {
    const n = Number(raw);
    if (n >= 1900 && n <= 2100) return n;
  }
  const anchored = readSsrAnchoredVietnamParts();
  return Number.isInteger(anchored?.year) ? anchored.year : 2026;
}

/**
 * Tạo liên kết `/lich-ngay/YYYY-MM-DD` hợp lệ cho một mốc ngày/tháng Dương lịch,
 * neo theo năm SSR an toàn để tránh hydration mismatch và tránh ngày không tồn tại (như 29/02 năm thường).
 */
export function buildAnchoredDayHref(month, day, options = {}) {
  const m = Number(month);
  const d = Number(day);
  if (!isValidMonthDay(m, d)) return "";
  const year = resolveAnchorYear(options);
  const safeDay = clampDayForYear(year, m, d);
  return `/lich-ngay/${String(year).padStart(4, "0")}-${pad2(m)}-${pad2(safeDay)}`;
}

/**
 * Tạo liên kết xem nhanh tới chuyên mục "Ngày Này Năm Xưa" trong Trung tâm Tiện Ích (`/tien-ich`),
 * đúng query param thật của `UtilitiesView` (`?tab=history&month=M&day=D`).
 */
export function buildHistoryUtilityHref({ month, day } = {}) {
  const m = Number(month);
  const d = Number(day);
  const params = new URLSearchParams();
  params.set("tab", "history");
  if (Number.isInteger(m) && m >= 1 && m <= 12) {
    params.set("month", String(m));
    if (Number.isInteger(d) && isValidMonthDay(m, d)) {
      params.set("day", String(d));
    }
  }
  return `/tien-ich?${params.toString()}`;
}

function stripLeadingHonorific(rawName) {
  let current = collapseSpaces(rawName);
  let changed = true;
  while (changed) {
    changed = false;
    const lower = current.toLocaleLowerCase("vi-VN");
    for (const prefix of HONORIFIC_PREFIXES) {
      if (lower.startsWith(`${prefix} `)) {
        const next = current.slice(prefix.length).trim();
        if (next) {
          current = next;
          changed = true;
          break;
        }
      }
    }
  }
  return current;
}

/**
 * Tách danh sách tên đầy đủ & biệt hiệu an toàn của một Danh nhân để đối chiếu tự động:
 * - Bắt buộc tối thiểu 2 từ (>= 5 ký tự) để TUYỆT ĐỐI không khớp nhầm tên ngắn 1 từ ("Sơn", "Thanh", "Kỷ"...).
 * - Tên 2 từ tách danh xưng (như "Bùi Kỷ", "Thiếu Sơn") yêu cầu viết hoa đầu từ trong văn bản gốc để chống khớp từ thường.
 */
export function extractFigureMatchTerms(rawFigure = {}) {
  const fullName = collapseSpaces(
    cleanText(rawFigure.ten ?? rawFigure.ho_ten ?? rawFigure.name ?? rawFigure.title)
  );
  if (!fullName) return [];

  const candidates = [];
  const seenNormalized = new Set();

  const pushTerm = (rawTerm, priority, forceProperCase = false) => {
    const text = collapseSpaces(rawTerm);
    if (!text) return;
    const normalized = normalizeViLower(text);
    if (!normalized || seenNormalized.has(normalized)) return;

    const words = normalized.split(/\s+/).filter(Boolean);
    const letterOnlyLen = normalized.replace(/[^\p{L}]/gu, "").length;
    if (words.length < 2 || letterOnlyLen < 4) return;

    seenNormalized.add(normalized);
    candidates.push({
      text,
      normalized,
      wordCount: words.length,
      priority,
      requireProperCase: forceProperCase || words.length === 2,
      regex: new RegExp(escapeRegExp(normalized), "giu"),
    });
  };

  // 1. Biệt hiệu / tên thật trong ngoặc đơn (ví dụ: "Nhà văn Thiếu Sơn (Lê Sĩ Quý)" -> "Lê Sĩ Quý")
  const parenRegex = /\(([^()]+)\)/g;
  let parenMatch;
  while ((parenMatch = parenRegex.exec(fullName)) !== null) {
    const inner = collapseSpaces(parenMatch[1]);
    if (inner) {
      pushTerm(inner, 70, false);
    }
  }

  // 2. Tên đầy đủ (không tính phần ngoặc đơn)
  const withoutParens = collapseSpaces(fullName.replace(/\([^()]*\)/g, " "));
  pushTerm(withoutParens, 85, false);

  // 3. Tên cốt lõi sau khi bỏ tiền tố danh xưng ("Đại tướng Nguyễn Chí Thanh" -> "Nguyễn Chí Thanh")
  const stripped = stripLeadingHonorific(withoutParens);
  if (stripped && stripped !== withoutParens) {
    pushTerm(stripped, 65, false);
  }

  // 4. Danh sách alias tường minh nếu dữ liệu tương lai có khai báo
  const rawAliases = rawFigure.aliases ?? rawFigure.biet_hieu ?? rawFigure.ten_khac;
  if (Array.isArray(rawAliases)) {
    for (const alias of rawAliases) {
      const cleanedAlias = cleanText(alias);
      if (cleanedAlias) pushTerm(cleanedAlias, 72, false);
    }
  }

  return candidates.sort((a, b) => b.priority - a.priority || b.normalized.length - a.normalized.length);
}

function formatShortFigureName(fullName) {
  const withoutParens = collapseSpaces(String(fullName || "").replace(/\([^()]*\)/g, " "));
  const stripped = stripLeadingHonorific(withoutParens);
  return stripped || withoutParens || String(fullName || "").trim();
}

function buildLifespanLabel(birth, death) {
  const formatPart = (part) => {
    if (part.month && part.day && part.year) {
      return `${pad2(part.day)}/${pad2(part.month)}/${part.year}`;
    }
    if (part.month && part.day) {
      return `${pad2(part.day)}/${pad2(part.month)}`;
    }
    if (part.year) return String(part.year);
    return "";
  };

  const bStr = formatPart(birth);
  const dStr = formatPart(death);
  if (bStr && dStr) return `Sinh: ${bStr} • Mất: ${dStr}`;
  if (bStr) return `Sinh: ${bStr}`;
  if (dStr) return `Mất: ${dStr}`;
  return "";
}

function extractFiguresArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw.figures)) return raw.figures;
  if (Array.isArray(raw.items)) return raw.items;
  if (Array.isArray(raw.data)) return raw.data;
  return [];
}

function normalizeCatalogFigure(raw) {
  if (!raw || typeof raw !== "object") return null;
  const slug = cleanText(raw.slug || raw.id);
  if (!slug || slug === "nhan-vat" || !HISTORY_SLUG_RE.test(slug)) return null;
  const id = cleanText(raw.id || slug) || slug;
  const name =
    cleanText(raw.ten ?? raw.ho_ten ?? raw.name ?? raw.title) || slug;
  const shortName = formatShortFigureName(name);
  const title = cleanText(
    raw.danh_hieu ?? raw.danhHieu ?? raw.vai_tro ?? raw.chuc_danh ?? raw.subtitle
  );
  const birth = parseMonthDayFromRaw(
    raw.ngay_sinh ?? raw.ngaySinh ?? raw.birth_date ?? raw.birthDate,
    raw.nam_sinh ?? raw.namSinh ?? raw.birth_year ?? raw.birthYear
  );
  const death = parseMonthDayFromRaw(
    raw.ngay_mat ?? raw.ngayMat ?? raw.death_date ?? raw.deathDate,
    raw.nam_mat ?? raw.namMat ?? raw.death_year ?? raw.deathYear
  );
  const era = buildLifespanLabel(birth, death);
  const coverImage = normalizeSafeCoverUrl(
    raw.coverUrl ?? raw.cover ?? raw.anh_bia ?? raw.image
  );
  const summary = cleanText(raw.mo_ta ?? raw.moTa ?? raw.summary ?? raw.description);
  const terms = extractFigureMatchTerms({ ...raw, ten: name });

  return {
    slug,
    id,
    name,
    shortName,
    title: title || era || "Danh nhân lịch sử Việt Nam",
    era,
    avatar: coverImage,
    coverImage,
    href: `/danh-nhan/${slug}`,
    birth,
    death,
    summary,
    terms,
  };
}

function toPublicFigureChip(figureNode, matchSource = "explicit") {
  return {
    slug: figureNode.slug,
    id: figureNode.id,
    name: figureNode.name,
    shortName: figureNode.shortName,
    title: figureNode.title,
    era: figureNode.era,
    avatar: figureNode.avatar,
    coverImage: figureNode.coverImage,
    href: figureNode.href,
    matchSource,
  };
}

function extractMonthDaysEntries(monthJson, fallbackMonthNum) {
  const out = [];
  if (!monthJson || typeof monthJson !== "object") return out;

  const rawDays = monthJson.days ?? monthJson.ngay ?? monthJson.items ?? monthJson;
  const monthNum = Number(monthJson.month) || fallbackMonthNum;

  if (Array.isArray(rawDays)) {
    for (const entry of rawDays) {
      if (!entry || typeof entry !== "object") continue;
      const key = cleanText(entry.dateKey || entry.date || entry.mmdd || entry.ngay);
      const parsed = parseMonthDayKey(key, monthNum);
      if (parsed) out.push({ ...parsed, entry });
    }
    return out;
  }

  if (rawDays && typeof rawDays === "object") {
    for (const [key, entry] of Object.entries(rawDays)) {
      if (key === "month" || key === "version" || key === "updatedAt") continue;
      if (!entry || typeof entry !== "object") continue;
      const parsed = parseMonthDayKey(key, monthNum);
      if (parsed) out.push({ ...parsed, entry });
    }
  }

  return out;
}

function parseMonthDayKey(rawKey, fallbackMonthNum) {
  const key = cleanText(rawKey);
  if (!key) return null;

  if (/^\d{1,2}$/.test(key) && Number.isInteger(fallbackMonthNum)) {
    const day = Number(key);
    if (isValidMonthDay(fallbackMonthNum, day)) {
      return { month: fallbackMonthNum, day };
    }
    return null;
  }

  const m = /^(\d{1,2})[-/](\d{1,2})$/.exec(key);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);

  if (Number.isInteger(fallbackMonthNum) && a === fallbackMonthNum && isValidMonthDay(a, b)) {
    return { month: a, day: b };
  }
  if (Number.isInteger(fallbackMonthNum) && b === fallbackMonthNum && isValidMonthDay(b, a)) {
    return { month: b, day: a };
  }
  if (isValidMonthDay(a, b)) {
    return { month: a, day: b };
  }
  return null;
}

function collectExplicitFigureKeys(eventItem) {
  if (!eventItem || typeof eventItem !== "object") return [];
  const keys = [];
  const pushRef = (ref) => {
    if (typeof ref === "string") {
      const cleaned = cleanText(ref);
      if (cleaned) keys.push(cleaned);
    } else if (ref && typeof ref === "object") {
      const cleaned = cleanText(ref.slug ?? ref.id ?? ref.figureId ?? ref.figure_id);
      if (cleaned) keys.push(cleaned);
    }
  };

  for (const field of [
    "figureIds",
    "figure_ids",
    "figureSlugs",
    "figures",
    "nhan_vat",
    "relatedFigureSlugs",
  ]) {
    if (Array.isArray(eventItem[field])) {
      for (const ref of eventItem[field]) pushRef(ref);
    }
  }

  const isFigureLike =
    eventItem.kind === "figure" ||
    eventItem.type === "figure" ||
    eventItem.isEvent === false ||
    eventItem.source === "figure_milestone";
  if (isFigureLike) {
    pushRef(eventItem.slug);
    pushRef(eventItem.id);
    pushRef(eventItem.figureSlug);
  }

  if (typeof eventItem.profileHref === "string") {
    const m = /^\/danh-nhan\/([a-z0-9-]+)$/.exec(eventItem.profileHref.trim());
    if (m) keys.push(m[1]);
  }

  return keys;
}

function collectSearchableTextSegments(eventItem) {
  if (!eventItem || typeof eventItem !== "object") return [];
  const fields = [
    eventItem.title,
    eventItem.name,
    eventItem.caption,
    eventItem.occasion,
    eventItem.summary,
    eventItem.moTa,
    eventItem.description,
    eventItem.quote,
    eventItem.quoteAuthor,
    eventItem.quote_author,
  ];
  const segments = [];
  for (const val of fields) {
    const text = collapseSpaces(cleanText(val));
    if (text) segments.push(text);
  }
  return segments;
}

/**
 * Kiểm tra khớp tên danh nhân theo ranh giới từ Unicode tiếng Việt (chống khớp chuỗi con vô lý).
 */
function findBestTermMatchInSegments(figureNode, segments) {
  if (!figureNode?.terms?.length || !segments.length) return null;

  let best = null;
  for (let segIdx = 0; segIdx < segments.length; segIdx += 1) {
    const original = segments[segIdx];
    const lowered = original.toLocaleLowerCase("vi-VN");

    for (const term of figureNode.terms) {
      let searchFrom = 0;
      while (searchFrom < lowered.length) {
        const idx = lowered.indexOf(term.normalized, searchFrom);
        if (idx === -1) break;
        const endIdx = idx + term.normalized.length;
        const prevChar = idx > 0 ? lowered[idx - 1] : "";
        const nextChar = endIdx < lowered.length ? lowered[endIdx] : "";

        if (!isUnicodeWordChar(prevChar) && !isUnicodeWordChar(nextChar)) {
          const originalSlice = original.slice(idx, endIdx);
          if (!term.requireProperCase || isTitleOrUpperCaseWords(originalSlice)) {
            const score = term.priority + (segIdx === 0 ? 10 : 0);
            if (!best || score > best.score || (score === best.score && idx < best.position)) {
              best = {
                score,
                position: segIdx * 10000 + idx,
                term: term.text,
              };
            }
            break;
          }
        }
        searchFrom = idx + 1;
      }
    }
  }
  return best;
}

function matchFiguresAgainstIndex(eventItem, figureIndex, maxFigures = 4) {
  if (!eventItem || typeof eventItem !== "object") return [];

  const matchedMap = new Map();

  // Ưu tiên 1: Khóa ngoại ID / slug tường minh (đối chiếu 100% với validSlugSet)
  const explicitKeys = collectExplicitFigureKeys(eventItem);
  explicitKeys.forEach((key, idx) => {
    const fig = figureIndex.byKey.get(key);
    if (!fig) return;
    if (!matchedMap.has(fig.slug)) {
      matchedMap.set(fig.slug, {
        figure: fig,
        score: 200,
        position: idx,
        matchSource: "explicit",
      });
    }
  });

  // Ưu tiên 2: Đối chiếu tên đầy đủ / danh hiệu đặc thù với ranh giới từ chuẩn Unicode tiếng Việt
  // (Riêng mốc ngày sinh/ngày mất/pinned_date cá nhân chỉ gắn đúng danh nhân chủ sở hữu để tránh nhiễu chéo)
  if (eventItem.source !== "figure_milestone" && eventItem.source !== "month_day") {
    const segments = collectSearchableTextSegments(eventItem);
    if (segments.length > 0) {
      for (let fIdx = 0; fIdx < figureIndex.list.length; fIdx += 1) {
        const fig = figureIndex.list[fIdx];
        if (matchedMap.has(fig.slug)) continue;
        const hit = findBestTermMatchInSegments(fig, segments);
        if (hit) {
          matchedMap.set(fig.slug, {
            figure: fig,
            score: hit.score,
            position: 1000 + hit.position,
            matchSource: "text",
          });
        }
      }
    }
  }

  const explicitCount = Array.from(matchedMap.values()).filter(
    (entry) => entry.matchSource === "explicit"
  ).length;
  const limit = Number.isInteger(maxFigures)
    ? Math.max(0, Math.max(maxFigures, explicitCount))
    : Math.max(DEFAULT_MAX_RELATED_FIGURES, explicitCount);
  return Array.from(matchedMap.values())
    .sort((a, b) => b.score - a.score || a.position - b.position || a.figure.slug.localeCompare(b.figure.slug))
    .slice(0, limit)
    .map((entry) => toPublicFigureChip(entry.figure, entry.matchSource));
}

function normalizeMonthsInput(monthsDataOption) {
  if (!monthsDataOption) return BUNDLED_MONTH_DATA;
  if (Array.isArray(monthsDataOption)) {
    const obj = {};
    monthsDataOption.forEach((item, idx) => {
      if (item && typeof item === "object") {
        const key = pad2(item.month || idx + 1);
        obj[key] = item;
      }
    });
    return obj;
  }
  return monthsDataOption;
}

function buildRelationGraph(options = {}) {
  const isDefault =
    !options.figures && !options.monthsData && !options.worldEvents;

  if (isDefault && !options.bypassCache && defaultGraphCache) {
    return defaultGraphCache;
  }

  const rawFigures = extractFiguresArray(options.figures ?? webFiguresRaw);
  const figureList = [];
  const bySlug = new Map();
  const byKey = new Map();

  for (const rawFig of rawFigures) {
    const normalized = normalizeCatalogFigure(rawFig);
    if (!normalized || bySlug.has(normalized.slug)) continue;
    figureList.push(normalized);
    bySlug.set(normalized.slug, normalized);
    byKey.set(normalized.slug, normalized);
    if (normalized.id) byKey.set(normalized.id, normalized);
  }

  const figureIndex = {
    list: figureList,
    bySlug,
    byKey,
    validSlugSet: new Set(bySlug.keys()),
  };

  const monthsMap = normalizeMonthsInput(options.monthsData);
  const worldEventsList = Array.isArray(options.worldEvents ?? worldEventsRaw)
    ? options.worldEvents ?? worldEventsRaw
    : [];

  // Map lưu thông tin ngày trong month-*.json để làm giàu mô tả cho mốc sinh/mất trùng ngày
  const monthDayMetaMap = new Map();
  const catalogEvents = [];
  const seenEventKeys = new Set();

  const pushCatalogEvent = (node) => {
    if (!node || !node.eventKey || seenEventKeys.has(node.eventKey)) return;
    seenEventKeys.add(node.eventKey);
    catalogEvents.push(node);
  };

  // 1. Nạp dữ liệu các tháng (month-01..12)
  const monthKeys = Object.keys(monthsMap).sort();
  for (const mKey of monthKeys) {
    const monthJson = monthsMap[mKey];
    const fallbackMonthNum = Number(mKey) || Number(monthJson?.month) || 1;
    const dayEntries = extractMonthDaysEntries(monthJson, fallbackMonthNum);

    for (const { month, day, entry } of dayEntries) {
      const mmdd = `${pad2(month)}-${pad2(day)}`;
      const ddmm = `${pad2(day)}/${pad2(month)}`;
      const dayTitle = cleanText(entry.title ?? entry.tieu_de);
      const daySummary = cleanText(entry.summary ?? entry.mo_ta ?? entry.description);

      const rawDayFigRefs = [];
      if (Array.isArray(entry.figureIds)) rawDayFigRefs.push(...entry.figureIds);
      if (Array.isArray(entry.figures)) rawDayFigRefs.push(...entry.figures);
      if (Array.isArray(entry.nhan_vat)) rawDayFigRefs.push(...entry.nhan_vat);

      const validDayFigureSlugs = [];
      for (const ref of rawDayFigRefs) {
        const refKey =
          typeof ref === "string"
            ? cleanText(ref)
            : ref && typeof ref === "object"
              ? cleanText(ref.slug ?? ref.id ?? ref.figureId ?? ref.figure_id)
              : "";
        const found = refKey ? byKey.get(refKey) : null;
        if (found && !validDayFigureSlugs.includes(found.slug)) {
          validDayFigureSlugs.push(found.slug);
        }
      }

      monthDayMetaMap.set(mmdd, {
        month,
        day,
        mmdd,
        ddmm,
        title: dayTitle,
        summary: daySummary,
        figureSlugs: validDayFigureSlugs,
      });

      // Các sự kiện lịch sử trong ngày
      const rawEvents = Array.isArray(entry.events)
        ? entry.events
        : Array.isArray(entry.su_kien)
          ? entry.su_kien
          : [];

      rawEvents.forEach((rawEv, idx) => {
        if (!rawEv || typeof rawEv !== "object") return;
        const id = cleanText(rawEv.id || rawEv.slug) || `month-${mmdd}-ev-${idx + 1}`;
        const rawYear = cleanText(rawEv.year ?? rawEv.nam);
        const year = /^\d{1,4}$/.test(rawYear) ? Number(rawYear) : null;
        const title =
          cleanText(rawEv.title ?? rawEv.ten ?? rawEv.tieu_de) || `Sự kiện lịch sử ngày ${ddmm}`;
        const summary = cleanText(
          rawEv.summary ?? rawEv.mo_ta ?? rawEv.noi_dung ?? rawEv.description
        );
        const category = cleanText(rawEv.category ?? rawEv.loai ?? rawEv.phan_loai) || "Sự kiện lịch sử";

        const rawEvFigs = [];
        if (Array.isArray(rawEv.figureIds)) rawEvFigs.push(...rawEv.figureIds);
        if (Array.isArray(rawEv.figure_ids)) rawEvFigs.push(...rawEv.figure_ids);
        if (Array.isArray(rawEv.figureSlugs)) rawEvFigs.push(...rawEv.figureSlugs);
        if (Array.isArray(rawEv.relatedFigureSlugs)) rawEvFigs.push(...rawEv.relatedFigureSlugs);
        if (Array.isArray(rawEv.figures)) rawEvFigs.push(...rawEv.figures);

        pushCatalogEvent({
          id,
          eventKey: `month-event:${id}`,
          kind: "event",
          milestoneLabel: "Sự kiện lịch sử",
          source: "month_event",
          month,
          day,
          year,
          mmdd,
          ddmm,
          title,
          summary,
          category,
          figureIds: rawEvFigs,
        });
      });

      // Bản ghi tổng quan ngày kỷ niệm khi gắn tường minh tới nhân vật nhưng không trùng ngày sinh/mất
      for (const figSlug of validDayFigureSlugs) {
        const fig = bySlug.get(figSlug);
        if (!fig) continue;
        const isBirthDay = fig.birth.month === month && fig.birth.day === day;
        const isDeathDay = fig.death.month === month && fig.death.day === day;
        if (!isBirthDay && !isDeathDay) {
          pushCatalogEvent({
            id: `day-commemoration-${figSlug}-${mmdd}`,
            eventKey: `month-day:${figSlug}:${mmdd}`,
            kind: "commemoration",
            milestoneLabel: "Sự kiện lịch sử",
            source: "month_day",
            month,
            day,
            year: null,
            mmdd,
            ddmm,
            title: dayTitle || `Ngày kỷ niệm lịch sử ${ddmm} gắn với ${fig.name}`,
            summary: daySummary || fig.summary,
            category: "Ngày này năm xưa",
            figureIds: [figSlug],
          });
        }
      }
    }
  }

  // 2. Nạp sự kiện từ world-events.json
  worldEventsList.forEach((rawEv, idx) => {
    if (!rawEv || typeof rawEv !== "object") return;
    const month = Number(rawEv.date?.month ?? rawEv.month);
    const day = Number(rawEv.date?.day ?? rawEv.day);
    if (!isValidMonthDay(month, day)) return;
    const rawYear = rawEv.date?.year ?? rawEv.year;
    const year = Number.isInteger(Number(rawYear)) && Number(rawYear) > 0 ? Number(rawYear) : null;
    const id = cleanText(rawEv.id || rawEv.slug) || `world-event-${idx + 1}`;
    const mmdd = `${pad2(month)}-${pad2(day)}`;
    const ddmm = `${pad2(day)}/${pad2(month)}`;
    const title = cleanText(rawEv.title ?? rawEv.name ?? rawEv.ten) || `Sự kiện lịch sử ${ddmm}`;
    const summary = cleanText(rawEv.summary ?? rawEv.caption ?? rawEv.quote);
    const rawEvFigs = [];
    if (Array.isArray(rawEv.figureIds)) rawEvFigs.push(...rawEv.figureIds);
    if (Array.isArray(rawEv.figure_ids)) rawEvFigs.push(...rawEv.figure_ids);

    pushCatalogEvent({
      id,
      eventKey: `world-event:${id}`,
      kind: "event",
      milestoneLabel: "Sự kiện lịch sử",
      source: "world_event",
      month,
      day,
      year,
      mmdd,
      ddmm,
      title,
      caption: cleanText(rawEv.caption),
      summary,
      quote: cleanText(rawEv.quote),
      quoteAuthor: cleanText(rawEv.quote_author),
      category: rawEv.scope === "world" ? "Lịch sử Thế giới" : "Sự kiện lịch sử",
      figureIds: rawEvFigs,
    });
  });

  // 3. Nạp các mốc Ngày sinh & Ngày mất hợp lệ của từng Danh nhân (làm giàu bằng bối cảnh month-*.json nếu có)
  for (const fig of figureList) {
    if (isValidMonthDay(fig.birth.month, fig.birth.day)) {
      const mmdd = `${pad2(fig.birth.month)}-${pad2(fig.birth.day)}`;
      const ddmm = `${pad2(fig.birth.day)}/${pad2(fig.birth.month)}`;
      const dayMeta = monthDayMetaMap.get(mmdd);
      const dateStr = fig.birth.year ? `${ddmm}/${fig.birth.year}` : ddmm;

      pushCatalogEvent({
        id: `milestone-birth-${fig.slug}`,
        eventKey: `milestone:birth:${fig.slug}`,
        kind: "birth",
        milestoneLabel: "Ngày sinh",
        source: "figure_milestone",
        month: fig.birth.month,
        day: fig.birth.day,
        year: fig.birth.year,
        mmdd,
        ddmm,
        title: `Kỷ niệm ngày sinh ${fig.name} (${dateStr})`,
        summary:
          dayMeta?.summary ||
          fig.summary ||
          `Ngày ${ddmm} Dương lịch ghi dấu ngày sinh của ${fig.name}.`,
        category: dayMeta?.title || "Dấu mốc tiểu sử",
        figureIds: [fig.slug],
      });
    }

    if (isValidMonthDay(fig.death.month, fig.death.day)) {
      const mmdd = `${pad2(fig.death.month)}-${pad2(fig.death.day)}`;
      const ddmm = `${pad2(fig.death.day)}/${pad2(fig.death.month)}`;
      const dayMeta = monthDayMetaMap.get(mmdd);
      const dateStr = fig.death.year ? `${ddmm}/${fig.death.year}` : ddmm;

      pushCatalogEvent({
        id: `milestone-death-${fig.slug}`,
        eventKey: `milestone:death:${fig.slug}`,
        kind: "death",
        milestoneLabel: "Ngày mất",
        source: "figure_milestone",
        month: fig.death.month,
        day: fig.death.day,
        year: fig.death.year,
        mmdd,
        ddmm,
        title: `Tưởng niệm ngày mất ${fig.name} (${dateStr})`,
        summary:
          dayMeta?.summary ||
          fig.summary ||
          `Ngày ${ddmm} Dương lịch là ngày tưởng niệm ${fig.name}.`,
        category: dayMeta?.title || "Dấu mốc tiểu sử",
        figureIds: [fig.slug],
      });
    }
  }

  // 4. Xây đồ thị 2 chiều Nhiều-Nhiều đối xứng tuyệt đối từ cùng một hàm khớp
  const eventToFigures = new Map();
  const figureToEvents = new Map();
  for (const fig of figureList) {
    figureToEvents.set(fig.slug, []);
  }

  for (const evNode of catalogEvents) {
    const matchedFigures = matchFiguresAgainstIndex(evNode, figureIndex, DEFAULT_MAX_RELATED_FIGURES);
    const matchedSlugs = matchedFigures.map((f) => f.slug);
    eventToFigures.set(evNode.eventKey, matchedFigures);

    const enrichedNode = {
      ...evNode,
      relatedFigureSlugs: matchedSlugs,
      figureIds: Array.from(new Set([...(evNode.figureIds || []), ...matchedSlugs])),
    };

    for (const figChip of matchedFigures) {
      const bucket = figureToEvents.get(figChip.slug);
      if (bucket) {
        bucket.push(enrichedNode);
      }
    }
  }

  const graph = {
    figureIndex,
    catalogEvents,
    eventToFigures,
    figureToEvents,
  };

  if (isDefault && !options.bypassCache) {
    defaultGraphCache = graph;
  }
  return graph;
}

export function clearHistoryRelationsCache() {
  defaultGraphCache = null;
  graphCache.clear();
}

export function getValidFigureSlugSet(options = {}) {
  const graph = buildRelationGraph(options);
  return new Set(graph.figureIndex.validSlugSet);
}

/**
 * Chiều 2 (Sự kiện -> Danh nhân):
 * Trả về danh sách tối đa `maxFigures` (mặc định 4) danh nhân CÓ HỒ SƠ THẬT trên `/danh-nhan/[slug]`
 * gắn với sự kiện `eventItem` (đối chiếu 100% với kho slug hợp lệ -> 0 link 404).
 */
export function getRelatedFiguresForEvent(eventItem, options = {}) {
  if (!eventItem || typeof eventItem !== "object") return [];
  const graph = buildRelationGraph(options);
  const maxFigures = Number.isInteger(options.maxFigures)
    ? Math.max(0, Math.min(8, options.maxFigures))
    : DEFAULT_MAX_RELATED_FIGURES;

  // Nếu eventItem mang sẵn eventKey thuộc đồ thị đã tính -> tái sử dụng kết quả đã memoize (bảo đảm đối xứng tuyệt đối)
  if (eventItem.eventKey && graph.eventToFigures.has(eventItem.eventKey)) {
    const cached = graph.eventToFigures.get(eventItem.eventKey);
    const effectiveLimit =
      options.maxFigures !== undefined
        ? maxFigures
        : Math.max(DEFAULT_MAX_RELATED_FIGURES, cached.length);
    return cached.slice(0, effectiveLimit);
  }

  return matchFiguresAgainstIndex(eventItem, graph.figureIndex, maxFigures);
}

const KIND_SORT_WEIGHT = {
  birth: 0,
  death: 1,
  event: 2,
  commemoration: 3,
};

/**
 * Chiều 1 (Danh nhân -> Sự kiện & Dấu mốc lịch sử):
 * Trả về danh sách sự kiện lịch sử & dấu mốc sinh/mất gắn với `figureSlug`,
 * kèm link `/lich-ngay/YYYY-MM-DD` (năm neo an toàn SSR) và link `/tien-ich?tab=history&month=M&day=D`.
 */
export function getRelatedEventsForFigure(figureSlug, options = {}) {
  const slug = cleanText(figureSlug);
  if (!slug || !HISTORY_SLUG_RE.test(slug)) return [];

  const graph = buildRelationGraph(options);
  if (!graph.figureIndex.validSlugSet.has(slug)) return [];

  const includeLifeMilestones = options.includeLifeMilestones !== false;
  const maxEvents = Number.isInteger(options.maxEvents) ? Math.max(1, options.maxEvents) : 24;
  const anchorYear = resolveAnchorYear(options);

  const rawList = graph.figureToEvents.get(slug) || [];
  const filtered = includeLifeMilestones
    ? rawList
    : rawList.filter((ev) => ev.source !== "figure_milestone");

  const sorted = [...filtered].sort((a, b) => {
    const wa = KIND_SORT_WEIGHT[a.kind] ?? 9;
    const wb = KIND_SORT_WEIGHT[b.kind] ?? 9;
    if (wa !== wb) return wa - wb;
    if (a.month !== b.month) return a.month - b.month;
    if (a.day !== b.day) return a.day - b.day;
    return (a.year || 0) - (b.year || 0);
  });

  return sorted.slice(0, maxEvents).map((ev) => {
    const dayHref = buildAnchoredDayHref(ev.month, ev.day, { referenceYear: anchorYear });
    const utilityHref = buildHistoryUtilityHref({ month: ev.month, day: ev.day });
    const dateLabel = ev.year ? `${ev.ddmm}/${ev.year}` : ev.ddmm;
    const solarBadge = `Ngày ${pad2(ev.day)} tháng ${pad2(ev.month)} Dương lịch`;

    return {
      id: ev.id,
      eventKey: ev.eventKey,
      kind: ev.kind,
      milestoneLabel: ev.milestoneLabel,
      source: ev.source,
      title: ev.title,
      summary: ev.summary,
      category: ev.category,
      month: ev.month,
      day: ev.day,
      year: ev.year,
      mmdd: ev.mmdd,
      ddmm: ev.ddmm,
      dateLabel,
      solarBadge,
      dayHref,
      utilityHref,
      figureIds: [...ev.figureIds],
      relatedFigureSlugs: [...ev.relatedFigureSlugs],
    };
  });
}

/**
 * Thống kê toàn cảnh đồ thị liên kết chéo 2 chiều Nhiều-Nhiều (phục vụ kiểm thử & báo cáo SEO).
 */
export function getHistoryRelationGraphStats(options = {}) {
  const graph = buildRelationGraph(options);
  let figureToEventLinks = 0;
  let eventToFigureLinks = 0;

  for (const events of graph.figureToEvents.values()) {
    figureToEventLinks += events.length;
  }
  for (const figs of graph.eventToFigures.values()) {
    eventToFigureLinks += figs.length;
  }

  return {
    figureCount: graph.figureIndex.list.length,
    eventNodeCount: graph.catalogEvents.length,
    figureToEventLinks,
    eventToFigureLinks,
    validSlugs: Array.from(graph.figureIndex.validSlugSet),
  };
}
