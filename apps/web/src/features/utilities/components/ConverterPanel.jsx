"use client";

import { useMemo, useState } from "react";
import { SlidingPills } from "@/components/bento/index.js";
import { convertInlineDate } from "../utils/calendarUtils.js";
import { getTooltipEdgeClass } from "../utils/utilCore.js";
import BentoDatePickerGroup from "./BentoDatePickerGroup.jsx";

const CONVERTER_MODE_OPTIONS = [
  { value: "solar2lunar", label: "Dương lịch → Âm lịch" },
  { value: "lunar2solar", label: "Âm lịch → Dương lịch" },
];

/**
 * ConverterPanel — Port 1:1 Mục 2 (util-calendar.js & _util-calendar.scss):
 * Đổi ngày Âm ⇄ Dương hai chiều tại chỗ + Công tắc Tháng Nhuận + 3 BentoPicker + 6 Thẻ kết quả mở BentoModal.
 */
export function ConverterPanel({ anchorParts, onOpenDetailModal }) {
  const [mode, setMode] = useState("solar2lunar");
  const [isLeap, setIsLeap] = useState(false);
  const [dateState, setDateState] = useState(() => ({
    day: anchorParts.day,
    month: anchorParts.month,
    year: anchorParts.year,
  }));

  const calendarMode = mode === "lunar2solar" ? "lunar" : "solar";

  const result = useMemo(
    () =>
      convertInlineDate({
        day: dateState.day,
        month: dateState.month,
        year: dateState.year,
        mode,
        isLeap,
      }),
    [dateState.day, dateState.month, dateState.year, mode, isLeap]
  );

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    if (nextMode === "solar2lunar") {
      setIsLeap(false);
    }
  };

  const handleResetToday = () => {
    setMode("solar2lunar");
    setIsLeap(false);
    setDateState({
      day: anchorParts.day,
      month: anchorParts.month,
      year: anchorParts.year,
    });
  };

  const openCardModal = (cardKey) => {
    const payload = result.modalMap[cardKey] || result.modalMap.solar;
    onOpenDetailModal?.(payload);
  };

  return (
    <section
      className="util-panel"
      id="panel-converter"
      data-panel-cat="converter"
      aria-label="Đổi ngày Âm Dương"
    >
      <div className="util-card">
        <header className="util-card__head">
          <div>
            <h2 className="util-card__title">
              Công Cụ Quy Đổi Ngày Dương Lịch{" "}
              <i className="ui-ico ui-ico--swap" aria-hidden="true" /> Âm Lịch
            </h2>
            <p className="util-card__sub">
              Quy đổi hai chiều chính xác kèm hỗ trợ tháng Nhuận; rê chuột xem nhanh hoặc bấm từng thẻ kết quả để mở luận giải chi tiết
            </p>
          </div>
          <button
            type="button"
            className="btn util-year-step__today"
            id="uc-today-btn"
            onClick={handleResetToday}
          >
            Về Hôm Nay
          </button>
        </header>

        {/* Thanh chọn chiều quy đổi 1 chạm + Công tắc Tháng Nhuận */}
        <div className="util-conv-mode-bar">
          <SlidingPills
            value={mode}
            onChange={handleModeChange}
            options={CONVERTER_MODE_OPTIONS}
            ariaLabel="Chọn chiều quy đổi lịch"
            className="util-conv-mode-bar__seg"
            idPrefix="uc-mode"
          />

          <div className="util-conv-leap" id="uc-leap-wrap" hidden={mode !== "lunar2solar"}>
            <span className="util-conv-leap__label" id="uc-leap-label">
              Tháng nhuận (Âm lịch)
            </span>
            <button
              type="button"
              role="switch"
              id="uc-leap-toggle"
              className={`util-conv-leap__switch${isLeap ? " is-on" : ""}`}
              aria-checked={isLeap}
              aria-labelledby="uc-leap-label"
              onClick={() => setIsLeap((prev) => !prev)}
            />
          </div>
        </div>

        <p
          className="util-conv-note"
          id="uc-leap-note"
          role="status"
          aria-live="polite"
          hidden={!result.warningMsg}
        >
          {result.warningMsg}
        </p>

        {/* Bộ chọn 3 cột chuẩn BentoPicker */}
        <BentoDatePickerGroup
          idPrefix="uc-date"
          value={dateState}
          onChange={setDateState}
          calendarMode={calendarMode}
          showLabels
          alignYearRight
        />

        {/* Lưới 6 thẻ Bento kết quả */}
        <div className="util-conv-dashboard" id="uc-result-grid" aria-live="polite">
          <div className="util-catalog-grid">
            {result.cards.map((c, idx) => {
              const edgeCls = getTooltipEdgeClass(idx, 3);
              return (
                <article
                  key={c.key}
                  className={`util-bento-item util-bento-item--reveal${
                    idx < 2 ? " is-current-highlight" : ""
                  } has-bento-tooltip${edgeCls}`}
                  style={{ "--reveal-delay": `${idx * 35}ms` }}
                  data-conv-card={c.key}
                  role="button"
                  tabIndex={0}
                  aria-label={`${c.badge}: ${c.title}, ${c.sub}`}
                  onClick={() => openCardModal(c.key)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openCardModal(c.key);
                    }
                  }}
                >
                  <span className="util-bento-item__bg-wrap" aria-hidden="true">
                    <img
                      src={c.icon}
                      alt=""
                      className={
                        c.elementKey
                          ? "util-bento-item__watermark el-icon"
                          : "util-bento-item__watermark"
                      }
                      data-element={c.elementKey || undefined}
                    />
                  </span>

                  <div className="util-bento-item__top">
                    <span
                      className={`util-bento-item__icon-box${
                        c.filtered ? " util-bento-item__icon-box--filtered" : ""
                      }`}
                    >
                      <img
                        src={c.icon}
                        alt=""
                        aria-hidden="true"
                        className={c.elementKey ? "el-icon" : undefined}
                        data-element={c.elementKey || undefined}
                      />
                    </span>
                    <span className="util-bento-item__badge">{c.badge}</span>
                  </div>

                  <div className="util-bento-item__body">
                    <strong className="util-bento-item__title">{c.title}</strong>
                    <span className="util-bento-item__sub">{c.sub}</span>
                  </div>

                  <p className="util-bento-item__desc">{c.desc}</p>

                  <footer className="util-bento-item__foot">
                    <span>{c.foot}</span>
                    <i
                      className="util-ico util-ico--sm util-ico--arrow-right util-milestone-row__arrow"
                      aria-hidden="true"
                    />
                  </footer>

                  <span className="bento-tooltip" role="tooltip">
                    <strong className="bento-tooltip__title">
                      <i className="util-ico util-ico--sm util-ico--sparkle" aria-hidden="true" />
                      <span>{c.title}</span>
                    </strong>
                    <span className="bento-tooltip__desc">
                      {c.sub}. {c.desc}
                    </span>
                    <span className="bento-tooltip__tag">
                      <span>Bấm để mở thẻ {c.badge}</span>
                      <i
                        className="util-ico util-ico--sm util-ico--arrow-right"
                        aria-hidden="true"
                      />
                    </span>
                  </span>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default ConverterPanel;
