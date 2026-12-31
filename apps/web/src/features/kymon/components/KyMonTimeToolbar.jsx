import { useMemo } from "react";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  buildDayPickerOptions,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import {
  formatIsoDateParts,
  getDaysInSolarMonth,
  parseIsoDateParts,
} from "@/features/profile/schemas/profile.schema.js";
import { SOLAR_HOUR_24_OPTIONS } from "@/features/readings/schemas/reading.schema.js";

const MONTH_OPTIONS = buildMonthPickerOptions();
const YEAR_OPTIONS = buildYearPickerOptions({ minYear: 1900, maxYear: 2100 });

export function KyMonTimeToolbar({
  date,
  hour = 12,
  onChangeDate,
  onChangeHour,
  onShiftHours,
  onResetNow,
  chart = null,
  isFetching = false,
}) {
  const dateParts = useMemo(
    () => parseIsoDateParts(date, { year: 2026, month: 12, day: 26 }),
    [date]
  );

  const dayOptions = useMemo(
    () => buildDayPickerOptions(getDaysInSolarMonth(dateParts.year, dateParts.month)),
    [dateParts.year, dateParts.month]
  );

  const updateDatePart = (partKey, nextVal) => {
    const nextYear = partKey === "year" ? Number(nextVal) : dateParts.year;
    const nextMonth = partKey === "month" ? Number(nextVal) : dateParts.month;
    const maxDay = getDaysInSolarMonth(nextYear, nextMonth);
    const rawDay = partKey === "day" ? Number(nextVal) : dateParts.day;
    const safeDay = Math.min(Math.max(1, rawDay), maxDay);
    onChangeDate?.(formatIsoDateParts(nextYear, nextMonth, safeDay));
  };

  return (
    <section className="km-toolbar" aria-label="Chọn ngày giờ lập bàn Kỳ Môn">
      <div className="km-toolbar__row">
        <div className="km-pickers" role="group" aria-label="Chọn Ngày, Tháng, Năm và Giờ Dương lịch">
          <div className="km-field">
            <span className="km-field__label">Ngày (DL)</span>
            <BentoPicker
              value={dateParts.day}
              options={dayOptions}
              variant="days"
              headerTitle="Chọn ngày Dương lịch"
              onChange={(val) => updateDatePart("day", val)}
              ariaLabel="Chọn ngày Dương lịch lập bàn"
            />
          </div>

          <div className="km-field">
            <span className="km-field__label">Tháng (DL)</span>
            <BentoPicker
              value={dateParts.month}
              options={MONTH_OPTIONS}
              variant="months"
              headerTitle="Chọn tháng (01 – 12)"
              onChange={(val) => updateDatePart("month", val)}
              ariaLabel="Chọn tháng Dương lịch lập bàn"
            />
          </div>

          <div className="km-field km-field--year">
            <span className="km-field__label">Năm (DL)</span>
            <BentoPicker
              value={dateParts.year}
              options={YEAR_OPTIONS}
              variant="years"
              searchable
              searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
              headerTitle="Chọn năm Dương lịch & Can Chi (1900 – 2100)"
              renderSummary={() => formatYearCanChiSummary(dateParts.year)}
              onChange={(val) => updateDatePart("year", val)}
              ariaLabel="Chọn năm Dương lịch lập bàn"
            />
          </div>

          <div className="km-field km-field--hour">
            <span className="km-field__label">Canh Giờ (GMT+7)</span>
            <BentoPicker
              value={Number(hour)}
              options={SOLAR_HOUR_24_OPTIONS}
              variant="hours"
              align="right"
              headerTitle="Chọn 1 trong 12 Canh Giờ (hoặc giờ chính xác)"
              onChange={(val) => onChangeHour?.(Number(val))}
              ariaLabel="Chọn giờ lập bàn Kỳ Môn"
            />
          </div>
        </div>

        <div className="km-toolbar__quick" role="group" aria-label="Điều chỉnh nhanh thời gian">
          <button
            type="button"
            className="km-btn km-btn--ghost"
            title="Lùi 2 giờ (1 canh giờ)"
            disabled={isFetching}
            onClick={() => onShiftHours?.(-2)}
          >
            <span className="km-sym km-sym--chev-left" aria-hidden="true" />
            <span>Lùi 1 canh</span>
          </button>

          <button
            type="button"
            className="km-btn km-btn--primary"
            disabled={isFetching}
            onClick={() => onResetNow?.()}
          >
            <span className="km-sym km-sym--clock" aria-hidden="true" />
            <span>Hiện tại</span>
          </button>

          <button
            type="button"
            className="km-btn km-btn--ghost"
            title="Tiến 2 giờ (1 canh giờ)"
            disabled={isFetching}
            onClick={() => onShiftHours?.(2)}
          >
            <span>Tiến 1 canh</span>
            <span className="km-sym km-sym--chev-right" aria-hidden="true" />
          </button>
        </div>
      </div>

      {chart ? (
        <div className="km-meta-strip" aria-live="polite">
          <div className="km-meta-pillars">
            <span className="km-meta-chip">
              <strong>Năm:</strong> {chart.pillars?.year?.label}
            </span>
            <span className="km-meta-chip">
              <strong>Tháng:</strong> {chart.pillars?.month?.label}
            </span>
            <span className="km-meta-chip">
              <strong>Ngày:</strong> {chart.pillars?.day?.label}
            </span>
            <span className="km-meta-chip">
              <strong>Giờ:</strong> {chart.pillars?.hour?.label}
              {chart.solar?.isLateRat ? " (Tý muộn)" : ""}
            </span>
          </div>

          <div className="km-meta-facts">
            <span className="km-pill is-accent">{chart.juLabel}</span>
            <span className="km-pill">
              {chart.solarTerm?.name} • {chart.yuanLabel}
            </span>
            <span className="km-pill">Phù Đầu: {chart.fuTou}</span>
            <span className="km-pill">
              Tuần Thủ: {chart.xunLead?.name} ({chart.xunLead?.stem})
            </span>
            <span className="km-pill">Trực Phù: {chart.zhiFu?.star?.name || "--"}</span>
            <span className="km-pill">Trực Sử: {chart.zhiShi?.gate?.name || "--"}</span>
            <span className="km-pill is-warn">
              Không Vong: {chart.hourVoid?.branches?.join(" – ")} (Cung{" "}
              {chart.hourVoid?.palaces?.join(", ")})
            </span>
            <span className="km-pill is-info">
              Dịch Mã: {chart.horse?.branch} ({chart.horse?.dir})
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export default KyMonTimeToolbar;
