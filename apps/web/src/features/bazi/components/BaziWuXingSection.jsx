"use client";

import { useEffect, useRef, useState } from "react";
import { ELEMENT_INFO_MAP, ELEMENT_ORDER } from "../utils/baziConstants.js";

function WuXingMiniSvg({ activeElements, dayMasterKey }) {
  const activeSet = new Set(activeElements || []);
  const cls = (elKey) => {
    const state = activeSet.has(elKey) ? "is-active" : "is-dimmed";
    const masterCls = elKey === dayMasterKey ? "is-hour-element" : "";
    return `wuxing-mini__node wuxing-mini__node--${elKey} ${state} ${masterCls}`.trim();
  };

  return (
    <svg
      className="wuxing-mini"
      viewBox="0 0 120 120"
      role="img"
      aria-label="Biểu đồ Bát Tự Ngũ Hành"
    >
      <circle className="wuxing-mini__cycle" cx="60" cy="60" r="39" />
      <polygon className="wuxing-mini__star" points="60,21 83,91 23,48 97,48 37,91" />
      <g className={cls("fire")}>
        <circle cx="60" cy="21" r="15.5" />
        <text x="60" y="21">
          Hỏa
        </text>
      </g>
      <g className={cls("earth")}>
        <circle cx="97" cy="48" r="15.5" />
        <text x="97" y="48">
          Thổ
        </text>
      </g>
      <g className={cls("metal")}>
        <circle cx="83" cy="91" r="15.5" />
        <text x="83" y="91">
          Kim
        </text>
      </g>
      <g className={cls("water")}>
        <circle cx="37" cy="91" r="15.5" />
        <text x="37" y="91">
          Thủy
        </text>
      </g>
      <g className={cls("wood")}>
        <circle cx="23" cy="48" r="15.5" />
        <text x="23" y="48">
          Mộc
        </text>
      </g>
    </svg>
  );
}

export function BaziWuXingSection({ chart }) {
  const barsRef = useRef(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    const el = barsRef.current;
    if (!el || typeof window === "undefined") return;

    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReducedMotion || typeof IntersectionObserver !== "function") {
      setInView(true);
      return;
    }

    setInView(false);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            requestAnimationFrame(() => setInView(true));
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [chart?.isoDate, chart?.isUnknownHour]);

  if (!chart) return null;

  const {
    dayMasterMeta,
    elementPercentages,
    tenGodGroups,
    activeElements,
    missingElements,
    yongShinKey,
    xiShinKey,
  } = chart;

  return (
    <section
      className="bazi-card bazi-card--grow bazi-wuxing-card"
      id="bazi-wuxing-section"
      aria-labelledby="heading-wuxing-balance"
    >
      <header className="bazi-card__head">
        <div>
          <h2 className="bazi-card__title" id="heading-wuxing-balance">
            Biểu Đồ Lực Lượng Ngũ Hành
          </h2>
          <p className="bazi-card__sub">
            Tổng hợp từ 4 Thiên Can, 4 Địa Chi và các Tàng Can ẩn bên trong
          </p>
        </div>
        <span className="bazi-card__badge" id="bazi-missing-badge">
          {missingElements.length > 0 ? `Khuyết: ${missingElements.join(", ")}` : "Hội Tụ Đủ 5 Hành"}
        </span>
      </header>

      <div className="bazi-wuxing-card__stage">
        <div className="bazi-wuxing-card__svg-box" id="bazi-wuxing-svg-container">
          <WuXingMiniSvg activeElements={activeElements} dayMasterKey={dayMasterMeta.element} />
        </div>

        <div className="bazi-wuxing-card__legend">
          <div className="bazi-wuxing-card__legend-item">
            <span className="bazi-wuxing-card__dot bazi-wuxing-card__dot--gen" />
            <span>
              Vòng tròn nét đứt: <strong>Ngũ Hành Tương Sinh</strong>
            </span>
          </div>
          <div className="bazi-wuxing-card__legend-item">
            <span className="bazi-wuxing-card__dot bazi-wuxing-card__dot--ctrl" />
            <span>
              Ngôi sao 5 cánh: <strong>Ngũ Hành Tương Khắc</strong>
            </span>
          </div>
          <p className="bazi-wuxing-card__summary-note" id="bazi-wuxing-summary-note">
            Dụng Thần cần ưu tiên: {ELEMENT_INFO_MAP[yongShinKey].name} &amp;{" "}
            {ELEMENT_INFO_MAP[xiShinKey].name}.
          </p>
        </div>
      </div>

      {/* 5 Thanh đo tỷ lệ phần trăm Kim - Mộc - Thủy - Hỏa - Thổ */}
      <div
        ref={barsRef}
        className={`bazi-elements-bars${inView ? " is-in-view" : ""}`}
        id="bazi-elements-bars"
      >
        {ELEMENT_ORDER.map((key, idx) => {
          const info = ELEMENT_INFO_MAP[key];
          const pct = elementPercentages[key] || 0;
          let stateLabel = "Cân bằng";
          if (pct === 0) stateLabel = "Đang khuyết";
          else if (pct >= 30) stateLabel = "Thịnh vượng";
          else if (pct <= 12) stateLabel = "Hơi yếu";

          return (
            <div key={key} className="bazi-element-row has-el-icon-hover">
              <div className="bazi-element-row__top">
                <span className="bazi-element-row__name">
                  <img
                    src={`/assets/icons/${info.icon}`}
                    alt=""
                    aria-hidden="true"
                    className="el-icon"
                    data-element={key}
                    data-element-anim="hover"
                  />
                  <span>{info.name}</span>
                </span>
                <div className="bazi-element-row__meta">
                  <span className="bazi-element-row__state">{stateLabel}</span>
                  <strong>{pct}%</strong>
                </div>
              </div>
              <div className="bazi-element-row__track">
                <div
                  className={`bazi-element-row__fill bazi-element-row__fill--${key}`}
                  style={{
                    "--target-w": `${Math.max(4, pct)}%`,
                    transitionDelay: `${idx * 0.08}s`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Khối Phân Bổ 5 Nhóm Thập Thần */}
      <div className="bazi-tengods-summary">
        <div className="bazi-tengods-summary__head">
          <h3 className="bazi-tengods-summary__title">Cấu Trúc 5 Nhóm Thập Thần Mệnh Cục</h3>
          <span className="bazi-tengods-summary__hint">Tính cả Can lộ &amp; Tàng can</span>
        </div>
        <div
          className={`bazi-tengods-summary__grid${inView ? " is-in-view" : ""}`}
          id="bazi-tengods-bars"
        >
          {tenGodGroups.map((g, idx) => (
            <div key={g.name} className="bazi-tengods-row">
              <span className="bazi-tengods-row__label">
                <span>{g.name}</span>
                <small>{g.sub}</small>
              </span>
              <div className="bazi-tengods-row__track">
                <div
                  className="bazi-tengods-row__fill"
                  style={{
                    "--target-w": `${Math.max(4, g.pct)}%`,
                    transitionDelay: `${idx * 0.08}s`,
                  }}
                />
              </div>
              <strong className="bazi-tengods-row__val">{g.pct}%</strong>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export default BaziWuXingSection;
