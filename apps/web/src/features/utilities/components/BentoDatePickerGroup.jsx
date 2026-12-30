"use client";

import { useMemo } from "react";
import { BentoPicker } from "@/components/bento/index.js";
import { MAX_YEAR, MIN_YEAR } from "../utils/calendarUtils.js";
import { getYearCanChi, pad } from "../utils/utilCore.js";

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => {
  const m = idx + 1;
  return { value: m, label: `Tháng ${pad(m)}` };
});

const YEAR_OPTIONS = Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, idx) => {
  const y = MIN_YEAR + idx;
  return {
    value: y,
    label: `Năm ${y}`,
    subLabel: getYearCanChi(y),
  };
});

export function getMaxDaysInSelection(year, month, calendarMode = "solar") {
  if (calendarMode === "lunar") return 30;
  return new Date(year, month, 0).getDate();
}

/**
 * BentoDatePickerGroup — Bộ chọn Ngày / Tháng / Năm 3 cột chuẩn BentoPicker (viewport-safe),
 * thay thế 1:1 cho `createBentoDatePicker` trong `util-core.js` / `util-calendar.js`.
 */
export function BentoDatePickerGroup({
  idPrefix = "util-date",
  value,
  onChange,
  calendarMode = "solar",
  showLabels = false,
  alignYearRight = true,
  className = "",
}) {
  const { day, month, year } = value;
  const maxDay = getMaxDaysInSelection(year, month, calendarMode);
  const clampedDay = Math.min(Math.max(1, day), maxDay);

  const dayOptions = useMemo(
    () =>
      Array.from({ length: maxDay }, (_, idx) => {
        const d = idx + 1;
        return { value: d, label: `Ngày ${pad(d)}` };
      }),
    [maxDay]
  );

  const handleDayChange = (nextDay) => {
    onChange?.({ day: Number(nextDay), month, year });
  };

  const handleMonthChange = (nextMonth) => {
    const m = Number(nextMonth);
    const nextMax = getMaxDaysInSelection(year, m, calendarMode);
    onChange?.({ day: Math.min(clampedDay, nextMax), month: m, year });
  };

  const handleYearChange = (nextYear) => {
    const y = Number(nextYear);
    const nextMax = getMaxDaysInSelection(y, month, calendarMode);
    onChange?.({ day: Math.min(clampedDay, nextMax), month, year: y });
  };

  const modeLabel = calendarMode === "lunar" ? "Âm lịch" : "Dương lịch";

  if (showLabels) {
    return (
      <div className={`util-form-grid util-form-grid--3cols ${className}`.trim()}>
        <div className="util-field">
          <span className="util-field__label">Ngày ({modeLabel})</span>
          <BentoPicker
            id={`${idPrefix}-day`}
            value={clampedDay}
            onChange={handleDayChange}
            options={dayOptions}
            variant="days"
            headerTitle={`Chọn Ngày (${modeLabel})`}
            ariaLabel={`Chọn ngày ${modeLabel}`}
          />
        </div>
        <div className="util-field">
          <span className="util-field__label">Tháng ({modeLabel})</span>
          <BentoPicker
            id={`${idPrefix}-month`}
            value={month}
            onChange={handleMonthChange}
            options={MONTH_OPTIONS}
            variant="months"
            headerTitle={`Chọn Tháng (${modeLabel})`}
            ariaLabel={`Chọn tháng ${modeLabel}`}
          />
        </div>
        <div className="util-field">
          <span className="util-field__label">Năm ({modeLabel})</span>
          <BentoPicker
            id={`${idPrefix}-year`}
            value={year}
            onChange={handleYearChange}
            options={YEAR_OPTIONS}
            variant="years"
            align={alignYearRight ? "right" : "left"}
            headerTitle={`Chọn Năm (${MIN_YEAR} – ${MAX_YEAR})`}
            searchPlaceholder="Gõ năm hoặc Can Chi (VD: 2026, Bính Ngọ)..."
            ariaLabel={`Chọn năm ${modeLabel}`}
          />
        </div>
      </div>
    );
  }

  return (
    <div className={`util-inline-custom-pickers ${className}`.trim()}>
      <BentoPicker
        id={`${idPrefix}-day`}
        value={clampedDay}
        onChange={handleDayChange}
        options={dayOptions}
        variant="days"
        headerTitle={`Chọn Ngày (${modeLabel})`}
        ariaLabel={`Chọn ngày ${modeLabel}`}
      />
      <BentoPicker
        id={`${idPrefix}-month`}
        value={month}
        onChange={handleMonthChange}
        options={MONTH_OPTIONS}
        variant="months"
        headerTitle={`Chọn Tháng (${modeLabel})`}
        ariaLabel={`Chọn tháng ${modeLabel}`}
      />
      <BentoPicker
        id={`${idPrefix}-year`}
        value={year}
        onChange={handleYearChange}
        options={YEAR_OPTIONS}
        variant="years"
        align={alignYearRight ? "right" : "left"}
        headerTitle={`Chọn Năm (${MIN_YEAR} – ${MAX_YEAR})`}
        searchPlaceholder="Gõ năm hoặc Can Chi (VD: 2026, Bính Ngọ)..."
        ariaLabel={`Chọn năm ${modeLabel}`}
      />
    </div>
  );
}

export default BentoDatePickerGroup;
