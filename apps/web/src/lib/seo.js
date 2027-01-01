import { appConfig } from "@/config/env.js";

export const SITE_NAME = appConfig.appName || "Lịch Phong Thủy";
export const DEFAULT_PRODUCTION_SITE_URL = "https://lichphongthuy.vn";

/**
 * Chuẩn hóa domain công khai cho metadataBase, canonical, sitemap & robots.txt.
 * Tự động rơi về domain production mặc định khi build chưa cấu hình biến môi trường hoặc đang trỏ localhost.
 */
export function resolveSiteUrl(rawUrl = appConfig.appUrl) {
  const cleaned = String(rawUrl || "").trim().replace(/\/+$/, "");
  if (!cleaned || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleaned)) {
    return DEFAULT_PRODUCTION_SITE_URL;
  }
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return DEFAULT_PRODUCTION_SITE_URL;
    }
    return parsed.origin;
  } catch {
    return DEFAULT_PRODUCTION_SITE_URL;
  }
}

export const SITE_URL = resolveSiteUrl(appConfig.appUrl);
export const BRAND_ICON_PATH = "/icon.svg";
export const FAVICON_PATH = "/favicon.ico";
export const APPLE_TOUCH_ICON_PATH = "/apple-touch-icon.png";
export const MANIFEST_PATH = "/manifest.webmanifest";
export const DEFAULT_OG_IMAGE = "/opengraph-image";
export const DEFAULT_TWITTER_IMAGE = "/twitter-image";
export const DEFAULT_OG_IMAGE_WIDTH = 1200;
export const DEFAULT_OG_IMAGE_HEIGHT = 630;
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "lienhe@lichphongthuy.vn";
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "hotro@lichphongthuy.vn";
export const ADS_CONTACT_EMAIL = process.env.NEXT_PUBLIC_ADS_EMAIL || "quangcao@lichphongthuy.vn";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MIN_SOLAR_YEAR = 1900;
const MAX_SOLAR_YEAR = 2100;

export function buildAbsoluteUrl(pathname = "/") {
  const raw = String(pathname || "/").trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  const normalized = raw.startsWith("/") ? raw : `/${raw}`;
  return `${SITE_URL}${normalized}`;
}

function inferOgImageMimeType(imageUrl = "") {
  const clean = String(imageUrl || "").split("?")[0].toLowerCase();
  if (clean.endsWith(".webp")) return "image/webp";
  if (clean.endsWith(".png")) return "image/png";
  if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
  return "";
}

/**
 * Chuẩn hóa Metadata cho từng trang Next.js App Router:
 * - Tự gắn `alternates.canonical` riêng cho từng route (không đặt cứng ở root layout).
 * - Hỗ trợ `noIndex: true` cho nhóm `(auth)` và `/ho-so`.
 * - Hỗ trợ `ogImage` tùy chỉnh (ví dụ ảnh bìa danh nhân hợp lệ) với fallback về `/opengraph-image`.
 */
export function buildPageMetadata({
  title,
  description,
  path = "/",
  keywords = [],
  ogType = "website",
  ogImage = null,
  noIndex = false,
} = {}) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const safeTitle = String(title || SITE_NAME).trim() || SITE_NAME;
  const safeDescription = String(description || "").trim();
  const customOgImage =
    typeof ogImage === "string" && ogImage.trim() && !/\.svg($|\?)/i.test(ogImage.trim())
      ? ogImage.trim()
      : "";
  const customMime = customOgImage ? inferOgImageMimeType(customOgImage) : "";

  const ogImageEntry = customOgImage
    ? {
        url: customOgImage,
        width: 1280,
        height: 720,
        ...(customMime ? { type: customMime } : {}),
        alt: `${safeTitle} — ${SITE_NAME}`,
      }
    : {
        url: DEFAULT_OG_IMAGE,
        width: DEFAULT_OG_IMAGE_WIDTH,
        height: DEFAULT_OG_IMAGE_HEIGHT,
        type: "image/png",
        alt: `${safeTitle} — ${SITE_NAME}`,
      };

  const ogFullTitle = safeTitle === SITE_NAME ? SITE_NAME : `${safeTitle} | ${SITE_NAME}`;

  const meta = {
    title: safeTitle,
    description: safeDescription,
    ...(Array.isArray(keywords) && keywords.length > 0
      ? { keywords: keywords.map((k) => String(k || "").trim()).filter(Boolean) }
      : {}),
    ...(!noIndex
      ? {
          alternates: {
            canonical: cleanPath,
          },
        }
      : {}),
    openGraph: {
      type: ogType,
      locale: "vi_VN",
      siteName: SITE_NAME,
      url: cleanPath,
      title: ogFullTitle,
      description: safeDescription,
      images: [ogImageEntry],
    },
    twitter: {
      card: "summary_large_image",
      title: ogFullTitle,
      description: safeDescription,
      images: [customOgImage || DEFAULT_TWITTER_IMAGE],
    },
  };

  if (noIndex) {
    meta.robots = {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
      },
    };
  }

  return meta;
}

/**
 * Lấy ngày hiện tại chuẩn múi giờ Việt Nam `Asia/Ho_Chi_Minh` (UTC+7)
 * độc lập hoàn toàn với múi giờ hệ thống của máy chủ (kể cả khi server chạy `TZ=UTC`).
 */
export function getVietnamTodayIso(now = new Date()) {
  const base = now instanceof Date ? now : new Date(now);
  const vnMillis = base.getTime() + 7 * 3600 * 1000;
  const vnDate = new Date(vnMillis);
  const y = vnDate.getUTCFullYear();
  const m = String(vnDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(vnDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Lấy Năm/Tháng hiện tại theo giờ Việt Nam `UTC+7`, tháng luôn 2 chữ số `01`..`12`.
 */
export function getVietnamCurrentYearMonth(now = new Date()) {
  const todayIso = getVietnamTodayIso(now);
  const [yearStr, monthStr] = todayIso.split("-");
  return {
    year: Number(yearStr),
    month: Number(monthStr),
    yearStr,
    monthStr,
    todayIso,
    path: `/lich-thang/${yearStr}/${monthStr}`,
  };
}

/**
 * Kiểm tra chặt chẽ tham số route `/lich-thang/[year]/[month]`:
 * - `year` bắt buộc 4 chữ số nguyên trong khoảng `1900..2100`
 * - `month` nguyên trong khoảng `1..12` (chấp nhận 1 hoặc 2 chữ số để phát hiện redirect canonical `1 -> 01`)
 * - Trả về `null` nếu sai định dạng hoặc ngoài dải `1900..2100` / `1..12`.
 */
export function parseMonthlyCalendarParams(rawYear, rawMonth) {
  if (typeof rawYear !== "string" && typeof rawYear !== "number") return null;
  if (typeof rawMonth !== "string" && typeof rawMonth !== "number") return null;

  const yText = String(rawYear);
  const mText = String(rawMonth);

  if (!/^\d{4}$/.test(yText) || !/^\d{1,2}$/.test(mText)) {
    return null;
  }

  const year = Number(yText);
  const month = Number(mText);

  if (
    !Number.isInteger(year) ||
    year < MIN_SOLAR_YEAR ||
    year > MAX_SOLAR_YEAR ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return null;
  }

  const yearStr = String(year).padStart(4, "0");
  const monthStr = String(month).padStart(2, "0");
  const canonicalPath = `/lich-thang/${yearStr}/${monthStr}`;

  return {
    year,
    month,
    yearStr,
    monthStr,
    canonicalPath,
    needsCanonicalRedirect: mText !== monthStr,
  };
}

/**
 * Cộng / trừ số tháng trên mốc `(year, month)` trong phạm vi hợp lệ `1900..2100`.
 */
export function shiftYearMonth(year, month, deltaMonths = 0) {
  const y = Number(year);
  const m = Number(month);
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    return null;
  }

  const totalMonths = y * 12 + (m - 1) + Number(deltaMonths || 0);
  const nextYear = Math.floor(totalMonths / 12);
  const nextMonth = ((totalMonths % 12) + 12) % 12 + 1;

  if (nextYear < MIN_SOLAR_YEAR || nextYear > MAX_SOLAR_YEAR) {
    return null;
  }

  const yearStr = String(nextYear).padStart(4, "0");
  const monthStr = String(nextMonth).padStart(2, "0");

  return {
    year: nextYear,
    month: nextMonth,
    yearStr,
    monthStr,
    ym: `${yearStr}-${monthStr}`,
    path: `/lich-thang/${yearStr}/${monthStr}`,
  };
}

/**
 * Sinh dải tháng `YYYY/MM` quanh mốc `centerIso` (mặc định `-2` đến `+9` = 12 tháng cho `sitemap.js`).
 */
export function buildYearMonthWindow(centerIso, pastMonths = 2, futureMonths = 9) {
  const parsedCenter = parseStrictSolarIsoDate(centerIso) || parseStrictSolarIsoDate(getVietnamTodayIso());
  if (!parsedCenter) return [];

  const list = [];
  for (let offset = -Math.abs(pastMonths); offset <= Math.abs(futureMonths); offset += 1) {
    const shifted = shiftYearMonth(parsedCenter.year, parsedCenter.month, offset);
    if (shifted) {
      list.push({
        ...shifted,
        offset,
        isCurrent: offset === 0,
      });
    }
  }
  return list;
}

/**
 * Kiểm tra chặt chẽ chuỗi ngày Dương lịch `YYYY-MM-DD`:
 * - Phải đúng định dạng 4-2-2 chữ số
 * - Năm nằm trong khoảng `1900..2100`
 * - Phải là ngày thực tồn tại trên lịch Gregory (chặn `2025-02-29`, `2026-04-31`, `2026-13-01`...)
 */
export function parseStrictSolarIsoDate(rawDate) {
  if (typeof rawDate !== "string") return null;
  const match = ISO_DATE_RE.exec(rawDate.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  if (
    !Number.isInteger(year) ||
    year < MIN_SOLAR_YEAR ||
    year > MAX_SOLAR_YEAR ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    iso: `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    year,
    month,
    day,
  };
}

/**
 * Cộng / trừ số ngày trên mốc `YYYY-MM-DD` an toàn theo UTC.
 */
export function shiftIsoDateByDays(isoDate, deltaDays) {
  const parsed = parseStrictSolarIsoDate(isoDate);
  if (!parsed) return null;
  const shifted = new Date(
    Date.UTC(parsed.year, parsed.month - 1, parsed.day + Number(deltaDays || 0))
  );
  const y = shifted.getUTCFullYear();
  if (y < MIN_SOLAR_YEAR || y > MAX_SOLAR_YEAR) return null;
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${String(y).padStart(4, "0")}-${m}-${d}`;
}

/**
 * Sinh dải ngày `YYYY-MM-DD` liên tiếp quanh mốc `centerIso` (dùng cho `sitemap.js` & SSG).
 */
export function buildIsoDateWindow(centerIso, pastDays = 15, futureDays = 45) {
  const base = parseStrictSolarIsoDate(centerIso) ? centerIso : getVietnamTodayIso();
  const list = [];
  for (let offset = -Math.abs(pastDays); offset <= Math.abs(futureDays); offset += 1) {
    const nextIso = shiftIsoDateByDays(base, offset);
    if (nextIso) list.push(nextIso);
  }
  return list;
}

/**
 * Chuẩn hóa `relatedTool.href` từ dữ liệu tĩnh v1 (`./day.html`, `./dungsu.html`...) sang route Next.js v2.
 */
export function resolveVanKhanRelatedHref(rawHref) {
  const href = String(rawHref || "").trim();
  if (!href) return "/lich-ngay";
  if (href.startsWith("/") && !href.endsWith(".html")) return href;
  if (href.includes("day.html")) return "/lich-ngay";
  if (href.includes("festival.html")) return "/ngay-le";
  if (href.includes("dungsu.html")) return "/dung-su";
  if (href.includes("xongdat.html")) return "/xong-dat";
  if (href.includes("saohan.html")) return "/sao-han";
  if (href.includes("bazi.html")) return "/bat-tu";
  if (href.includes("tuvi.html")) return "/tu-vi";
  if (href.includes("battrach.html")) return "/bat-trach";
  if (href.includes("xemtuoi.html")) return "/hop-tuoi";
  if (href.includes("phitinh.html")) return "/phi-tinh";
  if (href.includes("kymon.html")) return "/ky-mon";
  if (href.includes("sim.html")) return "/phong-thuy-sim";
  if (href.includes("utilities.html")) return "/tien-ich";
  if (href.includes("vankhan.html")) return "/van-khan";
  if (href.includes("clock.html")) return "/dong-ho";
  if (href.includes("week.html")) return "/lich-tuan";
  if (href.includes("year.html")) return "/lich-nam";
  if (href.includes("profile.html#anniversary")) return "/ho-so?tab=nguoi-than";
  if (href.includes("profile.html#vegan")) return "/ho-so?tab=thong-bao";
  if (href.includes("profile.html")) return "/ho-so";
  return "/lich-ngay";
}

export function serializeJsonLdSafe(schemaObj) {
  return JSON.stringify(schemaObj ?? {})
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildWebSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: SITE_URL,
    inLanguage: "vi-VN",
    description:
      "Nền tảng Lịch Vạn Niên GMT+7, Tra cứu Phong Thủy SIM, Kỳ Môn Độn Giáp, Huyền Không Phi Tinh, 64 Quẻ Kinh Dịch và Văn Khấn cổ truyền.",
  };
}

export function buildWebApplicationJsonLd({
  name,
  description,
  path = "/",
  applicationCategory = "LifestyleApplication",
} = {}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name,
    description,
    url: buildAbsoluteUrl(path),
    inLanguage: "vi-VN",
    applicationCategory,
    operatingSystem: "All",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "VND",
    },
    provider: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
  };
}

export function buildArticleJsonLd({
  headline,
  description,
  path = "/",
  articleSection = "Huyền học & Văn hóa Phương Đông",
  keywords = [],
} = {}) {
  const safeHeadline = String(headline || SITE_NAME).trim() || SITE_NAME;
  const safeDescription = String(description || safeHeadline).trim();
  const cleanKeywords = Array.isArray(keywords)
    ? keywords.map((k) => String(k || "").trim()).filter(Boolean)
    : [];

  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: safeHeadline,
    description: safeDescription,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": buildAbsoluteUrl(path),
    },
    inLanguage: "vi-VN",
    articleSection: String(articleSection || "Huyền học & Văn hóa Phương Đông").trim(),
    ...(cleanKeywords.length > 0 ? { keywords: cleanKeywords.join(", ") } : {}),
    author: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: buildAbsoluteUrl(DEFAULT_OG_IMAGE),
      },
    },
  };
}

export function buildWebPageJsonLd({
  type = "WebPage",
  name,
  description,
  path = "/",
  datePublished = "2026-01-01",
  dateModified = "2026-12-29",
  mainEntity,
} = {}) {
  return {
    "@context": "https://schema.org",
    "@type": type,
    name,
    description,
    url: buildAbsoluteUrl(path),
    inLanguage: "vi-VN",
    datePublished,
    dateModified,
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
    },
    publisher: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        "@type": "ImageObject",
        url: buildAbsoluteUrl(DEFAULT_OG_IMAGE),
      },
    },
    ...(mainEntity ? { mainEntity } : {}),
  };
}

export function buildBreadcrumbJsonLd(items = []) {
  const validItems = Array.isArray(items)
    ? items.filter((item) => item && String(item.name || "").trim() !== "")
    : [];

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: validItems.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: String(item.name).trim(),
      item: buildAbsoluteUrl(item.path || "/"),
    })),
  };
}

export function buildPersonJsonLd({
  name,
  description,
  path = "/danh-nhan",
  image,
  birthDate,
  deathDate,
  jobTitle,
  sources = [],
} = {}) {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    ...(description ? { description } : {}),
    url: buildAbsoluteUrl(cleanPath),
    mainEntityOfPage: {
      "@type": "ProfilePage",
      "@id": buildAbsoluteUrl(cleanPath),
    },
    ...(image ? { image: buildAbsoluteUrl(image) } : {}),
    ...(birthDate ? { birthDate } : {}),
    ...(deathDate ? { deathDate } : {}),
    ...(jobTitle ? { jobTitle } : {}),
    nationality: {
      "@type": "Country",
      name: "Việt Nam",
    },
    ...(Array.isArray(sources) && sources.length > 0
      ? {
          subjectOf: sources.map((sourceName) => ({
            "@type": "CreativeWork",
            name: sourceName,
            inLanguage: "vi-VN",
          })),
        }
      : {}),
  };
}
