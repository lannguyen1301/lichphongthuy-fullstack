import { redirect } from "next/navigation";
import { getVietnamTodayIso } from "@/lib/seo.js";

export const dynamic = "force-dynamic";

export default function LichNgayIndexPage() {
  const todayVn = getVietnamTodayIso();
  redirect(`/lich-ngay/${todayVn}`);
}
