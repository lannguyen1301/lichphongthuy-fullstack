import worldCitiesData from "@lichphongthuy/shared-engines/data/world-cities.json";
import JsonLd from "@/components/seo/JsonLd.jsx";
import ClockView from "@/features/clock/views/ClockView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Đồng Hồ Phong Thủy & 12 Canh Giờ Âm Lịch",
  description:
    "Xem giờ thời gian thực, 12 canh giờ Hoàng Đạo - Hắc Đạo, Tứ Trụ tức thời và giờ chuẩn tại 24 thành phố lớn toàn cầu.",
  path: "/dong-ho",
  keywords: [
    "đồng hồ phong thủy",
    "12 canh giờ âm lịch",
    "giờ hoàng đạo hôm nay",
    "giờ hắc đạo",
    "tứ trụ tức thời",
    "giờ quốc tế",
    "khổng minh lục diệu",
  ],
});

export default function ClockPage() {
  const cities = Array.isArray(worldCitiesData) ? worldCitiesData : [];
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Đồng Hồ Phong Thủy & 12 Canh Giờ Âm Lịch",
      description: metadata.description,
      path: "/dong-ho",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Đồng Hồ & 12 Canh Giờ", path: "/dong-ho" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-dong-ho" data={schemas} />
      <ClockView initialCities={cities} />
    </>
  );
}
