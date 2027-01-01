import NextLink from "next/link";
import AdSlot from "@/components/ads/AdSlot.jsx";
import DanhNhanCatalogClient from "@/components/history/DanhNhanCatalogClient.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import { getPublicFiguresCatalog } from "@/services/cmsPublicService.js";
import {
  buildDanhNhanCatalogJsonLd,
  buildDanhNhanCatalogMetadata,
} from "@/lib/historicalFiguresSeo.js";

export const dynamic = "force-static";
export const revalidate = 3600;

export const metadata = buildDanhNhanCatalogMetadata();

function extractFigureMonths(fig) {
  const months = new Set();
  const parseMonth = (dm) => {
    if (!dm) return null;
    const m = /^(\d{1,2})[/-](\d{1,2})/.exec(String(dm).trim());
    if (!m) return null;
    const val = Number(m[2]);
    return val >= 1 && val <= 12 ? val : null;
  };
  const bMonth = parseMonth(fig.ngaySinh);
  const dMonth = parseMonth(fig.ngayMat);
  const pMonth = Number(fig.pinnedDate?.month);
  const cMonth = Number(fig.birthMonth);
  if (bMonth) months.add(bMonth);
  if (dMonth) months.add(dMonth);
  if (Number.isInteger(pMonth) && pMonth >= 1 && pMonth <= 12) months.add(pMonth);
  if (Number.isInteger(cMonth) && cMonth >= 1 && cMonth <= 12) months.add(cMonth);
  return Array.from(months).sort((a, b) => a - b);
}

export default async function DanhNhanCatalogPage() {
  const figures = await getPublicFiguresCatalog();
  const catalogJsonLd = buildDanhNhanCatalogJsonLd(figures);

  const catalogItems = figures.map((fig) => ({
    slug: fig.slug,
    ten: fig.ten,
    danhHieu: fig.danhHieu,
    lifespanLabel: fig.lifespanLabel,
    moTa: fig.moTa,
    nguonText: fig.nguonText,
    coverUrl: fig.coverUrl,
    months: extractFigureMonths(fig),
  }));

  const sortedDirectory = [...catalogItems].sort((a, b) =>
    a.ten.localeCompare(b.ten, "vi")
  );

  return (
    <div className="seo-page seo-figure-page">
      <JsonLd id="jsonld-danh-nhan-catalog" data={catalogJsonLd} />

      <div className="container">
        <div className="seo-page__stack">
          <nav className="seo-breadcrumb" aria-label="Breadcrumb">
            <NextLink href="/">Trang chủ</NextLink>
            <span className="seo-breadcrumb__sep" aria-hidden="true">
              →
            </span>
            <span className="seo-breadcrumb__current" aria-current="page">
              Danh Nhân
            </span>
          </nav>

          <header className="seo-legal-hero seo-figure-catalog-hero">
            <span className="seo-legal-hero__eyebrow">
              Di sản Nhân vật • Tư liệu Lịch sử &amp; Văn hóa Việt Nam
            </span>
            <h1 className="seo-legal-hero__title">Danh Nhân Lịch Sử &amp; Văn Hóa Việt Nam</h1>
            <p className="seo-legal-hero__lead">
              Không gian lưu trữ tiểu sử cô đọng, niên biểu sinh – mất đã đối chiếu nguồn tư liệu
              chính thống và kết nối trực tiếp với chuyên mục Ngày này năm xưa trên Lịch Vạn Niên.
            </p>
            <div className="seo-legal-hero__meta">
              <span>
                Đang lưu trữ: <strong>{figures.length} hồ sơ danh nhân</strong>
              </span>
              <span>
                Chuẩn hiển thị: <strong>Tranh thủy mặc 16:9 • SSG 0ms</strong>
              </span>
            </div>
          </header>

          <AdSlot variant="leaderboard" slotId="danh-nhan-leaderboard" />

          <section aria-labelledby="danh-nhan-grid-heading" className="seo-figure-section">
            <div className="seo-figure-section__head">
              <h2 id="danh-nhan-grid-heading" className="seo-figure-section__title">
                Hồ sơ Danh nhân tiêu biểu
              </h2>
              <div className="seo-figure-section__links">
                <NextLink href="/lich-ngay" className="seo-figure-chip">
                  Tra cứu Lịch Ngày →
                </NextLink>
                <NextLink href="/lich-thang" className="seo-figure-chip">
                  Xem Lịch Tháng →
                </NextLink>
              </div>
            </div>

            <DanhNhanCatalogClient figures={catalogItems} />

            <details className="seo-figure-directory">
              <summary className="seo-figure-directory__summary">
                Chỉ mục tra nhanh toàn bộ {sortedDirectory.length} Danh nhân (A–Z)
              </summary>
              <ul className="seo-figure-directory__list">
                {sortedDirectory.map((item) => (
                  <li key={item.slug} className="seo-figure-directory__item">
                    <NextLink href={`/danh-nhan/${item.slug}`} className="seo-figure-directory__link">
                      {item.ten}
                    </NextLink>
                  </li>
                ))}
              </ul>
            </details>
          </section>
        </div>
      </div>
    </div>
  );
}
