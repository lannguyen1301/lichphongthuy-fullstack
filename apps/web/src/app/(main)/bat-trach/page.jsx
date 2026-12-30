import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import BatTrachView from "@/features/battrach/views/BatTrachView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Xem Hướng Nhà & La Bàn Bát Trạch Minh Cảnh (Đông / Tây Tứ Mệnh)",
  description:
    "Tính Cung Phi Bát Trạch theo năm sinh Âm lịch & giới tính, xác định Đông/Tây Tứ Mệnh, tra la bàn 8 hướng Sinh Khí – Thiên Y – Diên Niên – Phục Vị và bố trí chuẩn Cửa chính, Bếp (Tọa Hung Hướng Cát), Bàn thờ, Giường ngủ.",
  path: "/bat-trach",
  keywords: [
    "xem hướng nhà bát trạch",
    "la bàn bát trạch 24 sơn",
    "cung phi mệnh quái",
    "đông tứ mệnh tây tứ mệnh",
    "sinh khí thiên y diên niên phục vị",
    "tọa hung hướng cát",
    "bố trí bếp bàn thờ phòng ngủ",
  ],
});

export default function BatTrachPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Xem Hướng Nhà & La Bàn Bát Trạch Minh Cảnh",
      description: metadata.description,
      path: "/bat-trach",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Hướng Nhà & Bát Trạch", path: "/bat-trach" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-bat-trach" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="bat-trach-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải La Bàn Bát Trạch Minh Cảnh...">
        <BatTrachView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="bat-trach-bottom-in-article" />
      </div>
    </>
  );
}
