"use client";

import { useMemo } from "react";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  buildDayPickerOptions,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import { MAX_YEAR, MIN_YEAR } from "../utils/calendarUtils.js";

const MONTH_OPTIONS = buildMonthPickerOptions();

const YEAR_OPTIONS = buildYearPickerOptions({ minYear: MIN_YEAR, maxYear: MAX_YEAR });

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
    () => buildDayPickerOptions(maxDay),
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
            searchable
            searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
            renderSummary={() => formatYearCanChiSummary(year)}
            headerTitle={`Chọn Năm (${MIN_YEAR} – ${MAX_YEAR})`}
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
        searchable
        searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
        renderSummary={() => formatYearCanChiSummary(year)}
        headerTitle={`Chọn Năm (${MIN_YEAR} – ${MAX_YEAR})`}
        ariaLabel={`Chọn năm ${modeLabel}`}
      />
    </div>
  );
}

export default BentoDatePickerGroup;
