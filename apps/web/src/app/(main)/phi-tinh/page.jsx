import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import PhiTinhView from "@/features/phitinh/views/PhiTinhView.jsx";
import {
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  buildWebApplicationJsonLd,
} from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Huyền Không Phi Tinh & Tinh Bàn Nhà Ở 24 Sơn Vận 9",
  description:
    "Lập tinh bàn Thời Không Phi Tinh 4 lớp (Niên, Nguyệt, Nhật, Thời) và Trạch Bàn Nhà Ở 24 Sơn Hạ Nguyên Vận 9 kết hợp Cung Phi Bát Trạch.",
  path: "/phi-tinh",
  keywords: [
    "huyền không phi tinh",
    "tinh bàn nhà ở",
    "cửu tinh vận 9",
    "trạch bàn 24 sơn",
    "thẩm thị huyền không",
  ],
});

export default function PhiTinhLookupPage() {
  const schemas = [
    buildWebApplicationJsonLd({
      name: "Huyền Không Phi Tinh Thời Không & Trạch Bàn 24 Sơn",
      description: metadata.description,
      path: "/phi-tinh",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Huyền Không Phi Tinh", path: "/phi-tinh" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-phitinh" data={schemas} />
      <div className="container">
        <AdSlot variant="leaderboard" slotId="phitinh-top-leaderboard" />
      </div>
      <SuspendedRouteBridge fallbackLabel="Đang tải tinh bàn Huyền Không Phi Tinh...">
        <PhiTinhView />
      </SuspendedRouteBridge>
      <div className="container">
        <AdSlot variant="in-article" slotId="phitinh-bottom-in-article" />
      </div>
    </>
  );
}
