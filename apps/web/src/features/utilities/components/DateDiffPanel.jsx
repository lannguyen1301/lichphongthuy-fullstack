"use client";

import { useMemo, useRef, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import { SlidingPills } from "@/components/bento/index.js";
import {
  ADD_SUB_PRESETS,
  computeDateAddSubReport,
  computeDateDiffReport,
  resolveQuickDate,
} from "../utils/calendarUtils.js";
import { copyText } from "../utils/utilCore.js";
import BentoDatePickerGroup from "./BentoDatePickerGroup.jsx";

const WORKWEEK_OPTIONS = [
  { value: "mon-fri", label: "T2 – T6" },
  { value: "mon-sat", label: "T2 – T7" },
];

const UNIT_MODE_OPTIONS = [
  { value: "calendar", label: "Ngày lịch thường" },
  { value: "workdays", label: "Ngày làm việc (bỏ T7, CN & Lễ)" },
];

/**
 * DateDiffPanel — Port 1:1 Mục 7 (util-calendar.js & _util-calendar.scss):
 * - 7.1 (`diff`): Đếm số ngày, Bento 12 cột bất đối xứng, ngày công văn phòng, cuối tuần & Lễ Tết
 * - 7.2 & 7.3 (`add` / `sub`): Cộng thêm / Trừ ngày theo lịch thường hoặc ngày làm việc + 8 mốc hay dùng
 */
export function DateDiffPanel({ activeSub = "diff", anchorParts }) {
  const todayObj = useMemo(
    () => ({ day: anchorParts.day, month: anchorParts.month, year: anchorParts.year }),
    [anchorParts.day, anchorParts.month, anchorParts.year]
  );

  // ==================== 7.1. ĐẾM SỐ NGÀY STATE ====================
  const [ddStart, setDdStart] = useState(todayObj);
  const [ddEnd, setDdEnd] = useState(() => resolveQuickDate("next-tet", anchorParts));
  const [ddWorkweek, setDdWorkweek] = useState("mon-fri");
  const [ddIncludeEnd, setDdIncludeEnd] = useState(false);
  const [ddExcludeHolidays, setDdExcludeHolidays] = useState(true);
  const [isSwapSpinning, setIsSwapSpinning] = useState(false);
  const [ddCopied, setDdCopied] = useState(false);

  // ==================== 7.2 & 7.3. CỘNG / TRỪ NGÀY STATE ====================
  const [asBase, setAsBase] = useState(todayObj);
  const [asUnitMode, setAsUnitMode] = useState("calendar");
  const [asWorkweek, setAsWorkweek] = useState("mon-fri");
  const [asYears, setAsYears] = useState(0);
  const [asMonths, setAsMonths] = useState(0);
  const [asWeeks, setAsWeeks] = useState(0);
  const [asDays, setAsDays] = useState(100);
  const [asCopied, setAsCopied] = useState(false);

  const ddCopyTimerRef = useRef(null);
  const asCopyTimerRef = useRef(null);

  const dateCalcMode = activeSub === "sub" ? "sub" : "add";
  const actionWord = dateCalcMode === "sub" ? "trừ" : "cộng";
  const isWorkdaysUnit = asUnitMode === "workdays";

  const diffReport = useMemo(
    () =>
      computeDateDiffReport({
        start: ddStart,
        end: ddEnd,
        includeEnd: ddIncludeEnd,
        workweek: ddWorkweek,
        excludeHolidays: ddExcludeHolidays,
      }),
    [ddStart, ddEnd, ddIncludeEnd, ddWorkweek, ddExcludeHolidays]
  );

  const addSubReport = useMemo(
    () =>
      computeDateAddSubReport({
        base: asBase,
        mode: dateCalcMode,
        unitMode: asUnitMode,
        workweek: asWorkweek,
        years: asYears,
        months: asMonths,
        weeks: asWeeks,
        days: asDays,
      }),
    [asBase, dateCalcMode, asUnitMode, asWorkweek, asYears, asMonths, asWeeks, asDays]
  );

  const handleSwapDates = () => {
    setDdStart(ddEnd);
    setDdEnd(ddStart);
    setIsSwapSpinning(true);
    window.setTimeout(() => setIsSwapSpinning(false), 480);
  };

  const handleCopyDiff = async () => {
    try {
      await copyText(diffReport.summaryText);
      setDdCopied(true);
      if (ddCopyTimerRef.current) clearTimeout(ddCopyTimerRef.current);
      ddCopyTimerRef.current = window.setTimeout(() => setDdCopied(false), 1800);
    } catch (_err) {
      // Trình duyệt chặn clipboard
    }
  };

  const handleCopyAddSub = async () => {
    try {
      await copyText(addSubReport.summaryText);
      setAsCopied(true);
      if (asCopyTimerRef.current) clearTimeout(asCopyTimerRef.current);
      asCopyTimerRef.current = window.setTimeout(() => setAsCopied(false), 1800);
    } catch (_err) {
      // Trình duyệt chặn clipboard
    }
  };

  const clampStepper = (val, max) => {
    const parsed = Math.floor(Number(val) || 0);
    return Math.min(max, Math.max(0, parsed));
  };

  const shownMilestones = diffReport.office.milestones.slice(0, 6);
  const extraMilestones = Math.max(0, diffReport.office.milestones.length - shownMilestones.length);

  return (
    <section
      className="util-panel"
      id="panel-datediff"
      data-panel-cat="datediff"
      aria-label="Tính thời gian và Cộng trừ ngày"
    >
      {/* ==================== 7.1. ĐẾM SỐ NGÀY & NGÀY CÔNG VĂN PHÒNG ==================== */}
      <div className="util-subpanel" data-subpanel="diff" hidden={activeSub !== "diff"}>
        <div className="util-card">
          <header className="util-card__head">
            <div>
              <h2 className="util-card__title">
                Tính Thời Gian Giữa 2 Mốc Ngày (Âm, Dương &amp; Ngày Công)
              </h2>
              <p className="util-card__sub">
                Đếm chính xác theo lịch (Năm / Tháng / Ngày), tách Ngày làm việc văn phòng, Giờ công hành chính, cuối tuần và nổi bật các ngày lễ – mốc quan trọng
              </p>
            </div>

            <div className="util-diff-actions">
              <button
                type="button"
                className={`btn util-btn util-btn--outline util-btn--sm${
                  isSwapSpinning ? " is-spinning" : ""
                }`}
                id="dd-swap-btn"
                title="Đảo 2 mốc ngày bắt đầu và kết thúc"
                onClick={handleSwapDates}
              >
                <img
                  src="/assets/icons/repeat.svg"
                  alt=""
                  aria-hidden="true"
                  className="util-btn__icon"
                />
                <span>Đảo mốc</span>
              </button>

              <button
                type="button"
                className={`btn util-btn util-btn--outline util-btn--sm${
                  ddCopied ? " is-copied" : ""
                }`}
                id="dd-copy-btn"
                onClick={handleCopyDiff}
              >
                <span id="dd-copy-label">{ddCopied ? "Đã sao chép!" : "Sao chép tóm tắt"}</span>
              </button>

              <span className="util-card__tag" id="dd-total-days-badge">
                Tổng cộng: {diffReport.totalDays.toLocaleString("vi-VN")} ngày
              </span>
            </div>
          </header>

          <div className="util-form-grid util-form-grid--2cols">
            <div className="util-date-picker-card" id="dd-start-card">
              <div className="util-date-picker-card__head">
                <span className="util-field__label">Mốc thời gian bắt đầu</span>
                <div
                  className="util-quick-date-chips"
                  role="group"
                  aria-label="Chọn nhanh mốc bắt đầu"
                >
                  {[
                    { key: "today", label: "Hôm nay" },
                    { key: "month-start", label: "Đầu tháng" },
                    { key: "year-start", label: "Đầu năm" },
                  ].map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      className="util-mini-chip"
                      onClick={() => setDdStart(resolveQuickDate(chip.key, anchorParts))}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
              <BentoDatePickerGroup
                idPrefix="dd-start"
                value={ddStart}
                onChange={setDdStart}
                alignYearRight={false}
              />
              <small className="util-field__hint" id="dd-start-lunar-hint">
                Âm lịch: {diffReport.startLunarText}
              </small>
            </div>

            <div className="util-date-picker-card" id="dd-end-card">
              <div className="util-date-picker-card__head">
                <span className="util-field__label">Mốc thời gian kết thúc</span>
                <div
                  className="util-quick-date-chips"
                  role="group"
                  aria-label="Chọn nhanh mốc kết thúc"
                >
                  {[
                    { key: "month-end", label: "Cuối tháng" },
                    { key: "quarter-end", label: "Cuối quý" },
                    { key: "year-end", label: "Cuối năm" },
                    { key: "next-tet", label: "Tết ÂL tới" },
                  ].map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      className="util-mini-chip"
                      onClick={() => setDdEnd(resolveQuickDate(chip.key, anchorParts))}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
              <BentoDatePickerGroup
                idPrefix="dd-end"
                value={ddEnd}
                onChange={setDdEnd}
                alignYearRight
              />
              <small className="util-field__hint" id="dd-end-lunar-hint">
                Âm lịch: {diffReport.endLunarText}
              </small>
            </div>
          </div>

          {/* Thanh tùy chọn văn phòng */}
          <div className="util-office-bar" role="group" aria-label="Tùy chọn tính ngày công văn phòng">
            <div className="util-office-bar__group">
              <span className="util-office-bar__label">Lịch làm việc:</span>
              <SlidingPills
                value={ddWorkweek}
                onChange={setDdWorkweek}
                options={WORKWEEK_OPTIONS}
                size="sm"
                roleMode="radiogroup"
                ariaLabel="Chọn lịch làm việc trong tuần"
                className="util-office-bar__seg"
                idPrefix="dd-workweek"
              />
            </div>

            <div className="util-office-bar__toggles">
              <label className="util-office-toggle" htmlFor="dd-inclusive-toggle">
                <span className="util-office-toggle__text">Tính cả ngày cuối (+1)</span>
                <button
                  type="button"
                  role="switch"
                  id="dd-inclusive-toggle"
                  className={`util-conv-leap__switch${ddIncludeEnd ? " is-on" : ""}`}
                  aria-checked={ddIncludeEnd}
                  onClick={() => setDdIncludeEnd((prev) => !prev)}
                />
              </label>

              <label className="util-office-toggle" htmlFor="dd-exclude-holidays-toggle">
                <span className="util-office-toggle__text">Trừ Lễ Quốc gia VN</span>
                <button
                  type="button"
                  role="switch"
                  id="dd-exclude-holidays-toggle"
                  className={`util-conv-leap__switch${ddExcludeHolidays ? " is-on" : ""}`}
                  aria-checked={ddExcludeHolidays}
                  onClick={() => setDdExcludeHolidays((prev) => !prev)}
                />
              </label>
            </div>
          </div>

          {/* BENTO DASHBOARD 12 CỘT BẤT ĐỐI XỨNG */}
          <div className="util-dd-bento" id="dd-bento-stage" aria-live="polite">
            {/* HERO BENTO (5 cột x 2 hàng) */}
            <article className="util-dd-hero util-dd-bento__item" style={{ "--bento-delay": "0ms" }}>
              <div className="util-dd-hero__top">
                <span className="util-dd-hero__pill">
                  <span className="util-dd-hero__dot" aria-hidden="true" />
                  <span id="dd-breakdown-tag">{diffReport.dirTag}</span>
                </span>
                <span className="util-dd-hero__range" id="dd-hero-range-dates">
                  {diffReport.rangeDatesText}
                </span>
              </div>

              <div className="util-dd-hero__center">
                <div className="util-dd-hero__num-row">
                  <strong className="util-dd-hero__val" id="dd-val-days">
                    {diffReport.totalDays.toLocaleString("vi-VN")}
                  </strong>
                  <span className="util-dd-hero__unit">Ngày</span>
                </div>
                <div className="util-dd-hero__breakdown">
                  <span className="util-dd-hero__breakdown-label">Khoảng cách tròn lịch:</span>
                  <strong id="dd-breakdown-text">{diffReport.breakdownText}</strong>
                </div>
              </div>

              <div className="util-dd-hero__foot">
                <div
                  className="util-dd-ratio-bar"
                  aria-label="Phân bổ tỷ lệ ngày làm việc, cuối tuần và nghỉ lễ"
                >
                  <span
                    className="util-dd-ratio-bar__seg util-dd-ratio-bar__seg--work"
                    style={{ width: `${diffReport.workPct}%` }}
                  />
                  <span
                    className="util-dd-ratio-bar__seg util-dd-ratio-bar__seg--weekend"
                    style={{ width: `${diffReport.wkndPct}%` }}
                  />
                  <span
                    className="util-dd-ratio-bar__seg util-dd-ratio-bar__seg--holiday"
                    style={{ width: `${diffReport.holPct}%` }}
                  />
                </div>
                <p className="util-dd-hero__legend" id="dd-ratio-legend">
                  {diffReport.workPct}% làm việc • {diffReport.wkndPct}% cuối tuần •{" "}
                  {diffReport.holPct}% nghỉ lễ
                </p>
              </div>

              <img
                src="/assets/icons/calendarRange.svg"
                alt=""
                aria-hidden="true"
                className="util-dd-hero__watermark"
              />
            </article>

            {/* CỤM PHẢI HÀNG 1 (7 cột): 3 thẻ Chu kỳ Năm / Tháng / Tuần */}
            <div className="util-dd-cycles">
              <article className="util-diff-stat util-dd-bento__item" style={{ "--bento-delay": "55ms" }}>
                <span className="util-diff-stat__tag">Chu kỳ Năm</span>
                <strong className="util-diff-stat__val" id="dd-val-years">
                  {diffReport.years.toLocaleString("vi-VN")}
                </strong>
                <span className="util-diff-stat__unit">Năm trọn lịch</span>
              </article>

              <article className="util-diff-stat util-dd-bento__item" style={{ "--bento-delay": "105ms" }}>
                <span className="util-diff-stat__tag">Chu kỳ Tháng</span>
                <strong className="util-diff-stat__val" id="dd-val-months">
                  {diffReport.exactTotalMonths.toLocaleString("vi-VN")}
                </strong>
                <span className="util-diff-stat__unit">Tổng số tháng</span>
              </article>

              <article className="util-diff-stat util-dd-bento__item" style={{ "--bento-delay": "155ms" }}>
                <span className="util-diff-stat__tag">Tổng số Tuần</span>
                <strong className="util-diff-stat__val" id="dd-val-weeks">
                  {diffReport.weeks.toLocaleString("vi-VN")}
                </strong>
                <span className="util-diff-stat__unit">Tuần (7 ngày)</span>
              </article>
            </div>

            {/* CỤM PHẢI HÀNG 2 (7 cột): 2 thẻ rộng Giờ / Phút */}
            <div className="util-dd-convert">
              <article
                className="util-diff-stat util-diff-stat--wide util-dd-bento__item"
                style={{ "--bento-delay": "200ms" }}
              >
                <div className="util-diff-stat__info">
                  <span className="util-diff-stat__tag">Quy đổi Giờ</span>
                  <span className="util-diff-stat__unit">Tổng giờ dương lịch (24h/ngày)</span>
                </div>
                <strong className="util-diff-stat__val" id="dd-val-hours">
                  {diffReport.totalHours.toLocaleString("vi-VN")}
                </strong>
              </article>

              <article
                className="util-diff-stat util-diff-stat--wide util-dd-bento__item"
                style={{ "--bento-delay": "245ms" }}
              >
                <div className="util-diff-stat__info">
                  <span className="util-diff-stat__tag">Quy đổi Phút</span>
                  <span className="util-diff-stat__unit">Tổng phút thực tế (60p/giờ)</span>
                </div>
                <strong className="util-diff-stat__val" id="dd-val-minutes">
                  {diffReport.totalMins.toLocaleString("vi-VN")}
                </strong>
              </article>
            </div>

            {/* HÀNG 3 TRÁI (4 cột): Ngày làm việc thực tế */}
            <article
              className="util-office-card util-office-card--primary util-dd-bento__item"
              style={{ "--bento-delay": "290ms" }}
            >
              <div className="util-office-card__head">
                <span className="util-office-card__tag">Ngày làm việc thực tế</span>
                <span className="util-office-card__pct" id="dd-workdays-pct">
                  {diffReport.workPct}% kỳ
                </span>
              </div>
              <div className="util-office-card__metric">
                <strong className="util-office-card__val" id="dd-workdays-val">
                  {diffReport.office.workdays.toLocaleString("vi-VN")}
                </strong>
                <span className="util-office-card__unit">ngày công</span>
              </div>
              <div className="util-office-card__bar" aria-hidden="true">
                <span
                  className="util-office-card__bar-fill util-office-card__bar-fill--animated"
                  style={{ width: `${diffReport.workPct}%` }}
                />
              </div>
              <p className="util-office-card__meta" id="dd-workdays-hours">
                Tương đương {diffReport.office.workHours.toLocaleString("vi-VN")} giờ công hành chính
                (8h/ngày • {ddWorkweek === "mon-fri" ? "T2–T6" : "T2–T7"})
              </p>
            </article>

            {/* HÀNG 3 GIỮA (3 cột): Ngày nghỉ cuối tuần */}
            <article
              className="util-office-card util-office-card--weekend util-dd-bento__item"
              style={{ "--bento-delay": "335ms" }}
            >
              <div className="util-office-card__head">
                <span className="util-office-card__tag">Nghỉ cuối tuần</span>
                <span className="util-office-card__pct" id="dd-weekend-pct">
                  {diffReport.wkndPct}% kỳ
                </span>
              </div>
              <div className="util-office-card__metric">
                <strong className="util-office-card__val" id="dd-weekend-val">
                  {diffReport.office.weekendOffCount.toLocaleString("vi-VN")}
                </strong>
                <span className="util-office-card__unit">ngày nghỉ</span>
              </div>
              <div className="util-office-card__bar" aria-hidden="true">
                <span
                  className="util-office-card__bar-fill util-office-card__bar-fill--muted"
                  style={{ width: `${diffReport.wkndPct}%` }}
                />
              </div>
              <p className="util-office-card__meta" id="dd-weekend-detail">
                {ddWorkweek === "mon-fri"
                  ? `Gồm ${diffReport.office.saturdays} Thứ Bảy & ${diffReport.office.sundays} Chủ Nhật`
                  : `Gồm ${diffReport.office.sundays} Chủ Nhật (${diffReport.office.saturdays} T7 đi làm)`}
              </p>
            </article>

            {/* HÀNG 3 PHẢI (5 cột): Ngày Quan Trọng & Lễ Tết */}
            <article
              className="util-office-card util-office-card--milestones util-dd-bento__item"
              style={{ "--bento-delay": "380ms" }}
            >
              <div className="util-office-card__head">
                <span className="util-office-card__tag util-office-card__tag--star">
                  <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                  <span>Ngày Quan Trọng &amp; Lễ Tết</span>
                </span>
                <strong className="util-office-card__count" id="dd-holiday-count">
                  {diffReport.office.holidaysHit.length} lễ nghỉ
                </strong>
              </div>
              <p className="util-office-card__sub" id="dd-milestone-sub">
                {diffReport.milestoneSub}
              </p>
              <div className="util-milestone-list" id="dd-holiday-list">
                {shownMilestones.length === 0 ? (
                  <div className="util-milestone-empty">
                    Kỳ đã chọn chưa đi qua dịp lễ hoặc ngày đặc biệt nào.
                  </div>
                ) : (
                  <>
                    {shownMilestones.map((m, idx) => (
                      <Link
                        key={m.iso}
                        to={`/lich-ngay/${m.iso}`}
                        className={`util-milestone-row util-milestone-row--${m.kind}`}
                        style={{ "--ms-delay": `${idx * 45}ms` }}
                        title={`Mở chi tiết lịch ngày ${m.fullDateStr}`}
                      >
                        <span className="util-milestone-row__date">
                          <strong>{m.dateStr}</strong>
                          <small>{m.weekday}</small>
                        </span>
                        <span className="util-milestone-row__name">{m.name}</span>
                        <span className="util-milestone-row__badge">
                          {m.kind === "holiday" ? (
                            <i className="util-milestone-row__dot" aria-hidden="true" />
                          ) : null}
                          <span>{m.tag}</span>
                        </span>
                        <i
                          className="util-ico util-ico--sm util-ico--arrow-right util-milestone-row__arrow"
                          aria-hidden="true"
                        />
                      </Link>
                    ))}
                    {extraMilestones > 0 ? (
                      <div className="util-milestone-more">
                        + {extraMilestones} ngày quan trọng khác trong khoảng thời gian này
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </article>
          </div>
        </div>
      </div>

      {/* ==================== 7.2 & 7.3. CỘNG THÊM NGÀY / TRỪ NGÀY ==================== */}
      <div className="util-subpanel" data-subpanel="add-sub" hidden={activeSub === "diff"}>
        <div className="util-card">
          <header className="util-card__head">
            <div>
              <h2 className="util-card__title" id="as-panel-title">
                {dateCalcMode === "sub"
                  ? "Trừ Ngày & Tra Cứu Âm Lịch Ngày Đích"
                  : "Cộng Thêm Ngày & Tra Cứu Âm Lịch Ngày Đích"}
              </h2>
              <p className="util-card__sub">
                Tính hạn hợp đồng NET 30/45, thời gian thử việc, lịch 49/100 ngày theo cả Ngày lịch thường hoặc Ngày làm việc hành chính
              </p>
            </div>
            <button
              type="button"
              className="btn util-year-step__today"
              id="as-today-btn"
              onClick={() => setAsBase(todayObj)}
            >
              Lấy ngày Hôm nay
            </button>
          </header>

          {/* Thanh chuyển chế độ Ngày lịch thường / Ngày làm việc */}
          <div className="util-office-bar">
            <div className="util-office-bar__group" style={{ maxWidth: "100%" }}>
              <span className="util-office-bar__label">Chế độ tính:</span>
              <div className="util-sub-nav">
                <SlidingPills
                  value={asUnitMode}
                  onChange={setAsUnitMode}
                  options={UNIT_MODE_OPTIONS}
                  size="sm"
                  ariaLabel="Chọn chế độ cộng trừ ngày"
                  className="util-office-bar__seg util-office-bar__seg--wide"
                  idPrefix="as-unit-mode"
                />
              </div>
            </div>

            <div className="util-office-bar__group" id="as-workweek-wrap" hidden={!isWorkdaysUnit}>
              <span className="util-office-bar__label">Lịch tuần:</span>
              <SlidingPills
                value={asWorkweek}
                onChange={setAsWorkweek}
                options={WORKWEEK_OPTIONS}
                size="sm"
                roleMode="radiogroup"
                ariaLabel="Chọn lịch làm việc khi cộng trừ ngày công"
                className="util-office-bar__seg"
                idPrefix="as-workweek"
              />
            </div>
          </div>

          <div className="util-date-picker-card">
            <span className="util-field__label">Chọn ngày mốc bắt đầu (Dương lịch)</span>
            <BentoDatePickerGroup
              idPrefix="as-base"
              value={asBase}
              onChange={setAsBase}
              alignYearRight
            />
            <small className="util-field__hint" id="as-base-lunar-hint">
              {addSubReport.baseLunarHint}
            </small>
          </div>

          {/* 8 mốc hay dùng */}
          <div className="util-as-presets" id="as-presets-bar" role="group" aria-label="Chọn nhanh mốc cộng trừ">
            <span className="util-as-presets__label">Mốc hay dùng:</span>
            {ADD_SUB_PRESETS.map((preset) => {
              const effY = isWorkdaysUnit ? 0 : asYears;
              const effM = isWorkdaysUnit ? 0 : asMonths;
              const isMatch =
                effY === preset.y &&
                effM === preset.m &&
                asWeeks === preset.w &&
                asDays === preset.d;

              return (
                <button
                  key={preset.label}
                  type="button"
                  className={`util-subfilter-btn${isMatch ? " is-active" : ""}`}
                  aria-pressed={isMatch}
                  onClick={() => {
                    if (isWorkdaysUnit && (preset.y > 0 || preset.m > 0)) {
                      setAsUnitMode("calendar");
                    }
                    setAsYears(preset.y);
                    setAsMonths(preset.m);
                    setAsWeeks(preset.w);
                    setAsDays(preset.d);
                  }}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Bộ nhập 4 (hoặc 2) Stepper */}
          <div
            className={`util-stepper-grid ${
              isWorkdaysUnit ? "util-stepper-grid--2cols" : "util-stepper-grid--4cols"
            }`}
            id="as-stepper-grid"
          >
            {!isWorkdaysUnit ? (
              <>
                <div className="util-stepper-box">
                  <label htmlFor="as-years" className="util-stepper-box__label">
                    Số năm {actionWord}
                  </label>
                  <div className="util-stepper-box__ctrl">
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Giảm số năm"
                      onClick={() => setAsYears((v) => clampStepper(v - 1, 100))}
                    >
                      <i className="ui-ico ui-ico--minus" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      id="as-years"
                      className="util-stepper-box__input"
                      min={0}
                      max={100}
                      value={asYears}
                      onChange={(e) => setAsYears(clampStepper(e.target.value, 100))}
                    />
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Tăng số năm"
                      onClick={() => setAsYears((v) => clampStepper(v + 1, 100))}
                    >
                      <i className="ui-ico ui-ico--plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="util-stepper-box">
                  <label htmlFor="as-months" className="util-stepper-box__label">
                    Số tháng {actionWord}
                  </label>
                  <div className="util-stepper-box__ctrl">
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Giảm số tháng"
                      onClick={() => setAsMonths((v) => clampStepper(v - 1, 120))}
                    >
                      <i className="ui-ico ui-ico--minus" aria-hidden="true" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      id="as-months"
                      className="util-stepper-box__input"
                      min={0}
                      max={120}
                      value={asMonths}
                      onChange={(e) => setAsMonths(clampStepper(e.target.value, 120))}
                    />
                    <button
                      type="button"
                      className="util-stepper-box__btn"
                      aria-label="Tăng số tháng"
                      onClick={() => setAsMonths((v) => clampStepper(v + 1, 120))}
                    >
                      <i className="ui-ico ui-ico--plus" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </>
            ) : null}

            <div className="util-stepper-box">
              <label htmlFor="as-weeks" className="util-stepper-box__label">
                {isWorkdaysUnit ? `Số tuần làm việc ${actionWord}` : `Số tuần ${actionWord}`}
              </label>
              <div className="util-stepper-box__ctrl">
                <button
                  type="button"
                  className="util-stepper-box__btn"
                  aria-label="Giảm số tuần"
                  onClick={() => setAsWeeks((v) => clampStepper(v - 1, 500))}
                >
                  <i className="ui-ico ui-ico--minus" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  id="as-weeks"
                  className="util-stepper-box__input"
                  min={0}
                  max={500}
                  value={asWeeks}
                  onChange={(e) => setAsWeeks(clampStepper(e.target.value, 500))}
                />
                <button
                  type="button"
                  className="util-stepper-box__btn"
                  aria-label="Tăng số tuần"
                  onClick={() => setAsWeeks((v) => clampStepper(v + 1, 500))}
                >
                  <i className="ui-ico ui-ico--plus" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="util-stepper-box">
              <label htmlFor="as-days" className="util-stepper-box__label">
                {isWorkdaysUnit ? `Số ngày làm việc ${actionWord}` : `Số ngày ${actionWord}`}
              </label>
              <div className="util-stepper-box__ctrl">
                <button
                  type="button"
                  className="util-stepper-box__btn"
                  aria-label="Giảm số ngày"
                  onClick={() => setAsDays((v) => clampStepper(v - 1, 10000))}
                >
                  <i className="ui-ico ui-ico--minus" aria-hidden="true" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  id="as-days"
                  className="util-stepper-box__input"
                  min={0}
                  max={10000}
                  value={asDays}
                  onChange={(e) => setAsDays(clampStepper(e.target.value, 10000))}
                />
                <button
                  type="button"
                  className="util-stepper-box__btn"
                  aria-label="Tăng số ngày"
                  onClick={() => setAsDays((v) => clampStepper(v + 1, 10000))}
                >
                  <i className="ui-ico ui-ico--plus" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* BANNER KẾT QUẢ NGÀY ĐÍCH */}
          <article className="util-date-result-banner" id="as-result-banner" aria-live="polite">
            <div className="util-date-result-banner__main">
              <span className="util-date-result-banner__tag" id="as-res-mode-tag">
                {addSubReport.modeTag}
              </span>
              <h3 className="util-date-result-banner__solar" id="as-res-solar">
                {addSubReport.solarText}
              </h3>
              <p className="util-date-result-banner__lunar" id="as-res-lunar">
                {addSubReport.lunarText}
              </p>
              <p
                className="util-date-result-banner__alert"
                id="as-res-office-alert"
                hidden={!addSubReport.officeAlert}
              >
                {addSubReport.officeAlert}
              </p>
            </div>

            <div className="util-date-result-banner__actions">
              <button
                type="button"
                className={`btn util-btn util-btn--outline util-btn--sm${
                  asCopied ? " is-copied" : ""
                }`}
                id="as-copy-btn"
                onClick={handleCopyAddSub}
              >
                <span id="as-copy-label">{asCopied ? "Đã sao chép!" : "Sao chép"}</span>
              </button>

              <Link
                to={`/lich-ngay/${addSubReport.isoDate}`}
                className="btn util-btn util-btn--primary"
                id="as-res-link"
              >
                <span>Xem chi tiết ngày này</span>
                <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
              </Link>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

export default DateDiffPanel;
