import JsonLd from "@/components/seo/JsonLd.jsx";
import YearView from "@/features/calendar/views/YearView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo.js";

const PAGE_TITLE = "Lịch Năm Âm Dương (1900 – 2100), Vận Niên & Bảng 24 Tiết Khí";
const PAGE_DESC =
  "Tra cứu Lịch Năm Âm Dương toàn cảnh 12 tháng từ 1900 đến 2100, Niên Trụ Can Chi Nạp Âm, lọc nhanh ngày Hoàng Đạo, Mùng 1 & Rằm, kỳ nghỉ lễ dài và bảng 24 Tiết khí 4 mùa.";

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/lich-nam",
  keywords: [
    "lịch năm âm dương",
    "lịch vạn niên 12 tháng",
    "24 tiết khí",
    "vận niên can chi",
    "ngày hoàng đạo trong năm",
  ],
});

export default function LichNamPage() {
  const schemas = [
    buildWebPageJsonLd({
      type: "CollectionPage",
      name: PAGE_TITLE,
      description: PAGE_DESC,
      path: "/lich-nam",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Lịch Năm Âm Dương", path: "/lich-nam" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-lich-nam" data={schemas} />
      <YearView />
    </>
  );
}
