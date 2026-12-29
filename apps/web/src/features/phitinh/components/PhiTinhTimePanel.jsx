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
  { key: "year", label: "Niên", short: "Niên" },
  { key: "month", label: "Nguyệt", short: "Nguyệt" },
  { key: "day", label: "Nhật", short: "Nhật" },
  { key: "hour", label: "Thời", short: "Thời" },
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

    const buildCard = (key, mod, tag, cell, headlinePrefix, fallbackDesc) => {
      if (!cell) return null;
      const primaryLayer = activeLayers?.year
        ? "year"
        : activeLayers?.month
          ? "month"
          : activeLayers?.day
            ? "day"
            : "hour";
      const mainStarNum = cell.stars?.[primaryLayer] || cell.stars?.year || 9;
      const mainStarName =
        cell.starMeta?.[primaryLayer]?.name ||
        cell.starMeta?.year?.name ||
        `Sao ${mainStarNum}`;
      const comboSummary = cell.ymCombo?.summary || fallbackDesc;
      const doubleBadge = cell.isDoubleLucky
        ? ` • Đại Cát Kép (${cell.userGoodStarLabel})`
        : "";

      return {
        key,
        mod,
        tag,
        starIcon: `pt-ico--star-${mainStarNum}`,
        cell,
        headlinePrefix,
        mainStarName,
        comboSummary,
        doubleBadge,
      };
    };

    return [
      buildCard(
        "wealth",
        "pt-quick-card--wealth",
        "Vượng Tài & Hỷ Khánh",
        wealth,
        "Ưu tiên kích hoạt",
        "Phương vị tụ vượng khí tốt nhất cho tài lộc, tiếp khách và ra quyết định quan trọng."
      ),
      buildCard(
        "study",
        "pt-quick-card--study",
        "Văn Xương & Quý Nhân",
        study,
        "Hợp học tập & kết nối",
        "Thích hợp đặt bàn làm việc, học hành, nghiên cứu sáng tạo hoặc trao đổi hợp tác."
      ),
      buildCard(
        "danger",
        "pt-quick-card--danger",
        "Phương vị cần giữ tĩnh",
        danger,
        "Tránh động thổ / sửa lớn",
        "Khu vực hội hung tinh (Ngũ Hoàng / Nhị Hắc), nên giữ yên tĩnh và hóa giải nhẹ bằng Kim khí."
      ),
    ].filter(Boolean);
  }, [chart, activeLayers]);

  return (
    <div className="pt-panel is-anim-in">
      {/* TOOLBAR CHỌN NGÀY GIỜ & 4 LỚP SAO */}
      <section className="pt-toolbar" aria-label="Điều khiển Thời Không Phi Tinh">
        <div className="pt-toolbar__inputs pt-toolbar__inputs--bazi">
          <div className="pt-bazi-pickers" role="group" aria-label="Chọn Ngày Tháng Năm và Giờ GMT+7">
            <div className="pt-field pt-field--picker">
              <span className="pt-field__label">Ngày (DL)</span>
              <BentoPicker
                value={dateParts.day}
                options={dayOptions}
                variant="days"
                headerTitle="Chọn ngày Dương lịch"
                onChange={(val) => updateDatePart("day", val)}
                ariaLabel="Chọn ngày Dương lịch Thời Không Phi Tinh"
              />
            </div>

            <div className="pt-field pt-field--picker">
              <span className="pt-field__label">Tháng (DL)</span>
              <BentoPicker
                value={dateParts.month}
                options={MONTH_OPTIONS}
                variant="months"
                headerTitle="Chọn tháng Dương lịch (1 – 12)"
                onChange={(val) => updateDatePart("month", val)}
                ariaLabel="Chọn tháng Dương lịch Thời Không Phi Tinh"
              />
            </div>

            <div className="pt-field pt-field--picker">
              <span className="pt-field__label">Năm (DL)</span>
              <BentoPicker
                value={dateParts.year}
                options={YEAR_OPTIONS}
                variant="years"
                headerTitle="Chọn năm Dương lịch (1900 – 2100)"
                onChange={(val) => updateDatePart("year", val)}
                ariaLabel="Chọn năm Dương lịch Thời Không Phi Tinh"
              />
            </div>

            <div className="pt-field pt-field--picker pt-field--canhgio">
              <span className="pt-field__label">Giờ (GMT+7)</span>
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
          </div>

          <div className="pt-toolbar__quick">
            <button
              type="button"
              className="pt-btn pt-btn--ghost"
              disabled={isFetching}
              onClick={() => onShiftHours?.(-2)}
              title="Lùi 2 giờ"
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
              title="Tới 2 giờ"
            >
              <span>+2h</span>
              <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="pt-toolbar__meta">
          {chart ? (
            <div className="pt-pillars-bar" aria-live="polite">
              <span className="pt-pillar-chip">
                <strong>Năm:</strong> {chart.pillars?.year}
              </span>
              <span className="pt-pillar-chip">
                <strong>Tháng:</strong> {chart.pillars?.month}
              </span>
              <span className="pt-pillar-chip">
                <strong>Ngày:</strong> {chart.pillars?.day}
              </span>
              <span className="pt-pillar-chip">
                <strong>Giờ:</strong> {chart.pillars?.hour}
              </span>
              <span className="pt-pillar-chip pt-pillar-chip--accent">
                <strong>Tiết:</strong> {chart.currentTietName} • {chart.dunLabel}
              </span>
            </div>
          ) : null}

          <div className="pt-layer-toggles" role="group" aria-label="Bật tắt 4 lớp sao trên tinh bàn">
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
          <div className="pt-quick-grid" aria-label="Tóm tắt 3 phương vị trọng tâm">
            {quickCards.map((qc) => (
              <button
                key={qc.key}
                type="button"
                className={`pt-quick-card ${qc.mod}`}
                onClick={() => onSelectCell?.(qc.cell)}
                aria-label={`Xem chi tiết phương vị ${qc.cell.palace?.name || ""}`}
              >
                <div className="pt-quick-card__head">
                  <span className="pt-quick-card__tag">
                    <span className={`pt-ico ${qc.starIcon}`} aria-hidden="true" />
                    <span>{qc.tag}</span>
                  </span>
                  {qc.cell.palace?.trigram ? (
                    <span className="pt-pill">{qc.cell.palace.trigram}</span>
                  ) : null}
                </div>

                <div>
                  <strong className="pt-quick-card__dir">
                    {qc.cell.palace?.name}
                    {qc.doubleBadge}
                  </strong>
                  <p className="pt-quick-card__desc">
                    <strong>{qc.headlinePrefix}:</strong> Niên {qc.cell.stars?.year} – Nguyệt{" "}
                    {qc.cell.stars?.month} ({qc.mainStarName}). {qc.comboSummary}
                  </p>
                </div>

                <div className="pt-quick-card__foot">
                  <span>{qc.cell.palace?.rooms || "Phương vị ứng dụng"}</span>
                  <span className="pt-quick-card__cta">
                    <span>Xem chi tiết</span>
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
                <span>Sao Cát Vận 9 (9, 1, 8, 6, 4)</span>
              </span>
              <span className="pt-legend-item pt-legend-item--bad">
                <i aria-hidden="true" />
                <span>Sao Hung cần giữ tĩnh (5, 2, 3, 7)</span>
              </span>
              <span className="pt-legend-item pt-legend-item--double">
                <i aria-hidden="true" />
                <span>
                  {chart.userCungPhi
                    ? `Đại Cát Kép (Hợp Cung Phi ${chart.userCungPhi.quai})`
                    : "Đại Cát Kép (Hợp Cung Phi cá nhân)"}
                </span>
              </span>
            </div>
            <span className="pt-legend-bar__compass">
              Rê chuột vào ô để xem nhanh • Bấm ô để mở luận giải chi tiết
            </span>
          </div>

          {/* TINH BÀN BENTO 3x3 */}
          <div className="pt-board-shell">
            <div className="pt-board-axis pt-board-axis--top" aria-hidden="true">
              <span className="pt-sym pt-sym--chevron-up" aria-hidden="true" />
              <span>CHÍNH NAM (LY)</span>
            </div>

            <div className="pt-board" role="region" aria-label="Tinh bàn Huyền Không Phi Tinh 9 cung theo thời gian">
              {(chart.cells || []).map((cell) => {
                const cls = [
                  "pt-cell",
                  cell.luoshu === 5 ? "is-center" : "",
                  cell.tone === "good" ? "is-good" : cell.tone === "danger" ? "is-danger" : "",
                  cell.isDoubleLucky ? "is-double-lucky" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                const yStarMeta = cell.starMeta?.year;
                const mStarMeta = cell.starMeta?.month;
                const comboTitle =
                  cell.ymCombo?.title || `Niên ${cell.stars?.year} • Nguyệt ${cell.stars?.month}`;
                const tipAdvice =
                  cell.ymCombo?.advice ||
                  (yStarMeta?.nature === "good" ? yStarMeta?.activate : yStarMeta?.remedy) ||
                  cell.ymCombo?.summary ||
                  "";

                return (
                  <button
                    key={cell.luoshu}
                    type="button"
                    className={cls}
                    onClick={() => onSelectCell?.(cell)}
                    aria-label={`Cung ${cell.palace?.name}: Niên ${cell.stars?.year}, Nguyệt ${cell.stars?.month}, Nhật ${cell.stars?.day}, Thời ${cell.stars?.hour}. Bấm để xem chi tiết.`}
                  >
                    <div className="pt-cell__tip" role="tooltip">
                      <strong>
                        {cell.palace?.name} • {comboTitle}
                      </strong>
                      <p>
                        Niên {cell.stars?.year} ({yStarMeta?.name || `Sao ${cell.stars?.year}`}) gặp
                        Nguyệt {cell.stars?.month} ({mStarMeta?.name || `Sao ${cell.stars?.month}`}
                        ). {tipAdvice}
                      </p>
                      <small>
                        <span>Bấm ô để xem trọn bộ 4 sao &amp; hóa giải</span>
                        <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
                      </small>
                    </div>

                    <div className="pt-cell__head">
                      <div className="pt-cell__palace">
                        <span className="pt-cell__dir">{cell.palace?.name}</span>
                        <span className="pt-cell__trigram">
                          {cell.palace?.trigram} ({cell.luoshu})
                        </span>
                      </div>

                      <div className="pt-cell__badges">
                        {cell.isDoubleLucky ? (
                          <span
                            className="pt-cell__badge pt-cell__badge--double"
                            title={`Hợp ${cell.userGoodStarLabel || "Cung Phi"} của bạn và đón Cát tinh`}
                          >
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
                      <span className="pt-cell__combo-name">{comboTitle}</span>
                      <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-board-axis pt-board-axis--bottom" aria-hidden="true">
              <span className="pt-sym pt-sym--chevron-down" aria-hidden="true" />
              <span>CHÍNH BẮC (KHẢM)</span>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default PhiTinhTimePanel;
