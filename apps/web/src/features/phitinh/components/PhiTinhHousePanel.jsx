import { useMemo, useState } from "react";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  SlidingPills,
  buildYearPickerOptions,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";
import {
  FloorplanCanvas,
  FloorplanControls,
  useFloorplanManager,
} from "@/features/floorplan/index.js";
import { starNumberToneClass } from "@/features/phitinh/components/PhiTinhTimePanel.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { PhiTinhEngine } from "@/services/enginesClient.js";

const PERIOD_SUBS = {
  9: "Hiện tại",
  8: "Thổ Vận",
  7: "Kim Vận",
  6: "Kim Vận",
  5: "Trung Vận",
  4: "Mộc Vận",
  3: "Mộc Vận",
  2: "Thổ Vận",
  1: "Thủy Vận",
};

const PERIOD_OPTIONS = Array.from({ length: 9 }, (_, idx) => {
  const p = 9 - idx;
  return {
    value: p,
    label: PhiTinhEngine.getPeriodRangeLabel(p),
    subLabel: PERIOD_SUBS[p],
  };
});

const ANNUAL_YEAR_OPTIONS = buildYearPickerOptions({ minYear: 1900, maxYear: 2100 });

const MOUNTAIN_PRESET_OPTIONS = [
  { value: 0, label: "Hướng Tý (0°)", subLabel: "Tọa Ngọ • Chính Bắc" },
  { value: 15, label: "Hướng Quý (15°)", subLabel: "Tọa Đinh • Bắc" },
  { value: 30, label: "Hướng Sửu (30°)", subLabel: "Tọa Mùi • Đông Bắc" },
  { value: 45, label: "Hướng Cấn (45°)", subLabel: "Tọa Khôn • Đông Bắc" },
  { value: 60, label: "Hướng Dần (60°)", subLabel: "Tọa Thân • Đông Bắc" },
  { value: 75, label: "Hướng Giáp (75°)", subLabel: "Tọa Canh • Chính Đông" },
  { value: 90, label: "Hướng Mão (90°)", subLabel: "Tọa Dậu • Chính Đông" },
  { value: 105, label: "Hướng Ất (105°)", subLabel: "Tọa Tân • Đông" },
  { value: 120, label: "Hướng Thìn (120°)", subLabel: "Tọa Tuất • Đông Nam" },
  { value: 135, label: "Hướng Tốn (135°)", subLabel: "Tọa Càn • Đông Nam" },
  { value: 150, label: "Hướng Tỵ (150°)", subLabel: "Tọa Hợi • Đông Nam" },
  { value: 165, label: "Hướng Bính (165°)", subLabel: "Tọa Nhâm • Chính Nam" },
  { value: 180, label: "Hướng Ngọ (180°)", subLabel: "Tọa Tý • Chính Nam" },
  { value: 195, label: "Hướng Đinh (195°)", subLabel: "Tọa Quý • Nam" },
  { value: 210, label: "Hướng Mùi (210°)", subLabel: "Tọa Sửu • Tây Nam" },
  { value: 225, label: "Hướng Khôn (225°)", subLabel: "Tọa Cấn • Tây Nam" },
  { value: 240, label: "Hướng Thân (240°)", subLabel: "Tọa Dần • Tây Nam" },
  { value: 255, label: "Hướng Canh (255°)", subLabel: "Tọa Giáp • Chính Tây" },
  { value: 270, label: "Hướng Dậu (270°)", subLabel: "Tọa Mão • Chính Tây" },
  { value: 285, label: "Hướng Tân (285°)", subLabel: "Tọa Ất • Tây" },
  { value: 300, label: "Hướng Tuất (300°)", subLabel: "Tọa Thìn • Tây Bắc" },
  { value: 315, label: "Hướng Càn (315°)", subLabel: "Tọa Tốn • Tây Bắc" },
  { value: 330, label: "Hướng Hợi (330°)", subLabel: "Tọa Tỵ • Tây Bắc" },
  { value: 345, label: "Hướng Nhâm (345°)", subLabel: "Tọa Bính • Bắc" },
];

const SUBSTITUTE_OPTIONS = [
  { value: "auto", label: "Tự động (>3°)" },
  { value: "false", label: "Hạ Quái" },
  { value: "true", label: "Thế Quái" },
];

export function PhiTinhHousePanel({
  houseState,
  onChangeHouseState,
  chart = null,
  onSelectCell,
  floorplan = null,
}) {
  const { isAuthenticated } = useAuth();
  const internalFloorplan = useFloorplanManager({
    isAuthenticated: !floorplan && isAuthenticated,
  });
  const fp = floorplan || internalFloorplan;
  const [overlayOpacity, setOverlayOpacity] = useState(86);
  const [focusedFloorLuoshu, setFocusedFloorLuoshu] = useState(null);
  const {
    degree = 180,
    periodMode = "period",
    period = 9,
    buildYear = 2025,
    useSubstitute = "auto",
    annualYear = 2026,
  } = houseState || {};

  const previewResolved = useMemo(
    () => chart?.resolved || PhiTinhEngine.resolveMountainByDegree(degree),
    [chart?.resolved, degree]
  );

  const focusedFloorCell = useMemo(() => {
    const cells = Array.isArray(chart?.cells) ? chart.cells : [];
    if (cells.length === 0) return null;
    if (focusedFloorLuoshu != null) {
      const matched = cells.find((c) => c.luoshu === focusedFloorLuoshu);
      if (matched) return matched;
    }
    return (
      cells.find((c) => c.isFacingPalace) ||
      cells.find((c) => c.luoshu === 5) ||
      cells[0]
    );
  }, [chart?.cells, focusedFloorLuoshu]);

  const clampDeg = (raw) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return 0;
    return Math.min(360, Math.max(0, Math.round(n * 10) / 10));
  };

  const activeSubKey =
    useSubstitute === true ? "true" : useSubstitute === false ? "false" : "auto";
  const absOffset = Math.abs(Number(previewResolved?.offsetDeg) || 0).toFixed(1);
  const sitHanzi = previewResolved.sitting?.hanzi ? ` (${previewResolved.sitting.hanzi})` : "";
  const faceHanzi = previewResolved.facing?.hanzi ? ` (${previewResolved.facing.hanzi})` : "";

  return (
    <div className="pt-panel is-anim-in">
      {/* KHỐI THIẾT LẬP LA BÀN 24 SƠN & THÔNG SỐ NHÀ Ở */}
      <div className="pt-house-setup">
        <article className="pt-luopan-card" aria-label="La bàn 24 Sơn hướng nhà">
          <div className="pt-luopan-card__stage">
            <span className="pt-luopan-card__pointer" aria-hidden="true">
              <span className="pt-sym pt-sym--chevron-down" />
            </span>

            <div
              className="pt-luopan-card__dial"
              style={{ transform: `rotate(${previewResolved.degree}deg)` }}
              aria-hidden="true"
            >
              <span className="pt-ico pt-ico--luopan pt-luopan-card__ring" />
            </div>

            <div className="pt-luopan-card__readout">
              <strong>{previewResolved.degree}°</strong>
              <small>Hướng {previewResolved.facing?.name}</small>
            </div>
          </div>

          <div className="pt-luopan-card__info">
            <span className="pt-luopan-card__eyebrow">Tọa Sơn — Hướng Thủ</span>
            <h2 className="pt-luopan-card__title">
              Tọa {previewResolved.sitting?.name}
              {sitHanzi} — Hướng {previewResolved.facing?.name}
              {faceHanzi}
            </h2>

            <div className="pt-luopan-card__badges">
              {chart ? (
                <span className="pt-pill pt-pill--accent">{chart.chartTypeLabel}</span>
              ) : null}

              {previewResolved.isEmptyLine ? (
                <span className="pt-pill pt-pill--warn">
                  <span className="pt-sym pt-sym--warn" aria-hidden="true" />
                  <span>Sát Không Vong (lệch {absOffset}°)</span>
                </span>
              ) : previewResolved.isKiem ? (
                <span className="pt-pill pt-pill--warn">
                  <span className="pt-sym pt-sym--warn" aria-hidden="true" />
                  <span>Kiêm hướng (lệch {absOffset}°)</span>
                </span>
              ) : (
                <span className="pt-pill">Chính hướng (lệch {absOffset}°)</span>
              )}
            </div>
          </div>
        </article>

        <section className="pt-house-form" aria-label="Thông số lập Tinh Bàn Nhà Ở">
          <div className="pt-house-form__row">
            <div className="pt-field">
              <div className="pt-field__head">
                <span className="pt-field__label">Vận xây dựng / Nhập trạch</span>
                <button
                  type="button"
                  className="pt-field__mode-link"
                  onClick={() =>
                    onChangeHouseState?.({
                      periodMode: periodMode === "period" ? "buildYear" : "period",
                    })
                  }
                >
                  {periodMode === "period" ? "Nhập năm xây" : "Chọn Vận 1–9"}
                </button>
              </div>
              {periodMode === "buildYear" ? (
                <input
                  type="number"
                  min="1800"
                  max="2200"
                  value={buildYear}
                  aria-label="Nhập năm xây dựng hoặc nhập trạch"
                  onChange={(e) => {
                    const raw = Number(e.target.value);
                    onChangeHouseState?.({
                      buildYear: Number.isFinite(raw) ? raw : 2024,
                    });
                  }}
                  placeholder="Ví dụ: 2025"
                  className="pt-input"
                />
              ) : (
                <BentoPicker
                  value={Number(period)}
                  options={PERIOD_OPTIONS}
                  headerTitle="Chọn Vận Tam Nguyên Cửu Vận"
                  ariaLabel="Chọn Vận 1 đến 9"
                  onChange={(p) => onChangeHouseState?.({ period: Number(p) })}
                />
              )}
            </div>

            <div className="pt-field">
              <span className="pt-field__label">Chọn nhanh 24 Sơn hướng</span>
              <BentoPicker
                value={previewResolved.facing?.centerDeg ?? 180}
                options={MOUNTAIN_PRESET_OPTIONS}
                align="right"
                headerTitle="Chọn Tâm 24 Sơn Hướng"
                ariaLabel="Chọn nhanh tâm 24 Sơn hướng nhà"
                onChange={(degVal) => onChangeHouseState?.({ degree: Number(degVal) })}
              />
            </div>
          </div>

          <div className="pt-field">
            <div className="pt-field__head">
              <label htmlFor="pt-house-deg" className="pt-field__label">
                Độ số la bàn mặt tiền (0° – 359°)
              </label>
              <input
                id="pt-house-deg"
                type="number"
                min="0"
                max="359.9"
                step="0.5"
                value={degree}
                onChange={(e) => onChangeHouseState?.({ degree: clampDeg(e.target.value) })}
                className="pt-input pt-input--deg"
              />
            </div>

            <input
              type="range"
              min="0"
              max="359"
              step="1"
              value={Math.round(Number(degree) || 0) % 360}
              aria-label="Thanh kéo độ số hướng nhà từ 0 đến 359 độ"
              onChange={(e) => onChangeHouseState?.({ degree: clampDeg(e.target.value) })}
              className="pt-range"
            />
          </div>

          <div className="pt-house-form__row">
            <div className="pt-field">
              <span className="pt-field__label">Phép an tinh (Kiêm hướng)</span>
              <SlidingPills
                fullWidth
                className="pt-seg"
                roleMode="radiogroup"
                ariaLabel="Chọn Hạ Quái hoặc Thế Quái"
                options={SUBSTITUTE_OPTIONS}
                value={activeSubKey}
                onChange={(nextKey) => {
                  const parsed =
                    nextKey === "true" ? true : nextKey === "false" ? false : "auto";
                  onChangeHouseState?.({ useSubstitute: parsed });
                }}
              />
            </div>

            <div className="pt-field">
              <span className="pt-field__label">Năm Lưu Niên chồng lên bàn</span>
              <div className="pt-year-stepper">
                <button
                  type="button"
                  className="pt-year-stepper__btn"
                  aria-label="Lùi 1 năm"
                  title="Lùi 1 năm"
                  disabled={Number(annualYear) <= 1900}
                  onClick={() =>
                    onChangeHouseState?.({ annualYear: Math.max(1900, Number(annualYear) - 1) })
                  }
                >
                  <span className="pt-sym pt-sym--minus" aria-hidden="true" />
                </button>
                <BentoPicker
                  value={Number(annualYear)}
                  options={ANNUAL_YEAR_OPTIONS}
                  variant="years"
                  align="right"
                  searchable
                  searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                  headerTitle="Chọn Năm Lưu Niên & Can Chi"
                  renderSummary={() => formatYearCanChiSummary(Number(annualYear))}
                  ariaLabel="Chọn năm Lưu Niên chồng lên tinh bàn nhà"
                  onChange={(y) => onChangeHouseState?.({ annualYear: Number(y) })}
                />
                <button
                  type="button"
                  className="pt-year-stepper__btn"
                  aria-label="Tăng 1 năm"
                  title="Tăng 1 năm"
                  disabled={Number(annualYear) >= 2100}
                  onClick={() =>
                    onChangeHouseState?.({ annualYear: Math.min(2100, Number(annualYear) + 1) })
                  }
                >
                  <span className="pt-sym pt-sym--plus" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {chart ? (
        <>
          {/* NHẬN DIỆN ĐẠI CÁCH CỤC */}
          {chart.formations?.length > 0 ? (
            <div className="pt-formations" aria-live="polite" aria-label="Các cách cục Huyền Không của ngôi nhà">
              {chart.formations.map((fm) => (
                <article
                  key={fm.code}
                  className={`pt-formation-card pt-formation-card--${fm.level || "neutral"}`}
                >
                  <strong>
                    <span className="pt-sym pt-sym--sparkle" aria-hidden="true" />
                    <span>{fm.name}</span>
                  </strong>
                  <p>{fm.desc}</p>
                </article>
              ))}
            </div>
          ) : null}

          <div className="pt-legend-bar">
            <div className="pt-legend-bar__group">
              <span className="pt-house-key">
                <b>Trái trên:</b> Sơn tinh (Nhân đinh, Sức khỏe)
              </span>
              <span className="pt-house-key">
                <b>Phải trên:</b> Hướng tinh (Tài lộc, Dòng tiền)
              </span>
              <span className="pt-house-key">
                <b>Giữa:</b> Vận tinh ({chart.period})
              </span>
              <span className="pt-house-key">
                <b>Dưới phải:</b> Lưu Niên ({chart.annualYear})
              </span>
            </div>
            <span className="pt-legend-bar__compass">
              Rê chuột để xem nhanh • Bấm từng cung để đọc 81 tổ hợp Sơn – Hướng
            </span>
          </div>

          {/* TINH BÀN NHÀ Ở 3x3 */}
          <div className="pt-board-shell">
            <div className="pt-board-axis pt-board-axis--top" aria-hidden="true">
              <span className="pt-sym pt-sym--chevron-up" aria-hidden="true" />
              <span>CHÍNH NAM (LY)</span>
            </div>

            <div className="pt-board pt-board--house" role="region" aria-label="Tinh bàn Huyền Không Phi Tinh nhà ở 9 cung">
              {(chart.cells || []).map((cell) => {
                const cls = [
                  "pt-cell",
                  cell.luoshu === 5 ? "is-center" : "",
                  cell.tone === "good" ? "is-good" : cell.tone === "danger" ? "is-danger" : "",
                  cell.isDoubleLucky ? "is-double-lucky" : "",
                ]
                  .filter(Boolean)
                  .join(" ");

                const comboTitle =
                  cell.mfCombo?.title || `Sơn ${cell.stars?.mountain} • Hướng ${cell.stars?.facing}`;
                const tipAdvice =
                  cell.mfCombo?.advice ||
                  "Bấm vào cung để xem chi tiết tương tác Sơn – Hướng – Lưu Niên.";

                return (
                  <button
                    key={cell.luoshu}
                    type="button"
                    className={cls}
                    onClick={() => onSelectCell?.(cell)}
                    aria-label={`Cung ${cell.palace?.name}: Sơn tinh ${cell.stars?.mountain}, Hướng tinh ${cell.stars?.facing}, Vận tinh ${cell.stars?.period}, Lưu Niên ${cell.stars?.annual}. Bấm để xem chi tiết.`}
                  >
                    <div className="pt-cell__tip" role="tooltip">
                      <strong>
                        {cell.palace?.name} • {comboTitle}
                      </strong>
                      <p>
                        Sơn tinh {cell.stars?.mountain} (Nhân đinh) &amp; Hướng tinh{" "}
                        {cell.stars?.facing} (Tài lộc). {tipAdvice}
                      </p>
                      <small>
                        <span>Bấm ô để đọc trọn bộ luận giải</span>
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
                        {cell.isSittingPalace ? (
                          <span className="pt-cell__badge pt-cell__badge--sit">Tọa</span>
                        ) : null}
                        {cell.isFacingPalace ? (
                          <span className="pt-cell__badge pt-cell__badge--face">Hướng</span>
                        ) : null}
                        {cell.isDoubleLucky ? (
                          <span className="pt-cell__badge pt-cell__badge--double">
                            <span className="pt-sym pt-sym--sparkle" aria-hidden="true" />
                            <span>Đại Cát Kép</span>
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="pt-cell__house-grid">
                      <div
                        className={`pt-cell__house-corner ${starNumberToneClass(
                          cell.stars?.mountain
                        )}`.trim()}
                      >
                        <small>Sơn</small>
                        <strong>{cell.stars?.mountain}</strong>
                      </div>

                      <div
                        className={`pt-cell__house-corner ${starNumberToneClass(
                          cell.stars?.facing
                        )}`.trim()}
                      >
                        <small>Hướng</small>
                        <strong>{cell.stars?.facing}</strong>
                      </div>

                      <div className="pt-cell__house-center">
                        <span>
                          Vận <strong>{cell.stars?.period}</strong>
                        </span>
                        <span>
                          LN <strong className="is-annual">{cell.stars?.annual}</strong>
                        </span>
                      </div>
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

          {/* ÁP TINH BÀN NHÀ Ở LÊN MẶT BẰNG THỰC TẾ (SVG HOẶC ẢNH TẢI LÊN) */}
          <section
            className="pt-floor-card"
            aria-label="Áp Tinh Bàn Huyền Không lên mặt bằng nhà ở"
          >
            <header className="pt-floor-card__head">
              <div>
                <span className="pt-floor-card__eyebrow">
                  Thực địa Trạch Bàn • Tọa {previewResolved.sitting?.name} Hướng{" "}
                  {previewResolved.facing?.name}
                </span>
                <h3 className="pt-floor-card__title">
                  Áp Lưới Cửu Cung Lên Mặt Bằng Kiến Trúc
                </h3>
              </div>
              <span className="pt-pill pt-pill--accent">Nam trên • Bắc dưới</span>
            </header>

            <div className="pt-floor-stage">
              <div className="pt-floor-stage__controls">
                <FloorplanControls
                  floorplan={fp}
                  overlayOpacity={overlayOpacity}
                  onChangeOverlayOpacity={setOverlayOpacity}
                />

                <div className="pt-floor-legend" aria-label="Chú giải ký hiệu lưới Cửu Cung">
                  <div className="pt-floor-legend__codes">
                    <span className="pt-floor-legend__chip">
                      <strong>S</strong> Sơn tinh (Nhân đinh)
                    </span>
                    <span className="pt-floor-legend__chip">
                      <strong>H</strong> Hướng tinh (Tài lộc)
                    </span>
                    <span className="pt-floor-legend__chip">
                      <strong>V</strong> Vận tinh (V{chart.period})
                    </span>
                  </div>
                  <div className="pt-floor-legend__tones">
                    <span className="pt-floor-legend__tone pt-floor-legend__tone--good">
                      <i aria-hidden="true" />
                      <span>Cát tinh (9, 1, 8, 6, 4)</span>
                    </span>
                    <span className="pt-floor-legend__tone pt-floor-legend__tone--bad">
                      <i aria-hidden="true" />
                      <span>Hung tinh cần tĩnh (5, 2, 3, 7)</span>
                    </span>
                  </div>
                </div>

                {focusedFloorCell ? (
                  <article
                    className={[
                      "pt-floor-focus",
                      focusedFloorCell.tone === "good"
                        ? "is-good"
                        : focusedFloorCell.tone === "danger"
                          ? "is-danger"
                          : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-live="polite"
                    aria-label="Luận giải cung đang chọn trên mặt bằng"
                  >
                    <div className="pt-floor-focus__head">
                      <div>
                        <span className="pt-floor-focus__eyebrow">
                          Cung đang chọn trên mặt bằng
                        </span>
                        <h4 className="pt-floor-focus__title">
                          {focusedFloorCell.palace?.name} • {focusedFloorCell.palace?.trigram} (
                          {focusedFloorCell.luoshu})
                        </h4>
                      </div>
                      <div className="pt-floor-focus__badges">
                        {focusedFloorCell.isFacingPalace ? (
                          <span className="pt-pill pt-pill--accent">Cung Hướng</span>
                        ) : focusedFloorCell.isSittingPalace ? (
                          <span className="pt-pill">Cung Tọa</span>
                        ) : focusedFloorCell.luoshu === 5 ? (
                          <span className="pt-pill">Trung Cung</span>
                        ) : null}
                        {focusedFloorCell.isDoubleLucky ? (
                          <span className="pt-pill pt-pill--accent">Đại Cát Kép</span>
                        ) : null}
                      </div>
                    </div>

                    <div className="pt-floor-focus__stars">
                      <span
                        className={`pt-floor-focus__stat ${starNumberToneClass(
                          focusedFloorCell.stars?.mountain
                        )}`.trim()}
                      >
                        <small>Sơn (S)</small>
                        <strong>{focusedFloorCell.stars?.mountain}</strong>
                      </span>
                      <span
                        className={`pt-floor-focus__stat ${starNumberToneClass(
                          focusedFloorCell.stars?.facing
                        )}`.trim()}
                      >
                        <small>Hướng (H)</small>
                        <strong>{focusedFloorCell.stars?.facing}</strong>
                      </span>
                      <span className="pt-floor-focus__stat">
                        <small>Vận (V)</small>
                        <strong>{focusedFloorCell.stars?.period}</strong>
                      </span>
                      <span
                        className={`pt-floor-focus__stat ${starNumberToneClass(
                          focusedFloorCell.stars?.annual
                        )}`.trim()}
                      >
                        <small>LN {chart.annualYear}</small>
                        <strong>{focusedFloorCell.stars?.annual}</strong>
                      </span>
                    </div>

                    <div className="pt-floor-focus__body">
                      <strong className="pt-floor-focus__combo">
                        {focusedFloorCell.mfCombo?.title ||
                          `Sơn ${focusedFloorCell.stars?.mountain} • Hướng ${focusedFloorCell.stars?.facing}`}
                      </strong>
                      {focusedFloorCell.mfCombo?.summary ? (
                        <p className="pt-floor-focus__summary">
                          {focusedFloorCell.mfCombo.summary}
                        </p>
                      ) : null}
                      {focusedFloorCell.mfCombo?.advice ? (
                        <p className="pt-floor-focus__advice">
                          <strong>Ứng dụng:</strong> {focusedFloorCell.mfCombo.advice}
                        </p>
                      ) : null}
                    </div>

                    <div className="pt-floor-focus__foot">
                      <span className="pt-floor-focus__rooms">
                        {focusedFloorCell.palace?.rooms || "Khu vực thực địa trên mặt bằng"}
                      </span>
                      <button
                        type="button"
                        className="pt-btn pt-btn--ghost pt-btn--sm"
                        onClick={() => onSelectCell?.(focusedFloorCell)}
                      >
                        <span>Luận giải đầy đủ</span>
                        <span className="pt-sym pt-sym--arrow-right" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ) : null}
              </div>

              <div className="pt-floor-stage__preview">
                <div className="pt-floor-viewport">
                  <FloorplanCanvas
                    floorplan={fp}
                    bgClassName="pt-floor-bg"
                    imgClassName="pt-floor-img"
                    alt="Mặt bằng nhà ở áp Tinh bàn Huyền Không Phi Tinh"
                  />

                  <div
                    className="pt-floor-grid"
                    style={{ opacity: overlayOpacity / 100 }}
                  >
                    {(chart.cells || []).map((cell) => {
                      const isSelected = focusedFloorCell?.luoshu === cell.luoshu;
                      const fcellCls = [
                        "pt-fcell",
                        cell.luoshu === 5 ? "is-center" : "",
                        cell.tone === "good"
                          ? "is-good"
                          : cell.tone === "danger"
                            ? "is-danger"
                            : "",
                        cell.isDoubleLucky ? "is-double-lucky" : "",
                        isSelected ? "is-selected" : "",
                      ]
                        .filter(Boolean)
                        .join(" ");

                      return (
                        <button
                          key={`fp-${cell.luoshu}`}
                          type="button"
                          className={fcellCls}
                          aria-pressed={isSelected}
                          onClick={() => setFocusedFloorLuoshu(cell.luoshu)}
                          onDoubleClick={() => onSelectCell?.(cell)}
                        >
                          <span className="pt-fcell__pill">
                            <span className="pt-fcell__dir">
                              {cell.palace?.name}
                              {cell.isFacingPalace
                                ? " • Hướng"
                                : cell.isSittingPalace
                                  ? " • Tọa"
                                  : ""}
                            </span>
                            <strong className="pt-fcell__stars">
                              S{cell.stars?.mountain} • H{cell.stars?.facing}
                            </strong>
                            <span className="pt-fcell__meta">
                              V{cell.stars?.period} • Năm {cell.stars?.annual}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <p className="pt-floor-caption">
                  Đặt tâm nhà trùng Trung Cung 5, xoay mặt bằng để hướng Nam ở cạnh trên, hướng
                  Bắc ở cạnh dưới rồi bấm chọn bất kỳ ô nào trong 9 cung để xem luận giải tức thì ở
                  cột trái.
                </p>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}

export default PhiTinhHousePanel;
