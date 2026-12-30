import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

const DEFAULT_SOURCE_DIR = path.resolve(REPO_ROOT, "../lichphongthuy2");
const TARGET_DATA_DIR = path.resolve(REPO_ROOT, "apps/web/src/data/history");
const TARGET_MONTHS_DIR = path.join(TARGET_DATA_DIR, "months");
const TARGET_PUBLIC_HISTORY_DIR = path.resolve(REPO_ROOT, "apps/web/public/images/history");

const VALID_IMAGE_EXT_RE = /\.(webp|jpe?g|png)$/i;
const EXT_PRIORITY = { ".webp": 0, ".jpg": 1, ".jpeg": 2, ".png": 3 };
const SIZE_WARN_MB = 80;

const EMPTY_STRINGS = new Set([
  "",
  "không có",
  "khong co",
  "chưa rõ",
  "chua ro",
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

const HONORIFIC_SLUG_PREFIXES = [
  "hung-dao-dai-vuong",
  "tay-dinh-vuong",
  "phat-hoang",
  "hoang-de",
  "chu-tich-nuoc",
  "chu-tich",
  "thu-tuong",
  "tong-bi-thu",
  "dai-tuong",
  "thuong-tuong",
  "trung-tuong",
  "thieu-tuong",
  "tuong-quan",
  "danh-tuong",
  "anh-hung",
  "giao-su",
  "tien-si",
  "triet-gia",
  "hoc-gia",
  "chi-si",
  "nhac-si",
  "hoa-si",
  "nghe-si-nhan-dan",
  "nsnd",
  "nsut",
  "nghe-si",
  "nha-van",
  "nha-tho",
  "nha-bao",
  "nha-su-hoc",
  "bac-si",
  "ky-su",
  "pho-ma",
  "vua",
  "chua",
  "cong-chua",
  "hoang-hau",
  "quan-vuong",
  "de-tham",
];

const STOP_WORDS = new Set([
  "ngay",
  "thang",
  "nam",
  "cua",
  "va",
  "tai",
  "ve",
  "cho",
  "voi",
  "trong",
  "lan",
  "thu",
  "thanh",
  "pho",
  "nuoc",
  "viet",
  "nam",
  "cuoc",
  "su",
  "kien",
  "vua",
  "chu",
  "tich",
  "hoang",
  "de",
  "nha",
  "dai",
  "cong",
]);

const TAG_CATEGORY_MAP = {
  military: "Quân sự & Bảo vệ Tổ quốc",
  diplomacy: "Ngoại giao & Hội nhập",
  economy: "Kinh tế & Phát triển",
  revolutionary: "Cách mạng & Độc lập",
  politics: "Chính trị & Nhà nước",
  culture: "Văn hóa & Di sản",
  literature: "Văn học & Nghệ thuật",
  music: "Âm nhạc & Nghệ thuật",
  science: "Khoa học & Giáo dục",
  education: "Khoa học & Giáo dục",
  society: "Xã hội & Đời sống",
  law: "Hiến định & Pháp chế",
  sport: "Thể thao & Văn hóa",
};

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

function isEmptyVal(val) {
  if (val === null || val === undefined || val === false) return true;
  if (typeof val === "number") return !Number.isFinite(val);
  const text = String(val).trim();
  if (!text) return true;
  return EMPTY_STRINGS.has(text.toLowerCase());
}

function cleanStr(val) {
  if (isEmptyVal(val)) return "";
  return String(val).trim();
}

export function slugifyVietnamese(raw) {
  const text = String(raw ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-");
  return text;
}

function isValidMonthDay(month, day) {
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(2024, m - 1, d));
  return probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d;
}

function parseSafeYear(val) {
  if (isEmptyVal(val)) return null;
  const n = Number(val);
  if (!Number.isInteger(n) || n <= 0 || n > 2200) return null;
  return n;
}

function sanitizeDateObject(rawDate) {
  if (!rawDate || typeof rawDate !== "object") return null;
  const m = Number(rawDate.month);
  const d = Number(rawDate.day);
  const y = parseSafeYear(rawDate.year);
  const hasValidMD = isValidMonthDay(m, d);
  if (!hasValidMD && y === null) return null;

  const day = hasValidMD ? d : null;
  const month = hasValidMD ? m : null;
  const rawDisplay = cleanStr(rawDate.display);
  const display =
    rawDisplay ||
    (hasValidMD && y !== null
      ? `${pad2(day)}/${pad2(month)}/${y}`
      : hasValidMD
        ? `${pad2(day)}/${pad2(month)}`
        : String(y));

  return { day, month, year: y, display };
}

function sanitizePinnedDate(rawPinned) {
  if (!rawPinned || typeof rawPinned !== "object") return null;
  const m = Number(rawPinned.month);
  const d = Number(rawPinned.day);
  if (!isValidMonthDay(m, d)) return null;
  const out = { day: d, month: m };
  const y = parseSafeYear(rawPinned.year);
  if (y !== null) out.year = y;
  return out;
}

function sanitizeSources(rawSources) {
  if (!Array.isArray(rawSources)) return [];
  const cleaned = [];
  for (const src of rawSources) {
    if (!src) continue;
    if (typeof src === "string") {
      const name = cleanStr(src);
      if (name) cleaned.push({ type: "reference", name, url: null });
    } else if (typeof src === "object") {
      const name = cleanStr(src.name ?? src.title);
      if (!name) continue;
      cleaned.push({
        type: cleanStr(src.type) || "reference",
        name,
        url: cleanStr(src.url) || null,
      });
    }
  }
  return cleaned;
}

function formatSourcesSummary(sourcesArr) {
  const seen = new Set();
  const names = [];
  for (const item of sourcesArr) {
    const name = cleanStr(typeof item === "string" ? item : item?.name);
    if (!name) continue;
    const key = name.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      names.push(name);
    }
  }
  return names.join(" • ");
}

function stripHonorificSlugs(slug) {
  let cur = slug;
  let changed = true;
  while (changed) {
    changed = false;
    for (const prefix of HONORIFIC_SLUG_PREFIXES) {
      if (cur.startsWith(`${prefix}-`) && cur.length > prefix.length + 1) {
        cur = cur.slice(prefix.length + 1);
        changed = true;
        break;
      }
    }
  }
  return cur;
}

function extractNameAliasesSlugs(rawName) {
  const text = String(rawName ?? "");
  const out = [];
  const parenRe = /\(([^()]+)\)/g;
  let m;
  while ((m = parenRe.exec(text)) !== null) {
    const slug = slugifyVietnamese(m[1]);
    if (slug) out.push(slug);
  }
  const withoutParens = slugifyVietnamese(text.replace(/\([^()]*\)/g, " "));
  if (withoutParens) {
    out.push(withoutParens);
    const stripped = stripHonorificSlugs(withoutParens);
    if (stripped && stripped !== withoutParens) out.push(stripped);
  }
  return Array.from(new Set(out));
}

function resolveEventCategory(ev) {
  if (String(ev.scope || "").toLowerCase() === "world") {
    return "Lịch sử Thế giới";
  }
  const tags = Array.isArray(ev.tags) ? ev.tags : [];
  for (const tag of tags) {
    const key = String(tag || "").trim().toLowerCase();
    if (TAG_CATEGORY_MAP[key]) return TAG_CATEGORY_MAP[key];
  }
  return "Lịch sử Việt Nam";
}

/**
 * Quét đệ quy các file ảnh hợp lệ trong một thư mục gốc, trả về danh sách tệp vật lý
 * và nhóm theo ảnh logic (gộp các bản trùng định dạng .jpg/.jpeg/.webp/_converted.webp).
 */
function scanSourceImages(sourceDir) {
  const roots = [
    { root: "calendar-covers", absDir: path.join(sourceDir, "assets/images/calendar-covers") },
    { root: "figures", absDir: path.join(sourceDir, "assets/images/figures") },
    { root: "events", absDir: path.join(sourceDir, "assets/images/events") },
  ];

  const rawFiles = [];

  function walk(dir, rootName, rootAbs) {
    if (!fs.existsSync(dir)) return;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const ent of entries) {
      if (ent.name === ".history" || ent.name === "videos") continue;
      const fullPath = path.join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(fullPath, rootName, rootAbs);
      } else if (ent.isFile() && VALID_IMAGE_EXT_RE.test(ent.name)) {
        const stat = fs.statSync(fullPath);
        const relInsideRoot = path.relative(rootAbs, fullPath).replace(/\\/g, "/");
        const relDir = path.relative(rootAbs, path.dirname(fullPath)).replace(/\\/g, "/");
        const ext = path.extname(ent.name).toLowerCase();
        const stem = ent.name.slice(0, -ext.length);
        const baseStem = stem.replace(/_converted$/i, "");
        const normStem = slugifyVietnamese(baseStem);
        const exactNoExt = `${rootName}/${relInsideRoot.slice(0, -ext.length)}`;

        rawFiles.push({
          root: rootName,
          fullPath,
          relWithRoot: `${rootName}/${relInsideRoot}`,
          relDir: relDir === "." ? "" : relDir,
          fileName: ent.name,
          ext,
          stem,
          baseStem,
          normStem,
          exactNoExt,
          size: stat.size,
        });
      }
    }
  }

  for (const { root, absDir } of roots) {
    walk(absDir, root, absDir);
  }

  // Nhóm các phiên bản trùng định dạng (.jpg / .webp / _converted.webp) thành 1 ảnh logic
  // Chọn file dung lượng nhỏ nhất (tie-break theo ưu tiên .webp -> .jpg -> .jpeg -> .png)
  const logicalMap = new Map();
  for (const file of rawFiles) {
    const groupKey = `${file.root}/${file.relDir.toLowerCase()}/${file.normStem}`;
    if (!logicalMap.has(groupKey)) {
      logicalMap.set(groupKey, []);
    }
    logicalMap.get(groupKey).push(file);
  }

  const logicalImages = [];
  const exactCaseIndex = new Map();
  const exactCiIndex = new Map();

  for (const [groupKey, variants] of logicalMap.entries()) {
    const sorted = [...variants].sort((a, b) => {
      if (a.size !== b.size) return a.size - b.size;
      return (EXT_PRIORITY[a.ext] ?? 9) - (EXT_PRIORITY[b.ext] ?? 9);
    });
    const best = sorted[0];
    const entry = {
      groupKey,
      best,
      variants: sorted,
      root: best.root,
      relDir: best.relDir,
      relDirLower: best.relDir.toLowerCase(),
      normStem: best.normStem,
      tokens: new Set(best.normStem.split("-").filter(Boolean)),
    };
    logicalImages.push(entry);

    for (const v of sorted) {
      if (!exactCaseIndex.has(v.exactNoExt)) {
        exactCaseIndex.set(v.exactNoExt, entry);
      }
      if (!exactCaseIndex.has(v.relWithRoot)) {
        exactCaseIndex.set(v.relWithRoot, entry);
      }
      const ciNoExt = v.exactNoExt.toLowerCase();
      const ciWithExt = v.relWithRoot.toLowerCase();
      if (!exactCiIndex.has(ciNoExt)) exactCiIndex.set(ciNoExt, entry);
      if (!exactCiIndex.has(ciWithExt)) exactCiIndex.set(ciWithExt, entry);
    }
  }

  return {
    rawFilesCount: rawFiles.length,
    logicalImages,
    exactCaseIndex,
    exactCiIndex,
  };
}

function buildDateTokensForFigure(fig) {
  const tokens = [];
  if (isValidMonthDay(fig.birth?.month, fig.birth?.day) && parseSafeYear(fig.birth?.year)) {
    tokens.push(`${pad2(fig.birth.day)}-${pad2(fig.birth.month)}-${parseSafeYear(fig.birth.year)}`);
  }
  if (isValidMonthDay(fig.death?.month, fig.death?.day) && parseSafeYear(fig.death?.year)) {
    tokens.push(`${pad2(fig.death.day)}-${pad2(fig.death.month)}-${parseSafeYear(fig.death.year)}`);
  }
  return tokens;
}

function buildDateTokensForEvent(ev) {
  const tokens = [];
  if (isValidMonthDay(ev.date?.month, ev.date?.day) && parseSafeYear(ev.date?.year)) {
    tokens.push(`${pad2(ev.date.day)}-${pad2(ev.date.month)}-${parseSafeYear(ev.date.year)}`);
  }
  return tokens;
}

function narrowCandidatesByDates(candidates, dateTokens) {
  if (candidates.length <= 1 || dateTokens.length === 0) return candidates;
  const narrowed = candidates.filter((img) =>
    dateTokens.some((dt) => img.normStem.includes(dt))
  );
  return narrowed.length > 0 ? narrowed : candidates;
}

function matchCoverImage(record, kind, imageIndex) {
  const rawCover = cleanStr(record.media?.cover)
    .replace(/^\.?\/?assets\/images\//i, "")
    .replace(/^\/+/, "");

  if (!rawCover) {
    return { matched: null, tier: "empty", rawCover: "" };
  }

  // Tier 1: Exact path match (case-sensitive -> case-insensitive)
  const rawNoExt = rawCover.replace(VALID_IMAGE_EXT_RE, "");
  if (imageIndex.exactCaseIndex.has(rawCover)) {
    return { matched: imageIndex.exactCaseIndex.get(rawCover), tier: "exact-cs", rawCover };
  }
  if (imageIndex.exactCaseIndex.has(rawNoExt)) {
    return { matched: imageIndex.exactCaseIndex.get(rawNoExt), tier: "exact-cs", rawCover };
  }
  if (imageIndex.exactCiIndex.has(rawCover.toLowerCase())) {
    return { matched: imageIndex.exactCiIndex.get(rawCover.toLowerCase()), tier: "exact-ci", rawCover };
  }
  if (imageIndex.exactCiIndex.has(rawNoExt.toLowerCase())) {
    return { matched: imageIndex.exactCiIndex.get(rawNoExt.toLowerCase()), tier: "exact-ci", rawCover };
  }

  // Phân tích root & subfolder từ rawCover (ví dụ calendar-covers/thang-01/nguyen-chi-thanh)
  const parts = rawNoExt.split("/").filter(Boolean);
  const coverRoot = parts.length >= 2 ? parts[0].toLowerCase() : "calendar-covers";
  const coverFolder = parts.length >= 3 ? parts.slice(1, -1).join("/").toLowerCase() : "";
  const coverStemRaw = parts[parts.length - 1] || "";
  const coverStemNorm = slugifyVietnamese(coverStemRaw);
  const strippedCoverStem = stripHonorificSlugs(coverStemNorm);

  const inSameFolder = imageIndex.logicalImages.filter(
    (img) => img.root === coverRoot && img.relDirLower === coverFolder
  );

  // Tier 2: Exact normalized stem in same folder
  if (coverStemNorm) {
    const exactNormHits = inSameFolder.filter(
      (img) => img.normStem === coverStemNorm || img.normStem === strippedCoverStem
    );
    if (exactNormHits.length === 1) {
      return { matched: exactNormHits[0], tier: "folder-norm-exact", rawCover };
    }
  }

  const dateTokens =
    kind === "figure" ? buildDateTokensForFigure(record) : buildDateTokensForEvent(record);

  // Tier 3: Unambiguous prefix / alias match in same folder
  const candidateStems = new Set();
  if (coverStemNorm) candidateStems.add(coverStemNorm);
  if (strippedCoverStem) candidateStems.add(strippedCoverStem);
  const idSlug = slugifyVietnamese(record.id);
  if (idSlug) {
    candidateStems.add(idSlug);
    candidateStems.add(stripHonorificSlugs(idSlug));
  }
  if (kind === "figure") {
    for (const alias of extractNameAliasesSlugs(record.name)) {
      candidateStems.add(alias);
    }
  }

  const stemList = Array.from(candidateStems).filter((s) => s.length >= 4);

  if (inSameFolder.length > 0 && stemList.length > 0) {
    let prefixHits = inSameFolder.filter((img) =>
      stemList.some(
        (st) =>
          img.normStem === st ||
          img.normStem.startsWith(`${st}-`) ||
          // xử lý trường hợp dính số ngày ngay sau tên không có dấu gạch nối
          new RegExp(`^${st}\\d`).test(img.normStem)
      )
    );
    prefixHits = narrowCandidatesByDates(prefixHits, dateTokens);
    if (prefixHits.length === 1) {
      return { matched: prefixHits[0], tier: "folder-prefix-unique", rawCover };
    }
  }

  // Tier 4: Date-anchored unique match (DD-MM-YYYY + distinctive name/keyword overlap)
  // Quét trong cùng thư mục tháng hoặc root calendar-covers (phòng ảnh đặt ở root)
  if (dateTokens.length > 0) {
    const scopePool = imageIndex.logicalImages.filter(
      (img) =>
        (img.root === coverRoot && img.relDirLower === coverFolder) ||
        (img.root === "calendar-covers" && img.relDirLower === "")
    );

    const dateHits = scopePool.filter((img) =>
      dateTokens.some((dt) => img.normStem.includes(dt))
    );

    if (dateHits.length > 0) {
      const refTokens = new Set();
      const refSources =
        kind === "figure"
          ? [record.id, record.name, coverStemRaw]
          : [record.id, record.title, coverStemRaw];
      for (const src of refSources) {
        for (const tok of slugifyVietnamese(src).split("-")) {
          if (tok.length >= 2 && !/^\d+$/.test(tok) && !STOP_WORDS.has(tok)) {
            refTokens.add(tok);
          }
        }
      }

      const verifiedDateHits = dateHits.filter((img) => {
        let overlap = 0;
        let longOverlap = 0;
        for (const tok of refTokens) {
          if (img.tokens.has(tok)) {
            overlap += 1;
            if (tok.length >= 4) longOverlap += 1;
          }
        }
        return overlap >= 2 || longOverlap >= 1;
      });

      if (verifiedDateHits.length === 1) {
        return { matched: verifiedDateHits[0], tier: "date-anchored-unique", rawCover };
      }
    }
  }

  return { matched: null, tier: "unmatched", rawCover };
}

function matchFigureGallerySlides(fig, chosenCoverGroupKey, imageIndex) {
  const gallery = Array.isArray(fig.media?.gallery) ? fig.media.gallery : [];
  const detailFolder = cleanStr(fig.media?.detail_folder)
    .replace(/^figures\//i, "")
    .toLowerCase();

  if (!detailFolder || gallery.length === 0) return [];

  const folderImages = imageIndex.logicalImages.filter(
    (img) => img.root === "figures" && img.relDirLower === detailFolder
  );
  if (folderImages.length === 0) return [];

  const matchedSlides = [];
  const seenGroupKeys = new Set(chosenCoverGroupKey ? [chosenCoverGroupKey] : []);

  for (const rawItem of gallery) {
    const stemRaw = cleanStr(rawItem).replace(VALID_IMAGE_EXT_RE, "");
    if (!stemRaw || /test-\d+$/i.test(stemRaw)) continue;
    const stemNorm = slugifyVietnamese(stemRaw);
    const hit = folderImages.find(
      (img) =>
        img.best.baseStem.toLowerCase() === stemRaw.toLowerCase() ||
        img.normStem === stemNorm
    );
    if (hit && !seenGroupKeys.has(hit.groupKey)) {
      seenGroupKeys.add(hit.groupKey);
      matchedSlides.push(hit);
    }
  }

  return matchedSlides;
}

function syncCopiedFile(srcPath, destPath) {
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  if (fs.existsSync(destPath)) {
    const srcBuf = fs.readFileSync(srcPath);
    const dstBuf = fs.readFileSync(destPath);
    if (srcBuf.length === dstBuf.length && srcBuf.equals(dstBuf)) {
      return { action: "unchanged", bytes: srcBuf.length };
    }
    fs.writeFileSync(destPath, srcBuf);
    return { action: "updated", bytes: srcBuf.length };
  }
  fs.copyFileSync(srcPath, destPath);
  const stat = fs.statSync(destPath);
  return { action: "copied", bytes: stat.size };
}

function pruneOrphanImages(subDirAbs, expectedFileNamesSet) {
  if (!fs.existsSync(subDirAbs)) return 0;
  let removed = 0;
  for (const ent of fs.readdirSync(subDirAbs, { withFileTypes: true })) {
    if (ent.name === ".gitkeep") continue;
    const full = path.join(subDirAbs, ent.name);
    if (ent.isFile() && !expectedFileNamesSet.has(ent.name)) {
      fs.unlinkSync(full);
      removed += 1;
    }
  }
  return removed;
}

function writeJsonIfChanged(filePath, dataObj) {
  const nextContent = `${JSON.stringify(dataObj, null, 2)}\n`;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  if (fs.existsSync(filePath)) {
    const prevContent = fs.readFileSync(filePath, "utf8");
    if (prevContent === nextContent) {
      return false;
    }
  }
  fs.writeFileSync(filePath, nextContent, "utf8");
  return true;
}

function parseCliArgs(argv) {
  let dryRun = false;
  let sourceDir = DEFAULT_SOURCE_DIR;

  for (const arg of argv) {
    if (arg === "--dry-run") {
      dryRun = true;
    } else if (arg.startsWith("--source=")) {
      sourceDir = path.resolve(arg.slice("--source=".length));
    }
  }

  return { dryRun, sourceDir };
}

export function syncHistoryFromV2({ dryRun = false, sourceDir = DEFAULT_SOURCE_DIR } = {}) {
  const figuresSrcPath = path.join(sourceDir, "api/figures.json");
  const eventsSrcDir = path.join(sourceDir, "api/events");

  if (!fs.existsSync(figuresSrcPath)) {
    throw new Error(`Không tìm thấy tệp nguồn nhân vật: ${figuresSrcPath}`);
  }
  if (!fs.existsSync(eventsSrcDir)) {
    throw new Error(`Không tìm thấy thư mục sự kiện nguồn: ${eventsSrcDir}`);
  }

  const rawFigures = JSON.parse(fs.readFileSync(figuresSrcPath, "utf8"));
  if (!Array.isArray(rawFigures)) {
    throw new Error(`api/figures.json phải là JSON Array.`);
  }

  const imageIndex = scanSourceImages(sourceDir);

  // 1. Chuyển đổi danh sách nhân vật (figures.json)
  const usedSlugs = new Set();
  const rawIdToSlug = new Map();
  const syncedFigures = [];
  const copyPlan = []; // { srcPath, destRel, destAbs, folder, ext, bytes }
  const unmatchedFigureCovers = [];
  const coverMatchTiers = {};

  for (const rawFig of rawFigures) {
    if (!rawFig || typeof rawFig !== "object") continue;

    const rawId = cleanStr(rawFig.id);
    const name = cleanStr(rawFig.name) || rawId;
    const birth = sanitizeDateObject(rawFig.birth);
    const death = sanitizeDateObject(rawFig.death);
    const pinnedDate = sanitizePinnedDate(rawFig.pinned_date);

    // Làm sạch slug URL tiếng Việt + chống trùng ổn định
    let baseSlug = slugifyVietnamese(rawId || name);
    if (!baseSlug) baseSlug = `nhan-vat-${syncedFigures.length + 1}`;
    let slug = baseSlug;
    if (usedSlugs.has(slug)) {
      const suffixYear = birth?.year || death?.year;
      if (suffixYear && !usedSlugs.has(`${baseSlug}-${suffixYear}`)) {
        slug = `${baseSlug}-${suffixYear}`;
      } else {
        let n = 2;
        while (usedSlugs.has(`${baseSlug}-${n}`)) n += 1;
        slug = `${baseSlug}-${n}`;
      }
    }
    usedSlugs.add(slug);
    if (rawId) rawIdToSlug.set(rawId, slug);
    rawIdToSlug.set(slug, slug);

    // Đối chiếu ảnh bìa thực tế
    const coverRes = matchCoverImage(rawFig, "figure", imageIndex);
    coverMatchTiers[coverRes.tier] = (coverMatchTiers[coverRes.tier] || 0) + 1;

    let coverRel = "";
    if (coverRes.matched) {
      const chosen = coverRes.matched.best;
      coverRel = `figures/${slug}${chosen.ext}`;
      copyPlan.push({
        srcPath: chosen.fullPath,
        destRel: coverRel,
        destAbs: path.join(TARGET_PUBLIC_HISTORY_DIR, coverRel),
        folder: "figures",
        fileName: `${slug}${chosen.ext}`,
        ext: chosen.ext,
        bytes: chosen.size,
      });
    } else {
      unmatchedFigureCovers.push({
        id: slug,
        name,
        rawCover: coverRes.rawCover,
      });
    }

    // Đối chiếu thêm ảnh gallery thực tế (nếu có và khác ảnh bìa)
    const slideMatches = matchFigureGallerySlides(
      rawFig,
      coverRes.matched?.groupKey || null,
      imageIndex
    );
    const slides = [];
    slideMatches.forEach((slideEntry, sIdx) => {
      const chosen = slideEntry.best;
      const slideFileName = `${slug}-slide-${sIdx + 1}${chosen.ext}`;
      const slideRel = `figures/${slideFileName}`;
      slides.push(slideRel);
      copyPlan.push({
        srcPath: chosen.fullPath,
        destRel: slideRel,
        destAbs: path.join(TARGET_PUBLIC_HISTORY_DIR, slideRel),
        folder: "figures",
        fileName: slideFileName,
        ext: chosen.ext,
        bytes: chosen.size,
      });
    });

    const sources = sanitizeSources(rawFig.sources);
    const nguon = formatSourcesSummary(sources);
    const summary = cleanStr(rawFig.summary);
    const quote = cleanStr(rawFig.quote);
    const quoteAuthor = cleanStr(rawFig.quote_author);
    const occasions =
      rawFig.occasions && typeof rawFig.occasions === "object"
        ? {
            birth_text: cleanStr(rawFig.occasions.birth_text),
            death_text: cleanStr(rawFig.occasions.death_text),
          }
        : { birth_text: "", death_text: "" };
    const milestones = Array.isArray(rawFig.milestones) ? rawFig.milestones : [];
    const editorialNote = cleanStr(rawFig.editorial_note) || null;
    const tags = Array.isArray(rawFig.tags)
      ? rawFig.tags.map((t) => cleanStr(t)).filter(Boolean)
      : [];

    const ngaySinh = birth?.day && birth?.month ? `${pad2(birth.day)}/${pad2(birth.month)}` : "";
    const namSinh = birth?.year ?? "";
    const ngayMat = death?.day && death?.month ? `${pad2(death.day)}/${pad2(death.month)}` : "";
    const namMat = death?.year ?? "";

    syncedFigures.push({
      id: slug,
      slug,
      ten: name,
      ngay_sinh: ngaySinh,
      nam_sinh: namSinh,
      ngay_mat: ngayMat,
      nam_mat: namMat,
      cover: coverRel,
      slides,
      mo_ta: summary,
      nguon,
      scope: cleanStr(rawFig.scope) || "vn",
      lang: cleanStr(rawFig.lang) || "vi",
      status: cleanStr(rawFig.status) || "deceased",
      tags,
      birth,
      death,
      pinned_date: pinnedDate,
      summary,
      quote,
      ...(quoteAuthor ? { quote_author: quoteAuthor } : {}),
      occasions,
      milestones,
      editorial_note: editorialNote,
      sources,
    });
  }

  const figureBySlug = new Map(syncedFigures.map((f) => [f.slug, f]));

  // 2. Khởi tạo khung 12 tháng và ánh xạ nhân vật lên các ngày hợp lệ (pinned_date, birth, death)
  const monthsBucket = new Map();
  for (let m = 1; m <= 12; m += 1) {
    monthsBucket.set(pad2(m), new Map());
  }

  function ensureDaySlot(monthNum, dayNum) {
    const mm = pad2(monthNum);
    const dd = pad2(dayNum);
    const key = `${mm}-${dd}`;
    const monthMap = monthsBucket.get(mm);
    if (!monthMap.has(key)) {
      monthMap.set(key, {
        month: monthNum,
        day: dayNum,
        dateKey: key,
        figureIdsSet: new Set(),
        events: [],
      });
    }
    return monthMap.get(key);
  }

  for (const fig of syncedFigures) {
    if (fig.pinned_date && isValidMonthDay(fig.pinned_date.month, fig.pinned_date.day)) {
      ensureDaySlot(fig.pinned_date.month, fig.pinned_date.day).figureIdsSet.add(fig.slug);
    }
    if (fig.birth && isValidMonthDay(fig.birth.month, fig.birth.day)) {
      ensureDaySlot(fig.birth.month, fig.birth.day).figureIdsSet.add(fig.slug);
    }
    if (fig.death && isValidMonthDay(fig.death.month, fig.death.day)) {
      ensureDaySlot(fig.death.month, fig.death.day).figureIdsSet.add(fig.slug);
    }
  }

  // 3. Chuyển đổi 12 tệp sự kiện (api/events/month-01..12.json)
  let totalEventsCount = 0;
  const unmatchedEventCovers = [];
  const unmatchedEventForeignKeys = [];
  const usedEventIdsPerMonth = new Map();

  for (let m = 1; m <= 12; m += 1) {
    const mm = pad2(m);
    const srcEventPath = path.join(eventsSrcDir, `month-${mm}.json`);
    if (!fs.existsSync(srcEventPath)) continue;

    const rawEvents = JSON.parse(fs.readFileSync(srcEventPath, "utf8"));
    if (!Array.isArray(rawEvents)) {
      throw new Error(`api/events/month-${mm}.json phải là JSON Array.`);
    }

    for (const rawEv of rawEvents) {
      if (!rawEv || typeof rawEv !== "object") continue;

      const evDate = sanitizeDateObject(rawEv.date);
      if (!evDate || !isValidMonthDay(evDate.month, evDate.day)) {
        continue;
      }

      const targetMM = pad2(evDate.month);
      if (!usedEventIdsPerMonth.has(targetMM)) {
        usedEventIdsPerMonth.set(targetMM, new Set());
      }
      const monthEventIds = usedEventIdsPerMonth.get(targetMM);

      let baseEvId = slugifyVietnamese(rawEv.id || rawEv.title);
      if (!baseEvId) baseEvId = `su-kien-${targetMM}-${pad2(evDate.day)}`;
      let evId = baseEvId;
      if (monthEventIds.has(evId)) {
        let n = 2;
        while (monthEventIds.has(`${baseEvId}-${n}`)) n += 1;
        evId = `${baseEvId}-${n}`;
      }
      monthEventIds.add(evId);

      // Lọc & kiểm tra khóa ngoại figure_ids
      const rawFigIds = Array.isArray(rawEv.figure_ids) ? rawEv.figure_ids : [];
      const resolvedFigIds = [];
      for (const rawFk of rawFigIds) {
        const cleanedFk = cleanStr(rawFk);
        if (!cleanedFk) continue;
        const mapped = rawIdToSlug.get(cleanedFk) || rawIdToSlug.get(slugifyVietnamese(cleanedFk));
        if (mapped) {
          if (!resolvedFigIds.includes(mapped)) resolvedFigIds.push(mapped);
        } else {
          unmatchedEventForeignKeys.push({ eventId: evId, month: targetMM, figureId: cleanedFk });
        }
      }

      // Đối chiếu ảnh bìa sự kiện
      const coverRes = matchCoverImage(rawEv, "event", imageIndex);
      coverMatchTiers[coverRes.tier] = (coverMatchTiers[coverRes.tier] || 0) + 1;

      let coverRel = "";
      if (coverRes.matched) {
        const chosen = coverRes.matched.best;
        const fileName = `${evId}${chosen.ext}`;
        coverRel = `events/${fileName}`;
        copyPlan.push({
          srcPath: chosen.fullPath,
          destRel: coverRel,
          destAbs: path.join(TARGET_PUBLIC_HISTORY_DIR, coverRel),
          folder: "events",
          fileName,
          ext: chosen.ext,
          bytes: chosen.size,
        });
      } else {
        unmatchedEventCovers.push({
          id: evId,
          month: targetMM,
          title: cleanStr(rawEv.title),
          rawCover: coverRes.rawCover,
        });
      }

      const sources = sanitizeSources(rawEv.sources);
      const nguon = formatSourcesSummary(sources);
      const tags = Array.isArray(rawEv.tags)
        ? rawEv.tags.map((t) => cleanStr(t)).filter(Boolean)
        : [];

      const slot = ensureDaySlot(evDate.month, evDate.day);
      slot.events.push({
        id: evId,
        year: evDate.year,
        date: evDate,
        title: cleanStr(rawEv.title) || `Sự kiện lịch sử ngày ${pad2(evDate.day)}/${targetMM}`,
        summary: cleanStr(rawEv.summary),
        caption: cleanStr(rawEv.caption),
        quote: cleanStr(rawEv.quote),
        category: resolveEventCategory(rawEv),
        scope: cleanStr(rawEv.scope) || "vn",
        lang: cleanStr(rawEv.lang) || "vi",
        tags,
        figure_ids: resolvedFigIds,
        figureIds: resolvedFigIds,
        cover: coverRel,
        slides: [],
        editorial_note: cleanStr(rawEv.editorial_note) || null,
        nguon,
        sources,
      });

      totalEventsCount += 1;
    }
  }

  // 4. Dựng payload cho 12 tệp months/month-01..12.json
  const monthPayloads = [];
  let totalDaysCount = 0;

  for (let m = 1; m <= 12; m += 1) {
    const mm = pad2(m);
    const monthMap = monthsBucket.get(mm);
    const sortedKeys = Array.from(monthMap.keys()).sort();
    const daysObj = {};

    for (const key of sortedKeys) {
      const slot = monthMap.get(key);
      const figureIds = Array.from(slot.figureIdsSet).sort();
      const events = [...slot.events].sort(
        (a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.id.localeCompare(b.id)
      );

      if (figureIds.length === 0 && events.length === 0) continue;

      const ddmm = `${pad2(slot.day)}/${mm}`;
      const primaryEvent = events[0] || null;
      const primaryFigure = figureIds.length > 0 ? figureBySlug.get(figureIds[0]) : null;

      let dayTitle = `Ngày này năm xưa — Ngày ${ddmm} Dương lịch`;
      if (primaryEvent) {
        dayTitle = primaryEvent.year
          ? `${primaryEvent.title} (${primaryEvent.year})`
          : primaryEvent.title;
      } else if (primaryFigure) {
        dayTitle = `Dấu mốc lịch sử ngày ${ddmm} — ${primaryFigure.ten}`;
      }

      let daySummary = "";
      if (primaryEvent) {
        daySummary = primaryEvent.caption || primaryEvent.summary;
      } else if (primaryFigure) {
        const isBirth =
          primaryFigure.birth?.month === slot.month && primaryFigure.birth?.day === slot.day;
        const isDeath =
          primaryFigure.death?.month === slot.month && primaryFigure.death?.day === slot.day;
        daySummary =
          (isBirth && primaryFigure.occasions?.birth_text) ||
          (isDeath && primaryFigure.occasions?.death_text) ||
          primaryFigure.mo_ta;
      }

      const dayCover =
        events.find((e) => e.cover)?.cover ||
        figureIds.map((id) => figureBySlug.get(id)).find((f) => f?.cover)?.cover ||
        "";

      const daySourceBuckets = [
        ...events.flatMap((e) => e.sources || []),
        ...figureIds.flatMap((id) => figureBySlug.get(id)?.sources || []),
      ];

      daysObj[key] = {
        dateKey: key,
        title: dayTitle,
        summary: daySummary,
        cover: dayCover,
        figureIds,
        events,
        nguon: formatSourcesSummary(daySourceBuckets),
      };
      totalDaysCount += 1;
    }

    monthPayloads.push({
      month: mm,
      filePath: path.join(TARGET_MONTHS_DIR, `month-${mm}.json`),
      data: {
        month: mm,
        days: daysObj,
      },
    });
  }

  // 5. Thống kê dung lượng ảnh theo định dạng & thư mục đích
  const dedupCopyMap = new Map();
  for (const item of copyPlan) {
    if (!dedupCopyMap.has(item.destRel)) {
      dedupCopyMap.set(item.destRel, item);
    }
  }
  const uniqueCopyList = Array.from(dedupCopyMap.values());

  let totalBytes = 0;
  const byExt = {};
  const byFolder = {};

  for (const item of uniqueCopyList) {
    totalBytes += item.bytes;
    if (!byExt[item.ext]) byExt[item.ext] = { count: 0, bytes: 0 };
    byExt[item.ext].count += 1;
    byExt[item.ext].bytes += item.bytes;

    if (!byFolder[item.folder]) byFolder[item.folder] = { count: 0, bytes: 0 };
    byFolder[item.folder].count += 1;
    byFolder[item.folder].bytes += item.bytes;
  }

  const totalMB = +(totalBytes / (1024 * 1024)).toFixed(2);
  const exceedsSizeThreshold = totalMB > SIZE_WARN_MB;

  // 6. Ghi tệp nếu không phải --dry-run
  let copiedCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;
  let prunedCount = 0;
  let jsonWrittenCount = 0;

  if (!dryRun) {
    const figuresDestPath = path.join(TARGET_DATA_DIR, "figures.json");
    if (
      writeJsonIfChanged(figuresDestPath, {
        version: "2.0.0",
        source: "lichphongthuy2",
        figures: syncedFigures,
      })
    ) {
      jsonWrittenCount += 1;
    }

    for (const mp of monthPayloads) {
      if (writeJsonIfChanged(mp.filePath, mp.data)) {
        jsonWrittenCount += 1;
      }
    }

    const expectedByFolder = { figures: new Set(), events: new Set() };
    for (const item of uniqueCopyList) {
      expectedByFolder[item.folder]?.add(item.fileName);
      const res = syncCopiedFile(item.srcPath, item.destAbs);
      if (res.action === "copied") copiedCount += 1;
      else if (res.action === "updated") updatedCount += 1;
      else unchangedCount += 1;
    }

    prunedCount += pruneOrphanImages(
      path.join(TARGET_PUBLIC_HISTORY_DIR, "figures"),
      expectedByFolder.figures
    );
    prunedCount += pruneOrphanImages(
      path.join(TARGET_PUBLIC_HISTORY_DIR, "events"),
      expectedByFolder.events
    );
  }

  return {
    dryRun,
    sourceDir,
    stats: {
      figuresCount: syncedFigures.length,
      monthFilesCount: monthPayloads.length,
      totalDaysCount,
      totalEventsCount,
      scannedSourceImages: imageIndex.rawFilesCount,
      logicalSourceImages: imageIndex.logicalImages.length,
      referencedImagesCount: uniqueCopyList.length,
      totalMB,
      exceedsSizeThreshold,
      byExt: Object.fromEntries(
        Object.entries(byExt).map(([k, v]) => [
          k,
          { count: v.count, mb: +(v.bytes / (1024 * 1024)).toFixed(2) },
        ])
      ),
      byFolder: Object.fromEntries(
        Object.entries(byFolder).map(([k, v]) => [
          k,
          { count: v.count, mb: +(v.bytes / (1024 * 1024)).toFixed(2) },
        ])
      ),
      coverMatchTiers,
      copiedCount,
      updatedCount,
      unchangedCount,
      prunedCount,
      jsonWrittenCount,
    },
    unmatchedFigureCovers,
    unmatchedEventCovers,
    unmatchedEventForeignKeys,
  };
}

const isCliEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isCliEntry) {
  const { dryRun, sourceDir } = parseCliArgs(process.argv.slice(2));
  const report = syncHistoryFromV2({ dryRun, sourceDir });
  const { stats } = report;

  console.log(
    `[${dryRun ? "DRY-RUN" : "SYNC"}] Nguồn: ${report.sourceDir}`
  );
  console.log(
    `  Nhân vật: ${stats.figuresCount} | Tệp tháng: ${stats.monthFilesCount} | Tổng số ngày: ${stats.totalDaysCount} | Tổng sự kiện: ${stats.totalEventsCount}`
  );
  console.log(
    `  Ảnh nguồn quét được: ${stats.scannedSourceImages} tệp (${stats.logicalSourceImages} ảnh logic)`
  );
  console.log(
    `  Ảnh được tham chiếu: ${stats.referencedImagesCount} tệp — Tổng dung lượng: ${stats.totalMB} MB`
  );
  console.log(`  Phân bổ theo thư mục:`, JSON.stringify(stats.byFolder));
  console.log(`  Phân bổ theo định dạng:`, JSON.stringify(stats.byExt));
  console.log(`  Tầng khớp ảnh:`, JSON.stringify(stats.coverMatchTiers));

  if (stats.exceedsSizeThreshold) {
    console.warn(
      `[WARN] Tổng dung lượng ảnh tham chiếu (${stats.totalMB} MB) vượt ngưỡng ${SIZE_WARN_MB} MB.`
    );
  }

  if (!dryRun) {
    console.log(
      `  Ghi đĩa: ${stats.jsonWrittenCount} tệp JSON thay đổi | Ảnh: +${stats.copiedCount} mới, ~${stats.updatedCount} cập nhật, =${stats.unchangedCount} giữ nguyên, -${stats.prunedCount} dọn thừa`
    );
  }

  console.log(`  Khóa ngoại sự kiện chưa khớp: ${report.unmatchedEventForeignKeys.length}`);
  if (report.unmatchedEventForeignKeys.length > 0) {
    for (const fk of report.unmatchedEventForeignKeys) {
      console.log(`    - [${fk.month}] ${fk.eventId} -> ${fk.figureId}`);
    }
  }

  console.log(`  Ảnh bìa nhân vật chưa khớp: ${report.unmatchedFigureCovers.length}`);
  for (const item of report.unmatchedFigureCovers) {
    console.log(`    - ${item.id} (${item.name}) | raw: "${item.rawCover}"`);
  }

  console.log(`  Ảnh bìa sự kiện chưa khớp: ${report.unmatchedEventCovers.length}`);
  for (const item of report.unmatchedEventCovers) {
    console.log(`    - [${item.month}] ${item.id} (${item.title}) | raw: "${item.rawCover}"`);
  }
}
