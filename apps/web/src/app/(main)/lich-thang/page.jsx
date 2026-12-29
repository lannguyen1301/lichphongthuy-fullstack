import { redirect } from "next/navigation";
import { getVietnamCurrentYearMonth } from "@/lib/seo.js";

export const dynamic = "force-dynamic";

export default function LichThangIndexPage() {
  const currentVn = getVietnamCurrentYearMonth();
  redirect(currentVn.path);
}
