import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import SaoHanView from "@/features/saohan/views/SaoHanView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Xem Sao Hạn Gia Đình (Cửu Diệu, Bát Hạn, Tam Tai, Kim Lâu, Hoang Ốc)",
  description:
    "Tra cứu bảng Sao Hạn gia đình chuẩn Âm lịch (tự quy đổi người sinh trước Tết): tính tuổi mụ, 9 sao Cửu Diệu chiếu mệnh, 8 niên hạn Bát Hạn, Tam Tai, Kim Lâu, Hoang Ốc, Thái Tuế, lịch cúng sao giải hạn và xuất PDF / Word.",
  path: "/sao-han",
  keywords: [
    "xem sao hạn",
    "bảng sao hạn gia đình",
    "cửu diệu chiếu mệnh",
    "bát hạn niên hạn",
    "tam tai kim lâu hoang ốc",
    "thái tuế",
    "cúng sao giải hạn",
    "văn khấn cúng sao",
  ],
});

export default function SaoHanPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Bảng Sao Hạn Gia Đình (Cửu Diệu, Bát Hạn, Tam Tai & Giải Hạn)",
      description: metadata.description,
      path: "/sao-han",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Xem Sao Hạn", path: "/sao-han" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-sao-han" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="sao-han-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải Bảng Sao Hạn Gia Đình...">
        <SaoHanView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="sao-han-bottom-in-article" />
      </div>
    </>
  );
}
