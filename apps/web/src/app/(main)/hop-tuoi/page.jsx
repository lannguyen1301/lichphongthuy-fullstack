import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import XemTuoiView from "@/features/xemtuoi/views/XemTuoiView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Xem Tuổi Hợp – Xung (Vợ Chồng, Làm Ăn & Chọn Năm Sinh Con)",
  description:
    "Chấm điểm độ hợp tuổi chuẩn học thuật theo Ngũ Hành Nạp Âm, Thiên Can, Địa Chi Tam Hợp – Lục Hợp, Cung Phi Bát Trạch và Thiên Mệnh Năm Sinh cho Vợ Chồng, Đối tác Làm Ăn và Chọn Năm Sinh Con hợp cả bố mẹ.",
  path: "/hop-tuoi",
  keywords: [
    "xem tuổi hợp xung",
    "xem tuổi vợ chồng",
    "xem tuổi làm ăn",
    "chọn năm sinh con hợp tuổi bố mẹ",
    "cung phi bát trạch",
    "ngũ hành nạp âm",
    "thông quan hóa giải",
  ],
});

export default function HopTuoiPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Xem Tuổi Hợp – Xung: Vợ Chồng, Làm Ăn & Chọn Năm Sinh Con",
      description: metadata.description,
      path: "/hop-tuoi",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Xem Tuổi Hợp – Xung", path: "/hop-tuoi" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-hop-tuoi" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="hop-tuoi-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải công cụ Xem Tuổi Hợp – Xung...">
        <XemTuoiView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="hop-tuoi-bottom-in-article" />
      </div>
    </>
  );
}
