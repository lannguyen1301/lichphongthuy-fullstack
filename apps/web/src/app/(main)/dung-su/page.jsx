import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import DungSuView from "@/features/dungsu/views/DungSuView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title:
    "Lịch Dụng Sự & Xem Ngày Tốt Hợp Tuổi (Khai Trương, Cưới Hỏi, Động Thổ, An Táng)",
  description:
    "Lọc nhanh ngày tốt hợp tuổi gia chủ theo mục đích: Khai trương, Cưới hỏi, Động thổ, Nhập trạch, Xuất hành, Mua xe, Ký hợp đồng, An táng; tự loại ngày Tam Nương, Nguyệt Kỵ, Sát Chủ, Thọ Tử và tích hợp công cụ Tính Trùng Tang.",
  path: "/dung-su",
  keywords: [
    "lịch dụng sự",
    "xem ngày tốt hợp tuổi",
    "chọn ngày khai trương",
    "chọn ngày cưới hỏi",
    "chọn ngày động thổ",
    "xem ngày nhập trạch",
    "tính trùng tang",
    "ngày hoàng đạo 12 trực",
  ],
});

export default function DungSuPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Lịch Dụng Sự & Xem Ngày Tốt Hợp Tuổi — Trạch Nhật Chuẩn Âm Lịch",
      description: metadata.description,
      path: "/dung-su",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Lịch Dụng Sự", path: "/dung-su" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-dung-su" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="dung-su-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải Lịch Dụng Sự & Xem Ngày Tốt...">
        <DungSuView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="dung-su-bottom-in-article" />
      </div>
    </>
  );
}
