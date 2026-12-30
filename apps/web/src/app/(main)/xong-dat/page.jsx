import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import XongDatView from "@/features/xongdat/views/XongDatView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Xem Tuổi Xông Đất Đầu Năm Hợp Tuổi Gia Chủ (Chấm Điểm 6 Tiêu Chí)",
  description:
    "Tra cứu Top 10 tuổi xông đất, xông nhà đầu năm hợp tuổi gia chủ theo Ngũ Hành Nạp Âm, Thiên Can, Địa Chi Tam Hợp – Lục Hợp; lọc sạch tuổi phạm Thái Tuế – Tam Tai, chấm điểm trực tiếp người thân trong gia đình và xem giờ Hoàng Đạo sáng Mùng 1 Tết.",
  path: "/xong-dat",
  keywords: [
    "xem tuổi xông đất",
    "chọn tuổi xông nhà đầu năm",
    "xông đất hợp tuổi gia chủ",
    "chấm điểm 6 tiêu chí xông đất",
    "giờ hoàng đạo mùng 1 tết",
    "hướng hỷ thần tài thần mùng 1",
    "tam hợp lục hợp thái tuế tam tai",
  ],
});

export default function XongDatPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Xem Tuổi Xông Đất & Xông Nhà Đầu Năm Hợp Tuổi Gia Chủ",
      description: metadata.description,
      path: "/xong-dat",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Tuổi Xông Đất", path: "/xong-dat" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-xong-dat" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="xong-dat-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải công cụ Xem Tuổi Xông Đất...">
        <XongDatView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="xong-dat-bottom-in-article" />
      </div>
    </>
  );
}
