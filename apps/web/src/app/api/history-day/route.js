import { NextResponse } from "next/server";
import { getHomeBlocHistoryPayload } from "@/lib/homeHistoryDay.js";
import { getVietnamTodayIso, parseStrictSolarIsoDate } from "@/lib/seo.js";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const rawDate = searchParams.get("date");

  let targetIso = getVietnamTodayIso();
  if (rawDate !== null && rawDate.trim() !== "") {
    const parsed = parseStrictSolarIsoDate(rawDate.trim());
    if (!parsed) {
      return NextResponse.json(
        {
          success: false,
          message: "Tham số date phải đúng định dạng Dương lịch YYYY-MM-DD hợp lệ (1900–2100).",
        },
        { status: 400 }
      );
    }
    targetIso = parsed.iso;
  }

  const data = getHomeBlocHistoryPayload(targetIso);

  return NextResponse.json(
    {
      success: true,
      data,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    }
  );
}
