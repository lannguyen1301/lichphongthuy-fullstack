import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import TuViView from "@/features/tuvi/views/TuViView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Lập Lá Số Tử Vi Nam Phái (110 Sao) & Luận Giải 12 Cung",
  description:
    "An lá số Tử Vi Đẩu Số Nam Phái chuẩn 110 sao bản mệnh và 9 sao Lưu Niên, hiển thị 12 cung địa bàn, Thiên Bàn trung tâm, đường nối Tam Phương Tứ Chính, Tứ Hóa, Đại/Tiểu Vận và bản luận giải dễ hiểu 6 trụ cột cuộc đời.",
  path: "/tu-vi",
  keywords: [
    "lập lá số tử vi",
    "tử vi nam phái",
    "lá số tử vi 110 sao",
    "tam phương tứ chính",
    "tứ hóa tử vi",
    "đại vận tiểu vận lưu niên",
  ],
});

export default function TuViPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Lập Lá Số Tử Vi Nam Phái (110 Sao) & Luận Giải 12 Cung",
      description: metadata.description,
      path: "/tu-vi",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Tử Vi Nam Phái", path: "/tu-vi" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-tuvi" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="tuvi-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải bàn lá số Tử Vi Nam Phái...">
        <TuViView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="tuvi-bottom-in-article" />
      </div>
    </>
  );
}
