"use client";

import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  GenderToggle,
  SlidingPills,
  formatYearCanChiSummary,
} from "@/components/bento/index.js";

const PROFILE_TARGET_OPTIONS = [
  { value: "a", label: "Người 1" },
  { value: "b", label: "Người 2" },
];

export default function XemTuoiPairForm({
  activeMode,
  yearOptions,
  inputA,
  onInputAChange,
  yearA,
  onPickYearA,
  genderA,
  onGenderAChange,
  hintA,
  inputB,
  onInputBChange,
  yearB,
  onPickYearB,
  genderB,
  onGenderBChange,
  hintB,
  onSwap,
  onSubmit,
  isAuthenticated,
  profileSubjects,
  profileTarget,
  onProfileTargetChange,
  onSelectProfileSubject,
  onOpenShare,
  onOpenAi,
  onOpenGuide,
}) {
  const isBiz = activeMode === "business";
  const labelA = isBiz ? "Bên A (Chủ dự án / Bản thân)" : "Người thứ nhất (Chồng / Bạn)";
  const labelB = isBiz ? "Bên B (Đối tác làm ăn)" : "Người thứ hai (Vợ / Người yêu)";

  return (
    <section
      className="xt-card xt-pair-form-card"
      aria-label="Nhập thông tin hai người cần đối chiếu"
    >
      {isAuthenticated && profileSubjects.length > 0 ? (
        <div className="xt-family-quick" id="xt-family-quick">
          <div className="xt-family-quick__head">
            <span className="xt-field__label">Chọn nhanh từ Hồ sơ bản mệnh &amp; Người thân:</span>
            <SlidingPills
              value={profileTarget}
              onChange={onProfileTargetChange}
              options={PROFILE_TARGET_OPTIONS}
              size="sm"
              ariaLabel="Chọn bên cần nạp từ Hồ sơ"
              className="xt-family-quick__target"
            />
          </div>
          <div className="xt-family-quick__chips" id="xt-family-chips">
            {profileSubjects.map((subj) => (
              <button
                key={subj.key}
                type="button"
                className="xt-fam-pick-btn"
                onClick={() => onSelectProfileSubject(subj, profileTarget)}
              >
                {subj.label} ({subj.parsed.lunarYear} • {subj.tag})
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <form className="xt-pair-form" id="xt-pair-form" onSubmit={onSubmit} noValidate>
        <div className="xt-pair-grid">
          {/* Người A */}
          <div className="xt-person-box">
            <span className="xt-person-box__tag" id="xt-label-a">
              {labelA}
            </span>
            <div className="xt-person-box__fields">
              <div className="xt-field">
                <label htmlFor="xt-birth-a" className="xt-field__label">
                  Năm Âm hoặc Ngày sinh DL
                </label>
                <div className="xt-input-combo">
                  <input
                    type="text"
                    id="xt-birth-a"
                    className="xt-input"
                    placeholder="1986 hoặc 13/01/1987"
                    inputMode="text"
                    value={inputA}
                    onChange={(e) => onInputAChange(e.target.value)}
                  />
                  <BentoPicker
                    id="xt-year-picker-a"
                    value={yearA}
                    options={yearOptions}
                    variant="years"
                    size="sm"
                    searchable
                    searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                    renderSummary={() => formatYearCanChiSummary(yearA)}
                    headerTitle="Chọn Năm Sinh Người 1"
                    ariaLabel="Chọn nhanh năm sinh người thứ nhất"
                    align="right"
                    className="xt-year-picker"
                    onChange={(val) => onPickYearA(Number(val))}
                  />
                </div>
              </div>

              <div className="xt-field">
                <span className="xt-field__label">Giới tính</span>
                <GenderToggle
                  value={genderA}
                  onChange={onGenderAChange}
                  ariaLabel="Giới tính người thứ nhất"
                  className="xt-gender-toggle"
                />
              </div>
            </div>
            <p
              className={`xt-hint${hintA.tone ? ` is-${hintA.tone}` : ""}`}
              id="xt-hint-a"
              aria-live="polite"
            >
              {hintA.text}
            </p>
          </div>

          {/* Nút Hoán đổi */}
          <div className="xt-swap-col">
            <button
              type="button"
              className="xt-swap-btn"
              id="xt-swap-btn"
              aria-label="Hoán đổi thông tin hai người"
              title="Hoán đổi 2 bên"
              onClick={onSwap}
            >
              <i className="xt-sym xt-sym--swap" aria-hidden="true" />
            </button>
          </div>

          {/* Người B */}
          <div className="xt-person-box">
            <span className="xt-person-box__tag" id="xt-label-b">
              {labelB}
            </span>
            <div className="xt-person-box__fields">
              <div className="xt-field">
                <label htmlFor="xt-birth-b" className="xt-field__label">
                  Năm Âm hoặc Ngày sinh DL
                </label>
                <div className="xt-input-combo">
                  <input
                    type="text"
                    id="xt-birth-b"
                    className="xt-input"
                    placeholder="1990 hoặc 15/08/1990"
                    inputMode="text"
                    value={inputB}
                    onChange={(e) => onInputBChange(e.target.value)}
                  />
                  <BentoPicker
                    id="xt-year-picker-b"
                    value={yearB}
                    options={yearOptions}
                    variant="years"
                    size="sm"
                    searchable
                    searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                    renderSummary={() => formatYearCanChiSummary(yearB)}
                    headerTitle="Chọn Năm Sinh Người 2"
                    ariaLabel="Chọn nhanh năm sinh người thứ hai"
                    align="right"
                    className="xt-year-picker"
                    onChange={(val) => onPickYearB(Number(val))}
                  />
                </div>
              </div>

              <div className="xt-field">
                <span className="xt-field__label">Giới tính</span>
                <GenderToggle
                  value={genderB}
                  onChange={onGenderBChange}
                  ariaLabel="Giới tính người thứ hai"
                  className="xt-gender-toggle"
                />
              </div>
            </div>
            <p
              className={`xt-hint${hintB.tone ? ` is-${hintB.tone}` : ""}`}
              id="xt-hint-b"
              aria-live="polite"
            >
              {hintB.text}
            </p>
          </div>
        </div>

        <div className="xt-pair-form__foot">
          <div className="xt-foot-actions">
            <button
              type="button"
              className="xt-btn xt-btn--ghost"
              onClick={onOpenGuide}
            >
              <span>Hướng dẫn chấm điểm</span>
            </button>
            <button
              type="button"
              className="xt-btn xt-btn--ghost"
              onClick={onOpenShare}
            >
              <span>Chia sẻ</span>
            </button>
            <button
              type="button"
              className="xt-btn xt-btn--ghost"
              onClick={onOpenAi}
            >
              <i className="xt-sym xt-sym--sparkle" aria-hidden="true" />
              <span>Hỏi AI luận sâu</span>
            </button>
          </div>

          <button type="submit" className="xt-btn xt-btn--primary">
            <i className="xt-sym xt-sym--sparkle" aria-hidden="true" />
            <span>Chấm điểm hợp tuổi</span>
          </button>
        </div>
      </form>
    </section>
  );
}
