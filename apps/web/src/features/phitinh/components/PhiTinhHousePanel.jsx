import { useMemo, useState } from "react";
import { BentoPicker, SlidingPills } from "@/components/bento/index.js";
import {
  FloorplanCanvas,
  FloorplanControls,
  useFloorplanManager,
} from "@/features/floorplan/index.js";
import { starNumberToneClass } from "@/features/phitinh/components/PhiTinhTimePanel.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { PhiTinhEngine } from "@/services/enginesClient.js";

const PERIOD_MODE_PILLS = [
  { value: "period", label: "Chọn theo Vận (1–9)" },
  { value: "buildYear", label: "Nhập Năm xây / nhập trạch" },
];

const PERIOD_OPTIONS = Array.from({ length: 9 }, (_, idx) => {
  const p = idx + 1;
  return {
    value: p,
    label: PhiTinhEngine.getPeriodRangeLabel(p),
    subLabel: p === 9 ? "Hạ Nguyên hiện tại" : undefined,
  };
});

const ANNUAL_YEAR_OPTIONS = Array.from({ length: 2100 - 1900 + 1 }, (_, idx) => {
  const y = 2100 - idx;
  return { value: y, label: `Lưu niên ${y}` };
});

const MOUNTAIN_PRESET_OPTIONS = [
  { value: 0, label: "0° — Hướng Tý (Chính Bắc)" },
  { value: 15, label: "15° — Hướng Quý (Bắc)" },
  { value: 30, label: "30° — Hướng Sửu (Đông Bắc)" },
  { value: 45, label: "45° — Hướng Cấn (Đông Bắc)" },
  { value: 60, label: "60° — Hướng Dần (Đông Bắc)" },
  { value: 75, label: "75° — Hướng Giáp (Chính Đông)" },
  { value: 90, label: "90° — Hướng Mão (Chính Đông)" },
  { value: 105, label: "105° — Hướng Ất (Đông)" },
  { value: 120, label: "120° — Hướng Thìn (Đông Nam)" },
  { value: 135, label: "135° — Hướng Tốn (Đông Nam)" },
  { value: 150, label: "150° — Hướng Tỵ (Đông Nam)" },
  { value: 165, label: "165° — Hướng Bính (Chính Nam)" },
  { value: 180, label: "180° — Hướng Ngọ (Chính Nam)" },
  { value: 195, label: "195° — Hướng Đinh (Nam)" },
  { value: 210, label: "210° — Hướng Mùi (Tây Nam)" },
  { value: 225, label: "225° — Hướng Khôn (Tây Nam)" },
  { value: 240, label: "240° — Hướng Thân (Tây Nam)" },
  { value: 255, label: "255° — Hướng Canh (Chính Tây)" },
  { value: 270, label: "270° — Hướng Dậu (Chính Tây)" },
  { value: 285, label: "285° — Hướng Tân (Tây)" },
  { value: 300, label: "300° — Hướng Tuất (Tây Bắc)" },
  { value: 315, label: "315° — Hướng Càn (Tây Bắc)" },
  { value: 330, label: "330° — Hướng Hợi (Tây Bắc)" },
  { value: 345, label: "345° — Hướng Nhâm (Bắc)" },
];

const SUBSTITUTE_OPTIONS = [
  { key: "auto", label: "Tự động (>3°)" },
  { key: "false", label: "Hạ Quái" },
  { key: "true", label: "Thế Quái" },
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

  const clampDeg = (raw) => {
    const n = Number(raw);
    if (!Number.isFinite(n)) return 0;
    return Math.min(360, Math.max(0, Math.round(n * 10) / 10));
  };

  const activeSubKey =
    useSubstitute === true ? "true" : useSubstitute === false ? "false" : "auto";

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
              style={{ transform: `rotate(${-degree}deg)` }}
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
            <span className="pt-luopan-card__eyebrow">Trạch Bàn Thẩm Thị Huyền Không</span>
            <h2 className="pt-luopan-card__title">
              Tọa {previewResolved.sitting?.name} Hướng {previewResolved.facing?.name}
            </h2>

            <div className="pt-luopan-card__badges">
              {chart ? (
                <>
                  <span className="pt-pill pt-pill--accent">{chart.periodLabel}</span>
                  <span className="pt-pill">{chart.chartTypeLabel}</span>
                </>
              ) : null}

              {previewResolved.isEmptyLine ? (
                <span className="pt-pill pt-pill--warn">
                  Sát tuyến Không Vong (lệch {previewResolved.offsetDeg}°)
                </span>
              ) : previewResolved.isKiem ? (
                <span className="pt-pill pt-pill--warn">
                  Kiêm hướng (lệch {previewResolved.offsetDeg}° khỏi tâm sơn)
                </span>
              ) : (
                <span className="pt-pill">Chính sơn (lệch {previewResolved.offsetDeg}°)</span>
              )}
            </div>
          </div>
        </article>

        <section className="pt-house-form" aria-label="Thông số lập Tinh Bàn Nhà Ở">
          <div className="pt-field">
            <div className="pt-field__head">
              <label htmlFor="pt-house-deg" className="pt-field__label">
                Độ hướng mặt tiền / cửa nạp khí (0° – 360°)
              </label>
              <input
                id="pt-house-deg"
                type="number"
                min="0"
                max="360"
                step="0.5"
                value={degree}
                onChange={(e) => onChangeHouseState?.({ degree: clampDeg(e.target.value) })}
                className="pt-input pt-input--deg"
              />
            </div>

            <input
              type="range"
              min="0"
              max="360"
              step="0.5"
              value={degree}
              aria-label="Thanh trượt chọn độ hướng nhà"
              onChange={(e) => onChangeHouseState?.({ degree: clampDeg(e.target.value) })}
              className="pt-range"
            />
          </div>

          <div className="pt-house-form__row">
            <div className="pt-field">
              <span className="pt-field__label">Chọn nhanh tâm 24 Sơn</span>
              <BentoPicker
                value={previewResolved.facing?.centerDeg ?? 180}
                options={MOUNTAIN_PRESET_OPTIONS}
                headerTitle="Chọn Tâm 24 Sơn Hướng"
                ariaLabel="Chọn nhanh tâm 24 Sơn hướng nhà"
                onChange={(degVal) => onChangeHouseState?.({ degree: Number(degVal) })}
              />
            </div>

            <div className="pt-field">
              <span className="pt-field__label">Năm Lưu Niên chồng sao</span>
              <BentoPicker
                value={Number(annualYear)}
                options={ANNUAL_YEAR_OPTIONS}
                variant="years"
                align="right"
                headerTitle="Chọn Năm Lưu Niên"
                ariaLabel="Chọn năm Lưu Niên chồng lên tinh bàn nhà"
                onChange={(y) => onChangeHouseState?.({ annualYear: Number(y) })}
              />
            </div>
          </div>

          <div className="pt-house-form__row">
            <div className="pt-field">
              <div className="pt-field__head">
                <span className="pt-field__label">Nguyên Vận công trình</span>
              </div>
              <SlidingPills
                size="sm"
                options={PERIOD_MODE_PILLS}
                value={periodMode}
                onChange={(m) => onChangeHouseState?.({ periodMode: m })}
                ariaLabel="Chọn cách xác định Vận nhà"
              />

              <div style={{ marginTop: "0.7rem" }}>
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
            </div>

            <div className="pt-field">
              <span className="pt-field__label">Phép lập Hạ Quái / Thế Quái</span>
              <div className="pt-seg" role="radiogroup" aria-label="Chọn phép Hạ Quái hoặc Thế Quái">
                {SUBSTITUTE_OPTIONS.map((opt) => {
                  const isActive = activeSubKey === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      className={`pt-seg__btn${isActive ? " is-active" : ""}`}
                      onClick={() => {
                        const parsed =
                          opt.key === "true" ? true : opt.key === "false" ? false : "auto";
                        onChangeHouseState?.({ useSubstitute: parsed });
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      {chart ? (
        <>
          {/* NHẬN DIỆN ĐẠI CÁCH CỤC */}
          {chart.formations?.length > 0 ? (
            <div className="pt-formations" aria-label="Các cách cục Huyền Không của ngôi nhà">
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
                Góc trái: <b>Sơn tinh</b> (Nhân đinh) • Góc phải: <b>Hướng tinh</b> (Tài lộc) •
                Giữa: <b>Vận {chart.period}</b> &amp; <b>Lưu niên {chart.annualYear}</b>
              </span>
            </div>
            <span className="pt-legend-bar__compass">Nam trên • Bắc dưới</span>
          </div>

          {/* TINH BÀN NHÀ Ở 3x3 */}
          <div className="pt-board-shell">
            <div className="pt-board-axis">
              <span>▲ PHƯƠNG NAM (LY 9)</span>
            </div>

            <div className="pt-board" role="grid" aria-label="Tinh bàn Nhà ở Huyền Không 3x3">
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
                    <div className="pt-cell__head">
                      <div className="pt-cell__palace">
                        <span className="pt-cell__dir">{cell.palace?.name}</span>
                        <span className="pt-cell__trigram">
                          {cell.palace?.trigram} • Cung {cell.luoshu}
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
                          Năm <strong className="is-annual">{cell.stars?.annual}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="pt-cell__foot">
                      <span className="pt-cell__combo-name">
                        {cell.mfCombo?.title || `Sơn ${cell.stars?.mountain} – Hướng ${cell.stars?.facing}`}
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
                      const fcellCls = [
                        "pt-fcell",
                        cell.luoshu === 5 ? "is-center" : "",
                        cell.tone === "good"
                          ? "is-good"
                          : cell.tone === "danger"
                            ? "is-danger"
                            : "",
                        cell.isDoubleLucky ? "is-double-lucky" : "",
                      ]
                        .filter(Boolean)
                        .join(" ");

                      return (
                        <button
                          key={`fp-${cell.luoshu}`}
                          type="button"
                          className={fcellCls}
                          onClick={() => onSelectCell?.(cell)}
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
                  Đặt tâm nhà trùng Trung Cung 5, xoay ảnh mặt bằng để hướng Nam ở cạnh trên, hướng
                  Bắc ở cạnh dưới rồi chạm vào từng khu vực để xem luận giải Sơn – Hướng tinh.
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
