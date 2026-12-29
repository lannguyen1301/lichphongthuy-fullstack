import { getAllHexagrams, getVanKhanCatalog } from "@lichphongthuy/shared-engines/seo-data";
import {
  buildAbsoluteUrl,
  buildIsoDateWindow,
  buildYearMonthWindow,
  getVietnamTodayIso,
} from "@/lib/seo.js";

export const revalidate = 3600;

export default async function sitemap() {
  const now = new Date();
  const todayVnIso = getVietnamTodayIso(now);

  const [hexagrams, vankhanCatalog] = await Promise.all([
    getAllHexagrams(),
    getVanKhanCatalog(),
  ]);

  const corePages = [
    { path: "/", changeFrequency: "daily", priority: 1.0 },
    { path: "/phong-thuy-sim", changeFrequency: "weekly", priority: 0.95 },
    { path: "/ky-mon", changeFrequency: "daily", priority: 0.95 },
    { path: "/phi-tinh", changeFrequency: "weekly", priority: 0.9 },
    { path: "/kinh-dich", changeFrequency: "monthly", priority: 0.88 },
    { path: "/van-khan", changeFrequency: "monthly", priority: 0.88 },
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

  const hexagramEntries = hexagrams.map((hex) => ({
    url: buildAbsoluteUrl(`/kinh-dich/${hex.slug}`),
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const vanKhanEntries = (vankhanCatalog.items || []).map((item) => ({
    url: buildAbsoluteUrl(`/van-khan/${item.slug}`),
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
  ];
}
