import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import HomeView from "@/features/home/views/HomeView.jsx";
import { buildBreadcrumbJsonLd, buildPageMetadata, buildWebApplicationJsonLd } from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Lịch Vạn Niên Hôm Nay, Phong Thủy SIM, Kỳ Môn & Phi Tinh",
  description:
    "Xem Lịch Âm Dương hôm nay chuẩn GMT+7, Giờ Hoàng Đạo, Tiết Khí, Tra cứu Phong Thủy SIM, Kỳ Môn Độn Giáp, Huyền Không Phi Tinh, 64 Quẻ Kinh Dịch & Văn Khấn.",
  path: "/",
  keywords: [
    "lịch vạn niên",
    "lịch âm hôm nay",
    "giờ hoàng đạo",
    "phong thủy sim",
    "kỳ môn độn giáp",
    "huyền không phi tinh",
    "64 quẻ kinh dịch",
    "văn khấn cổ truyền",
  ],
});

export default function HomePage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Lịch Phong Thủy v2 — Lịch Vạn Niên & Huyền Học Deterministic",
      description: metadata.description,
      path: "/",
    }),
    buildBreadcrumbJsonLd([{ name: "Trang chủ", path: "/" }]),
  ];

  return (
    <>
      <JsonLd id="ld-home" data={schemas} />
      <HomeView />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="home-bottom-leaderboard" />
      </div>
    </>
  );
}
