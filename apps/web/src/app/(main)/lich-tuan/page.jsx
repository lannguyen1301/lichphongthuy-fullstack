import { buildAbsoluteUrl } from "@/lib/seo.js";
import WeekView from "@/features/calendar/views/WeekView.jsx";

const PAGE_TITLE = "Lịch Tuần Phong Thủy Âm Dương & Nhịp Cát Khí 7 Ngày | Lịch Phong Thủy";
const PAGE_DESC =
  "Xem Lịch Tuần Âm Dương GMT+7 từ Thứ Hai đến Chủ Nhật, Giờ Hoàng Đạo 12 canh giờ, chọn ngày vàng theo việc cần làm, biểu đồ nhịp cát khí 7 ngày và sự kiện lễ tiết trong tuần.";

export const metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESC,
  alternates: {
    canonical: "/lich-tuan",
  },
  openGraph: {
    title: PAGE_TITLE,
    description: PAGE_DESC,
    url: buildAbsoluteUrl("/lich-tuan"),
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

export default function LichTuanPage() {
  const pageUrl = buildAbsoluteUrl("/lich-tuan");
  const homeUrl = buildAbsoluteUrl("/");

  const schemas = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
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
          name: "Lịch Tuần Phong Thủy",
          item: pageUrl,
        },
      ],
    },
  ];

  return (
    <>
      <JsonLd data={schemas} />
      <WeekView />
    </>
  );
}
