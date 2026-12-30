"use client";

import { useMemo } from "react";
import { BentoPicker, GenderToggle, SlidingPills } from "@/components/bento/index.js";
import {
  BRANCH_META,
  LUNAR_MONTH_META,
  MAX_YEAR,
  MIN_YEAR,
  REGIONS_LIST,
  SOLAR_MONTH_META,
} from "../utils/baziConstants.js";
import { getYearCanChi, pad2 } from "../utils/baziCalculator.js";

const CALENDAR_MODE_OPTIONS = [
  { value: "solar", label: "Dương lịch" },
  { value: "lunar", label: "Âm lịch" },
];

export function BaziToolbar({
  calendarMode,
  onCalendarModeChange,
  selectedDay,
  onDayChange,
  maxDays,
  selectedMonth,
  onMonthChange,
  selectedYear,
  onYearChange,
  selectedHourKey,
  onHourChange,
  selectedGender,
  onGenderChange,
  selectedLongitude,
  onLongitudeChange,
  subjectName,
  onSubjectNameChange,
  calPreviewPrefix,
  calPreviewValue,
  boundaryNotices = [],
  onApplyNow,
  onOpenSave,
  onOpenDrawer,
  onOpenShare,
  onOpenAi,
  onFillSelfProfile,
  profileFeedback,
  isAuthenticated,
  profileSubjects = [],
  activeSubjectKey = "",
  onSelectProfileSubject,
}) {
  const isLunar = calendarMode === "lunar";
  const suffix = isLunar ? "(ÂL)" : "(DL)";
  const totalDaySlots = isLunar ? 30 : 31;

  const dayOptions = useMemo(
    () =>
      Array.from({ length: totalDaySlots }, (_, idx) => {
        const d = idx + 1;
        return {
          value: d,
          label: String(d),
          disabled: d > maxDays,
        };
      }),
    [totalDaySlots, maxDays]
  );

  const monthOptions = useMemo(() => {
    const metaList = isLunar ? LUNAR_MONTH_META : SOLAR_MONTH_META;
    return Array.from({ length: 12 }, (_, idx) => ({
      value: idx + 1,
      label: `Tháng ${idx + 1}`,
      subLabel: metaList[idx] || "",
    }));
  }, [isLunar]);

  const yearOptions = useMemo(
    () =>
      Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, idx) => {
        const y = MIN_YEAR + idx;
        return {
          value: y,
          label: String(y),
          subLabel: getYearCanChi(y),
        };
      }),
    []
  );

  const hourOptions = useMemo(() => {
    const unknownOpt = {
      value: "unknown",
      label: "Chưa rõ giờ sinh",
      subLabel: "Lập Tam Trụ (3 cột)",
      fullRow: true,
      dashed: true,
    };
    const branches = BRANCH_META.map((b) => ({
      value: b.key,
      label: `Giờ ${b.name}`,
      subLabel: b.range,
    }));
    return [unknownOpt, ...branches];
  }, []);

  const regionOptions = useMemo(
    () =>
      REGIONS_LIST.map((r) => ({
        value: r.lon,
        label: r.label,
        subLabel: r.note,
      })),
    []
  );

  const hourObj = BRANCH_META.find((b) => b.key === selectedHourKey) || BRANCH_META[11];
  const hourSummaryText =
    selectedHourKey === "unknown"
      ? "Chưa rõ giờ (Tam Trụ)"
      : `Giờ ${hourObj.name} (${hourObj.range})`;

  return (
    <section className="bazi-card bazi-toolbar" aria-labelledby="bazi-main-heading">
      <header className="bazi-toolbar__head">
        <div className="bazi-toolbar__title-wrap">
          <span className="bazi-toolbar__eyebrow">
            <img
              src="/assets/icons/ying-yang-2.svg"
              alt=""
              aria-hidden="true"
              className="bazi-toolbar__eyebrow-icon icon"
            />
            <span>Tử Bình Mệnh Lý • Khuyết Mệnh &amp; Dụng Thần</span>
          </span>
          <h1 className="bazi-toolbar__title" id="bazi-main-heading">
            Lập Lá Số Bát Tự &amp; Cân Bằng Ngũ Hành
          </h1>
        </div>

        <div className="bazi-toolbar__quick-actions">
          <button
            type="button"
            className={`btn bazi-toolbar__profile-btn${profileFeedback?.filled ? " is-filled" : ""}`}
            id="bazi-profile-btn"
            onClick={onFillSelfProfile}
          >
            <span id="bazi-profile-label">{profileFeedback?.label || "Điền từ Hồ sơ"}</span>
          </button>

          <button
            type="button"
            className="btn bazi-toolbar__preset-btn"
            id="bazi-now-btn"
            onClick={onApplyNow}
          >
            <span className="bazi-toolbar__preset-icon-box" aria-hidden="true">
              <img src="/assets/icons/clock.svg" alt="" className="bazi-toolbar__preset-icon" />
            </span>
            <span>Lập theo Giờ hiện tại</span>
          </button>

          <button
            type="button"
            className="btn bazi-toolbar__profile-btn bazi-toolbar__ai-btn"
            id="bazi-ai-btn"
            onClick={onOpenAi}
          >
            <img
              src="/assets/icons/sparkle.svg"
              alt=""
              aria-hidden="true"
              className="bazi-toolbar__ai-icon"
            />
            <span>Hỏi AI luận sâu</span>
          </button>

          <button
            type="button"
            className="btn bazi-toolbar__profile-btn"
            id="bazi-save-btn"
            onClick={onOpenSave}
          >
            <span>Lưu lá số</span>
          </button>

          <button
            type="button"
            className="btn bazi-toolbar__profile-btn"
            id="bazi-saved-drawer-btn"
            onClick={onOpenDrawer}
          >
            <span>Lá số đã lưu</span>
          </button>

          <button
            type="button"
            className="btn bazi-toolbar__share-btn"
            id="bazi-share-btn"
            aria-haspopup="dialog"
            title="Chia sẻ lá số Bát Tự qua mạng xã hội hoặc sao chép liên kết"
            onClick={onOpenShare}
          >
            <span aria-hidden="true">
              <i className="ui-ico ui-ico--share" aria-hidden="true" />
            </span>
            <span id="bazi-share-label">Chia sẻ lá số</span>
          </button>
        </div>
      </header>

      {isAuthenticated && profileSubjects.length > 0 ? (
        <div className="bazi-toolbar__saved-bar" role="region" aria-label="Nạp nhanh từ Hồ sơ Bản mệnh">
          <span className="bazi-toolbar__saved-label">Nạp nhanh Hồ sơ:</span>
          <div className="bazi-toolbar__saved-chips">
            {profileSubjects.map((subj) => {
              const isActive = activeSubjectKey === subj.key;
              return (
                <button
                  key={subj.key}
                  type="button"
                  className={`bazi-toolbar__saved-chip${isActive ? " is-active" : ""}`}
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

      {/* Thanh chuyển nhanh Dương lịch / Âm lịch + Họ tên (tuỳ chọn) + Quy đổi */}
      <div className="bazi-toolbar__mode-bar">
        <div className="bazi-toolbar__mode-left">
          <span className="bazi-toolbar__mode-label">Loại lịch nhập:</span>
          <SlidingPills
            value={calendarMode}
            onChange={onCalendarModeChange}
            options={CALENDAR_MODE_OPTIONS}
            size="sm"
            ariaLabel="Chọn loại lịch nhập ngày sinh"
          />

          <label className="bazi-toolbar__name-field" htmlFor="bazi-subject-name">
            <span className="bazi-toolbar__mode-label">Họ tên:</span>
            <input
              id="bazi-subject-name"
              type="text"
              className="bazi-toolbar__name-input"
              value={subjectName}
              onChange={(e) => onSubjectNameChange?.(e.target.value)}
              placeholder="Tuỳ chọn (VD: Nguyễn Minh An)"
              maxLength={80}
              autoComplete="name"
            />
          </label>
        </div>

        <span className="bazi-toolbar__mode-preview" id="bazi-cal-preview">
          {calPreviewPrefix} <strong>{calPreviewValue}</strong>
        </span>
      </div>

      {/* Form 6 Cột Đồng Phẳng dùng Component BentoPicker & GenderToggle */}
      <div
        className="bazi-toolbar__form"
        id="bazi-input-form"
        role="group"
        aria-label="Thông số lập lá số Bát Tự"
      >
        {/* 1. Ngày sinh */}
        <div className="bazi-toolbar__field">
          <span className="bazi-toolbar__label" id="bazi-label-day">
            Ngày sinh {suffix}
          </span>
          <BentoPicker
            id="bazi-day-picker"
            value={selectedDay}
            onChange={(val) => onDayChange(Number(val))}
            options={dayOptions}
            variant="days"
            headerTitle={isLunar ? "Chọn ngày sinh Âm lịch" : "Chọn ngày sinh Dương lịch"}
            ariaLabel={`Ngày sinh ${suffix}`}
            renderSummary={() => `Ngày ${pad2(selectedDay)}`}
          />
        </div>

        {/* 2. Tháng sinh */}
        <div className="bazi-toolbar__field">
          <span className="bazi-toolbar__label" id="bazi-label-month">
            Tháng sinh {suffix}
          </span>
          <BentoPicker
            id="bazi-month-picker"
            value={selectedMonth}
            onChange={(val) => onMonthChange(Number(val))}
            options={monthOptions}
            variant="months"
            headerTitle={isLunar ? "Chọn tháng Âm lịch (1 – 12)" : "Chọn tháng Dương lịch (1 – 12)"}
            ariaLabel={`Tháng sinh ${suffix}`}
            renderSummary={() => `Tháng ${selectedMonth}`}
          />
        </div>

        {/* 3. Năm sinh */}
        <div className="bazi-toolbar__field">
          <span className="bazi-toolbar__label" id="bazi-label-year">
            Năm sinh {suffix}
          </span>
          <BentoPicker
            id="bazi-year-picker"
            value={selectedYear}
            onChange={(val) => onYearChange(Number(val))}
            options={yearOptions}
            variant="years"
            searchable
            searchPlaceholder="Gõ năm hoặc Can Chi (VD: 1987, Bính Ngọ)..."
            pageSize={12}
            ariaLabel={`Năm sinh ${suffix}`}
            renderSummary={() => `Năm ${selectedYear}`}
          />
        </div>

        {/* 4. Canh Giờ Sinh */}
        <div className="bazi-toolbar__field">
          <span className="bazi-toolbar__label" id="bazi-label-hour">
            Canh giờ sinh
          </span>
          <BentoPicker
            id="bazi-hour-picker"
            value={selectedHourKey}
            onChange={(val) => onHourChange(String(val))}
            options={hourOptions}
            variant="hours"
            headerTitle="Chọn Canh Giờ sinh hoặc Tam Trụ (Chưa rõ giờ)"
            ariaLabel="Chọn Canh giờ sinh"
            renderSummary={() => hourSummaryText}
          />
        </div>

        {/* 5. Giới tính */}
        <div className="bazi-toolbar__field">
          <span className="bazi-toolbar__label">Giới tính (An Đại Vận)</span>
          <GenderToggle
            value={selectedGender}
            onChange={onGenderChange}
            ariaLabel="Chọn giới tính"
          />
        </div>

        {/* 6. Khu vực sinh */}
        <div className="bazi-toolbar__field">
          <span className="bazi-toolbar__label" id="bazi-label-region">
            Nơi sinh (Giờ Mặt Trời)
          </span>
          <BentoPicker
            id="bazi-region-picker"
            value={selectedLongitude}
            onChange={(val) => onLongitudeChange(Number(val))}
            options={regionOptions}
            variant="list"
            align="right"
            headerTitle="Kinh độ hiệu chỉnh Chân Thái Dương Thời"
            ariaLabel="Chọn nơi sinh hiệu chỉnh giờ Mặt Trời"
          />
        </div>
      </div>

      {/* Ghi chú thông minh (Ranh giới Lập Xuân / Giờ Tý / Tam Trụ) */}
      {boundaryNotices.length > 0 ? (
        <div
          className="bazi-boundary-notice"
          id="bazi-boundary-notice"
          role="status"
          aria-live="polite"
        >
          {boundaryNotices.map((notice) => (
            <div key={notice.id} className="bazi-boundary-notice__item">
              <span className="bazi-boundary-notice__badge">{notice.badge}</span>
              <span>
                {notice.segments.map((seg, i) =>
                  seg.strong ? (
                    <strong key={i}>{seg.strong}</strong>
                  ) : (
                    <span key={i}>{seg.text}</span>
                  )
                )}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export default BaziToolbar;
