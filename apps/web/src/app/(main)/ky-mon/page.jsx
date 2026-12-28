import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import KyMonView from "@/features/kymon/views/KyMonView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Kỳ Môn Độn Giáp Thời Gia — Định Cục Sách Bổ Pháp GMT+7",
  description:
    "Lập bàn Kỳ Môn Độn Giáp Thời Gia theo kinh độ Mặt Trời GMT+7, Ký Khôn Nhị Cung, chấm điểm 8 Cửa, soi 10 Dụng Thần mưu sự và La bàn 24 Sơn mặt bằng.",
  path: "/ky-mon",
  keywords: [
    "kỳ môn độn giáp",
    "lập bàn kỳ môn",
    "sách bổ pháp",
    "dụng thần kỳ môn",
    "la bàn 24 sơn",
  ],
});

export default function KyMonLookupPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Bàn Kỳ Môn Độn Giáp Thời Gia Chuyển Bàn GMT+7",
      description: metadata.description,
      path: "/ky-mon",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Kỳ Môn Độn Giáp", path: "/ky-mon" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-kymon" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="kymon-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải bàn Kỳ Môn Độn Giáp...">
        <KyMonView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="kymon-bottom-in-article" />
      </div>
    </>
  );
}
