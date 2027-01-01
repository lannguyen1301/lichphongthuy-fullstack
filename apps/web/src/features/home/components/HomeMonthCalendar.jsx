"use client";

import { useMemo, useState } from "react";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
} from "@/components/bento/index.js";
import {
  LEGEND_FILTER_ITEMS,
  MAX_CALENDAR_YEAR,
  MIN_CALENDAR_YEAR,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  pad2,
} from "@/features/home/utils/homeCalendarUtils.js";

function HolidayCellTooltip({ tooltip }) {
  if (!tooltip) return null;

  return (
    <span className="bento-tooltip month-cal__tip" role="tooltip">
      <span className="month-cal__tip-head">
        <span className={`month-cal__tip-pill month-cal__tip-pill--${tooltip.pillMod}`}>
          {tooltip.pillLabel}
        </span>
        <span className="month-cal__tip-date">{tooltip.dateLine}</span>
      </span>
      <strong className="bento-tooltip__title">✦ {tooltip.title}</strong>
      <span className="bento-tooltip__desc">{tooltip.desc}</span>
      {tooltip.extraItems?.length > 0 ? (
        <span className="month-cal__tip-extra">
          {tooltip.extraItems.map((extra) => (
            <span key={extra.key} className="month-cal__tip-extra-row">
              • <b>{extra.name}</b> <em>({extra.tagLabel})</em>
            </span>
          ))}
        </span>
      ) : null}
      <span className="bento-tooltip__tag">Bấm để xem chi tiết trên tờ Lịch Bloc</span>
    </span>
  );
}

export function HomeMonthCalendar({
  viewYear,
  viewMonth,
  cells,
  onPrevMonth,
  onNextMonth,
  onSelectToday,
  onSelectMonth,
  onSelectYear,
  onSelectCell,
}) {
  const [pinnedFilter, setPinnedFilter] = useState("");
  const [previewFilter, setPreviewFilter] = useState("");

  const monthOptions = useMemo(() => buildMonthPickerOptions(), []);
  const yearOptions = useMemo(() => buildYearPickerOptions(), []);

  const isAtMinMonth = viewYear <= MIN_CALENDAR_YEAR && viewMonth <= 1;
  const isAtMaxMonth = viewYear >= MAX_CALENDAR_YEAR && viewMonth >= 12;

  const activeFilter = previewFilter || pinnedFilter;

  const handleToggleLegendFilter = (filterKey) => {
    setPinnedFilter((prev) => (prev === filterKey ? "" : filterKey));
  };

  return (
    <section className="month-cal" id="month-cal-section" aria-label="Lịch tháng">
      <header className="month-cal__toolbar">
        <button
          type="button"
          className="month-cal__nav-btn"
          id="cal-prev-month"
          aria-label="Tháng trước"
          title="Tháng trước"
          disabled={isAtMinMonth}
          onClick={onPrevMonth}
        >
          <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
        </button>

        <div className="month-cal__controls">
          <button
            type="button"
            className="btn month-cal__today-btn"
            id="cal-today-btn"
            onClick={onSelectToday}
          >
            Hôm nay
          </button>

          <BentoPicker
            id="cal-month-dropdown"
            size="sm"
            variant="months"
            value={viewMonth}
            options={monthOptions}
            onChange={(val) => onSelectMonth(Number(val))}
            headerTitle="Chọn tháng Dương lịch (1 – 12)"
            ariaLabel={`Chọn tháng, hiện tại là Tháng ${pad2(viewMonth)}`}
            renderSummary={() => `Tháng ${pad2(viewMonth)}`}
          />

          <BentoPicker
            id="cal-year-dropdown"
            size="sm"
            variant="years"
            align="right"
            searchable={true}
            searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
            pageSize={12}
            value={viewYear}
            options={yearOptions}
            onChange={(val) => onSelectYear(Number(val))}
            ariaLabel={`Chọn năm, hiện tại là Năm ${viewYear}`}
            renderSummary={() => `Năm ${viewYear}`}
          />
        </div>

        <button
          type="button"
          className="month-cal__nav-btn"
          id="cal-next-month"
          aria-label="Tháng sau"
          title="Tháng sau"
          disabled={isAtMaxMonth}
          onClick={onNextMonth}
        >
          <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
        </button>
      </header>

      <div className="month-cal__weekdays" role="row">
        <span className="month-cal__weekday">Thứ 2</span>
        <span className="month-cal__weekday">Thứ 3</span>
        <span className="month-cal__weekday">Thứ 4</span>
        <span className="month-cal__weekday">Thứ 5</span>
        <span className="month-cal__weekday">Thứ 6</span>
        <span className="month-cal__weekday month-cal__weekday--sat">Thứ 7</span>
        <span className="month-cal__weekday month-cal__weekday--sun">CN</span>
      </div>

      <div className="month-cal__grid" id="month-cal-grid" role="grid">
        {cells.map((cell) => {
          const hasTooltip = Boolean(cell.holidayDisplay.tooltip);
          const isFilterMatch = activeFilter
            ? cell.statusTokens.includes(activeFilter)
            : false;

          const cellClasses = [
            "month-cal__cell",
            cell.isMuted ? "month-cal__cell--muted" : "",
            cell.isToday ? "month-cal__cell--today" : "",
            cell.isActive ? "month-cal__cell--active" : "",
            hasTooltip ? "has-bento-tooltip month-cal__cell--has-holiday" : "",
            hasTooltip && cell.tipAlignMod
              ? `month-cal__cell--tip-${cell.tipAlignMod}`
              : "",
            hasTooltip && cell.tipBottom ? "month-cal__cell--tip-bottom" : "",
            activeFilter ? (isFilterMatch ? "is-highlighted" : "is-dimmed") : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={cell.key}
              type="button"
              className={cellClasses}
              aria-current={cell.isActive ? "date" : undefined}
              aria-label={cell.ariaLabel}
              title={!hasTooltip ? cell.ariaLabel : undefined}
              data-solar={cell.day}
              data-month={cell.month}
              data-year={cell.year}
              data-lunar={`${cell.dayInfo.lunarDay}/${cell.dayInfo.lunarMonth}`}
              data-status={cell.statusAttr || undefined}
              onClick={() => onSelectCell(cell)}
            >
              <span className="month-cal__bg-wrap" aria-hidden="true">
                <img
                  src={`/assets/icons/zodiac/${cell.dayInfo.zodiacFile}.svg`}
                  alt=""
                  className="month-cal__zodiac-img"
                />
              </span>

              {cell.holidayDisplay.badgeText ? (
                <span className="month-cal__badge">{cell.holidayDisplay.badgeText}</span>
              ) : null}

              <div className="month-cal__date-head">
                <span className="month-cal__solar">{cell.day}</span>
                <span className="month-cal__lunar">
                  {cell.dayInfo.lunarDay}/{cell.dayInfo.lunarMonth}
                </span>
              </div>

              <div className="month-cal__dots">
                {cell.dayInfo.fortuneStatus === "good" ? (
                  <span className="month-cal__dot month-cal__dot--good" />
                ) : cell.dayInfo.fortuneStatus === "bad" ? (
                  <span className="month-cal__dot month-cal__dot--bad" />
                ) : null}
                {cell.holidayDisplay.isHoliday ? (
                  <span className="month-cal__dot month-cal__dot--holiday" />
                ) : null}
              </div>

              {hasTooltip ? (
                <HolidayCellTooltip tooltip={cell.holidayDisplay.tooltip} />
              ) : null}
            </button>
          );
        })}
      </div>

      <footer className="month-cal__legend" aria-label="Bộ lọc chú thích lịch">
        {LEGEND_FILTER_ITEMS.map((item) => {
          const isPinned = pinnedFilter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              className={`month-cal__legend-pill${isPinned ? " is-active" : ""}`}
              data-filter={item.key}
              aria-pressed={isPinned}
              onMouseEnter={() => setPreviewFilter(item.key)}
              onMouseLeave={() => setPreviewFilter("")}
              onFocus={() => setPreviewFilter(item.key)}
              onBlur={() => setPreviewFilter("")}
              onClick={() => handleToggleLegendFilter(item.key)}
            >
              <i
                className={`month-cal__legend-dot month-cal__legend-dot--${item.dotMod}`}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </footer>
    </section>
  );
}

export default HomeMonthCalendar;
