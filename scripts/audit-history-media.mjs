import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, "..");

export const KEBAB_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const MEDIA_FILENAME_RE = /^[a-z0-9-]+\.(webp|svg|png|jpe?g)$/;
export const MEDIA_DIR_SEGMENT_RE = /^[a-z0-9-]+$/;
export const MONTH_FILENAME_RE = /^month-(0[1-9]|1[0-2])\.json$/;

const EMPTY_VALUES = new Set([
  "",
  "không có",
  "khong co",
  "chưa rõ",
  "chua ro",
  "n/a",
  "none",
  "null",
]);

function isIgnoredEmpty(val) {
  if (val === null || val === undefined) return true;
  const text = String(val).trim();
  return EMPTY_VALUES.has(text.toLowerCase());
}

function verifyExactDiskPath(publicHistoryDir, rawMediaPath, contextLabel, errors, dirListingCache) {
  const rawText = String(rawMediaPath ?? "").trim();
  if (!rawText) return false;

  if (/^https?:\/\//i.test(rawText) || rawText.includes("\\") || rawText.includes("..")) {
    errors.push(
      `${contextLabel}: Đường dẫn ảnh không hợp lệ hoặc chứa ký tự cấm ("${rawText}").`
    );
    return false;
  }

  const rel = rawText
    .replace(/^\/+/, "")
    .replace(/^public\/+/i, "")
    .replace(/^images\/history\/+/, "")
    .replace(/^\.\//, "");

  const segments = rel.split("/").filter(Boolean);
  if (segments.length === 0 || segments.length > 3) {
    errors.push(`${contextLabel}: Cấu trúc thư mục ảnh không hợp lệ ("${rawText}").`);
    return false;
  }

  const fileName = segments[segments.length - 1];
  const folderSegments = segments.slice(0, -1);

  for (const folder of folderSegments) {
    if (!MEDIA_DIR_SEGMENT_RE.test(folder)) {
      errors.push(
        `${contextLabel}: Tên thư mục "${folder}" phải là lowercase ASCII kebab-case ("${rawText}").`
      );
      return false;
    }
  }

  if (!MEDIA_FILENAME_RE.test(fileName)) {
    errors.push(
      `${contextLabel}: Tên file ảnh "${fileName}" vi phạm chuẩn lowercase ASCII kebab-case ^[a-z0-9-]+\\.(webp|svg|png|jpe?g)$ ("${rawText}").`
    );
    return false;
  }

  let currentDir = publicHistoryDir;
  for (const seg of segments) {
    const resolvedCurrent = path.resolve(currentDir);
    if (!dirListingCache.has(resolvedCurrent)) {
      let set = null;
      if (fs.existsSync(resolvedCurrent) && fs.statSync(resolvedCurrent).isDirectory()) {
        set = new Set(fs.readdirSync(resolvedCurrent));
      }
      dirListingCache.set(resolvedCurrent, set);
    }

    const entries = dirListingCache.get(resolvedCurrent);
    if (!entries || !entries.has(seg)) {
      errors.push(
        `${contextLabel}: Không tìm thấy tệp/thư mục "${seg}" khớp chính xác hoa–thường trên ổ cứng ("${rawText}").`
      );
      return false;
    }
    currentDir = path.join(currentDir, seg);
  }

  if (!fs.statSync(currentDir).isFile()) {
    errors.push(`${contextLabel}: Đích "${rawText}" không phải là tệp ảnh hợp lệ.`);
    return false;
  }

  return true;
}

function scanPhysicalMediaDirectory(dirPath, relPrefix, errors) {
  if (!fs.existsSync(dirPath)) return 0;
  let scannedFiles = 0;
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.name === ".gitkeep") continue;
    const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      if (!MEDIA_DIR_SEGMENT_RE.test(entry.name)) {
        errors.push(
          `[public/images/history/${relPath}] Tên thư mục vật lý phải dùng lowercase ASCII kebab-case.`
        );
      }
      scannedFiles += scanPhysicalMediaDirectory(fullPath, relPath, errors);
    } else if (entry.isFile()) {
      scannedFiles += 1;
      if (!MEDIA_FILENAME_RE.test(entry.name)) {
        errors.push(
          `[public/images/history/${relPath}] Tên file ảnh vật lý vi phạm chuẩn lowercase ASCII kebab-case.`
        );
      }
    }
  }

  return scannedFiles;
}

function extractFiguresArray(parsed) {
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === "object" && Array.isArray(parsed.figures)) {
    return parsed.figures;
  }
  return null;
}

function extractDaysEntries(parsedMonth, monthStr, fileName, errors) {
  if (!parsedMonth || typeof parsedMonth !== "object" || Array.isArray(parsedMonth)) {
    errors.push(`[${fileName}] Cấu trúc gốc của tệp tháng phải là JSON Object.`);
    return [];
  }

  const rawDays = parsedMonth.days ?? parsedMonth;
  const entries = [];

  if (Array.isArray(rawDays)) {
    rawDays.forEach((item, idx) => {
      if (!item || typeof item !== "object") {
        errors.push(`[${fileName}] Phần tử days[${idx}] không phải Object.`);
        return;
      }
      const key = String(item.dateKey || item.date || item.mmdd || "").trim();
      entries.push([key || `index-${idx}`, item]);
    });
    return entries;
  }

  for (const [key, val] of Object.entries(rawDays)) {
    if (key === "month" || key === "version" || key === "updatedAt") continue;
    if (!val || typeof val !== "object" || Array.isArray(val)) {
      errors.push(`[${fileName}] Dữ liệu ngày "${key}" phải là Object.`);
      continue;
    }
    const normalizedKey = /^\d{1,2}$/.test(key) ? `${monthStr}-${key.padStart(2, "0")}` : key;
    entries.push([normalizedKey, val]);
  }

  return entries;
}

export function runHistoryMediaAudit(options = {}) {
  const dataDir = path.resolve(
    options.dataDir || path.join(REPO_ROOT, "apps/web/src/data/history")
  );
  const publicHistoryDir = path.resolve(
    options.publicHistoryDir || path.join(REPO_ROOT, "apps/web/public/images/history")
  );

  const errors = [];
  const warnings = [];
  const dirListingCache = new Map();

  let figuresCount = 0;
  let monthFilesCount = 0;
  let daysCount = 0;
  let foreignKeysVerified = 0;
  let mediaRefsVerified = 0;
  let physicalMediaFiles = 0;

  // 0. Kiểm tra thư mục ảnh tĩnh & fallback-thuy-mac.svg
  if (!fs.existsSync(publicHistoryDir)) {
    errors.push(`Thiếu thư mục ảnh tĩnh: ${publicHistoryDir}`);
  } else {
    if (
      verifyExactDiskPath(
        publicHistoryDir,
        "fallback-thuy-mac.svg",
        "[fallback-cover]",
        errors,
        dirListingCache
      )
    ) {
      mediaRefsVerified += 1;
    }
    physicalMediaFiles = scanPhysicalMediaDirectory(publicHistoryDir, "", errors);
  }

  // 1. Kiểm tra figures.json
  const figuresPath = path.join(dataDir, "figures.json");
  const figureIdSet = new Set();
  const figureSlugSet = new Set();
  const allFigureKeys = new Map();

  if (!fs.existsSync(figuresPath)) {
    errors.push(`Thiếu tệp danh mục nhân vật: ${figuresPath}`);
  } else {
    let parsedFigures = null;
    try {
      parsedFigures = JSON.parse(fs.readFileSync(figuresPath, "utf8"));
    } catch (err) {
      errors.push(`[figures.json] Lỗi cú pháp JSON: ${err.message}`);
    }

    if (parsedFigures !== null) {
      const list = extractFiguresArray(parsedFigures);
      if (!list) {
        errors.push(`[figures.json] Phải là mảng [...] hoặc Object có khóa "figures": [...].`);
      } else {
        list.forEach((fig, idx) => {
          const ctx = `[figures.json#${idx}]`;
          if (!fig || typeof fig !== "object" || Array.isArray(fig)) {
            errors.push(`${ctx} Bản ghi nhân vật phải là Object.`);
            return;
          }

          figuresCount += 1;
          const id = String(fig.id ?? "").trim();
          const slug = String(fig.slug ?? "").trim();
          const ten = String(fig.ten ?? "").trim();

          if (!id || !KEBAB_SLUG_RE.test(id)) {
            errors.push(`${ctx} Trường "id" bắt buộc ở dạng lowercase kebab-case ("${id}").`);
          }
          if (!slug || !KEBAB_SLUG_RE.test(slug)) {
            errors.push(`${ctx} Trường "slug" bắt buộc ở dạng lowercase kebab-case ("${slug}").`);
          }
          if (!ten) {
            errors.push(`${ctx} Trường "ten" không được để trống.`);
          }

          if (id) {
            if (figureIdSet.has(id) || (allFigureKeys.has(id) && allFigureKeys.get(id) !== idx)) {
              errors.push(`${ctx} Trùng lặp id nhân vật "${id}".`);
            }
            figureIdSet.add(id);
            allFigureKeys.set(id, idx);
          }

          if (slug) {
            if (
              figureSlugSet.has(slug) ||
              (allFigureKeys.has(slug) && allFigureKeys.get(slug) !== idx)
            ) {
              errors.push(`${ctx} Trùng lặp slug nhân vật "${slug}".`);
            }
            figureSlugSet.add(slug);
            allFigureKeys.set(slug, idx);
          }

          const requiredKeys = [
            "ngay_sinh",
            "nam_sinh",
            "ngay_mat",
            "nam_mat",
            "cover",
            "slides",
            "mo_ta",
            "nguon",
          ];
          for (const reqKey of requiredKeys) {
            if (!(reqKey in fig)) {
              errors.push(`${ctx} (${id || slug}) Thiếu khóa chuẩn "${reqKey}".`);
            }
          }

          if ("slides" in fig && !Array.isArray(fig.slides)) {
            errors.push(`${ctx} (${id || slug}) Trường "slides" phải là mảng.`);
          }

          if (!isIgnoredEmpty(fig.cover)) {
            if (
              verifyExactDiskPath(
                publicHistoryDir,
                fig.cover,
                `${ctx} (${id || slug}).cover`,
                errors,
                dirListingCache
              )
            ) {
              mediaRefsVerified += 1;
            }
          }

          if (Array.isArray(fig.slides)) {
            fig.slides.forEach((slide, sIdx) => {
              const rawSrc =
                typeof slide === "string"
                  ? slide
                  : slide?.src ?? slide?.image ?? slide?.url ?? "";
              if (!isIgnoredEmpty(rawSrc)) {
                if (
                  verifyExactDiskPath(
                    publicHistoryDir,
                    rawSrc,
                    `${ctx} (${id || slug}).slides[${sIdx}]`,
                    errors,
                    dirListingCache
                  )
                ) {
                  mediaRefsVerified += 1;
                }
              }
            });
          }
        });
      }
    }
  }

  // 2. Kiểm tra months/month-*.json & khóa ngoại nhân vật
  const monthsDir = path.join(dataDir, "months");
  if (!fs.existsSync(monthsDir)) {
    errors.push(`Thiếu thư mục tháng: ${monthsDir}`);
  } else {
    const files = fs
      .readdirSync(monthsDir)
      .filter((name) => name !== ".gitkeep")
      .sort();

    for (const fileName of files) {
      const match = MONTH_FILENAME_RE.exec(fileName);
      if (!match) {
        errors.push(
          `[months/${fileName}] Tên tệp tháng phải theo chuẩn month-01.json .. month-12.json.`
        );
        continue;
      }

      const monthStr = match[1];
      const fullPath = path.join(monthsDir, fileName);
      monthFilesCount += 1;

      let parsedMonth = null;
      try {
        parsedMonth = JSON.parse(fs.readFileSync(fullPath, "utf8"));
      } catch (err) {
        errors.push(`[months/${fileName}] Lỗi cú pháp JSON: ${err.message}`);
        continue;
      }

      const dayEntries = extractDaysEntries(parsedMonth, monthStr, `months/${fileName}`, errors);
      const seenEventIds = new Set();

      for (const [dayKey, dayObj] of dayEntries) {
        daysCount += 1;
        const dayCtx = `[months/${fileName} -> ${dayKey}]`;

        const keyMatch = /^(\d{2})-(\d{2})$/.exec(dayKey);
        if (!keyMatch || keyMatch[1] !== monthStr) {
          errors.push(
            `${dayCtx} Khóa ngày "${dayKey}" phải theo chuẩn "${monthStr}-DD" khớp với tệp tháng.`
          );
        } else {
          const mNum = Number(keyMatch[1]);
          const dNum = Number(keyMatch[2]);
          const probe = new Date(Date.UTC(2024, mNum - 1, dNum));
          if (probe.getUTCMonth() !== mNum - 1 || probe.getUTCDate() !== dNum) {
            errors.push(`${dayCtx} Ngày Dương lịch "${dayKey}" không tồn tại.`);
          }
        }

        if (!isIgnoredEmpty(dayObj.cover)) {
          if (
            verifyExactDiskPath(
              publicHistoryDir,
              dayObj.cover,
              `${dayCtx}.cover`,
              errors,
              dirListingCache
            )
          ) {
            mediaRefsVerified += 1;
          }
        }

        const rawRefs = [];
        if (Array.isArray(dayObj.figureIds)) rawRefs.push(...dayObj.figureIds);
        if (Array.isArray(dayObj.figures)) rawRefs.push(...dayObj.figures);
        if (Array.isArray(dayObj.nhan_vat)) rawRefs.push(...dayObj.nhan_vat);

        rawRefs.forEach((ref, rIdx) => {
          const fk =
            typeof ref === "string"
              ? ref.trim()
              : String(ref?.id ?? ref?.slug ?? ref?.figureId ?? ref?.figure_id ?? "").trim();

          if (!fk) {
            errors.push(`${dayCtx}.figures[${rIdx}] Khóa ngoại nhân vật bị rỗng.`);
            return;
          }

          if (!allFigureKeys.has(fk)) {
            errors.push(
              `${dayCtx} Khóa ngoại nhân vật "${fk}" không tồn tại trong figures.json.`
            );
            return;
          }

          foreignKeysVerified += 1;

          if (ref && typeof ref === "object" && !isIgnoredEmpty(ref.cover)) {
            if (
              verifyExactDiskPath(
                publicHistoryDir,
                ref.cover,
                `${dayCtx}.figures[${fk}].cover`,
                errors,
                dirListingCache
              )
            ) {
              mediaRefsVerified += 1;
            }
          }
        });

        const eventsList = Array.isArray(dayObj.events)
          ? dayObj.events
          : Array.isArray(dayObj.su_kien)
            ? dayObj.su_kien
            : [];

        eventsList.forEach((ev, eIdx) => {
          const evCtx = `${dayCtx}.events[${eIdx}]`;
          if (!ev || typeof ev !== "object") {
            errors.push(`${evCtx} Sự kiện phải là Object.`);
            return;
          }

          const evId = String(ev.id ?? ev.slug ?? "").trim();
          const evTitle = String(ev.title ?? ev.ten ?? ev.tieu_de ?? "").trim();
          if (!evId || !KEBAB_SLUG_RE.test(evId)) {
            errors.push(`${evCtx} Trường "id" sự kiện phải là lowercase kebab-case ("${evId}").`);
          } else if (seenEventIds.has(evId)) {
            errors.push(`${evCtx} Trùng lặp id sự kiện "${evId}" trong cùng tệp tháng.`);
          } else {
            seenEventIds.add(evId);
          }

          if (!evTitle) {
            errors.push(`${evCtx} Thiếu tiêu đề sự kiện ("title").`);
          }

          if (!isIgnoredEmpty(ev.cover)) {
            if (
              verifyExactDiskPath(
                publicHistoryDir,
                ev.cover,
                `${evCtx} (${evId}).cover`,
                errors,
                dirListingCache
              )
            ) {
              mediaRefsVerified += 1;
            }
          }

          if (Array.isArray(ev.slides)) {
            ev.slides.forEach((slide, sIdx) => {
              const rawSrc =
                typeof slide === "string"
                  ? slide
                  : slide?.src ?? slide?.image ?? slide?.url ?? "";
              if (!isIgnoredEmpty(rawSrc)) {
                if (
                  verifyExactDiskPath(
                    publicHistoryDir,
                    rawSrc,
                    `${evCtx} (${evId}).slides[${sIdx}]`,
                    errors,
                    dirListingCache
                  )
                ) {
                  mediaRefsVerified += 1;
                }
              }
            });
          }
        });
      }
    }

    if (monthFilesCount === 0) {
      warnings.push("Chưa có tệp month-XX.json nào trong thư mục months/.");
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    stats: {
      figuresCount,
      monthFilesCount,
      daysCount,
      foreignKeysVerified,
      mediaRefsVerified,
      physicalMediaFiles,
    },
  };
}

const isCliEntry =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isCliEntry) {
  const report = runHistoryMediaAudit();

  if (report.warnings.length > 0) {
    for (const warn of report.warnings) {
      console.warn(`[WARN] ${warn}`);
    }
  }

  if (!report.ok) {
    console.error(
      `[FAIL] Kiểm toán dữ liệu & ảnh "Ngày này năm xưa" phát hiện ${report.errors.length} lỗi:`
    );
    for (const err of report.errors) {
      console.error(`  - ${err}`);
    }
    process.exitCode = 1;
  } else {
    const { stats } = report;
    console.log(
      `[PASS] Kiểm toán "Ngày này năm xưa" hợp lệ 100% (chuẩn Linux case-sensitive): ` +
        `${stats.figuresCount} nhân vật, ${stats.monthFilesCount} tệp tháng (${stats.daysCount} ngày), ` +
        `${stats.foreignKeysVerified} khóa ngoại khớp, ${stats.mediaRefsVerified} tham chiếu ảnh hợp lệ ` +
        `(${stats.physicalMediaFiles} tệp vật lý).`
    );
  }
}
