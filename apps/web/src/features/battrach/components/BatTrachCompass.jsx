"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BentoPicker } from "@/components/bento/index.js";
import { DIRECTIONS, normalizeDeg } from "../utils/battrach-engine.js";

const CX = 220;
const CY = 220;
const R_HUB = 80;
const R_TRIGRAM_OUT = 114;
const R_STAR_OUT = 164;
const R_DIR_OUT = 190;
const R_TICK_IN = 192;
const R_TICK_OUT = 198;
const R_DEG_LABEL = 209;

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeSectorPath(cx, cy, rInner, rOuter, startDeg, endDeg) {
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, endDeg);
  const p3 = polarToCartesian(cx, cy, rInner, endDeg);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  return [
    `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`,
    `A ${rOuter} ${rOuter} 0 0 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    `L ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`,
    `A ${rInner} ${rInner} 0 0 0 ${p4.x.toFixed(1)} ${p4.y.toFixed(1)}`,
    "Z",
  ].join(" ");
}

const TICKS_DATA = Array.from({ length: 72 }, (_, idx) => {
  const deg = idx * 5;
  const isMajor45 = deg % 45 === 0;
  const isMountain15 = deg % 15 === 0;
  const innerR = isMajor45 ? R_TICK_IN - 2 : isMountain15 ? R_TICK_IN : R_TICK_IN + 2;
  const p1 = polarToCartesian(CX, CY, innerR, deg);
  const p2 = polarToCartesian(CX, CY, R_TICK_OUT, deg);
  const cls = isMajor45
    ? "bt-tick bt-tick--major"
    : isMountain15
      ? "bt-tick bt-tick--mid"
      : "bt-tick";
  return { deg, x1: p1.x.toFixed(1), y1: p1.y.toFixed(1), x2: p2.x.toFixed(1), y2: p2.y.toFixed(1), cls };
});

const DEG_LABELS_DATA = [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
  const pos = polarToCartesian(CX, CY, R_DEG_LABEL, deg);
  return {
    deg,
    x: pos.x.toFixed(1),
    y: pos.y.toFixed(1),
    isCard: deg % 90 === 0,
  };
});

function TrigramBars({ angleDeg, lines, color }) {
  const safeLines = Array.isArray(lines) && lines.length === 3 ? lines : [1, 1, 1];
  const radii = [90, 97.5, 105];
  const halfW = 12;
  const gapHalf = 2.6;

  return (
    <g transform={`rotate(${angleDeg} ${CX} ${CY})`} className="bt-trigram-bars" aria-hidden="true">
      {safeLines.map((isYang, idx) => {
        const y = CY - radii[idx];
        if (isYang) {
          return (
            <line
              key={idx}
              x1={CX - halfW}
              y1={y}
              x2={CX + halfW}
              y2={y}
              stroke={color}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          );
        }
        return (
          <g key={idx}>
            <line
              x1={CX - halfW}
              y1={y}
              x2={CX - gapHalf}
              y2={y}
              stroke={color}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
            <line
              x1={CX + gapHalf}
              y1={y}
              x2={CX + halfW}
              y2={y}
              stroke={color}
              strokeWidth="2.6"
              strokeLinecap="round"
            />
          </g>
        );
      })}
    </g>
  );
}

export function BatTrachCompass({ analysis, facingDeg, onChangeDeg }) {
  const [liveCompassOn, setLiveCompassOn] = useState(false);
  const [compassStatus, setCompassStatus] = useState(
    "Mẹo: Đứng trong nhà nhìn thẳng ra ngoài cửa chính để lấy đúng độ số Hướng nhà."
  );
  const [degInputDraft, setDegInputDraft] = useState(String(facingDeg));
  const [isInputFocused, setIsInputFocused] = useState(false);

  const compassHandlerRef = useRef(null);
  const liveCompassRef = useRef(false);
  const facingDegRef = useRef(facingDeg);
  const fallbackTimerRef = useRef(null);

  useEffect(() => {
    facingDegRef.current = facingDeg;
    if (!isInputFocused) {
      setDegInputDraft(String(facingDeg));
    }
  }, [facingDeg, isInputFocused]);

  const stopLiveCompass = useCallback(() => {
    if (typeof window !== "undefined" && compassHandlerRef.current) {
      window.removeEventListener("deviceorientationabsolute", compassHandlerRef.current, true);
      window.removeEventListener("deviceorientation", compassHandlerRef.current, true);
      compassHandlerRef.current = null;
    }
    if (fallbackTimerRef.current) {
      clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    liveCompassRef.current = false;
    setLiveCompassOn(false);
  }, []);

  useEffect(() => {
    return () => {
      stopLiveCompass();
    };
  }, [stopLiveCompass]);

  const handleManualDegChange = useCallback(
    (nextDeg) => {
      if (liveCompassRef.current) {
        stopLiveCompass();
      }
      onChangeDeg(normalizeDeg(nextDeg));
    },
    [onChangeDeg, stopLiveCompass]
  );

  const toggleLiveCompass = useCallback(async () => {
    if (liveCompassRef.current) {
      stopLiveCompass();
      setCompassStatus("Đã dừng cảm biến — bạn có thể chốt độ số hoặc chỉnh tay.");
      return;
    }

    if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) {
      setCompassStatus(
        "Thiết bị này không có cảm biến la bàn — hãy dùng thanh kéo hoặc nhập độ số."
      );
      return;
    }

    try {
      if (typeof window.DeviceOrientationEvent.requestPermission === "function") {
        const perm = await window.DeviceOrientationEvent.requestPermission();
        if (perm !== "granted") {
          setCompassStatus("Bạn chưa cấp quyền cảm biến chuyển động/la bàn trên iOS.");
          return;
        }
      }
    } catch (_err) {
      setCompassStatus(
        "Không thể xin quyền la bàn (cần truy cập qua HTTPS trên điện thoại)."
      );
      return;
    }

    let gotReading = false;
    let hasAbsoluteReading = false;

    const handler = (e) => {
      if (e.type === "deviceorientationabsolute" || e.absolute === true) {
        hasAbsoluteReading = true;
      } else if (hasAbsoluteReading && typeof e.webkitCompassHeading !== "number") {
        return;
      }
      let heading = null;
      if (typeof e.webkitCompassHeading === "number") {
        heading = e.webkitCompassHeading;
      } else if (typeof e.alpha === "number") {
        heading = (360 - e.alpha) % 360;
      }
      if (heading === null || Number.isNaN(heading)) return;
      gotReading = true;
      const rounded = ((Math.round(heading) % 360) + 360) % 360;
      const rawDiff = Math.abs(rounded - facingDegRef.current);
      const angularDiff = Math.min(rawDiff, 360 - rawDiff);
      if (angularDiff >= 2) {
        facingDegRef.current = rounded;
        onChangeDeg(rounded);
      }
    };

    compassHandlerRef.current = handler;
    window.addEventListener("deviceorientationabsolute", handler, true);
    window.addEventListener("deviceorientation", handler, true);
    liveCompassRef.current = true;
    setLiveCompassOn(true);
    setCompassStatus(
      "Đang đo la bàn... Cầm ngang điện thoại hướng mặt ra cửa chính rồi bấm Khóa hướng."
    );

    fallbackTimerRef.current = setTimeout(() => {
      if (liveCompassRef.current && !gotReading) {
        setCompassStatus(
          "Máy tính bàn / thiết bị này không trả tín hiệu từ trường — hãy kéo thanh độ số bên trên."
        );
      }
    }, 1800);
  }, [onChangeDeg, stopLiveCompass]);

  const directionPickerOptions = useMemo(
    () =>
      DIRECTIONS.map((dir) => ({
        value: dir.code,
        label: dir.name,
        subLabel: `${dir.centerDeg}° • Quẻ ${dir.trigram}`,
      })),
    []
  );

  const deg = analysis.compass.deg;
  const sightStart = polarToCartesian(CX, CY, 52, deg);
  const sightEnd = polarToCartesian(CX, CY, R_DIR_OUT, deg);
  const rimArrowTip = polarToCartesian(CX, CY, R_DIR_OUT - 3, deg);
  const rimArrowL = polarToCartesian(CX, CY, R_DIR_OUT + 9, deg - 2.6);
  const rimArrowR = polarToCartesian(CX, CY, R_DIR_OUT + 9, deg + 2.6);

  const hubTip = polarToCartesian(CX, CY, R_HUB - 4, deg);
  const hubL = polarToCartesian(CX, CY, 51, deg - 9);
  const hubR = polarToCartesian(CX, CY, 51, deg + 9);

  const tailTip = polarToCartesian(CX, CY, R_HUB - 10, (deg + 180) % 360);
  const tailL = polarToCartesian(CX, CY, 51, (deg + 180 - 7) % 360);
  const tailR = polarToCartesian(CX, CY, 51, (deg + 180 + 7) % 360);

  const centerBadgeColor = analysis.facingResult.isGood
    ? "var(--color-success)"
    : "var(--color-danger)";

  return (
    <article className="bt-card bt-compass-card">
      <header className="bt-card__head">
        <div>
          <h2 className="bt-card__title">Đồ Hình La Bàn Bát Quái</h2>
          <p className="bt-card__sub">
            Bấm trực tiếp vào từng cung phương vị hoặc kéo thanh độ số để kiểm tra hướng nhà.
          </p>
        </div>

        <button
          type="button"
          className={`bt-btn bt-btn--ghost bt-btn--sm${liveCompassOn ? " is-active" : ""}`}
          id="bt-compass-btn"
          aria-pressed={liveCompassOn}
          onClick={toggleLiveCompass}
        >
          <i className="bt-sym bt-sym--compass" aria-hidden="true" />
          <span>{liveCompassOn ? "Khóa hướng" : "Đo bằng điện thoại"}</span>
        </button>
      </header>

      <div className="bt-wheel-wrap">
        <svg
          id="bt-wheel-svg"
          className="bt-wheel-svg"
          viewBox="0 0 440 440"
          role="img"
          aria-label={`La bàn Bát Trạch 8 hướng — Hiện tại ${deg}° ${analysis.compass.facingDir.name} (${analysis.facingResult.starName})`}
        >
          <circle
            cx={CX}
            cy={CY}
            r={R_TICK_OUT}
            fill="var(--bg-surface)"
            stroke="var(--border-color)"
            strokeWidth="1.2"
          />

          <g className="bt-ticks" aria-hidden="true">
            {TICKS_DATA.map((t) => (
              <line
                key={t.deg}
                x1={t.x1}
                y1={t.y1}
                x2={t.x2}
                y2={t.y2}
                className={t.cls}
              />
            ))}
          </g>

          <g className="bt-deg-marks" aria-hidden="true">
            {DEG_LABELS_DATA.map((m) => (
              <text
                key={m.deg}
                x={m.x}
                y={m.y}
                textAnchor="middle"
                dominantBaseline="central"
                className={`bt-deg-mark${m.isCard ? " bt-deg-mark--card" : ""}`}
              >
                {m.deg}°
              </text>
            ))}
          </g>

          {analysis.sectors.map((s) => {
            const startDeg = s.centerDeg - 22.5;
            const endDeg = s.centerDeg + 22.5;

            const dirArcD = describeSectorPath(CX, CY, R_STAR_OUT, R_DIR_OUT, startDeg, endDeg);
            const starArcD = describeSectorPath(CX, CY, R_TRIGRAM_OUT, R_STAR_OUT, startDeg, endDeg);
            const trigramArcD = describeSectorPath(CX, CY, R_HUB, R_TRIGRAM_OUT, startDeg, endDeg);

            const dirFill = s.isCurrentFacing
              ? s.isGood
                ? "var(--color-success)"
                : "var(--color-danger)"
              : s.isGood
                ? "color-mix(in srgb, var(--color-success) 16%, var(--bg-surface))"
                : "color-mix(in srgb, var(--color-danger) 13%, var(--bg-surface))";

            const starFill = s.isCurrentFacing
              ? s.isGood
                ? "color-mix(in srgb, var(--color-success) 22%, var(--body-bg))"
                : "color-mix(in srgb, var(--color-danger) 20%, var(--body-bg))"
              : s.isGood
                ? "color-mix(in srgb, var(--color-success) 7%, var(--body-bg))"
                : "color-mix(in srgb, var(--color-danger) 6%, var(--body-bg))";

            const trigramFill = s.isCurrentFacing
              ? "var(--primary-soft-bg, var(--bg-surface))"
              : "var(--bg-surface)";

            const borderStroke = s.isCurrentFacing
              ? "var(--primary-color)"
              : "var(--border-color)";
            const borderW = s.isCurrentFacing ? 1.8 : 1;

            const isBottomHalf = s.centerDeg > 90 && s.centerDeg < 270;
            const textRot = isBottomHalf ? s.centerDeg + 180 : s.centerDeg;

            const dirPos = polarToCartesian(CX, CY, 177, s.centerDeg);
            const starPos = polarToCartesian(CX, CY, 145, s.centerDeg);
            const triNamePos = polarToCartesian(CX, CY, 125, s.centerDeg);

            const dirTextColor = s.isCurrentFacing ? "#ffffff" : "var(--text-color)";
            const starColor = s.isGood ? "var(--color-success)" : "var(--color-danger)";
            const trigramBarColor = s.isCurrentFacing ? "var(--primary-color)" : starColor;

            return (
              <g
                key={s.code}
                className={`bt-sector${s.isCurrentFacing ? " is-active" : ""}`}
                data-bt-pick-deg={s.centerDeg}
                role="button"
                tabIndex={0}
                aria-label={`Chọn hướng ${s.dirName} — ${s.starName} (${s.trigram})`}
                onClick={() => handleManualDegChange(s.centerDeg)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleManualDegChange(s.centerDeg);
                  }
                }}
              >
                <path d={dirArcD} fill={dirFill} stroke={borderStroke} strokeWidth={borderW} />
                <path d={starArcD} fill={starFill} stroke={borderStroke} strokeWidth={borderW} />
                <path d={trigramArcD} fill={trigramFill} stroke={borderStroke} strokeWidth={borderW} />

                <text
                  x={dirPos.x.toFixed(1)}
                  y={dirPos.y.toFixed(1)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`rotate(${textRot} ${dirPos.x.toFixed(1)} ${dirPos.y.toFixed(1)})`}
                  className="bt-sector-label"
                  fill={dirTextColor}
                >
                  {s.short}
                </text>
                <text
                  x={starPos.x.toFixed(1)}
                  y={starPos.y.toFixed(1)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`rotate(${textRot} ${starPos.x.toFixed(1)} ${starPos.y.toFixed(1)})`}
                  className="bt-sector-star"
                  fill={starColor}
                >
                  {s.starName}
                </text>
                <text
                  x={triNamePos.x.toFixed(1)}
                  y={triNamePos.y.toFixed(1)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`rotate(${textRot} ${triNamePos.x.toFixed(1)} ${triNamePos.y.toFixed(1)})`}
                  className="bt-sector-trigram"
                >
                  {s.trigram}
                </text>

                <TrigramBars
                  angleDeg={s.centerDeg}
                  lines={s.trigramLines}
                  color={trigramBarColor}
                />
              </g>
            );
          })}

          {/* Tia ngắm định hướng bán trong suốt & mũi tên vành ngoài */}
          <line
            x1={sightStart.x.toFixed(1)}
            y1={sightStart.y.toFixed(1)}
            x2={sightEnd.x.toFixed(1)}
            y2={sightEnd.y.toFixed(1)}
            className="bt-sight-line"
          />
          <polygon
            points={`${rimArrowTip.x.toFixed(1)},${rimArrowTip.y.toFixed(1)} ${rimArrowL.x.toFixed(1)},${rimArrowL.y.toFixed(1)} ${rimArrowR.x.toFixed(1)},${rimArrowR.y.toFixed(1)}`}
            className="bt-rim-pointer"
          />

          {/* Vòng tâm & Kim la bàn */}
          <circle
            cx={CX}
            cy={CY}
            r={R_HUB}
            fill="var(--body-bg)"
            stroke="var(--border-color)"
            strokeWidth="1.5"
          />
          <polygon
            points={`${tailTip.x.toFixed(1)},${tailTip.y.toFixed(1)} ${tailL.x.toFixed(1)},${tailL.y.toFixed(1)} ${tailR.x.toFixed(1)},${tailR.y.toFixed(1)}`}
            className="bt-needle-tail"
          />
          <polygon
            points={`${hubTip.x.toFixed(1)},${hubTip.y.toFixed(1)} ${hubL.x.toFixed(1)},${hubL.y.toFixed(1)} ${hubR.x.toFixed(1)},${hubR.y.toFixed(1)}`}
            className="bt-needle-head"
          />

          {/* Huy hiệu trung tâm */}
          <circle
            cx={CX}
            cy={CY}
            r="50"
            fill="var(--body-bg)"
            stroke="var(--primary-color)"
            strokeWidth="2"
          />
          <circle
            cx={CX}
            cy={CY}
            r="45"
            fill="var(--bg-surface)"
            stroke="var(--border-color)"
            strokeWidth="0.8"
          />
          <text
            x={CX}
            y={CY - 14}
            textAnchor="middle"
            dominantBaseline="central"
            className="bt-hub-deg"
          >
            {deg}°
          </text>
          <text
            x={CX}
            y={CY + 4}
            textAnchor="middle"
            dominantBaseline="central"
            className="bt-hub-dir"
          >
            {analysis.compass.facingDir.short} • {analysis.compass.facingMtn}
          </text>
          <text
            x={CX}
            y={CY + 20}
            textAnchor="middle"
            dominantBaseline="central"
            className="bt-hub-star"
            fill={centerBadgeColor}
          >
            {analysis.facingResult.starName}
          </text>
        </svg>
      </div>

      <div className="bt-deg-controls">
        <div className="bt-deg-controls__top">
          <label htmlFor="bt-facing-deg" className="bt-field__label">
            Độ số mặt tiền nhà (0° – 359°)
          </label>
          <div className="bt-deg-controls__right">
            <BentoPicker
              id="bt-dir-picker"
              value={analysis.compass.facingDir.code}
              onChange={(code) => {
                const picked = DIRECTIONS.find((d) => d.code === code);
                if (picked) handleManualDegChange(picked.centerDeg);
              }}
              options={directionPickerOptions}
              variant="list"
              size="sm"
              align="right"
              headerTitle="Chọn nhanh 8 Hướng"
              ariaLabel="Chọn nhanh 8 phương vị hướng nhà"
              className="bt-dir-picker"
            />
            <div className="bt-deg-input-wrap">
              <input
                type="number"
                id="bt-facing-deg"
                className="bt-deg-num"
                min={0}
                max={359}
                value={degInputDraft}
                onFocus={() => setIsInputFocused(true)}
                onBlur={() => {
                  setIsInputFocused(false);
                  setDegInputDraft(String(facingDeg));
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setDegInputDraft(val);
                  const n = Number(val);
                  if (val !== "" && !Number.isNaN(n)) {
                    handleManualDegChange(n);
                  }
                }}
              />
              <span>°</span>
            </div>
          </div>
        </div>

        <input
          type="range"
          id="bt-deg-slider"
          className="bt-deg-slider"
          min={0}
          max={359}
          value={deg}
          aria-label="Kéo chọn độ số hướng nhà từ 0 đến 359 độ"
          onChange={(e) => handleManualDegChange(Number(e.target.value))}
        />
        <p className="bt-compass-status" id="bt-compass-status" aria-live="polite">
          {compassStatus}
        </p>
      </div>
    </article>
  );
}

export default BatTrachCompass;
