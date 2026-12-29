import NextLink from "next/link";
import { notFound } from "next/navigation";
import { LunarEngine } from "@lichphongthuy/shared-engines";
import AdSlot from "@/components/ads/AdSlot.jsx";
import OnThisDaySection from "@/components/history/OnThisDaySection.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  buildPageMetadata,
  parseStrictSolarIsoDate,
  shiftIsoDateByDays,
} from "@/lib/seo.js";
import { normalizeAgeHarmony } from "@/utils/lunarHarmony.js";

export const revalidate = 86400;

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

export async function generateMetadata({ params }) {
  const resolvedParams = await params;
  const parsed = parseStrictSolarIsoDate(resolvedParams?.date);

  if (!parsed) {
    return buildPageMetadata({
      title: "Ngày tra cứu không hợp lệ",
      description: "Định dạng ngày Dương lịch cần tra cứu phải theo chuẩn YYYY-MM-DD hợp lệ.",
      path: "/lich-ngay",
      noIndex: true,
    });
  }

  const rawSnap = LunarEngine.getFullDayInfo(parsed.day, parsed.month, parsed.year, 9);
  const snap = {
    ...rawSnap,
    ageHarmony: normalizeAgeHarmony(rawSnap?.ageHarmony),
  };
  const solarStr = `${pad2(snap.sDay)}/${pad2(snap.sMonth)}/${snap.sYear}`;
  const lunarStr = `${pad2(snap.lunarDay)}/${pad2(snap.lunarMonth)} Âm lịch (${snap.yearCanChi})`;

  return buildPageMetadata({
    title: `Lịch Ngày ${solarStr} — ${lunarStr} • Ngày ${snap.dayCanChi}`,
    description: `Xem chi tiết Lịch Âm Dương ngày ${solarStr} (${lunarStr}): Ngày ${snap.dayCanChi}, Nạp âm ${snap.dayNapAm}, Tiết ${snap.solarTerm}, Trực ${snap.trucObj?.name || ""}, Giờ Hoàng Đạo và Hướng xuất hành chuẩn GMT+7.`,
    path: `/lich-ngay/${parsed.iso}`,
    ogType: "article",
    keywords: [
      `lịch ngày ${solarStr}`,
      `âm lịch ngày ${solarStr}`,
      `ngày ${snap.dayCanChi}`,
      `giờ hoàng đạo ${solarStr}`,
      "lịch vạn niên",
    ],
  });
}

export default async function LichNgayDetailPage({ params }) {
  const resolvedParams = await params;
  const parsed = parseStrictSolarIsoDate(resolvedParams?.date);
  if (!parsed) {
    notFound();
  }

  const rawSnap = LunarEngine.getFullDayInfo(parsed.day, parsed.month, parsed.year, 9);
  const snap = {
    ...rawSnap,
    ageHarmony: normalizeAgeHarmony(rawSnap?.ageHarmony),
  };
  const solarStr = `${pad2(snap.sDay)}/${pad2(snap.sMonth)}/${snap.sYear}`;
  const lunarStr = `${pad2(snap.lunarDay)}/${pad2(snap.lunarMonth)}`;
  const prevIso = shiftIsoDateByDays(parsed.iso, -1);
  const nextIso = shiftIsoDateByDays(parsed.iso, 1);

  const fortuneModifier =
    snap.fortuneStatus === "good"
      ? "bento-surface__status--good"
      : snap.fortuneStatus === "bad"
        ? "bento-surface__status--bad"
        : "bento-surface__status--info";

  const canonicalPath = `/lich-ngay/${parsed.iso}`;
  const headline = `Lịch Âm Dương Ngày ${solarStr} — Âm lịch ${lunarStr} (${snap.yearCanChi})`;
  const description = `Thông tin lịch pháp chuẩn GMT+7 cho ngày ${solarStr}: Ngày ${snap.dayCanChi} (${snap.dayNapAm}), Tiết ${snap.solarTerm}, Trực ${snap.trucObj?.name || ""}, Giờ Hoàng Đạo: ${snap.goodHoursStr}.`;

  const schemas = [
    buildArticleJsonLd({
      headline,
      description,
      path: canonicalPath,
      articleSection: "Lịch Vạn Niên GMT+7",
      keywords: [snap.dayCanChi, snap.dayNapAm, `Tiết ${snap.solarTerm}`, solarStr],
    }),
    buildBreadcrumbJsonLd([
      { name: "Trang chủ", path: "/" },
      { name: "Lịch Ngày", path: canonicalPath },
    ]),
  ];

  return (
    <div className="container seo-page">
      <JsonLd id={`ld-day-${parsed.iso}`} data={schemas} />

      <div className="seo-page__stack">
        <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
          <NextLink href="/">Trang chủ</NextLink>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <NextLink
            href={`/lich-thang/${String(parsed.year).padStart(4, "0")}/${pad2(parsed.month)}`}
          >
            Lịch Tháng {pad2(parsed.month)}/{parsed.year}
          </NextLink>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <span className="seo-breadcrumb__current">Ngày {solarStr}</span>
        </nav>

        <div className="seo-day-nav" aria-label="Chuyển ngày Dương lịch">
          <div className="seo-day-nav__group">
            {prevIso ? (
              <NextLink href={`/lich-ngay/${prevIso}`} className="bento-surface__chip">
                ← Ngày trước ({prevIso})
              </NextLink>
            ) : null}
            <NextLink href="/lich-ngay" className="bento-surface__chip is-active">
              Hôm nay (GMT+7)
            </NextLink>
            {nextIso ? (
              <NextLink href={`/lich-ngay/${nextIso}`} className="bento-surface__chip">
                Ngày sau ({nextIso}) →
              </NextLink>
            ) : null}
          </div>

          <NextLink
            href={`/lich-thang/${String(parsed.year).padStart(4, "0")}/${pad2(parsed.month)}`}
            className="bento-surface__chip"
          >
            ← Lịch Tháng {pad2(parsed.month)}/{parsed.year}
          </NextLink>
        </div>

        <AdSlot variant="leaderboard" slotId="lich-ngay-top-leaderboard" />

        <div className="seo-two-col">
          <article className="bento-surface bento-surface--elevated">
            <div className="bento-surface__row">
              <span className="bento-surface__eyebrow">
                {snap.bilingualWeekday} • Tiết {snap.solarTerm}
              </span>
              <span className={`bento-surface__status ${fortuneModifier}`}>
                {snap.fortuneLabel} • Trực {snap.trucObj?.name}
              </span>
            </div>

            <h1 className="bento-surface__title">{headline}</h1>

            <p className="bento-surface__desc">
              {snap.lunarMonthFullLabel} • Nạp âm ngày: <strong>{snap.dayNapAm}</strong> (Năm{" "}
              {snap.yearCanChi} — {snap.yearNapAm}). Toàn bộ thông số được tính đồng bộ bằng{" "}
              <code>LunarEngine</code> theo múi giờ Việt Nam UTC+7.
            </p>

            <div className="bento-surface__meta-grid">
              <div className="bento-surface__subcard">
                <span className="bento-surface__label">Can Chi Tam Trụ Ngày</span>
                <strong className="bento-surface__value">
                  Ngày {snap.dayCanChi} • Tháng {snap.monthCanChi}
                </strong>
                <span className="bento-surface__hint">
                  Năm {snap.yearCanChi} ({snap.yearNapAm})
                </span>
              </div>

              <div className="bento-surface__subcard">
                <span className="bento-surface__label">Hướng Xuất Hành Cát Thần</span>
                <strong className="bento-surface__value">Hỷ Thần: {snap.directions?.hy}</strong>
                <span className="bento-surface__hint">Tài Thần: {snap.directions?.tai}</span>
              </div>

              <div className="bento-surface__subcard">
                <span className="bento-surface__label">Giờ Hoàng Đạo Trong Ngày</span>
                <strong className="bento-surface__value">6 khung giờ thuận lợi</strong>
                <span className="bento-surface__hint">{snap.goodHoursStr}</span>
              </div>

              <div className="bento-surface__subcard">
                <span className="bento-surface__label">Tuổi Hợp &amp; Lục Xung</span>
                <strong className="bento-surface__value">Tam hợp: {snap.ageHarmony?.tamHop}</strong>
                <span className="bento-surface__hint">
                  Lục hợp: {snap.ageHarmony?.lucHop} • Xung: {snap.ageHarmony?.xung}
                </span>
              </div>
            </div>

            {snap.trucObj?.desc ? (
              <div className="bento-surface__subcard" style={{ marginTop: "1.4rem" }}>
                <span className="bento-surface__label">Gợi ý ứng dụng Trực {snap.trucObj.name}</span>
                <p className="bento-surface__desc" style={{ marginTop: "0.4rem" }}>
                  {snap.trucObj.desc}
                </p>
              </div>
            ) : null}
          </article>

          <aside className="seo-page__stack" aria-label="Công cụ Huyền học mở rộng cho ngày này">
            <div className="bento-surface">
              <span className="bento-surface__eyebrow">Luận giải theo ngày {solarStr}</span>
              <h2 className="bento-surface__subtitle">Đối chiếu Kỳ Môn &amp; Phi Tinh</h2>
              <p className="bento-surface__desc">
                Mở trực tiếp bàn Kỳ Môn Độn Giáp hoặc Tinh Bàn Thời Không 4 lớp đúng vào mốc ngày{" "}
                <strong>{solarStr}</strong> để chọn canh giờ và phương vị hành sự thực tế.
              </p>

              <div className="bento-surface__chips" style={{ marginTop: "1.2rem" }}>
                <NextLink
                  href={`/ky-mon?date=${parsed.iso}&hour=9`}
                  className="bento-surface__chip is-active"
                >
                  Lập Bàn Kỳ Môn ngày {pad2(snap.sDay)}/{pad2(snap.sMonth)} →
                </NextLink>
                <NextLink
                  href={`/phi-tinh?date=${parsed.iso}&hour=9`}
                  className="bento-surface__chip"
                >
                  Xem Phi Tinh Thời Không
                </NextLink>
                <NextLink href="/van-khan" className="bento-surface__chip">
                  Tra Văn Khấn Cổ Truyền
                </NextLink>
                <NextLink href="/kinh-dich" className="bento-surface__chip">
                  64 Quẻ Kinh Dịch
                </NextLink>
              </div>
            </div>

            <AdSlot variant="sidebar" slotId="lich-ngay-sidebar" />
          </aside>
        </div>

        <OnThisDaySection date={parsed.iso} />

        <AdSlot variant="mobile-banner" slotId="lich-ngay-mobile-banner" />
      </div>
    </div>
  );
}
