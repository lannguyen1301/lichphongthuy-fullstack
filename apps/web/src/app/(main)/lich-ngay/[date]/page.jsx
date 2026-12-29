import { notFound } from "next/navigation";
import { LunarEngine } from "@lichphongthuy/shared-engines";
import AdSlot from "@/components/ads/AdSlot.jsx";
import OnThisDaySection from "@/components/history/OnThisDaySection.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import DayDetailView from "@/features/day/views/DayDetailView.jsx";
import { getHistoricalDayData } from "@/lib/historicalDay.js";
import { getHomeBlocHistoryPayload } from "@/lib/homeHistoryDay.js";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  parseStrictSolarIsoDate,
  shiftIsoDateByDays,
} from "@/lib/seo.js";
import { normalizeAgeHarmony } from "@/utils/lunarHarmony.js";

export const revalidate = 86400;

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const parsed = parseStrictSolarIsoDate(resolvedParams?.date);

  if (!parsed) {
    return buildPageMetadata({
      title: "Ngày tra cứu không hợp lệ",
      description: "Định dạng ngày Dương lịch cần tra cứu phải theo chuẩn YYYY-MM-DD hợp lệ.",
      path: "/lich-ngay",
      noIndex: true,
    });
  }

  const rawSnap = LunarEngine.getFullDayInfo(parsed.day, parsed.month, parsed.year, 9);
  const snap = {
    ...rawSnap,
    ageHarmony: normalizeAgeHarmony(rawSnap?.ageHarmony),
  };
  const solarStr = `${pad2(snap.sDay)}/${pad2(snap.sMonth)}/${snap.sYear}`;
  const lunarStr = `${pad2(snap.lunarDay)}/${pad2(snap.lunarMonth)} Âm lịch (${snap.yearCanChi})`;

  return buildPageMetadata({
    title: `Lịch Ngày ${solarStr} — ${lunarStr} • Ngày ${snap.dayCanChi}`,
    description: `Xem chi tiết Lịch Âm Dương ngày ${solarStr} (${lunarStr}): Ngày ${snap.dayCanChi}, Nạp âm ${snap.dayNapAm}, Tiết ${snap.solarTerm}, Trực ${snap.trucObj?.name || ""}, Giờ Hoàng Đạo và Hướng xuất hành chuẩn GMT+7.`,
    path: `/lich-ngay/${parsed.iso}`,
    ogType: "article",
    keywords: [
      `lịch ngày ${solarStr}`,
      `âm lịch ngày ${solarStr}`,
      `ngày ${snap.dayCanChi}`,
      `giờ hoàng đạo ${solarStr}`,
      "lịch vạn niên",
    ],
  });
}

export default async function LichNgayDetailPage({ params }) {
  const resolvedParams = await params;
  const parsed = parseStrictSolarIsoDate(resolvedParams?.date);
  if (!parsed) {
    notFound();
  }

  const rawSnap = LunarEngine.getFullDayInfo(parsed.day, parsed.month, parsed.year, 9);
  const snap = {
    ...rawSnap,
    ageHarmony: normalizeAgeHarmony(rawSnap?.ageHarmony),
  };
  const solarStr = `${pad2(snap.sDay)}/${pad2(snap.sMonth)}/${snap.sYear}`;
  const lunarStr = `${pad2(snap.lunarDay)}/${pad2(snap.lunarMonth)}`;
  const prevIso = shiftIsoDateByDays(parsed.iso, -1);
  const nextIso = shiftIsoDateByDays(parsed.iso, 1);

  const historicalDayData = getHistoricalDayData(parsed.iso);
  const initialHistory = getHomeBlocHistoryPayload(parsed.iso);

  const canonicalPath = `/lich-ngay/${parsed.iso}`;
  const headline = `Lịch Âm Dương Ngày ${solarStr} — Âm lịch ${lunarStr} (${snap.yearCanChi})`;
  const description = `Thông tin lịch pháp chuẩn GMT+7 cho ngày ${solarStr}: Ngày ${snap.dayCanChi} (${snap.dayNapAm}), Tiết ${snap.solarTerm}, Trực ${snap.trucObj?.name || ""}, Giờ Hoàng Đạo: ${snap.goodHoursStr}.`;

  const schemas = [
    buildArticleJsonLd({
      headline,
      description,
      path: canonicalPath,
      articleSection: "Lịch Vạn Niên GMT+7",
      keywords: [snap.dayCanChi, snap.dayNapAm, `Tiết ${snap.solarTerm}`, solarStr],
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Lịch Ngày", path: canonicalPath },
    ]),
  ];

  return (
    <>
      <JsonLd id={`ld-day-${parsed.iso}`} data={schemas} />
      <DayDetailView
        day={parsed.day}
        month={parsed.month}
        year={parsed.year}
        isoDate={parsed.iso}
        prevIso={prevIso}
        nextIso={nextIso}
        initialDayInfo={snap}
        initialHistory={initialHistory}
        onThisDaySlot={
          <OnThisDaySection date={parsed.iso} data={historicalDayData} />
        }
        bottomAdSlot={
          <AdSlot variant="leaderboard" slotId="lich-ngay-bottom-leaderboard" />
        }
      />
    </>
  );
}
