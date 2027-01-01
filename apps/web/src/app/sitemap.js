import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { getAllHexagrams, getVanKhanCatalog } from "@lichphongthuy/shared-engines/seo-data";
import {
  buildAbsoluteUrl,
  buildIsoDateWindow,
  buildYearMonthWindow,
  getVietnamTodayIso,
} from "@/lib/seo.js";

export const revalidate = 3600;

async function fetchPublishedCmsItemsForSitemap(endpointPath) {
  if (typeof globalThis.fetch !== "function") return [];
  if (typeof process !== "undefined" && process.env.CMS_DISABLE_REMOTE_FETCH === "true") {
    return [];
  }

  const rawOrigin = String(
    (typeof process !== "undefined" &&
      (process.env.INTERNAL_API_ORIGIN || process.env.API_PROXY_TARGET)) ||
      "http://localhost:4000"
  )
    .trim()
    .replace(/\/+$/, "");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1200);
  if (typeof timer.unref === "function") timer.unref();

  try {
    const res = await globalThis.fetch(`${rawOrigin}/api/v1${endpointPath}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      next: { revalidate: 60 },
      signal: controller.signal,
    });
    if (!res.ok) return [];
    const json = await res.json();
    const items = Array.isArray(json?.data?.items) ? json.data.items : [];
    return items.filter(
      (item) => item && item.slug && (!item.status || String(item.status).toUpperCase() === "PUBLISHED")
    );
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function loadHistoricalFiguresForSitemap() {
  const candidates = [
    path.resolve(process.cwd(), "src/lib/historicalDay.js"),
    path.resolve(process.cwd(), "apps/web/src/lib/historicalDay.js"),
  ];
  const modulePath = candidates.find((candidate) => fs.existsSync(candidate));
  let staticList = [];
  if (modulePath) {
    const mod = await import(/* webpackIgnore: true */ pathToFileURL(modulePath).href);
    staticList =
      typeof mod.getAllHistoricalFigures === "function" ? mod.getAllHistoricalFigures() : [];
  }

  const cmsFigures = await fetchPublishedCmsItemsForSitemap("/cms/public/figures");
  if (cmsFigures.length === 0) return staticList;

  const bySlug = new Map(staticList.filter((f) => f?.slug).map((f) => [f.slug, f]));
  for (const fig of cmsFigures) {
    if (!bySlug.has(fig.slug)) {
      bySlug.set(fig.slug, { slug: fig.slug });
    }
  }
  return Array.from(bySlug.values());
}

async function loadVanKhanForSitemap() {
  const staticCatalog = await getVanKhanCatalog();
  const cmsPrayers = await fetchPublishedCmsItemsForSitemap("/cms/public/prayers");
  if (cmsPrayers.length === 0) return staticCatalog;

  const baseItems = Array.isArray(staticCatalog?.items) ? staticCatalog.items : [];
  const bySlug = new Map(baseItems.filter((p) => p?.slug).map((p) => [p.slug, p]));
  for (const prayer of cmsPrayers) {
    if (!bySlug.has(prayer.slug)) {
      bySlug.set(prayer.slug, { slug: prayer.slug });
    }
  }
  return {
    ...staticCatalog,
    items: Array.from(bySlug.values()),
  };
}

export default async function sitemap() {
  const now = new Date();
  const todayVnIso = getVietnamTodayIso(now);

  const [hexagrams, vankhanCatalog, historicalFigures] = await Promise.all([
    getAllHexagrams(),
    loadVanKhanForSitemap(),
    loadHistoricalFiguresForSitemap(),
  ]);

  const corePages = [
    { path: "/", changeFrequency: "daily", priority: 1.0 },
    { path: "/dong-ho", changeFrequency: "daily", priority: 0.92 },
    { path: "/lich-tuan", changeFrequency: "daily", priority: 0.9 },
    { path: "/lich-nam", changeFrequency: "weekly", priority: 0.9 },
    { path: "/ngay-le", changeFrequency: "daily", priority: 0.92 },
    { path: "/dung-su", changeFrequency: "daily", priority: 0.95 },
    { path: "/bat-tu", changeFrequency: "weekly", priority: 0.95 },
    { path: "/tu-vi", changeFrequency: "weekly", priority: 0.95 },
    { path: "/hop-tuoi", changeFrequency: "weekly", priority: 0.95 },
    { path: "/phong-thuy-sim", changeFrequency: "weekly", priority: 0.95 },
    { path: "/ky-mon", changeFrequency: "daily", priority: 0.95 },
    { path: "/phi-tinh", changeFrequency: "weekly", priority: 0.9 },
    { path: "/bat-trach", changeFrequency: "weekly", priority: 0.92 },
    { path: "/sao-han", changeFrequency: "weekly", priority: 0.92 },
    { path: "/xong-dat", changeFrequency: "weekly", priority: 0.92 },
    { path: "/tien-ich", changeFrequency: "weekly", priority: 0.92 },
    { path: "/kinh-dich", changeFrequency: "monthly", priority: 0.88 },
    { path: "/van-khan", changeFrequency: "monthly", priority: 0.88 },
    { path: "/danh-nhan", changeFrequency: "weekly", priority: 0.88 },
  ].map((entry) => ({
    url: buildAbsoluteUrl(entry.path),
    lastModified: now,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));

  const legalPages = [
    { path: "/gioi-thieu", changeFrequency: "monthly", priority: 0.65 },
    { path: "/lien-he", changeFrequency: "monthly", priority: 0.65 },
    { path: "/chinh-sach-bao-mat", changeFrequency: "yearly", priority: 0.55 },
    { path: "/dieu-khoan-su-dung", changeFrequency: "yearly", priority: 0.55 },
    { path: "/mien-tru-trach-nhiem", changeFrequency: "yearly", priority: 0.55 },
  ].map((entry) => ({
    url: buildAbsoluteUrl(entry.path),
    lastModified: now,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));

  const monthEntries = buildYearMonthWindow(todayVnIso, 2, 9).map((ym) => ({
    url: buildAbsoluteUrl(ym.path),
    lastModified: now,
    changeFrequency: ym.isCurrent ? "daily" : "weekly",
    priority: ym.isCurrent ? 0.9 : 0.82,
  }));

  const dayEntries = buildIsoDateWindow(todayVnIso, 15, 45).map((iso) => ({
    url: buildAbsoluteUrl(`/lich-ngay/${iso}`),
    lastModified: now,
    changeFrequency: "daily",
    priority: iso === todayVnIso ? 0.92 : 0.78,
  }));

  const hexagramEntries = (hexagrams || [])
    .filter((hex) => hex?.slug)
    .map((hex) => ({
      url: buildAbsoluteUrl(`/kinh-dich/${hex.slug}`),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    }));

  const vanKhanEntries = (vankhanCatalog?.items || [])
    .filter((item) => item?.slug)
    .map((item) => ({
      url: buildAbsoluteUrl(`/van-khan/${item.slug}`),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.82,
    }));

  const figureEntries = (historicalFigures || [])
    .filter((fig) => fig?.slug)
    .map((fig) => ({
      url: buildAbsoluteUrl(`/danh-nhan/${fig.slug}`),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.82,
    }));

  return [
    ...corePages,
    ...legalPages,
    ...monthEntries,
    ...dayEntries,
    ...hexagramEntries,
    ...vanKhanEntries,
    ...figureEntries,
  ];
}
