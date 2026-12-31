"use client";

import { useMemo } from "react";
import {
  BentoPicker,
  DEFAULT_YEAR_SEARCH_PLACEHOLDER,
  GenderToggle,
  SlidingPills,
  buildDayPickerOptions,
  buildMonthPickerOptions,
  buildYearPickerOptions,
  formatYearCanChiSummary,
  pad2Number,
} from "@/components/bento/index.js";
import { TuViEngine } from "../utils/tuvi-engine.js";

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

const CALENDAR_MODE_OPTIONS = [
  { value: "solar", label: "Dương lịch" },
  { value: "lunar", label: "Âm lịch" },
];

const SOLAR_MONTH_NAMES = [
  "Tháng Một",
  "Tháng Hai",
  "Tháng Ba",
  "Tháng Tư",
  "Tháng Năm",
  "Tháng Sáu",
  "Tháng Bảy",
  "Tháng Tám",
  "Tháng Chín",
  "Tháng Mười",
  "Tháng Mười Một",
  "Tháng Chạp (DL)",
];

const LUNAR_MONTH_NAMES = [
  "Tháng Giêng",
  "Tháng Hai",
  "Tháng Ba",
  "Tháng Tư",
  "Tháng Năm",
  "Tháng Sáu",
  "Tháng Bảy",
  "Tháng Tám",
  "Tháng Chín",
  "Tháng Mười",
  "Tháng Một (ÂL)",
  "Tháng Chạp",
];

function getYearCanChi(y) {
  const can = TuViEngine.THIEN_CAN;
  const chi = TuViEngine.DIA_CHI;
  return `${can[(((y + 6) % 10) + 10) % 10]} ${chi[(((y + 8) % 12) + 12) % 12]}`;
}

export function TuViToolbar({
  formState,
  maxDays,
  summaryText,
  formExpanded,
  onToggleForm,
  onNameChange,
  onGenderChange,
  onCalendarModeChange,
  onDayChange,
  onMonthChange,
  onYearChange,
  onLeapChange,
  onHourChange,
  onViewYearChange,
  onApplyToday,
  onSubmitForm,
  onOpenGuide,
  onOpenSave,
  onOpenDrawer,
  onOpenShare,
  onOpenAi,
  onPrint,
  onSpeak,
  isAuthenticated = false,
  profileSubjects = [],
  accountSavedCharts = [],
  localSavedCharts = [],
  sampleCharts = [],
  activeChartSignature = "",
  activeSubjectKey = "",
  isCurrentPinnedLocally = false,
  onSelectProfileSubject,
  onSelectQuickChart,
  onPinCurrentLocal,
  onRemoveLocalChart,
}) {
  const isLunar = formState.calendarMode === "lunar";
  const totalDaySlots = isLunar ? 30 : 31;

  const dayOptions = useMemo(
    () => buildDayPickerOptions(maxDays, totalDaySlots),
    [totalDaySlots, maxDays]
  );

  const monthOptions = useMemo(() => {
    const labels = isLunar ? LUNAR_MONTH_NAMES : SOLAR_MONTH_NAMES;
    return buildMonthPickerOptions({ subLabels: labels });
  }, [isLunar]);

  const yearOptions = useMemo(
    () => buildYearPickerOptions({ minYear: MIN_YEAR, maxYear: MAX_YEAR }),
    []
  );

  const hourOptions = useMemo(
    () =>
      TuViEngine.DIA_CHI.map((chi, idx) => ({
        value: idx,
        label: `Giờ ${chi}`,
        subLabel: TuViEngine.HOUR_RANGES[idx],
      })),
    []
  );

  const clampedDay = Math.min(formState.day, maxDays);
  const hourSummary = `Giờ ${TuViEngine.DIA_CHI[formState.hourChiIdx]} (${TuViEngine.HOUR_RANGES[formState.hourChiIdx]})`;
  const viewYearSummary = `${formState.viewYear} • ${getYearCanChi(formState.viewYear)}`;

  const handleStepViewYear = (delta) => {
    const next = Math.max(MIN_YEAR, Math.min(MAX_YEAR, Number(formState.viewYear) + delta));
    onViewYearChange?.(next);
  };

  return (
    <section className="tuvi-control" id="tuvi-control-section" aria-labelledby="tuvi-page-title">
      <div className="tuvi-control__bar">
        <div className="tuvi-control__brand">
          <span className="tuvi-control__badge">
            <img src="/assets/icons/sparkle.svg" alt="" aria-hidden="true" />
            <span>Tử Vi Nam Phái • 110 Sao</span>
          </span>
          <div className="tuvi-control__headline">
            <h1 className="tuvi-control__title" id="tuvi-page-title">
              Lập Lá Số Tử Vi
            </h1>
            <p className="tuvi-control__summary" id="tuvi-bar-summary">
              {summaryText}
            </p>
          </div>
        </div>

        <div className="tuvi-control__actions">
          <button
            type="button"
            className="tuvi-btn tuvi-btn--ghost"
            id="tuvi-btn-guide"
            onClick={onOpenGuide}
          >
            <span>? Cách đọc</span>
          </button>
          <button
            type="button"
            className="tuvi-btn tuvi-btn--soft"
            id="tuvi-btn-toggle-form"
            aria-expanded={formExpanded}
            aria-controls="tuvi-form-panel"
            onClick={onToggleForm}
          >
            <span>{formExpanded ? "Thu gọn bộ lọc" : "Đổi ngày sinh"}</span>
          </button>
          <button
            type="button"
            className="tuvi-btn tuvi-btn--ghost"
            id="tuvi-btn-save"
            onClick={onOpenSave}
          >
            <span>Lưu lá số</span>
          </button>
          <button
            type="button"
            className="tuvi-btn tuvi-btn--ghost"
            id="tuvi-btn-saved-drawer"
            onClick={onOpenDrawer}
          >
            <span>Lá số đã lưu</span>
          </button>
          <button
            type="button"
            className="tuvi-btn tuvi-btn--ghost"
            id="tuvi-btn-share"
            aria-haspopup="dialog"
            title="Chia sẻ lá số Tử Vi qua mạng xã hội hoặc sao chép liên kết"
            onClick={onOpenShare}
          >
            <i className="ui-ico ui-ico--share" aria-hidden="true" />
            <span>Chia sẻ lá số</span>
          </button>
          <button
            type="button"
            className="tuvi-btn tuvi-btn--ghost"
            id="tuvi-btn-print"
            title="In hoặc lưu PDF"
            onClick={onPrint}
          >
            <span>In / PDF</span>
          </button>
          <button
            type="button"
            className="tuvi-btn tuvi-btn--soft tuvi-btn--ai"
            id="tuvi-btn-ai"
            onClick={onOpenAi}
          >
            <img
              src="/assets/icons/sparkle.svg"
              alt=""
              aria-hidden="true"
              className="tuvi-ico-img"
              style={{ width: "1.5rem", height: "1.5rem" }}
            />
            <span>Hỏi AI luận sâu</span>
          </button>
          <button
            type="button"
            className="tuvi-btn tuvi-btn--primary"
            id="tuvi-btn-speak"
            onClick={onSpeak}
          >
            <span>Nghe luận giải</span>
          </button>
        </div>
      </div>

      {/* KHỐI CHUYỂN NHANH LÁ SỐ (Hồ sơ / Đã lưu tài khoản / Ghim cục bộ / Lá số mẫu) */}
      <div
        className="tuvi-quick-switch"
        id="tuvi-quick-switch"
        role="region"
        aria-label="Chuyển nhanh Lá số Tử Vi"
      >
        <div className="tuvi-quick-switch__head">
          <span className="tuvi-quick-switch__label">Chuyển nhanh Lá số:</span>
          <button
            type="button"
            className={`tuvi-quick-switch__pin-btn${isCurrentPinnedLocally ? " is-pinned" : ""}`}
            onClick={onPinCurrentLocal}
            title="Ghim lá số đang xem vào danh sách chuyển nhanh trên trình duyệt"
          >
            <span>{isCurrentPinnedLocally ? "✓ Đã ghim trên máy" : "+ Ghim lá số này"}</span>
          </button>
        </div>

        <div className="tuvi-quick-switch__list" role="list">
          {isAuthenticated &&
            profileSubjects.map((subj) => {
              const isAct = activeSubjectKey === subj.key;
              return (
                <button
                  key={`qs-${subj.key}`}
                  type="button"
                  role="listitem"
                  className={`tuvi-quick-switch__chip tuvi-quick-switch__chip--profile${
                    isAct ? " is-active" : ""
                  }`}
                  onClick={() => onSelectProfileSubject?.(subj)}
                >
                  <span className="tuvi-quick-switch__chip-name">{subj.label}</span>
                  <small>{subj.tag || "Hồ sơ"}</small>
                </button>
              );
            })}

          {isAuthenticated &&
            accountSavedCharts.map((item) => {
              const isAct =
                activeSubjectKey === item.key ||
                (!activeSubjectKey && item.signature === activeChartSignature);
              return (
                <button
                  key={`qs-acc-${item.key}`}
                  type="button"
                  role="listitem"
                  className={`tuvi-quick-switch__chip tuvi-quick-switch__chip--saved${
                    isAct ? " is-active" : ""
                  }`}
                  onClick={() => onSelectQuickChart?.(item)}
                >
                  <span className="tuvi-quick-switch__chip-name">{item.label}</span>
                  {item.subLabel ? <small>{item.subLabel}</small> : null}
                </button>
              );
            })}

          {localSavedCharts.map((item) => {
            const sig = `${item.calendarMode === "lunar" ? "lunar" : "solar"}|${Number(
              item.year
            )}-${Number(item.month)}-${Number(item.day)}|${
              item.calendarMode === "lunar" && item.isLeap ? "1" : "0"
            }|${Number.isInteger(item.hourChiIdx) ? item.hourChiIdx : 9}|${
              item.gender === "female" ? "female" : "male"
            }`;
            const isAct =
              activeSubjectKey === item.key || (!activeSubjectKey && sig === activeChartSignature);
            return (
              <div
                key={`qs-loc-${item.key}`}
                role="listitem"
                className={`tuvi-quick-switch__chip-wrap${isAct ? " is-active" : ""}`}
              >
                <button
                  type="button"
                  className={`tuvi-quick-switch__chip tuvi-quick-switch__chip--local${
                    isAct ? " is-active" : ""
                  }`}
                  onClick={() => onSelectQuickChart?.(item)}
                >
                  <span className="tuvi-quick-switch__chip-name">{item.label}</span>
                  {item.subLabel ? <small>{item.subLabel}</small> : null}
                </button>
                <button
                  type="button"
                  className="tuvi-quick-switch__remove"
                  aria-label={`Bỏ ghim lá số ${item.label}`}
                  title="Bỏ ghim lá số này"
                  onClick={() => onRemoveLocalChart?.(item.key)}
                >
                  ×
                </button>
              </div>
            );
          })}

          {sampleCharts.map((sample) => {
            const isAct =
              activeSubjectKey === sample.key ||
              (!activeSubjectKey && sample.signature === activeChartSignature);
            return (
              <button
                key={sample.key}
                type="button"
                role="listitem"
                className={`tuvi-quick-switch__chip${isAct ? " is-active" : ""}`}
                onClick={() => onSelectQuickChart?.(sample)}
              >
                <span className="tuvi-quick-switch__chip-name">{sample.label}</span>
                {sample.subLabel ? <small>{sample.subLabel}</small> : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="tuvi-control__body" id="tuvi-form-panel" hidden={!formExpanded}>
        {isAuthenticated && profileSubjects.length > 0 ? (
          <div
            className="tuvi-control__saved-bar"
            role="region"
            aria-label="Nạp nhanh ngày giờ sinh từ Hồ sơ Bản mệnh"
          >
            <span className="tuvi-control__saved-label">Nạp nhanh Hồ sơ:</span>
            <div className="tuvi-control__saved-chips">
              {profileSubjects.map((subj) => {
                const isActive = activeSubjectKey === subj.key;
                return (
                  <button
                    key={subj.key}
                    type="button"
                    className={`tuvi-control__saved-chip${isActive ? " is-active" : ""}`}
                    onClick={() => onSelectProfileSubject?.(subj)}
                  >
                    <span>{subj.label}</span>
                    {subj.tag ? <small>{subj.tag}</small> : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <form className="tuvi-form" id="tuvi-form" noValidate onSubmit={onSubmitForm}>
          <div className="tuvi-form__row tuvi-form__row--top">
            <div className="tuvi-field">
              <label className="tuvi-field__label" htmlFor="tuvi-input-name">
                Họ và tên đương số
              </label>
              <input
                type="text"
                id="tuvi-input-name"
                className="tuvi-input"
                placeholder="Nhập họ tên (VD: Nguyễn Văn An)"
                maxLength={60}
                autoComplete="name"
                value={formState.nameInput}
                onChange={(e) => onNameChange?.(e.target.value)}
              />
            </div>

            <div className="tuvi-field">
              <span className="tuvi-field__label">Giới tính</span>
              <GenderToggle
                id="tuvi-gender-seg"
                value={formState.gender}
                onChange={onGenderChange}
                ariaLabel="Chọn giới tính đương số"
              />
            </div>

            <div className="tuvi-field">
              <span className="tuvi-field__label">Loại lịch sinh</span>
              <SlidingPills
                id="tuvi-calmode-seg"
                value={formState.calendarMode}
                onChange={onCalendarModeChange}
                options={CALENDAR_MODE_OPTIONS}
                fullWidth
                ariaLabel="Chọn loại lịch ngày sinh"
              />
            </div>
          </div>

          <div className="tuvi-form__row tuvi-form__row--bottom">
            <div className="tuvi-date-grid" id="tuvi-date-picker">
              <div className="tuvi-field">
                <span className="tuvi-field__label">Ngày sinh</span>
                <BentoPicker
                  id="tuvi-day-picker"
                  value={clampedDay}
                  options={dayOptions}
                  variant="days"
                  renderSummary={() => `Ngày ${pad2Number(clampedDay)}`}
                  headerTitle={isLunar ? "Chọn Ngày Sinh Âm Lịch" : "Chọn Ngày Sinh Dương Lịch"}
                  ariaLabel="Chọn ngày sinh"
                  onChange={(val) => onDayChange?.(Number(val))}
                />
              </div>

              <div className="tuvi-field">
                <span className="tuvi-field__label">Tháng sinh</span>
                <BentoPicker
                  id="tuvi-month-picker"
                  value={formState.month}
                  options={monthOptions}
                  variant="months"
                  renderSummary={() => `Tháng ${pad2Number(formState.month)}`}
                  headerTitle={isLunar ? "Chọn Tháng Sinh Âm Lịch" : "Chọn Tháng Sinh Dương Lịch"}
                  ariaLabel="Chọn tháng sinh"
                  onChange={(val) => onMonthChange?.(Number(val))}
                />
              </div>

              <div className="tuvi-field">
                <span className="tuvi-field__label">Năm sinh</span>
                <BentoPicker
                  id="tuvi-year-picker"
                  value={formState.year}
                  options={yearOptions}
                  variant="years"
                  searchable
                  searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                  renderSummary={() => formatYearCanChiSummary(formState.year)}
                  headerTitle={isLunar ? "Chọn Năm Sinh Âm Lịch" : "Chọn Năm Sinh Dương Lịch"}
                  ariaLabel="Chọn năm sinh"
                  onChange={(val) => onYearChange?.(Number(val))}
                />
              </div>
            </div>

            <div className="tuvi-field">
              <span className="tuvi-field__label">Giờ sinh (12 Canh Giờ)</span>
              <BentoPicker
                id="tuvi-hour-picker"
                value={formState.hourChiIdx}
                options={hourOptions}
                variant="hours"
                align="right"
                renderSummary={() => hourSummary}
                headerTitle="Chọn 1 trong 12 Canh Giờ sinh"
                ariaLabel="Chọn giờ sinh"
                onChange={(val) => onHourChange?.(Number(val))}
              />
            </div>

            <div className="tuvi-field">
              <span className="tuvi-field__label">Năm xem hạn (Lưu Niên)</span>
              <div className="tuvi-control__year-picker">
                <button
                  type="button"
                  className="tuvi-year-stepper__btn"
                  id="tuvi-view-year-prev"
                  aria-label="Lùi 1 năm xem hạn"
                  title="Lùi 1 năm"
                  onClick={() => handleStepViewYear(-1)}
                >
                  <i className="ui-ico ui-ico--chev-left" aria-hidden="true" />
                </button>
                <BentoPicker
                  id="tuvi-view-year-picker"
                  value={formState.viewYear}
                  options={yearOptions}
                  variant="years"
                  searchable
                  searchPlaceholder={DEFAULT_YEAR_SEARCH_PLACEHOLDER}
                  align="right"
                  renderSummary={() => viewYearSummary}
                  headerTitle="Chọn Năm Xem Hạn (Lưu Niên)"
                  ariaLabel="Chọn năm xem hạn Lưu Niên"
                  onChange={(val) => onViewYearChange?.(Number(val))}
                />
                <button
                  type="button"
                  className="tuvi-year-stepper__btn"
                  id="tuvi-view-year-next"
                  aria-label="Tăng 1 năm xem hạn"
                  title="Tăng 1 năm"
                  onClick={() => handleStepViewYear(1)}
                >
                  <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          <div className="tuvi-form__footer">
            <label className="tuvi-check" id="tuvi-leap-wrap" hidden={!isLunar}>
              <input
                type="checkbox"
                id="tuvi-input-leap"
                checked={Boolean(formState.isLeap)}
                onChange={(e) => onLeapChange?.(e.target.checked)}
              />
              <span>Tháng Âm nhuận</span>
            </label>

            <div className="tuvi-form__submit-group">
              <button
                type="button"
                className="tuvi-btn tuvi-btn--ghost"
                id="tuvi-btn-today"
                onClick={onApplyToday}
              >
                <span>Giờ hiện tại</span>
              </button>
              <button type="submit" className="tuvi-btn tuvi-btn--primary" id="tuvi-btn-submit">
                <span>An Lá Số Ngay</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}

export default TuViToolbar;
