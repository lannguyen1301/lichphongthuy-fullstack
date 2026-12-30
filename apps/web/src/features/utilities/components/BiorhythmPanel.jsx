"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth.jsx";
import { getTooltipEdgeClass, pad } from "../utils/utilCore.js";
import {
  BIO_CYCLES,
  BIO_MAX_OFFSET,
  BIO_MIN_OFFSET,
  BIO_SPAN,
  computeBiorhythmChartModel,
  parseProfileBirthDate,
} from "../utils/exploreUtils.js";
import BentoDatePickerGroup from "./BentoDatePickerGroup.jsx";

function BioEmblemIcon({ cycleKey }) {
  if (cycleKey === "emo") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 20.5s-6.8-4.4-9-8.7C1.4 8.4 3.6 4.8 7.1 4.8c2 0 3.7 1.1 4.9 2.6 1.2-1.5 2.9-2.6 4.9-2.6 3.5 0 5.7 3.6 4.1 7-2.2 4.3-9 8.7-9 8.7z" />
      </svg>
    );
  }
  if (cycleKey === "intel") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 18h6M10 21h4M12 2a7 7 0 0 0-4 12.7V16a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-1.3A7 7 0 0 0 12 2z" />
      </svg>
    );
  }
  if (cycleKey === "intuit") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
        <circle cx="12" cy="12" r="2.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
    </svg>
  );
}

function BioLiquidCapsule({ cycleKey, accent, pct, dateLabel }) {
  const fillPct = Math.max(14, Math.min(88, Math.round(((pct + 100) / 200) * 74 + 14)));
  const phaseShort =
    Math.abs(pct) <= 12 ? "Ngày Giao Điểm" : pct > 0 ? "Pha Dương" : "Pha Âm";
  const pctStr = pct > 0 ? `+${pct}%` : `${pct}%`;

  return (
    <div
      className="util-bio-capsule"
      style={{ "--bio-color": accent, "--bio-fill": `${fillPct}%` }}
    >
      <div className="util-bio-liquid" aria-hidden="true">
        <div className="util-bio-liquid__layer util-bio-liquid__layer--back">
          <svg className="util-bio-liquid__wave" viewBox="0 0 240 24" preserveAspectRatio="none">
            <path d="M0 12 Q30 0 60 12 T120 12 T180 12 T240 12 L240 24 L0 24 Z" />
          </svg>
          <div className="util-bio-liquid__body" />
        </div>
        <div className="util-bio-liquid__layer util-bio-liquid__layer--front">
          <svg className="util-bio-liquid__wave" viewBox="0 0 240 24" preserveAspectRatio="none">
            <path d="M0 12 Q30 2 60 12 T120 12 T180 12 T240 12 L240 24 L0 24 Z" />
          </svg>
          <div className="util-bio-liquid__body" />
        </div>
      </div>

      <div className="util-bio-capsule__content">
        <div className="util-bio-emblem" aria-hidden="true">
          <BioEmblemIcon cycleKey={cycleKey} />
        </div>
        <div className="util-bio-capsule__metric">
          <strong className="util-bio-capsule__val">{pctStr}</strong>
          <span className="util-bio-capsule__phase">{phaseShort}</span>
        </div>
        <span className="util-bio-capsule__date">{dateLabel}</span>
        <div className="util-bio-ecg" aria-hidden="true">
          <svg viewBox="0 0 180 36" preserveAspectRatio="none">
            <path
              className="util-bio-ecg__track"
              d="M0 20 L38 20 L46 15 L54 20 L62 20 L67 26 L74 4 L82 32 L89 16 L95 20 L108 20 L116 14 L125 20 L180 20"
            />
            <path
              className="util-bio-ecg__pulse"
              pathLength="100"
              d="M0 20 L38 20 L46 15 L54 20 L62 20 L67 26 L74 4 L82 32 L89 16 L95 20 L108 20 L116 14 L125 20 L180 20"
            />
          </svg>
        </div>
      </div>
    </div>
  );
}

/**
 * BiorhythmPanel — Mục 9: Phân Tích Nhịp Sinh Học & Dự Báo 30 Ngày Tới (port 1:1 từ util-explore.js)
 * - 4 chu kỳ: Thể chất (23d), Tình cảm (28d), Trí tuệ (33d), Trực giác (38d).
 * - Biểu đồ SVG tương tác (click chọn ngày trên trục 0..30), thanh slider, count-up %, cảnh báo Ngày Giao Điểm.
 * - Mở BentoModal chi tiết kèm Bình sóng nước Liquid Capsule + Nhịp tim ECG & link sạch /lich-ngay/YYYY-MM-DD.
 */
export function BiorhythmPanel({ anchorParts, onOpenDetailModal }) {
  const { isAuthenticated, user } = useAuth();
  const profileBirth = useMemo(() => parseProfileBirthDate(user), [user]);

  const [birth, setBirth] = useState({ day: 13, month: 1, year: 1987 });
  const [dayOffset, setDayOffset] = useState(0);

  const model = useMemo(
    () => computeBiorhythmChartModel({ birth, anchorParts, dayOffset }),
    [birth, anchorParts, dayOffset]
  );

  // Count-up mượt trên client (tôn trọng prefers-reduced-motion, giữ nguyên giá trị SSR ban đầu)
  const [displayPctMap, setDisplayPctMap] = useState(() => {
    const initial = {};
    model.activeSnap.items.forEach((item) => {
      initial[item.key] = item.pct;
    });
    return initial;
  });
  const prevPctRef = useRef(displayPctMap);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const targetMap = {};
    model.activeSnap.items.forEach((item) => {
      targetMap[item.key] = item.pct;
    });

    if (reduceMotion) {
      prevPctRef.current = targetMap;
      setDisplayPctMap(targetMap);
      return undefined;
    }

    const fromMap = { ...prevPctRef.current };
    const start = window.performance.now();
    const duration = 280;
    let rafId = 0;

    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const next = {};
      for (const item of model.activeSnap.items) {
        const fromVal = Number.isFinite(fromMap[item.key]) ? fromMap[item.key] : item.pct;
        next[item.key] = Math.round(fromVal + (item.pct - fromVal) * eased);
      }
      setDisplayPctMap(next);
      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevPctRef.current = targetMap;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [model.activeSnap]);

  const setSafeOffset = (nextOffset) => {
    const clamped = Math.max(BIO_MIN_OFFSET, Math.min(BIO_MAX_OFFSET, Number(nextOffset) || 0));
    setDayOffset(clamped);
  };

  const handleSvgClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const { svgW, leftPad, plotW } = model.svg;
    const svgX = ((e.clientX - rect.left) / rect.width) * svgW;
    const ratio = Math.max(0, Math.min(1, (svgX - leftPad) / plotW));
    setSafeOffset(Math.round(BIO_MIN_OFFSET + ratio * BIO_SPAN));
  };

  const openCycleModal = (cycleItem) => {
    if (!cycleItem || !onOpenDetailModal) return;
    const dateLabel = model.dayOffset === 0 ? "Hôm nay" : model.selectedLabel;
    const pctStr = cycleItem.pct > 0 ? `+${cycleItem.pct}%` : `${cycleItem.pct}%`;
    const adviceText =
      Math.abs(cycleItem.pct) <= 12
        ? "Chỉ số này đang đi qua vùng Giao Điểm (0%). Bạn nên làm việc điều độ, tránh căng thẳng và nghỉ ngơi sớm."
        : cycleItem.pct > 0
          ? cycleItem.highTip
          : cycleItem.lowTip;

    onOpenDetailModal({
      category: `Nhịp Sinh Học Biorhythm • ${dateLabel}`,
      title: `${cycleItem.name}: ${pctStr}`,
      customVisualNode: (
        <BioLiquidCapsule
          cycleKey={cycleItem.key}
          accent={cycleItem.color}
          pct={cycleItem.pct}
          dateLabel={dateLabel}
        />
      ),
      pills: [cycleItem.name, cycleItem.pct >= 0 ? "Pha Dương (Phát tiết)" : "Pha Âm (Tích lũy)"],
      box1Title: "Bản chất chu kỳ sinh học",
      desc: cycleItem.desc,
      box2Title: "Khuyến nghị tối ưu năng lượng",
      advice: adviceText,
      actionTo: `/lich-ngay/${model.selectedIsoDate}`,
      actionLabel: `Xem thêm Giờ Hoàng Đạo ngày ${model.shortSelectedLabel}`,
    });
  };

  const { activeSnap, svg } = model;
  const formatPct = (v) => (v > 0 ? `+${v}%` : `${v}%`);

  const livingLabel = activeSnap.isFutureBirth
    ? "Ngày sinh chưa tới mốc hiện tại"
    : `Tổng thời gian sống: ${activeSnap.daysAlive.toLocaleString("vi-VN")} ngày`;

  return (
    <section
      className="util-panel"
      id="panel-biorhythm"
      data-panel-cat="biorhythm"
      aria-label="Tính Nhịp Sinh Học"
    >
      <div className="util-card">
        <header className="util-card__head">
          <div>
            <h2 className="util-card__title">
              Phân Tích Nhịp Sinh Học (Biorhythm) &amp; Dự Báo 30 Ngày Tới
            </h2>
            <p className="util-card__sub">
              Kéo thanh thời gian hoặc bấm trực tiếp lên biểu đồ sóng để kiểm tra năng lượng từng
              ngày và các Ngày Giao Điểm (0%)
            </p>
          </div>

          <div className="util-inline-birth-picker">
            {isAuthenticated && profileBirth ? (
              <button
                type="button"
                className="btn util-btn util-btn--outline util-btn--sm"
                onClick={() => setBirth(profileBirth)}
                title={`Nạp nhanh ngày sinh ${pad(profileBirth.day)}/${pad(profileBirth.month)}/${profileBirth.year} từ Hồ sơ bản mệnh`}
              >
                <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                <span>Nạp từ Hồ sơ</span>
              </button>
            ) : null}

            <BentoDatePickerGroup
              idPrefix="bio-birth"
              value={birth}
              onChange={setBirth}
              calendarMode="solar"
            />
          </div>
        </header>

        {/* Thanh chọn ngày tương tác 0 -> +30 ngày */}
        <div className="util-bio-toolbar" aria-label="Chọn ngày xem chỉ số nhịp sinh học">
          <div className="util-bio-toolbar__info">
            <span className="util-bio-toolbar__label">Đang phân tích:</span>
            <strong className="util-bio-toolbar__date" id="bio-day-badge" aria-live="polite">
              {model.badgeLabel}
            </strong>
          </div>

          <div className="util-bio-toolbar__slider-wrap">
            <label htmlFor="bio-day-slider" className="util-sr-only">
              Chọn ngày trong cửa sổ 30 ngày tới
            </label>
            <input
              type="range"
              id="bio-day-slider"
              className="util-bio-slider"
              min={BIO_MIN_OFFSET}
              max={BIO_MAX_OFFSET}
              step={1}
              value={model.dayOffset}
              onChange={(e) => setSafeOffset(Number(e.target.value))}
            />
            <div className="util-bio-slider-ticks">
              <span id="bio-tick-min">{model.tickMinLabel}</span>
              <button
                type="button"
                className="util-bio-slider-ticks__today"
                id="bio-tick-today"
                onClick={() => setSafeOffset(15)}
              >
                {model.tickMidLabel}
              </button>
              <span id="bio-tick-max">{model.tickMaxLabel}</span>
            </div>
          </div>

          <div className="util-bio-toolbar__nav">
            <button
              type="button"
              className="util-bio-nav-btn"
              id="bio-prev-day"
              aria-label="Lùi 1 ngày"
              title="Lùi 1 ngày"
              disabled={model.dayOffset <= BIO_MIN_OFFSET}
              onClick={() => setSafeOffset(model.dayOffset - 1)}
            >
              <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`util-bio-nav-btn util-bio-nav-btn--today${
                model.dayOffset === 0 ? " is-active" : ""
              }`}
              id="bio-today-btn"
              onClick={() => setSafeOffset(0)}
            >
              Hôm nay
            </button>
            <button
              type="button"
              className="util-bio-nav-btn"
              id="bio-next-day"
              aria-label="Tiến 1 ngày"
              title="Tiến 1 ngày"
              disabled={model.dayOffset >= BIO_MAX_OFFSET}
              onClick={() => setSafeOffset(model.dayOffset + 1)}
            >
              <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 4 thẻ chỉ số chu kỳ */}
        <div className="util-bio-stats-grid" id="bio-stats-grid" aria-live="polite">
          {activeSnap.items.map((c, idx) => {
            const barWidth = Math.round(((c.pct + 100) / 200) * 100);
            const shownPct = Number.isFinite(displayPctMap[c.key]) ? displayPctMap[c.key] : c.pct;
            const edgeCls = getTooltipEdgeClass(idx, 4);

            return (
              <article
                key={c.key}
                className={`util-bio-stat-card has-bento-tooltip${edgeCls}${
                  c.status === "critical" ? " is-critical" : ""
                }`}
                data-bio-key={c.key}
                role="button"
                tabIndex={0}
                aria-label={`${c.name}: ${formatPct(c.pct)}, ${c.stateText}`}
                onClick={() => openCycleModal(c)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openCycleModal(c);
                  }
                }}
              >
                <div className="util-bio-stat-card__head">
                  <span>{c.name}</span>
                  <small
                    className={`util-bio-stat-card__trend util-bio-inline-label ${
                      c.isRising ? "is-up" : "is-down"
                    }`}
                  >
                    <i
                      className={`util-ico util-ico--sm util-ico--arrow-up-right${
                        c.isRising ? "" : " util-ico--trend-down"
                      }`}
                      aria-hidden="true"
                    />
                    <span>{c.isRising ? "Đang tăng" : "Đang giảm"}</span>
                  </small>
                </div>

                <strong className="util-bio-stat-card__val" style={{ color: c.color }}>
                  {formatPct(shownPct)}
                </strong>

                <div className="util-bio-meter" aria-hidden="true">
                  <span className="util-bio-meter__mid" />
                  <span
                    className="util-bio-meter__fill util-bio-meter__fill--sheen"
                    style={{ width: `${barWidth}%`, backgroundColor: c.color }}
                  />
                </div>

                <span
                  className="util-bio-stat-card__advice util-bio-inline-label"
                  style={{
                    color:
                      c.status === "critical"
                        ? "var(--status-warn-text, var(--color-warning))"
                        : "var(--text-color)",
                  }}
                >
                  <i
                    className={`util-ico util-ico--sm util-ico--${c.stateIcon}`}
                    aria-hidden="true"
                  />
                  <span>{c.stateText}</span>
                </span>

                <span className="bento-tooltip" role="tooltip">
                  <strong className="bento-tooltip__title">
                    {c.name}: {formatPct(c.pct)}
                  </strong>
                  <span className="bento-tooltip__desc">{c.desc}</span>
                  <span className="bento-tooltip__tag">Bấm để xem khuyến nghị chi tiết</span>
                </span>
              </article>
            );
          })}
        </div>

        {/* Biểu đồ SVG 30 ngày tương tác */}
        <div className="util-bio-chart-stage" id="bio-svg-container">
          <svg
            id="bio-interactive-svg"
            className="util-bio-svg"
            viewBox={`0 0 ${svg.svgW} ${svg.svgH}`}
            role="img"
            aria-label="Biểu đồ Nhịp sinh học 30 ngày tới, bấm để chọn ngày"
            onClick={handleSvgClick}
          >
            {svg.xTicks.map((tick) => (
              <g key={tick.dayIdx}>
                <line
                  x1={tick.x.toFixed(1)}
                  y1={svg.topPad}
                  x2={tick.x.toFixed(1)}
                  y2={svg.topPad + svg.plotH}
                  stroke="var(--border-color)"
                  strokeOpacity={tick.isToday ? "0.8" : "0.45"}
                />
                <text
                  x={tick.x.toFixed(1)}
                  y={svg.topPad + svg.plotH + 22}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={tick.isToday ? "800" : "700"}
                  fill={tick.isToday ? "var(--primary-color)" : "var(--text-muted)"}
                >
                  {tick.label}
                </text>
              </g>
            ))}

            <line
              x1={svg.leftPad}
              y1={svg.topPad}
              x2={svg.svgW - svg.rightPad}
              y2={svg.topPad}
              stroke="var(--border-color)"
              strokeDasharray="4 4"
            />
            <line
              x1={svg.leftPad}
              y1={svg.midY - svg.quarterH}
              x2={svg.svgW - svg.rightPad}
              y2={svg.midY - svg.quarterH}
              stroke="var(--border-color)"
              strokeDasharray="2 5"
              strokeOpacity="0.6"
            />
            <line
              x1={svg.leftPad}
              y1={svg.midY}
              x2={svg.svgW - svg.rightPad}
              y2={svg.midY}
              stroke="var(--text-muted)"
              strokeWidth="1.2"
            />
            <line
              x1={svg.leftPad}
              y1={svg.midY + svg.quarterH}
              x2={svg.svgW - svg.rightPad}
              y2={svg.midY + svg.quarterH}
              stroke="var(--border-color)"
              strokeDasharray="2 5"
              strokeOpacity="0.6"
            />
            <line
              x1={svg.leftPad}
              y1={svg.topPad + svg.plotH}
              x2={svg.svgW - svg.rightPad}
              y2={svg.topPad + svg.plotH}
              stroke="var(--border-color)"
              strokeDasharray="4 4"
            />

            <text
              x={svg.leftPad - 10}
              y={svg.topPad + 4}
              textAnchor="end"
              fontSize="11"
              fontWeight="700"
              fill="var(--text-muted)"
            >
              +100%
            </text>
            <text
              x={svg.leftPad - 10}
              y={svg.midY + 4}
              textAnchor="end"
              fontSize="11"
              fontWeight="700"
              fill="var(--text-muted)"
            >
              0%
            </text>
            <text
              x={svg.leftPad - 10}
              y={svg.topPad + svg.plotH + 4}
              textAnchor="end"
              fontSize="11"
              fontWeight="700"
              fill="var(--text-muted)"
            >
              -100%
            </text>

            {svg.wavePaths.map((wave) => (
              <path
                key={wave.key}
                className="util-bio-wave-path"
                d={wave.d}
                fill="none"
                stroke={wave.color}
                strokeWidth="2.6"
                strokeLinecap="round"
              />
            ))}

            {model.dayOffset !== 0 ? (
              <line
                x1={svg.todayX.toFixed(1)}
                y1={svg.topPad}
                x2={svg.todayX.toFixed(1)}
                y2={svg.topPad + svg.plotH}
                stroke="var(--primary-color)"
                strokeWidth="1.4"
                strokeDasharray="3 3"
                opacity="0.7"
              />
            ) : null}

            <line
              x1={svg.cursorX.toFixed(1)}
              y1={svg.topPad - 10}
              x2={svg.cursorX.toFixed(1)}
              y2={svg.topPad + svg.plotH + 6}
              stroke="#ef4444"
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />
            <text
              x={svg.cursorTextX.toFixed(1)}
              y={svg.topPad - 12}
              textAnchor={svg.cursorTextAnchor}
              fontSize="11.5"
              fontWeight="800"
              fill="#ef4444"
            >
              {model.dayOffset === 0
                ? `Hôm nay (${model.shortSelectedLabel})`
                : `Ngày ${model.shortSelectedLabel} (${model.offsetTag})`}
            </text>

            {svg.cursorDots.map((dot) => (
              <circle
                key={dot.key}
                cx={dot.cx.toFixed(1)}
                cy={dot.cy.toFixed(1)}
                r="5.2"
                fill={dot.color}
                stroke="#ffffff"
                strokeWidth="2"
              />
            ))}
          </svg>
        </div>

        {/* Chú giải 4 chu kỳ */}
        <div className="util-bio-legend">
          {BIO_CYCLES.map((c) => (
            <span key={c.key} className="util-bio-legend__item">
              <i
                className={`util-bio-legend__dot util-bio-legend__dot--${c.key}`}
                aria-hidden="true"
              />
              <strong>{c.name}:</strong> {c.legendDesc}
            </span>
          ))}
        </div>

        {/* 2 thẻ Khuyến nghị & Mốc quan trọng 30 ngày tới */}
        <div className="util-form-grid util-form-grid--2cols" id="bio-insights-grid">
          <article className="util-bento-item is-current-highlight">
            <div className="util-bento-item__top">
              <span className="util-bento-item__icon-box util-bento-item__icon-box--filtered">
                <img src="/assets/icons/sparkle.svg" alt="" aria-hidden="true" />
              </span>
              <span className="util-bento-item__badge">
                {model.dayOffset === 0
                  ? "Khuyến Nghị Hôm Nay"
                  : `Khuyến Nghị Ngày ${model.shortSelectedLabel}`}
              </span>
            </div>

            <div className="util-bento-item__body">
              <strong className="util-bento-item__title">
                Năng Lượng Trung Bình: {formatPct(activeSnap.avgPct)}
              </strong>
              <span className="util-bento-item__sub">{livingLabel}</span>
            </div>

            <div className="util-bio-advice-list">
              <p className="util-bento-item__desc">
                <span className="util-bio-inline-label util-bio-inline-label--good">
                  <i className="util-ico util-ico--sm util-ico--check-circle" aria-hidden="true" />
                  <strong>Nên ưu tiên:</strong>
                </span>
                {activeSnap.isFutureBirth ? (
                  "Ngày sinh bạn đang chọn nằm sau ngày phân tích. Vui lòng chọn ngày sinh trước hoặc bằng hôm nay."
                ) : model.highItems.length > 0 ? (
                  model.highItems.slice(0, 2).map((item, idx) => (
                    <span key={item.key}>
                      {idx > 0 ? " " : ""}
                      <strong>
                        {item.shortName} (+{item.pct}%):
                      </strong>{" "}
                      {item.highTip}
                    </span>
                  ))
                ) : (
                  "Năng lượng các chu kỳ đang ở mức cân bằng nhẹ. Thích hợp duy trì tiến độ công việc đều đặn và củng cố kế hoạch hiện có."
                )}
              </p>

              <p className="util-bento-item__desc">
                <span className="util-bio-inline-label util-bio-inline-label--warn">
                  <i
                    className="util-ico util-ico--sm util-ico--alert-triangle"
                    aria-hidden="true"
                  />
                  <strong>Cần lưu ý:</strong>
                </span>
                {activeSnap.isFutureBirth ? (
                  "Chưa thể tính chu kỳ sinh học trước thời điểm ra đời."
                ) : model.cautionItems.length > 0 ? (
                  model.cautionItems.slice(0, 2).map((item, idx) => (
                    <span key={item.key}>
                      {idx > 0 ? " " : ""}
                      <strong>
                        {item.shortName} ({formatPct(item.pct)}):
                      </strong>{" "}
                      {item.lowTip}
                    </span>
                  ))
                ) : (
                  "Không có chu kỳ nào chạm vùng cảnh báo sâu. Giữ nhịp sinh hoạt điều độ để bảo toàn phong độ."
                )}
              </p>
            </div>
          </article>

          <article className="util-bento-item">
            <div className="util-bento-item__top">
              <span className="util-bento-item__icon-box util-bento-item__icon-box--filtered">
                <img src="/assets/icons/calendarCheck.svg" alt="" aria-hidden="true" />
              </span>
              <span className="util-bento-item__badge">Mốc Quan Trọng 30 Ngày Tới</span>
            </div>

            <div className="util-bento-item__body">
              <strong className="util-bento-item__title">
                Bấm vào mốc ngày để soi trực tiếp trên biểu đồ
              </strong>
              <span className="util-bento-item__sub">
                Lọc nhanh ngày chạm Đỉnh Cao (+95% trở lên) và Ngày Giao Điểm (0%) cả 4 chu kỳ
              </span>
            </div>

            <div className="util-bio-jumps">
              <div className="util-bio-jumps__group">
                <span className="util-bio-jumps__label util-bio-inline-label util-bio-inline-label--good">
                  <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                  <span>Ngày Đỉnh Cao (+95% trở lên):</span>
                </span>
                <div className="util-bio-jumps__chips">
                  {model.peakDaysList.length === 0 ? (
                    <span className="util-bio-jump-empty">Không có trong 30 ngày tới</span>
                  ) : (
                    model.peakDaysList.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={`util-bio-jump-chip util-bio-jump-chip--peak${
                          item.offset === model.dayOffset ? " is-active" : ""
                        }`}
                        title={`Bấm để xem chi tiết ngày ${item.label}`}
                        onClick={() => setSafeOffset(item.offset)}
                      >
                        <strong>{item.label}</strong>
                        <span>{item.cycle}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div className="util-bio-jumps__group">
                <span className="util-bio-jumps__label util-bio-inline-label util-bio-inline-label--warn">
                  <i
                    className="util-ico util-ico--sm util-ico--alert-triangle"
                    aria-hidden="true"
                  />
                  <span>Ngày Giao Điểm (Cắt trục 0%):</span>
                </span>
                <div className="util-bio-jumps__chips">
                  {model.criticalDaysList.length === 0 ? (
                    <span className="util-bio-jump-empty">Không có trong 30 ngày tới</span>
                  ) : (
                    model.criticalDaysList.map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        className={`util-bio-jump-chip util-bio-jump-chip--critical${
                          item.offset === model.dayOffset ? " is-active" : ""
                        }`}
                        title={`Bấm để xem chi tiết ngày ${item.label}`}
                        onClick={() => setSafeOffset(item.offset)}
                      >
                        <strong>{item.label}</strong>
                        <span>{item.cycle}</span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}

export default BiorhythmPanel;
