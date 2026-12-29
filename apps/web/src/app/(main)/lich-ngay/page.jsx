import { redirect } from "next/navigation";
import { getVietnamTodayIso, parseStrictSolarIsoDate } from "@/lib/seo.js";

export const dynamic = "force-dynamic";

export default async function LichNgayIndexPage({ searchParams }) {
  const resolvedSearch = await searchParams;
  const rawDate = Array.isArray(resolvedSearch?.date)
    ? resolvedSearch.date[0]
    : resolvedSearch?.date;
  const parsed = parseStrictSolarIsoDate(rawDate);
  const targetIso = parsed ? parsed.iso : getVietnamTodayIso();
  redirect(`/lich-ngay/${targetIso}`);
}
