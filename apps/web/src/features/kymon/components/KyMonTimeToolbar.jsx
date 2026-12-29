import { useMemo } from "react";
import { BentoPicker } from "@/components/bento/index.js";
import {
  formatIsoDateParts,
  getDaysInSolarMonth,
  parseIsoDateParts,
} from "@/features/profile/schemas/profile.schema.js";
import { SOLAR_HOUR_24_OPTIONS } from "@/features/readings/schemas/reading.schema.js";

const MONTH_OPTIONS = Array.from({ length: 12 }, (_, idx) => ({
  value: idx + 1,
  label: `Tháng ${String(idx + 1).padStart(2, "0")}`,
}));

const YEAR_OPTIONS = Array.from({ length: 2100 - 1900 + 1 }, (_, idx) => {
  const y = 2100 - idx;
  return { value: y, label: `Năm ${y}` };
});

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

  const dayOptions = useMemo(() => {
    const maxDay = getDaysInSolarMonth(dateParts.year, dateParts.month);
    return Array.from({ length: maxDay }, (_, idx) => ({
      value: idx + 1,
      label: `Ngày ${String(idx + 1).padStart(2, "0")}`,
      shortLabel: String(idx + 1),
    }));
  }, [dateParts.year, dateParts.month]);

  const updateDatePart = (partKey, nextVal) => {
    const nextYear = partKey === "year" ? Number(nextVal) : dateParts.year;
    const nextMonth = partKey === "month" ? Number(nextVal) : dateParts.month;
    const maxDay = getDaysInSolarMonth(nextYear, nextMonth);
    const rawDay = partKey === "day" ? Number(nextVal) : dateParts.day;
    const safeDay = Math.min(Math.max(1, rawDay), maxDay);
    onChangeDate?.(formatIsoDateParts(nextYear, nextMonth, safeDay));
  };

  return (
    <section className="km-toolbar" aria-label="Chọn thời điểm lập bàn Kỳ Môn GMT+7">
      <div className="km-toolbar__row">
        <div className="km-pickers">
          <div className="km-field">
            <span className="km-field__label">Ngày Dương lịch</span>
            <BentoPicker
              value={dateParts.day}
              options={dayOptions}
              variant="days"
              headerTitle="Chọn Ngày Dương Lịch"
              onChange={(val) => updateDatePart("day", val)}
              ariaLabel="Chọn ngày Dương lịch lập bàn"
            />
          </div>

          <div className="km-field">
            <span className="km-field__label">Tháng Dương lịch</span>
            <BentoPicker
              value={dateParts.month}
              options={MONTH_OPTIONS}
              variant="months"
              headerTitle="Chọn Tháng Dương Lịch"
              onChange={(val) => updateDatePart("month", val)}
              ariaLabel="Chọn tháng Dương lịch lập bàn"
            />
          </div>

          <div className="km-field">
            <span className="km-field__label">Năm (1900–2100)</span>
            <BentoPicker
              value={dateParts.year}
              options={YEAR_OPTIONS}
              variant="years"
              headerTitle="Chọn Năm Dương Lịch"
              onChange={(val) => updateDatePart("year", val)}
              ariaLabel="Chọn năm Dương lịch lập bàn"
            />
          </div>

          <div className="km-field km-field--hour">
            <span className="km-field__label">Giờ &amp; Canh giờ (GMT+7)</span>
            <BentoPicker
              value={Number(hour)}
              options={SOLAR_HOUR_24_OPTIONS}
              variant="hours"
              align="right"
              headerTitle="Chọn Khung Giờ Lập Bàn (GMT+7)"
              onChange={(val) => onChangeHour?.(Number(val))}
              ariaLabel="Chọn giờ lập bàn Kỳ Môn"
            />
          </div>
        </div>

        <div className="km-toolbar__quick">
          <button
            type="button"
            className="km-btn km-btn--ghost"
            disabled={isFetching}
            onClick={() => onShiftHours?.(-2)}
          >
            <span className="km-sym km-sym--chev-left" aria-hidden="true" />
            <span>Canh trước</span>
          </button>

          <button
            type="button"
            className="km-btn km-btn--primary"
            disabled={isFetching}
            onClick={() => onResetNow?.()}
          >
            <span>Hiện tại</span>
          </button>

          <button
            type="button"
            className="km-btn km-btn--ghost"
            disabled={isFetching}
            onClick={() => onShiftHours?.(2)}
          >
            <span>Canh sau</span>
            <span className="km-sym km-sym--chev-right" aria-hidden="true" />
          </button>
        </div>
      </div>

      {chart ? (
        <div className="km-meta-strip">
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
            <span className="km-pill is-accent">
              {chart.juLabel} • {chart.yuanLabel}
            </span>
          </div>

          <div className="km-meta-facts">
            <span className="km-meta-chip">
              <strong>Tiết khí:</strong> {chart.solarTerm?.name} ({chart.sunLon}°)
            </span>
            <span className="km-meta-chip">
              <strong>Phù đầu:</strong> {chart.fuTou}
            </span>
            <span className="km-meta-chip">
              <strong>Tuần thủ:</strong> {chart.xunLead?.name} (Ẩn {chart.xunLead?.stem})
            </span>
            <span className="km-meta-chip">
              <strong>Trực Phù:</strong> {chart.zhiFu?.star?.name} → Cung{" "}
              {chart.zhiFu?.targetPalace}
            </span>
            <span className="km-meta-chip">
              <strong>Trực Sử:</strong> {chart.zhiShi?.gate?.name} → Cung{" "}
              {chart.zhiShi?.targetPalace}
            </span>
            <span className="km-meta-chip">
              <strong>Không Vong:</strong> {chart.hourVoid?.branches?.join("–")} (Cung{" "}
              {chart.hourVoid?.palaces?.join(", ")})
            </span>
            <span className="km-meta-chip">
              <strong>Dịch Mã:</strong> {chart.horse?.branch} ({chart.horse?.dir})
            </span>
          </div>
        </div>
      ) : null}
    </section>
  );
}

export default KyMonTimeToolbar;
