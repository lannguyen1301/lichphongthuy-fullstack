"use client";

import { useMemo } from "react";
import { BentoPicker, GenderToggle } from "@/components/bento/index.js";
import { BRANCHES, HOUR_RANGES, calculateTrungTang } from "../utils/dungsu-engine.js";

const HOUR_OPTIONS = BRANCHES.map((br, idx) => ({
  value: idx,
  label: `Giờ ${br}`,
  subLabel: HOUR_RANGES[idx],
}));

/**
 * TrungTangPanel — Chế độ 2: Bấm Đốt Tính Trùng Tang (Hiếu sự).
 * Port 1:1 từ dungsu.html & dungsu-ui.js, sử dụng GenderToggle và BentoPicker (viewport-safe).
 */
export function TrungTangPanel({
  gender,
  onChangeGender,
  tuoiMu,
  onChangeTuoiMu,
  deathMonth,
  onChangeDeathMonth,
  deathDay,
  onChangeDeathDay,
  deathHourIdx,
  onChangeDeathHourIdx,
  onJumpToAnTang,
}) {
  const result = useMemo(
    () =>
      calculateTrungTang({
        gender,
        tuoiMu: Number(tuoiMu) || 75,
        deathMonth: Number(deathMonth) || 1,
        deathDay: Number(deathDay) || 1,
        deathHourIdx: Number(deathHourIdx) || 0,
      }),
    [gender, tuoiMu, deathMonth, deathDay, deathHourIdx]
  );

  const handleSubmit = (e) => {
    e.preventDefault();
  };

  return (
    <section className="ds-tt-workspace" aria-label="Công cụ tính Trùng Tang">
      {/* Trái: Form nhập thông tin người mất */}
      <article className="ds-card">
        <header className="ds-card__head">
          <div>
            <h2 className="ds-card__title">Bấm Đốt Tính Trùng Tang</h2>
            <p className="ds-card__sub">
              Áp dụng phép cổ truyền: <strong>Nam khởi Dần đi thuận</strong>,{" "}
              <strong>Nữ khởi Thân đi nghịch</strong> qua 4 mốc Tuổi mụ – Tháng – Ngày – Giờ mất
              (Âm lịch).
            </p>
          </div>
        </header>

        <form className="ds-tt-form" id="ds-tt-form" onSubmit={handleSubmit} noValidate>
          <div className="ds-field">
            <span className="ds-field__label">Giới tính người mất</span>
            <GenderToggle
              value={gender}
              onChange={onChangeGender}
              labels={{
                male: "Nam (Khởi Dần, thuận)",
                female: "Nữ (Khởi Thân, nghịch)",
              }}
              ariaLabel="Chọn giới tính người mất"
              className="ds-gender-seg"
            />
          </div>

          <div className="ds-tt-grid-2">
            <div className="ds-field">
              <label htmlFor="tt-age" className="ds-field__label">
                Tuổi mụ lúc mất
              </label>
              <input
                type="number"
                id="tt-age"
                className="ds-input"
                min={1}
                max={120}
                value={tuoiMu}
                onChange={(e) => onChangeTuoiMu(e.target.value)}
                required
              />
            </div>

            <div className="ds-field">
              <label htmlFor="tt-month" className="ds-field__label">
                Tháng mất (Âm lịch 1–12)
              </label>
              <input
                type="number"
                id="tt-month"
                className="ds-input"
                min={1}
                max={12}
                value={deathMonth}
                onChange={(e) => onChangeDeathMonth(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="ds-tt-grid-2">
            <div className="ds-field">
              <label htmlFor="tt-day" className="ds-field__label">
                Ngày mất (Âm lịch 1–30)
              </label>
              <input
                type="number"
                id="tt-day"
                className="ds-input"
                min={1}
                max={30}
                value={deathDay}
                onChange={(e) => onChangeDeathDay(e.target.value)}
                required
              />
            </div>

            <div className="ds-field">
              <span className="ds-field__label">Canh giờ mất</span>
              <div id="tt-hour-ctrl">
                <BentoPicker
                  id="tt-hour-bento"
                  value={deathHourIdx}
                  onChange={(val) => onChangeDeathHourIdx(Number(val) || 0)}
                  options={HOUR_OPTIONS}
                  variant="hours"
                  align="right"
                  headerTitle="Chọn Canh Giờ Mất"
                  ariaLabel="Chọn canh giờ mất"
                  className="ds-range-picker"
                />
              </div>
            </div>
          </div>

          <div className="ds-tt-actions">
            <button type="submit" className="ds-btn ds-btn--primary">
              <i className="ds-sym ds-sym--sparkle" aria-hidden="true" />
              <span>Tính 4 cung Trùng Tang</span>
            </button>
          </div>
        </form>
      </article>

      {/* Phải: Kết quả 4 cung & giải thích điềm tĩnh */}
      <article className="ds-card ds-tt-result-card" aria-live="polite">
        <header className="ds-card__head">
          <div>
            <h2 className="ds-card__title">Kết Quả Bấm Cung</h2>
            <p className="ds-card__sub">
              Tứ Mộ (Thìn–Tuất–Sửu–Mùi): <strong>Nhập Mộ</strong> • Tứ Sinh (Dần–Thân–Tỵ–Hợi):{" "}
              <strong>Thiên Di</strong> • Tứ Chính (Tý–Ngọ–Mão–Dậu): <strong>Trùng Tang</strong>.
            </p>
          </div>
        </header>

        <div className="ds-tt-verdict" id="tt-verdict-box" data-tone={result.verdictTone}>
          <strong>{result.verdictTitle}</strong>
          <p>{result.verdictDesc}</p>
        </div>

        <div className="ds-tt-steps" id="tt-steps-grid">
          {result.steps.map((step) => {
            const badgeCls =
              step.tone === "good" ? "great" : step.tone === "bad" ? "bad" : "good";
            const palaceText =
              step.palaceLabel ||
              (step.key === "nhap_mo"
                ? "Nhập Mộ"
                : step.key === "thien_di"
                  ? "Thiên Di"
                  : "Trùng Tang");

            return (
              <article key={step.stepLabel} className="ds-tt-step-card">
                <div className="ds-tt-step-card__head">
                  <small>{step.stepLabel || step.label}</small>
                  <span className={`ds-score-badge ds-score-badge--${badgeCls}`}>
                    {palaceText}
                  </span>
                </div>
                <strong>Cung {step.branch}</strong>
                <p>
                  {step.input} — {step.desc}
                </p>
              </article>
            );
          })}
        </div>

        {onJumpToAnTang ? (
          <div className="ds-tt-crosslink">
            <span>Cần tìm ngày giờ hạ huyệt đẹp, tránh Sát Chủ – Thọ Tử?</span>
            <button
              type="button"
              className="ds-btn ds-btn--ghost ds-btn--sm"
              onClick={onJumpToAnTang}
            >
              <span>Lọc ngày An táng / Cải táng</span>
              <i className="ds-sym ds-sym--arrow-right" aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </article>
    </section>
  );
}

export default TrungTangPanel;
