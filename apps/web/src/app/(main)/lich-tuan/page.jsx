import JsonLd from "@/components/seo/JsonLd.jsx";
import WeekView from "@/features/calendar/views/WeekView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo.js";

const PAGE_TITLE = "Lịch Tuần Phong Thủy Âm Dương & Nhịp Cát Khí 7 Ngày";
const PAGE_DESC =
  "Xem Lịch Tuần Âm Dương GMT+7 từ Thứ Hai đến Chủ Nhật, Giờ Hoàng Đạo 12 canh giờ, chọn ngày vàng theo việc cần làm, biểu đồ nhịp cát khí 7 ngày và sự kiện lễ tiết trong tuần.";

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/lich-tuan",
  keywords: [
    "lịch tuần âm dương",
    "lịch tuần phong thủy",
    "ngày tốt trong tuần",
    "giờ hoàng đạo 7 ngày",
    "lịch vạn niên tuần này",
  ],
});

export default function LichTuanPage() {
  const schemas = [
    buildWebPageJsonLd({
      type: "WebPage",
      name: PAGE_TITLE,
      description: PAGE_DESC,
      path: "/lich-tuan",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Lịch Tuần Phong Thủy", path: "/lich-tuan" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-lich-tuan" data={schemas} />
      <WeekView />
    </>
  );
}
