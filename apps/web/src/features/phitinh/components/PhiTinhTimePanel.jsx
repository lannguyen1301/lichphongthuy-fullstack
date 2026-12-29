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

const LAYER_DEFS = [
  { key: "year", label: "Niên Tinh", short: "Niên" },
  { key: "month", label: "Nguyệt Tinh", short: "Nguyệt" },
  { key: "day", label: "Nhật Tinh", short: "Nhật" },
  { key: "hour", label: "Thời Tinh", short: "Thời" },
];

export function starNumberToneClass(starNum) {
  if (starNum === 9 || starNum === 1) return "is-star-prime";
  if (starNum === 8 || starNum === 4 || starNum === 6) return "is-star-good";
  if (starNum === 5 || starNum === 2 || starNum === 3 || starNum === 7) return "is-star-bad";
  return "";
}

export function PhiTinhTimePanel({
  date,
  hour = 12,
  activeLayers = { year: true, month: true, day: true, hour: true },
  onChangeDate,
  onChangeHour,
  onShiftHours,
  onResetNow,
  onToggleLayer,
  chart = null,
  isFetching = false,
  onSelectCell,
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

  const quickCards = useMemo(() => {
    if (!chart?.quickActions) return [];
    const { wealth, study, danger } = chart.quickActions;
    const list = [];
    if (wealth) {
      list.push({
        key: "wealth",
        mod: "pt-quick-card--wealth",
        tag: "Vượng Tài & Sinh Khí",
        starIcon: `pt-ico--star-${wealth.stars?.year || 9}`,
        cell: wealth,
        desc: `Đón Niên tinh ${wealth.stars?.year} • Nguyệt tinh ${wealth.stars?.month}. Thích hợp mở sáng, tiếp khách hoặc ngồi làm việc chính.`,
        cta: "Xem cung Vượng Tài",
      });
    }
    if (study) {
      list.push({
        key: "study",
        mod: "pt-quick-card--study",
        tag: "Văn Xương & Quý Nhân",
        starIcon: `pt-ico--star-${study.stars?.year || 4}`,
        cell: study,
        desc: `Hội khí Tứ Lục / Nhất Bạch (Niên ${study.stars?.year} • Nguyệt ${study.stars?.month}). Thuận lợi cho học tập, sáng tạo và đàm phán.`,
        cta: "Xem cung Văn Xương",
      });
    }
    if (danger) {
      list.push({
        key: "danger",
        mod: "pt-quick-card--danger",
        tag: "Phương Cần Giữ Tĩnh",
        starIcon: `pt-ico--star-${danger.stars?.year || 5}`,
        cell: danger,
        desc: `Có Niên tinh ${danger.stars?.year} • Nguyệt tinh ${danger.stars?.month}. Nên giữ sạch thoáng, yên tĩnh, tránh khoan đục sửa chữa mạnh.`,
        cta: "Xem cách hóa giải",
      });
    }
    return list;
  }, [chart]);

  return (
    <div className="pt-panel is-anim-in">
      {/* TOOLBAR CHỌN NGÀY GIỜ & 4 LỚP SAO */}
      <section className="pt-toolbar" aria-label="Điều khiển Thời Không Phi Tinh">
        <div className="pt-toolbar__inputs">
          <div className="pt-field">
            <span className="pt-field__label">Ngày Dương lịch</span>
            <BentoPicker
              value={dateParts.day}
              options={dayOptions}
              variant="days"
              headerTitle="Chọn Ngày Dương Lịch"
              onChange={(val) => updateDatePart("day", val)}
              ariaLabel="Chọn ngày Dương lịch Thời Không Phi Tinh"
            />
          </div>

          <div className="pt-field">
            <span className="pt-field__label">Tháng Dương lịch</span>
            <BentoPicker
              value={dateParts.month}
              options={MONTH_OPTIONS}
              variant="months"
              headerTitle="Chọn Tháng Dương Lịch"
              onChange={(val) => updateDatePart("month", val)}
              ariaLabel="Chọn tháng Dương lịch Thời Không Phi Tinh"
            />
          </div>

          <div className="pt-field">
            <span className="pt-field__label">Năm (1900–2100)</span>
            <BentoPicker
              value={dateParts.year}
              options={YEAR_OPTIONS}
              variant="years"
              headerTitle="Chọn Năm Dương Lịch"
              onChange={(val) => updateDatePart("year", val)}
              ariaLabel="Chọn năm Dương lịch Thời Không Phi Tinh"
            />
          </div>

          <div className="pt-field pt-field--time">
            <span className="pt-field__label">Giờ GMT+7</span>
            <BentoPicker
              value={Number(hour)}
              options={SOLAR_HOUR_24_OPTIONS}
              variant="hours"
              align="right"
              headerTitle="Chọn Khung Giờ Phi Tinh (GMT+7)"
              onChange={(val) => onChangeHour?.(Number(val))}
              ariaLabel="Chọn giờ Thời Không Phi Tinh"
            />
          </div>

          <div className="pt-toolbar__quick">
            <button
              type="button"
              className="pt-btn pt-btn--ghost"
              disabled={isFetching}
              onClick={() => onShiftHours?.(-2)}
            >
              <span className="pt-sym pt-sym--arrow-left" aria-hidden="true" />
              <span>-2h</span>
            </button>

            <button
              type="button"
              className="pt-btn pt-btn--primary"
              disabled={isFetching}
              onClick={() => onResetNow?.()}
            >
              <span>Hiện tại</span>
            </button>

            <button
              type="button"
              className="pt-btn pt-btn--ghost"
              disabled={isFetching}
              onClick={() => onShiftHours?.(2)}
            >
              <span>+2h</span>
              <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="pt-toolbar__meta">
          {chart ? (
            <div className="pt-pillars-bar">
              <span className="pt-pillar-chip">
                <strong>Năm PT:</strong> {chart.pillars?.year}
              </span>
              <span className="pt-pillar-chip">
                <strong>Tháng:</strong> {chart.pillars?.month} ({chart.currentTietName})
              </span>
              <span className="pt-pillar-chip">
                <strong>Ngày:</strong> {chart.pillars?.day}
              </span>
              <span className="pt-pillar-chip">
                <strong>Giờ:</strong> {chart.pillars?.hour}
              </span>
              <span className="pt-pillar-chip pt-pillar-chip--accent">
                {chart.dunLabel} • Vận {chart.period}
              </span>
            </div>
          ) : null}

          <div className="pt-layer-toggles" role="group" aria-label="Bật tắt 4 lớp Thời Không Phi Tinh">
            <span className="pt-layer-toggles__label">Hiển thị lớp:</span>
            {LAYER_DEFS.map((ld) => {
              const isOn = Boolean(activeLayers?.[ld.key]);
              return (
                <button
                  key={ld.key}
                  type="button"
                  aria-pressed={isOn}
                  className={`pt-layer-chip${isOn ? " is-active" : ""}`}
                  onClick={() => onToggleLayer?.(ld.key)}
                >
                  {ld.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {chart ? (
        <>
          {/* 3 THẺ HÀNH ĐỘNG NHANH */}
          <div className="pt-quick-grid">
            {quickCards.map((qc) => (
              <button
                key={qc.key}
                type="button"
                className={`pt-quick-card ${qc.mod}`}
                onClick={() => onSelectCell?.(qc.cell)}
              >
                <div>
                  <div className="pt-quick-card__head">
                    <span className="pt-quick-card__tag">
                      <span className={`pt-ico ${qc.starIcon}`} aria-hidden="true" />
                      <span>{qc.tag}</span>
                    </span>
                  </div>
                  <strong className="pt-quick-card__dir" style={{ marginTop: "1rem" }}>
                    {qc.cell.palace?.name} ({qc.cell.palace?.trigram} {qc.cell.luoshu})
                  </strong>
                  <p className="pt-quick-card__desc">{qc.desc}</p>
                </div>

                <div className="pt-quick-card__foot">
                  <span>
                    {qc.cell.isDoubleLucky
                      ? "★ Trùng hướng tốt Cung Phi"
                      : `Tổ hợp ${qc.cell.stars?.year}–${qc.cell.stars?.month}`}
                  </span>
                  <span className="pt-quick-card__cta">
                    <span>{qc.cta}</span>
                    <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* CHÚ THÍCH BÀN 3x3 */}
          <div className="pt-legend-bar">
            <div className="pt-legend-bar__group">
              <span className="pt-legend-item pt-legend-item--good">
                <i aria-hidden="true" />
                <span>Cát tinh Vận 9 (9 • 1 • 8)</span>
              </span>
              <span className="pt-legend-item pt-legend-item--bad">
                <i aria-hidden="true" />
                <span>Cần giữ tĩnh (5 Ngũ Hoàng • 2 Nhị Hắc)</span>
              </span>
              {chart.userCungPhi ? (
                <span className="pt-legend-item pt-legend-item--double">
                  <i aria-hidden="true" />
                  <span>Đại Cát Kép (Hợp Cung Phi {chart.userCungPhi.quai})</span>
                </span>
              ) : null}
            </div>
            <span className="pt-legend-bar__compass">Chuẩn Lạc Thư: Nam trên • Bắc dưới</span>
          </div>

          {/* TINH BÀN BENTO 3x3 */}
          <div className="pt-board-shell">
            <div className="pt-board-axis">
              <span>▲ PHƯƠNG NAM (LY 9)</span>
            </div>

            <div className="pt-board" role="grid" aria-label="Tinh bàn Thời Không Phi Tinh 3x3">
              {(chart.cells || []).map((cell) => {
                const cls = [
                  "pt-cell",
                  cell.luoshu === 5 ? "is-center" : "",
                  cell.tone === "good" ? "is-good" : cell.tone === "danger" ? "is-danger" : "",
                  cell.isDoubleLucky ? "is-double-lucky" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <button
                    key={cell.luoshu}
                    type="button"
                    className={cls}
                    onClick={() => onSelectCell?.(cell)}
                  >
                    <div className="pt-cell__tip" aria-hidden="true">
                      <strong>
                        {cell.palace?.name} ({cell.palace?.trigram} {cell.luoshu})
                      </strong>
                      <p>
                        {cell.ymCombo?.summary ||
                          `Niên tinh ${cell.stars?.year} hội Nguyệt tinh ${cell.stars?.month}.`}
                      </p>
                      <small>Nhấp để xem kích hoạt &amp; hóa giải →</small>
                    </div>

                    <div className="pt-cell__head">
                      <div className="pt-cell__palace">
                        <span className="pt-cell__dir">{cell.palace?.name}</span>
                        <span className="pt-cell__trigram">
                          {cell.palace?.trigram} • Cung {cell.luoshu}
                        </span>
                      </div>

                      <div className="pt-cell__badges">
                        {cell.isDoubleLucky ? (
                          <span className="pt-cell__badge pt-cell__badge--double">
                            <span className="pt-sym pt-sym--sparkle" aria-hidden="true" />
                            <span>Đại Cát Kép</span>
                          </span>
                        ) : cell.isUserGoodDir ? (
                          <span className="pt-cell__badge pt-cell__badge--face">
                            {cell.userGoodStarLabel}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="pt-cell__stars-4">
                      {LAYER_DEFS.map((ld) => {
                        if (!activeLayers?.[ld.key]) return null;
                        const sNum = cell.stars?.[ld.key];
                        return (
                          <div
                            key={ld.key}
                            className={`pt-cell__star-slot ${starNumberToneClass(sNum)}`.trim()}
                          >
                            <small>{ld.short}</small>
                            <strong>{sNum}</strong>
                          </div>
                        );
                      })}
                    </div>

                    <div className="pt-cell__foot">
                      <span className="pt-cell__combo-name">
                        {cell.ymCombo?.title || cell.dhCombo?.title || "Luận giải chi tiết"}
                      </span>
                      <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-board-axis">
              <span>▼ PHƯƠNG BẮC (KHẢM 1)</span>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default PhiTinhTimePanel;
