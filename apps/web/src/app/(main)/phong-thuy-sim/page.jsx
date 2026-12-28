import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import SimView from "@/features/sim/views/SimView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Tra Cứu & Chấm Điểm Phong Thủy SIM 4 Tầng",
  description:
    "Chấm điểm Phong Thủy SIM chính xác theo Bát Cực Linh Số (chế hóa kẹp 0/5), Ngũ Hành Lạc Thư, Dụng Thần Bát Tự, Quẻ Mai Hoa và 80 Linh Động Số.",
  path: "/phong-thuy-sim",
  keywords: [
    "phong thủy sim",
    "chấm điểm sim",
    "bát cực linh số",
    "xem bói số điện thoại",
    "quẻ kinh dịch sim",
  ],
});

export default function SimLookupPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Công cụ Tra cứu & Chấm điểm Phong Thủy SIM 4 Tầng",
      description: metadata.description,
      path: "/phong-thuy-sim",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Phong Thủy SIM", path: "/phong-thuy-sim" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-sim" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="sim-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải công cụ Phong Thủy SIM...">
        <SimView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="sim-bottom-in-article" />
      </div>
    </>
  );
}
