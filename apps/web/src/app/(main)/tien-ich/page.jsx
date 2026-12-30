import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import UtilitiesView from "@/features/utilities/views/UtilitiesView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Trung Tâm Tiện Ích Vạn Niên — Đồng Hồ, Đổi Ngày Âm Dương, 24 Tiết Khí & Tính Ngày Công",
  description:
    "Tổ hợp 10 công cụ Vạn Niên & Cổ Học: Đồng hồ bấm giờ 1/100s, đếm ngược Pomodoro, báo thức trực tuyến, đổi ngày Âm Dương có tháng Nhuận, tra cứu 24 Tiết Khí chuẩn thiên văn UTC+7, đếm số ngày & ngày công văn phòng.",
  path: "/tien-ich",
  keywords: [
    "tiện ích vạn niên",
    "đổi ngày âm dương",
    "tra cứu 24 tiết khí",
    "tính ngày công văn phòng",
    "đếm số ngày giữa 2 mốc",
    "cộng trừ ngày âm dương",
    "đồng hồ bấm giờ trực tuyến",
    "đồng hồ đếm ngược pomodoro",
    "đồng hồ báo thức online",
  ],
});

export default function UtilitiesPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Trung Tâm Tiện Ích Vạn Niên Đa Năng — Lịch Phong Thủy",
      description: metadata.description,
      path: "/tien-ich",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Tiện Ích Vạn Niên", path: "/tien-ich" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-utilities" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="utilities-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải Trung tâm Tiện ích Vạn Niên...">
        <UtilitiesView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="utilities-bottom-in-article" />
      </div>
    </>
  );
}
