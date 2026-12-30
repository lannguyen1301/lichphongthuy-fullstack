import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import BaziView from "@/features/bazi/views/BaziView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Lập Lá Số Bát Tự (Tứ Trụ Tử Bình) & Phân Tích Dụng Thần Ngũ Hành",
  description:
    "An sao Tứ Trụ Năm - Tháng - Ngày - Giờ chuẩn tiết khí Lập Xuân, phân tích vượng suy Nhật Chủ, Tàng Can, Thập Thần, Thần Sát, khuyết mệnh Ngũ Hành, Dụng Thần và 8 Đại Vận cuộc đời.",
  path: "/bat-tu",
  keywords: [
    "lập lá số bát tự",
    "tứ trụ tử bình",
    "dụng thần ngũ hành",
    "hỷ thần kỵ thần",
    "nhật chủ bát tự",
    "đại vận lưu niên",
  ],
});

export default function BaziPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Lập Lá Số Bát Tự Tứ Trụ & Dụng Thần Ngũ Hành",
      description: metadata.description,
      path: "/bat-tu",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Lá Số Bát Tự", path: "/bat-tu" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-bazi" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="bazi-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải bàn lá số Bát Tự Tứ Trụ...">
        <BaziView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="bazi-bottom-in-article" />
      </div>
    </>
  );
}
