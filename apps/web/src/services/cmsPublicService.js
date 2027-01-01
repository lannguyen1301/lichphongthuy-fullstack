import { getVanKhanCatalog } from "@lichphongthuy/shared-engines/seo-data";
import { appConfig, resolveMediaUrl } from "@/config/env.js";
import { ALL_HOLIDAYS_CATALOG, toHolidaySlug } from "@/features/home/data/holidaysCatalog.js";
import {
  FALLBACK_HISTORY_COVER,
  cleanHistoryText,
  formatFigureLifespan,
  getAllHistoricalFigures,
  getHistoricalFigureBySlug,
  inspectHistoryImagePath,
  normalizeHistorySources,
  resolveHistoryMediaUrl,
} from "@/lib/historicalDay.js";

const DEFAULT_FETCH_TIMEOUT_MS = 1500;
const OFFLINE_BACKOFF_MS = 2500;

let lastApiFailureAtMs = 0;

export function resetCmsPublicOfflineState() {
  lastApiFailureAtMs = 0;
}

function resolveCmsApiBaseUrl(explicitBaseUrl) {
  if (explicitBaseUrl) {
    return String(explicitBaseUrl).trim().replace(/\/+$/, "");
  }
  const envOrigin =
    typeof process !== "undefined"
      ? process.env.INTERNAL_API_ORIGIN || process.env.API_PROXY_TARGET
      : "";
  if (envOrigin && envOrigin.trim()) {
    return `${envOrigin.trim().replace(/\/+$/, "")}/api/v1`;
  }
  return appConfig.serverApiBaseUrl;
}

async function fetchPublicCmsJson(endpointPath, options = {}) {
  const hasCustomFetch = typeof options.fetchFn === "function";
  const fetchImpl = hasCustomFetch ? options.fetchFn : globalThis.fetch;

  if (typeof fetchImpl !== "function") {
    return null;
  }

  if (
    !hasCustomFetch &&
    typeof process !== "undefined" &&
    process.env.CMS_DISABLE_REMOTE_FETCH === "true"
  ) {
    return null;
  }

  if (!hasCustomFetch && lastApiFailureAtMs > 0 && Date.now() - lastApiFailureAtMs < OFFLINE_BACKOFF_MS) {
    return null;
  }

  const baseUrl = resolveCmsApiBaseUrl(options.apiBaseUrl);
  const timeoutMs =
    Number.isInteger(options.timeoutMs) && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_FETCH_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  if (typeof timer.unref === "function") {
    timer.unref();
  }

  try {
    const res = await fetchImpl(`${baseUrl}${endpointPath}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
      signal: controller.signal,
    });

    if (!res.ok) {
      return null;
    }

    const json = await res.json();
    if (!json || json.success !== true) {
      return null;
    }

    lastApiFailureAtMs = 0;
    return json.data || null;
  } catch {
    if (!hasCustomFetch) {
      lastApiFailureAtMs = Date.now();
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function isPublishedCmsItem(item) {
  if (!item || typeof item !== "object") return false;
  if (!item.status) return true;
  return String(item.status).toUpperCase() === "PUBLISHED";
}

function formatCategoryFallbackLabel(categoryId) {
  return String(categoryId || "khac")
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

// ============================================================================
// 1. VĂN KHẤN (PRAYERS) — HYBRID MERGE
// ============================================================================

export function mergeVanKhanCatalog(staticCatalog, cmsPrayers = []) {
  const baseCategories = Array.isArray(staticCatalog?.categories)
    ? [...staticCatalog.categories]
    : [{ id: "all", label: "Tất cả" }];
  const baseItems = Array.isArray(staticCatalog?.items) ? staticCatalog.items : [];

  const categoryLabelMap = new Map();
  for (const cat of baseCategories) {
    if (cat?.id) {
      categoryLabelMap.set(cat.id, cat.label || formatCategoryFallbackLabel(cat.id));
    }
  }

  const mergedBySlug = new Map();
  baseItems.forEach((item, idx) => {
    if (!item?.slug) return;
    mergedBySlug.set(item.slug, {
      ...item,
      _sortOrder: (idx + 1) * 10,
      _orderIndex: idx + 1000,
    });
  });

  const publishedCms = Array.isArray(cmsPrayers)
    ? cmsPrayers.filter(isPublishedCmsItem)
    : [];

  publishedCms.forEach((cms, idx) => {
    const slug = String(cms.slug || "").trim();
    if (!slug) return;

    const existing = mergedBySlug.get(slug) || null;
    const categoryId = String(cms.category || existing?.category || "khac").trim();
    if (!categoryLabelMap.has(categoryId)) {
      const label = formatCategoryFallbackLabel(categoryId);
      categoryLabelMap.set(categoryId, label);
      baseCategories.push({ id: categoryId, label });
    }

    const prayerParagraphs =
      typeof cms.content === "string" && cms.content.trim()
        ? cms.content
            .split(/\r?\n+/)
            .map((line) => line.trim())
            .filter(Boolean)
        : existing?.prayer || [];

    const offerings = Array.isArray(cms.offerings)
      ? cms.offerings.map((o) => String(o || "").trim()).filter(Boolean)
      : existing?.offerings || [];

    const sortOrder = Number.isFinite(Number(cms.sortOrder))
      ? Number(cms.sortOrder)
      : existing
        ? existing._sortOrder
        : 0;

    mergedBySlug.set(slug, {
      ...(existing || {}),
      slug,
      category: categoryId,
      categoryLabel: categoryLabelMap.get(categoryId) || formatCategoryFallbackLabel(categoryId),
      title: String(cms.title || existing?.title || slug).trim(),
      shortDesc:
        cms.summary !== undefined && cms.summary !== null && String(cms.summary).trim() !== ""
          ? String(cms.summary).trim()
          : existing?.shortDesc || "",
      occasion:
        cms.occasion !== undefined && cms.occasion !== null && String(cms.occasion).trim() !== ""
          ? String(cms.occasion).trim()
          : existing?.occasion || "",
      offerings,
      prayer: prayerParagraphs,
      notes: existing?.notes || [],
      relatedTool: existing?.relatedTool || {
        href: "/lich-ngay",
        label: "Xem Giờ Hoàng Đạo hôm nay",
      },
      _sortOrder: sortOrder,
      _orderIndex: existing ? existing._orderIndex : idx,
      _source: "cms",
    });
  });

  const items = Array.from(mergedBySlug.values())
    .sort((a, b) => a._sortOrder - b._sortOrder || a._orderIndex - b._orderIndex)
    .map(({ _sortOrder, _orderIndex, _source, ...cleanItem }) => cleanItem);

  return {
    version: staticCatalog?.version || "1.0",
    language: staticCatalog?.language || "vi",
    categories: baseCategories,
    items,
  };
}

export async function getPublicVanKhanCatalog(options = {}) {
  const staticCatalog = options.staticCatalog || (await getVanKhanCatalog());
  const remoteData = await fetchPublicCmsJson("/cms/public/prayers", options);
  const cmsItems = Array.isArray(remoteData?.items) ? remoteData.items : [];
  return mergeVanKhanCatalog(staticCatalog, cmsItems);
}

export async function getPublicVanKhanBySlug(slug, options = {}) {
  const cleanSlug = String(slug || "").trim();
  if (!cleanSlug) return null;

  const catalog = await getPublicVanKhanCatalog(options);
  const matched = (catalog.items || []).find((item) => item.slug === cleanSlug);
  return matched || null;
}

// ============================================================================
// 2. DANH NHÂN (FIGURES) — HYBRID MERGE
// ============================================================================

function resolveCmsFigureCover(rawCoverImage, fallbackFigure) {
  const cleaned = cleanHistoryText(rawCoverImage);
  if (!cleaned) {
    return {
      coverUrl: fallbackFigure?.coverUrl || FALLBACK_HISTORY_COVER,
      isFallbackCover: fallbackFigure ? Boolean(fallbackFigure.isFallbackCover) : true,
    };
  }

  if (/^https?:\/\//i.test(cleaned) || cleaned.startsWith("/uploads/")) {
    const resolved = resolveMediaUrl(cleaned);
    if (resolved) {
      return { coverUrl: resolved, isFallbackCover: false };
    }
  }

  const check = inspectHistoryImagePath(cleaned);
  const resolved = resolveHistoryMediaUrl(cleaned);
  return {
    coverUrl: resolved || fallbackFigure?.coverUrl || FALLBACK_HISTORY_COVER,
    isFallbackCover: Boolean(check.isFallback),
  };
}

function mapCmsFigureRecord(cms, existing = null) {
  const slug = cleanHistoryText(cms.slug || existing?.slug);
  const ten = cleanHistoryText(cms.name || existing?.ten) || slug;
  const danhHieu = cleanHistoryText(cms.field || existing?.danhHieu);

  const lifespan = formatFigureLifespan({
    ngay_sinh: cms.birthDate || existing?.ngaySinh || "",
    nam_sinh: cms.birthYear ?? existing?.namSinh ?? "",
    ngay_mat: cms.deathDate || existing?.ngayMat || "",
    nam_mat: cms.deathYear ?? existing?.namMat ?? "",
  });

  const bioList =
    Array.isArray(cms.biography) && cms.biography.length > 0
      ? cms.biography.map((p) => String(p || "").trim()).filter(Boolean)
      : [];

  const summary = cleanHistoryText(cms.summary);
  const moTa =
    summary || (bioList.length > 0 ? bioList.join("\n\n") : existing?.moTa || "");
  const biography =
    bioList.length > 0
      ? bioList
      : moTa
        ? moTa
            .split(/\n+/)
            .map((p) => p.trim())
            .filter(Boolean)
        : [];

  const coverInfo = resolveCmsFigureCover(cms.coverImage, existing);
  const nguonList = cms.sourceNote
    ? normalizeHistorySources(cms.sourceNote)
    : existing?.nguonList || [];
  const nguonText = nguonList.join(" • ");

  const otherNames = Array.isArray(cms.otherNames)
    ? cms.otherNames.map((n) => String(n || "").trim()).filter(Boolean)
    : existing?.otherNames || [];

  const birthMonth = Number.isInteger(Number(cms.birthMonth))
    ? Number(cms.birthMonth)
    : existing?.birthMonth ?? null;

  return {
    ...(existing || {}),
    id: existing?.id || slug,
    slug,
    href: `/danh-nhan/${slug}`,
    hasProfile: true,
    profileHref: `/danh-nhan/${slug}`,
    ten,
    danhHieu,
    otherNames,
    hometown: cleanHistoryText(cms.hometown || existing?.hometown),
    birthMonth,
    ...lifespan,
    lifespanLabel: lifespan.label,
    milestoneTag: existing?.milestoneTag || "Nhân vật lịch sử",
    cover: coverInfo.coverUrl,
    coverUrl: coverInfo.coverUrl,
    isFallbackCover: coverInfo.isFallbackCover,
    slides: existing?.slides || [],
    slideUrls: existing?.slideUrls || [],
    moTa,
    biography,
    quote: cleanHistoryText(cms.quote || existing?.quote),
    quoteAuthor: existing?.quoteAuthor || "",
    scope: existing?.scope || "vn",
    tags: existing?.tags || (cms.categoryId ? [cms.categoryId] : []),
    occasions: existing?.occasions || { birthText: "", deathText: "" },
    pinnedDate:
      existing?.pinnedDate ||
      (birthMonth ? { day: null, month: birthMonth } : null),
    nguon: nguonText,
    nguonList,
    nguonText,
  };
}

export function mergeHistoricalFigures(staticFigures = [], cmsFigures = []) {
  const baseList = Array.isArray(staticFigures) ? staticFigures : [];
  const mergedBySlug = new Map();

  for (const fig of baseList) {
    if (!fig?.slug) continue;
    mergedBySlug.set(fig.slug, fig);
  }

  const publishedCms = Array.isArray(cmsFigures)
    ? cmsFigures.filter(isPublishedCmsItem)
    : [];

  const newlyAdded = [];
  for (const cms of publishedCms) {
    const slug = cleanHistoryText(cms.slug);
    if (!slug) continue;
    const existing = mergedBySlug.get(slug) || null;
    const mapped = mapCmsFigureRecord(cms, existing);
    if (existing) {
      mergedBySlug.set(slug, mapped);
    } else {
      mergedBySlug.set(slug, mapped);
      newlyAdded.push(mapped);
    }
  }

  const updatedBase = baseList
    .filter((fig) => fig?.slug && mergedBySlug.has(fig.slug))
    .map((fig) => mergedBySlug.get(fig.slug));

  return [...newlyAdded, ...updatedBase];
}

export async function getPublicFiguresCatalog(options = {}) {
  const staticFigures = options.staticFigures || getAllHistoricalFigures();
  const remoteData = await fetchPublicCmsJson("/cms/public/figures", options);
  const cmsItems = Array.isArray(remoteData?.items) ? remoteData.items : [];
  return mergeHistoricalFigures(staticFigures, cmsItems);
}

export async function getPublicFigureBySlug(slug, options = {}) {
  const cleanSlug = cleanHistoryText(slug);
  if (!cleanSlug) return null;

  const staticFigure =
    options.staticFigure !== undefined
      ? options.staticFigure
      : getHistoricalFigureBySlug(cleanSlug);

  const remoteData = await fetchPublicCmsJson(
    `/cms/public/figures/${encodeURIComponent(cleanSlug)}`,
    options
  );
  const cmsFigure = remoteData?.figure;

  if (cmsFigure && isPublishedCmsItem(cmsFigure)) {
    const mapped = mapCmsFigureRecord(cmsFigure, staticFigure);
    return {
      ...mapped,
      relatedDays: staticFigure?.relatedDays || [],
      relatedFigures: staticFigure?.relatedFigures || [],
    };
  }

  return staticFigure || null;
}

// ============================================================================
// 3. NGÀY LỄ / SỰ KIỆN (HOLIDAYS) — HYBRID MERGE
// ============================================================================

function mapCmsHolidayToCatalogItem(cms, existing = null, fallbackIndex = 1000) {
  const slug = String(cms.slug || existing?.slug || toHolidaySlug(cms.title)).trim();
  const title = String(cms.title || existing?.name?.vi || slug).trim();
  const cmsCalendarType = String(cms.calendarType || "SOLAR").toUpperCase();
  const month = Number(cms.month);
  const day = Number(cms.day);

  const existingBaseCal =
    existing?.calendar_type === "lunar" ? "LUNAR" : "SOLAR";
  const keptOriginalDate =
    Boolean(existing) &&
    existingBaseCal === cmsCalendarType &&
    Number(existing.month) === month &&
    Number(existing.day) === day;

  const calendarType =
    keptOriginalDate && existing?.calendar_type === "solar_term"
      ? "solar_term"
      : cmsCalendarType === "LUNAR"
        ? "lunar"
        : "solar";

  const rule = keptOriginalDate && existing?.rule ? existing.rule : null;

  const cmsCategory = String(cms.category || "TRADITIONAL").toUpperCase();
  const isDayOff = Boolean(cms.isPublicHoliday);
  const tradition = cmsCategory === "RELIGIOUS" ? "buddhism" : "vietnam";

  let legacyCategory = "traditional";
  if (cmsCategory === "RELIGIOUS") {
    legacyCategory = existing?.category || "major";
  } else if (cmsCategory === "NATIONAL") {
    legacyCategory = isDayOff ? "public_holiday" : "commemorative";
  } else {
    legacyCategory = "traditional";
  }

  const shortLabel =
    existing?.short_label && existing.name?.vi === title
      ? existing.short_label
      : title.length > 20
        ? `${title.slice(0, 19).trim()}…`
        : title;

  return {
    ...(existing || {}),
    id: existing?.id ?? `cms-${fallbackIndex}`,
    slug,
    name: {
      vi: title,
      en: existing?.name?.en || title,
    },
    short_label: shortLabel,
    calendar_type: calendarType,
    month,
    day,
    rule,
    tradition,
    category: legacyCategory,
    is_day_off: isDayOff,
    is_major: Boolean(isDayOff || existing?.is_major),
    show_on_grid: existing ? Boolean(existing.show_on_grid) : true,
    summary:
      cms.description !== undefined && cms.description !== null && String(cms.description).trim() !== ""
        ? String(cms.description).trim()
        : existing?.summary || "",
    ritualGuide:
      cms.ritualGuide !== undefined && cms.ritualGuide !== null
        ? String(cms.ritualGuide).trim()
        : existing?.ritualGuide || "",
  };
}

export function mergeHolidaysCatalog(staticHolidays = ALL_HOLIDAYS_CATALOG, cmsHolidays = []) {
  const baseList = Array.isArray(staticHolidays) ? staticHolidays : [];
  const mergedBySlug = new Map();

  for (const item of baseList) {
    if (!item?.slug) continue;
    mergedBySlug.set(item.slug, item);
  }

  const publishedCms = Array.isArray(cmsHolidays)
    ? cmsHolidays.filter(isPublishedCmsItem)
    : [];

  const newlyAdded = [];
  publishedCms.forEach((cms, idx) => {
    const slug = String(cms.slug || "").trim();
    if (!slug) return;
    const existing = mergedBySlug.get(slug) || null;
    const mapped = mapCmsHolidayToCatalogItem(cms, existing, idx + 1);
    mergedBySlug.set(slug, mapped);
    if (!existing) {
      newlyAdded.push(mapped);
    }
  });

  const updatedBase = baseList
    .filter((item) => item?.slug && mergedBySlug.has(item.slug))
    .map((item) => mergedBySlug.get(item.slug));

  return [...updatedBase, ...newlyAdded];
}

export async function getPublicHolidaysCatalog(options = {}) {
  const staticHolidays = options.staticHolidays || ALL_HOLIDAYS_CATALOG;
  const remoteData = await fetchPublicCmsJson("/cms/public/holidays", options);
  const cmsItems = Array.isArray(remoteData?.items) ? remoteData.items : [];
  return mergeHolidaysCatalog(staticHolidays, cmsItems);
}

export default {
  resetCmsPublicOfflineState,
  mergeVanKhanCatalog,
  getPublicVanKhanCatalog,
  getPublicVanKhanBySlug,
  mergeHistoricalFigures,
  getPublicFiguresCatalog,
  getPublicFigureBySlug,
  mergeHolidaysCatalog,
  getPublicHolidaysCatalog,
};
