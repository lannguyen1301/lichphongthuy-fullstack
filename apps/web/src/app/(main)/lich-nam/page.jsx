import { buildAbsoluteUrl } from "@/lib/seo.js";
import YearView from "@/features/calendar/views/YearView.jsx";

const PAGE_TITLE =
  "Lịch Năm Âm Dương (1900 – 2100), Vận Niên & Bảng 24 Tiết Khí | Lịch Phong Thủy";
const PAGE_DESC =
  "Tra cứu Lịch Năm Âm Dương toàn cảnh 12 tháng từ 1900 đến 2100, Niên Trụ Can Chi Nạp Âm, lọc nhanh ngày Hoàng Đạo, Mùng 1 & Rằm, kỳ nghỉ lễ dài và bảng 24 Tiết khí 4 mùa.";

export const metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESC,
  alternates: {
    canonical: "/lich-nam",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESC,
    url: buildAbsoluteUrl("/lich-nam"),
    siteName: "Lịch Phong Thủy",
    locale: "vi_VN",
    type: "website",
  },
};

function JsonLd({ data }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}

export default function LichNamPage() {
  const pageUrl = buildAbsoluteUrl("/lich-nam");
  const homeUrl = buildAbsoluteUrl("/");

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: PAGE_TITLE,
      description: PAGE_DESC,
      url: pageUrl,
      inLanguage: "vi-VN",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "Trang chủ",
          item: homeUrl,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Lịch Năm Âm Dương",
          item: pageUrl,
        },
      ],
    },
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <YearView />
    </>
  );
}
