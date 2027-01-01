import { getPublicVanKhanCatalog } from "@/services/cmsPublicService.js";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import VanKhanCatalogView from "@/features/vankhan/views/VanKhanCatalogView.jsx";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  getVietnamTodayIso,
} from "@/lib/seo.js";

export const revalidate = 3600;

export const metadata = buildPageMetadata({
  title: "Văn Khấn Cổ Truyền Việt Nam — Mùng 1, Ngày Rằm, Lễ Tết, Nhập Trạch & Khai Trương",
  description:
    "Tuyển tập Văn Khấn cổ truyền Việt Nam chuẩn mực, trang trọng và thực dụng: Văn khấn Mùng 1, Ngày Rằm, Giao Thừa, Ông Công Ông Táo, Khai Trương, Nhập Trạch, Động Thổ và Gia Tiên.",
  path: "/van-khan",
  keywords: [
    "văn khấn cổ truyền",
    "văn khấn mùng 1 ngày rằm",
    "văn khấn thần tài",
    "văn khấn nhập trạch",
    "văn khấn khai trương",
  ],
});

export default async function VanKhanCatalogPage() {
  const catalog = await getPublicVanKhanCatalog();
  const categories = catalog.categories || [];
  const items = catalog.items || [];
  const initialTodayIso = getVietnamTodayIso();

  const schemas = [
    buildArticleJsonLd({
      headline: "Kho Văn Khấn Cổ Truyền Việt Nam Chuẩn Mực & Thực Dụng",
      description: metadata.description,
      path: "/van-khan",
      articleSection: "Văn Khấn Cổ Truyền",
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Văn Khấn Cổ Truyền", path: "/van-khan" },
    ]),
  ];

  return (
    <>
      <JsonLd id="ld-vankhan-index" data={schemas} />
      <VanKhanCatalogView
        categories={categories}
        items={items}
        initialTodayIso={initialTodayIso}
        bottomSlot={
          <AdSlot variant="in-article" slotId="van-khan-bottom-in-article" />
        }
      />
    </>
  );
}
