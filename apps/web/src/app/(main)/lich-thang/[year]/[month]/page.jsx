import NextLink from "next/link";
import { notFound, redirect } from "next/navigation";
import AdSlot from "@/components/ads/AdSlot.jsx";
import JsonLd from "@/components/seo/JsonLd.jsx";
import {
  WEEKDAY_HEADERS,
  buildMonthlyCalendarData,
  buildMonthlyCalendarJsonLd,
  buildMonthlyCalendarMetadata,
} from "@/lib/monthlyCalendar.js";
import { parseMonthlyCalendarParams } from "@/lib/seo.js";

export const revalidate = 86400;

export async function generateMetadata({ params }) {
  const { year, month } = await params;
  const parsed = parseMonthlyCalendarParams(year, month);

  if (!parsed) {
    return buildMonthlyCalendarMetadata(null);
  }

  const monthData = buildMonthlyCalendarData(parsed.year, parsed.month);
  return buildMonthlyCalendarMetadata(monthData);
}

export default async function LichThangDetailPage({ params }) {
  const { year, month } = await params;
  const parsed = parseMonthlyCalendarParams(year, month);

  if (!parsed) {
    notFound();
  }

  if (parsed.needsCanonicalRedirect) {
    redirect(parsed.canonicalPath);
  }

  const monthData = buildMonthlyCalendarData(parsed.year, parsed.month);
  const schemas = buildMonthlyCalendarJsonLd(monthData);

  const { navigation } = monthData;

  return (
    <div className="container seo-page monthly-cal">
      <JsonLd id={`ld-month-${monthData.yearStr}-${monthData.monthStr}`} data={schemas} />

      <div className="seo-page__stack">
        <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
          <NextLink href="/">Trang chủ</NextLink>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <span>Lịch Vạn Niên</span>
          <span className="seo-breadcrumb__sep" aria-hidden="true">
            /
          </span>
          <span className="seo-breadcrumb__current">
            Lịch Tháng {monthData.monthStr}/{monthData.year}
          </span>
        </nav>

        <section
          className="bento-surface bento-surface--elevated monthly-cal__header"
          aria-labelledby="monthly-cal-heading"
        >
          <div className="monthly-cal__hero-top">
            <div className="monthly-cal__hero-copy">
              <span className="bento-surface__eyebrow">
                Lịch Vạn Niên GMT+7 • {monthData.lunarSpanText}
              </span>
              <h1 id="monthly-cal-heading" className="bento-surface__title monthly-cal__title">
                Lịch Âm Dương Tháng {monthData.monthStr} Năm {monthData.year}
              </h1>
              <p className="bento-surface__desc">
                Tổng cộng <strong>{monthData.daysInMonth} ngày</strong> Dương lịch •{" "}
                <strong>{monthData.auspiciousDays.length} ngày Hoàng Đạo</strong> • Tiết khí:{" "}
                <strong>{monthData.termNamesText}</strong>. Bấm vào từng ô ngày để xem chi tiết Can
                Chi Tam Trụ, 12 Trực, Giờ Hoàng Đạo và Hướng Cát Thần.
              </p>
            </div>

            <div className="monthly-cal__year-controls" aria-label="Chuyển năm Dương lịch">
              {navigation.prevYear ? (
                <NextLink href={navigation.prevYear.path} className="bento-surface__chip">
                  « Năm {navigation.prevYear.year}
                </NextLink>
              ) : null}
              <span className="monthly-cal__year-badge">Năm {monthData.year}</span>
              {navigation.nextYear ? (
                <NextLink href={navigation.nextYear.path} className="bento-surface__chip">
                  Năm {navigation.nextYear.year} »
                </NextLink>
              ) : null}
            </div>
          </div>

          <nav className="monthly-cal__nav-bar" aria-label="Chuyển tháng nhanh">
            <div className="monthly-cal__nav-actions">
              {navigation.prevMonth ? (
                <NextLink href={navigation.prevMonth.path} className="bento-surface__chip">
                  ← Tháng {navigation.prevMonth.monthStr}/{navigation.prevMonth.year}
                </NextLink>
              ) : null}
              <NextLink
                href="/lich-thang"
                className={`bento-surface__chip${monthData.isCurrentVnMonth ? " is-active" : ""}`}
              >
                Tháng này (GMT+7)
              </NextLink>
              {navigation.nextMonth ? (
                <NextLink href={navigation.nextMonth.path} className="bento-surface__chip">
                  Tháng {navigation.nextMonth.monthStr}/{navigation.nextMonth.year} →
                </NextLink>
              ) : null}
            </div>

            <NextLink href="/lich-ngay" className="bento-surface__chip">
              Xem Hôm Nay →
            </NextLink>
          </nav>

          <nav
            className="monthly-cal__month-strip"
            aria-label={`Chọn 12 tháng của năm ${monthData.year}`}
          >
            {navigation.yearMonths.map((item) => (
              <NextLink
                key={item.path}
                href={item.path}
                aria-current={item.isActive ? "page" : undefined}
                className={`monthly-cal__month-pill${item.isActive ? " is-active" : ""}`}
                title={`${item.fullLabel}/${monthData.year}`}
              >
                <span className="monthly-cal__month-pill-short">{item.shortLabel}</span>
                <span className="monthly-cal__month-pill-full">{item.fullLabel}</span>
              </NextLink>
            ))}
          </nav>
        </section>

        <AdSlot variant="leaderboard" slotId="lich-thang-top-leaderboard" />

        <section
          className="bento-surface monthly-cal__board"
          aria-label={`Lưới lịch tháng ${monthData.monthStr}/${monthData.year}`}
        >
          <div className="monthly-cal__legend" aria-label="Chú thích ký hiệu trên lịch">
            <span className="monthly-cal__legend-item">
              <span
                className="monthly-cal__dot monthly-cal__dot--good"
                aria-hidden="true"
              />
              <span>Hoàng Đạo</span>
            </span>
            <span className="monthly-cal__legend-item">
              <span
                className="monthly-cal__dot monthly-cal__dot--bad"
                aria-hidden="true"
              />
              <span>Hắc Đạo</span>
            </span>
            <span className="monthly-cal__legend-item">
              <span
                className="monthly-cal__legend-swatch monthly-cal__legend-swatch--term"
                aria-hidden="true"
              />
              <span>Ngày giao Tiết Khí</span>
            </span>
            <span className="monthly-cal__legend-item">
              <span
                className="monthly-cal__legend-swatch monthly-cal__legend-swatch--today"
                aria-hidden="true"
              />
              <span>Hôm nay (GMT+7)</span>
            </span>
          </div>

          <div className="monthly-cal__weekdays" role="row">
            {WEEKDAY_HEADERS.map((wd) => (
              <div
                key={wd.key}
                role="columnheader"
                className={`monthly-cal__weekday${
                  wd.isSunday
                    ? " monthly-cal__weekday--sunday"
                    : wd.isWeekend
                      ? " monthly-cal__weekday--weekend"
                      : ""
                }`}
              >
                <span className="monthly-cal__weekday-short">{wd.short}</span>
                <span className="monthly-cal__weekday-full">{wd.full}</span>
              </div>
            ))}
          </div>

          <div className="monthly-cal__grid">
            {monthData.cells.map((cell) => {
              if (cell.isEmpty) {
                return (
                  <div
                    key={cell.key}
                    className="monthly-cal__cell monthly-cal__cell--empty"
                    aria-hidden="true"
                  />
                );
              }

              const cellClasses = [
                "monthly-cal__cell",
                cell.isToday ? "monthly-cal__cell--today" : "",
                cell.isHoangDao ? "monthly-cal__cell--good" : "monthly-cal__cell--bad",
                cell.isSunday ? "monthly-cal__cell--sunday" : "",
                cell.lunarDay === 1 || cell.lunarDay === 15
                  ? "monthly-cal__cell--milestone"
                  : "",
              ]
                .filter(Boolean)
                .join(" ");

              return (
                <NextLink
                  key={cell.key}
                  href={cell.detailHref}
                  aria-current={cell.isToday ? "date" : undefined}
                  aria-label={`${cell.weekdayFull} ngày ${cell.solarStr}, Âm lịch ${cell.lunarFullLabel}, ngày ${cell.dayCanChi}, ${cell.fortuneLabel}${
                    cell.solarTermOnDay ? `, Tiết ${cell.solarTermOnDay}` : ""
                  }`}
                  className={cellClasses}
                >
                  <div className="monthly-cal__cell-top">
                    <span className="monthly-cal__solar">{cell.day}</span>
                    <span
                      className={`monthly-cal__dot monthly-cal__dot--${
                        cell.isHoangDao ? "good" : "bad"
                      }`}
                      title={cell.fortuneLabel}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="monthly-cal__lunar-wrap">
                    <span className="monthly-cal__lunar">{cell.lunarBaseLabel}</span>
                    {cell.showLunarMonthSuffix && cell.lunarLeap ? (
                      <span className="monthly-cal__leap">(Nhuận)</span>
                    ) : null}
                  </div>

                  <div className="monthly-cal__cell-meta">
                    <span
                      className={`monthly-cal__fortune monthly-cal__fortune--${
                        cell.isHoangDao ? "good" : "bad"
                      }`}
                    >
                      {cell.isHoangDao ? "Hoàng Đạo" : "Hắc Đạo"}
                    </span>
                    <span className="monthly-cal__canchi">{cell.dayCanChi}</span>
                  </div>

                  {cell.solarTermOnDay ? (
                    <span
                      className="monthly-cal__term-badge"
                      title={`Tiết ${cell.solarTermOnDay}`}
                    >
                      {cell.solarTermOnDay}
                    </span>
                  ) : null}

                  {cell.isToday ? (
                    <span className="monthly-cal__today-tag">Hôm nay</span>
                  ) : null}
                </NextLink>
              );
            })}
          </div>
        </section>

        <div className="monthly-cal__summary-two-col">
          <section
            className="bento-surface monthly-cal__summary-card"
            aria-labelledby="monthly-milestones-heading"
          >
            <span className="bento-surface__eyebrow">Lễ Tiết &amp; Sóc Vọng</span>
            <h2 id="monthly-milestones-heading" className="bento-surface__subtitle">
              Mùng 1, Ngày Rằm &amp; Mốc Đáng Nhớ Tháng {monthData.monthStr}/{monthData.year}
            </h2>
            <p className="bento-surface__desc">
              Tra nhanh ngày Sóc (Mùng 1), ngày Vọng (Rằm 15 Âm lịch) và các ngày lễ truyền thống
              trong tháng để chủ động sắp xếp lịch gia đình, lễ nghi và ăn chay.
            </p>

            <div className="monthly-cal__list">
              {monthData.lunarMilestones.map((item) => (
                <NextLink
                  key={`ms-${item.iso}`}
                  href={item.detailHref}
                  className="monthly-cal__list-item"
                >
                  <div className="monthly-cal__list-main">
                    <strong className="monthly-cal__list-title">
                      {item.milestoneTitle} — Dương lịch {item.solarStr} ({item.weekdayFull})
                    </strong>
                    <span className="monthly-cal__list-sub">
                      Âm lịch {item.lunarFullLabel} • Ngày {item.dayCanChi} ({item.dayNapAm}) •{" "}
                      {item.fortuneLabel}
                    </span>
                  </div>
                  <span className="monthly-cal__list-arrow" aria-hidden="true">
                    →
                  </span>
                </NextLink>
              ))}
            </div>

            <div className="bento-surface__chips" style={{ marginTop: "1.2rem" }}>
              <NextLink href="/van-khan" className="bento-surface__chip">
                Văn khấn Mùng 1 &amp; Ngày Rằm →
              </NextLink>
            </div>
          </section>

          <section
            className="bento-surface monthly-cal__summary-card"
            aria-labelledby="monthly-terms-heading"
          >
            <span className="bento-surface__eyebrow">Kinh Độ Mặt Trời GMT+7</span>
            <h2 id="monthly-terms-heading" className="bento-surface__subtitle">
              Tiết Khí Trong Tháng {monthData.monthStr}/{monthData.year}
            </h2>
            <p className="bento-surface__desc">
              Mốc chuyển giao Tiết Khí được tính theo kinh độ Mặt Trời thiên văn thực tế tại múi giờ
              Việt Nam (UTC+7), dùng làm gốc định cục Kỳ Môn Độn Giáp và Nguyệt Lệnh Bát Tự.
            </p>

            <div className="monthly-cal__list">
              {monthData.solarTermsInMonth.map((term) => (
                <div key={`term-${term.iso}-${term.name}`} className="monthly-cal__term-card">
                  <div className="monthly-cal__term-card-head">
                    <strong className="monthly-cal__list-title">Tiết {term.name}</strong>
                    <span className="monthly-cal__term-range">
                      {term.startStr} → {term.endStr}
                    </span>
                  </div>
                  <p className="monthly-cal__list-sub">
                    Bắt đầu vào {term.weekdayFull} {term.startStr} (Âm lịch {term.lunarFullLabel}) •
                    Ngày {term.dayCanChi} • Trực {term.trucName}.
                  </p>
                  <div className="bento-surface__chips" style={{ marginTop: "0.8rem" }}>
                    <NextLink href={term.detailHref} className="bento-surface__chip is-active">
                      Chi tiết ngày {term.startStr}
                    </NextLink>
                    <NextLink
                      href={`/ky-mon?date=${term.iso}&hour=9`}
                      className="bento-surface__chip"
                    >
                      Bàn Kỳ Môn ngày giao tiết
                    </NextLink>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section
          className="bento-surface monthly-cal__auspicious"
          aria-labelledby="monthly-auspicious-heading"
        >
          <div className="bento-surface__row">
            <span className="bento-surface__eyebrow">Tổng Hợp Ngày Cát Trong Tháng</span>
            <span className="bento-surface__status bento-surface__status--good">
              {monthData.auspiciousDays.length} Ngày Hoàng Đạo
            </span>
          </div>

          <h2 id="monthly-auspicious-heading" className="bento-surface__subtitle">
            Danh Sách Ngày Hoàng Đạo Đẹp Tháng {monthData.monthStr}/{monthData.year}
          </h2>
          <p className="bento-surface__desc">
            Các ngày có Cát tinh Hoàng Đạo trực nhật (Thanh Long, Minh Đường, Kim Quỹ, Bảo Quang,
            Ngọc Đường, Tư Mệnh). Khi ứng dụng thực tế nên kết hợp lịch công việc thuận lợi và sự
            chuẩn bị chu đáo của gia đình.
          </p>

          <div className="monthly-cal__auspicious-grid">
            {monthData.auspiciousDays.map((dayItem) => (
              <NextLink
                key={`hd-${dayItem.iso}`}
                href={dayItem.detailHref}
                className="monthly-cal__auspicious-card"
              >
                <div className="monthly-cal__auspicious-top">
                  <strong className="monthly-cal__auspicious-date">
                    {dayItem.solarShortStr} • {dayItem.weekdayFull}
                  </strong>
                  <span className="monthly-cal__auspicious-star">
                    {dayItem.hoangDaoStar}
                  </span>
                </div>
                <span className="monthly-cal__auspicious-lunar">
                  Âm lịch {dayItem.lunarFullLabel} • Ngày {dayItem.dayCanChi}
                </span>
                <span className="monthly-cal__auspicious-meta">
                  {dayItem.dayNapAm} • Trực {dayItem.trucName} • Hỷ Thần: {dayItem.directions?.hy}
                </span>
              </NextLink>
            ))}
          </div>
        </section>

        <AdSlot variant="mobile-banner" slotId="lich-thang-mobile-banner" />
      </div>
    </div>
  );
}
