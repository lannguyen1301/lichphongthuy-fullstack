import { buildAbsoluteUrl } from "@/lib/seo.js";
import FestivalView from "@/features/calendar/views/FestivalView.jsx";

const PAGE_TITLE =
  "Sự Kiện, Ngày Lễ Tết Việt Nam & Đồng Hồ Đếm Ngược | Lịch Phong Thủy";
const PAGE_DESC =
  "Tra cứu 93 ngày lễ, Tết cổ truyền Việt Nam & lễ Phật giáo trong năm (1900 – 2100), đồng hồ đếm ngược thời gian thực, lịch nghỉ lễ ghép phép, phong tục và mẫu lời chúc hay.";

export const metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESC,
  alternates: {
    canonical: "/ngay-le",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESC,
    url: buildAbsoluteUrl("/ngay-le"),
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

export default function NgayLePage() {
  const pageUrl = buildAbsoluteUrl("/ngay-le");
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
          name: "Sự Kiện & Ngày Lễ Tết",
          item: pageUrl,
        },
      ],
    },
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <FestivalView />
    </>
  );
}
