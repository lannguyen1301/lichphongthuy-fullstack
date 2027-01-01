import JsonLd from "@/components/seo/JsonLd.jsx";
import FestivalView from "@/features/calendar/views/FestivalView.jsx";
import { getPublicHolidaysCatalog } from "@/services/cmsPublicService.js";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebPageJsonLd,
} from "@/lib/seo.js";

export const revalidate = 3600;

const PAGE_TITLE = "Sự Kiện, Ngày Lễ Tết Việt Nam & Đồng Hồ Đếm Ngược";
const PAGE_DESC =
  "Tra cứu 93 ngày lễ, Tết cổ truyền Việt Nam & lễ Phật giáo trong năm (1900 – 2100), đồng hồ đếm ngược thời gian thực, lịch nghỉ lễ ghép phép, phong tục và mẫu lời chúc hay.";

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESC,
  path: "/ngay-le",
  keywords: [
    "ngày lễ tết việt nam",
    "đếm ngược tết nguyên đán",
    "lịch nghỉ lễ",
    "ngày lễ phật giáo",
    "sự kiện lịch âm dương",
  ],
});

export default async function NgayLePage() {
  const holidaysCatalog = await getPublicHolidaysCatalog();
  const schemas = [
    buildWebPageJsonLd({
      type: "CollectionPage",
      name: PAGE_TITLE,
      description: PAGE_DESC,
      path: "/ngay-le",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Sự Kiện & Ngày Lễ Tết", path: "/ngay-le" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-ngay-le" data={schemas} />
      <FestivalView holidaysCatalog={holidaysCatalog} />
    </>
  );
}
