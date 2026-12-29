"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useAppNavigate as useNavigate } from "@/lib/navigation.jsx";
import { BentoPicker } from "./BentoPicker.jsx";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";
import {
  LunarEngine,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

const CAN_FALLBACK = [
  "Giáp",
  "Ất",
  "Bính",
  "Đinh",
  "Mậu",
  "Kỷ",
  "Canh",
  "Tân",
  "Nhâm",
  "Quý",
];
const CHI_FALLBACK = [
  "Tý",
  "Sửu",
  "Dần",
  "Mão",
  "Thìn",
  "Tỵ",
  "Ngọ",
  "Mùi",
  "Thân",
  "Dậu",
  "Tuất",
  "Hợi",
];

const SOLAR_MONTH_META = [
  "Đông • Sửu",
  "Xuân • Dần",
  "Xuân • Mão",
  "Xuân • Thìn",
  "Hạ • Tỵ",
  "Hạ • Ngọ",
  "Hạ • Mùi",
  "Thu • Thân",
  "Thu • Dậu",
  "Thu • Tuất",
  "Đông • Hợi",
  "Đông • Tý",
];

const LUNAR_MONTH_META = [
  "Giêng • Dần",
  "Xuân • Mão",
  "Xuân • Thìn",
  "Hạ • Tỵ",
  "Hạ • Ngọ",
  "Hạ • Mùi",
  "Thu • Thân",
  "Thu • Dậu",
  "Thu • Tuất",
  "Đông • Hợi",
  "Đông • Tý",
  "Chạp • Sửu",
];

const VI_SOLAR_MONTH_NAMES = [
  "",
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
  "Tháng Mười Hai",
];

const VI_LUNAR_MONTH_NAMES = [
  "",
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
  "Tháng Mười Một",
  "Tháng Chạp",
];

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

function getYearCanChi(year) {
  const can = LunarEngine?.THIEN_CAN || CAN_FALLBACK;
  const chi = LunarEngine?.DIA_CHI || CHI_FALLBACK;
  return `${can[(((year + 6) % 10) + 10) % 10]} ${chi[(((year + 8) % 12) + 12) % 12]}`;
}

function clampSolarDay(day, month, year) {
  const maxDays = new Date(year, month, 0).getDate();
  return Math.min(Math.max(1, Number(day) || 1), maxDays);
}

/**
 * ConverterModal — Hộp thoại Bento Đổi Ngày Âm ⇄ Dương 2 chiều chuẩn bản gốc v1.
 * - Quy đổi 2 chiều Dương lịch ↔ Âm lịch qua `LunarEngine` (Deterministic First, 0ms).
 * - Tích hợp 3 `BentoPicker` (Ngày, Tháng kèm mùa/Chi, Năm kèm Can Chi & tìm kiếm nhanh) + chế độ Tháng Nhuận.
 * - Hiển thị 2 thẻ đối chiếu Dương/Âm, 4 thẻ thông số (Can chi ngày, Can chi tháng, Nạp âm, Tiết khí & Trực),
 *   6 khung Giờ Hoàng Đạo + nút Về Hôm Nay & Xem chi tiết ngày (`/lich-ngay/YYYY-MM-DD`).
 */
export function ConverterModal({
  open = false,
  onClose,
  initialDate,
  disablePortal = false,
}) {
  const navigate = useNavigate();
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);

  const initialParts = useMemo(
    () => (initialDate ? getVietnamDateParts(initialDate) : readSsrAnchoredVietnamParts()),
    [initialDate]
  );

  const [convertMode, setConvertMode] = useState("solar2lunar");
  const [inputDay, setInputDay] = useState(initialParts.day);
  const [inputMonth, setInputMonth] = useState(initialParts.month);
  const [inputYear, setInputYear] = useState(
    Math.min(MAX_YEAR, Math.max(MIN_YEAR, initialParts.year))
  );
  const [isLeapInput, setIsLeapInput] = useState(false);

  // Sau khi mount trên trình duyệt, đồng bộ về ngày thực GMT+7 hiện tại nếu không khóa initialDate
  useEffect(() => {
    if (initialDate) return;
    const live = getVietnamDateParts();
    setInputDay(live.day);
    setInputMonth(live.month);
    setInputYear(Math.min(MAX_YEAR, Math.max(MIN_YEAR, live.year)));
    setIsLeapInput(false);
  }, [initialDate]);

  useDismissibleLayer({
    open,
    onClose,
    containerRef: dialogRef,
    initialFocusRef: closeBtnRef,
    closeOnEsc: true,
    closeOnOutsideClick: false,
    trapFocus: true,
    restoreFocus: true,
    htmlLockClass: "is-converter-modal-open",
  });

  // Đồng bộ thêm class khóa cuộn trên body để khớp 100% selector `body.is-converter-modal-open` trong _converter-modal.scss
  useEffect(() => {
    if (!open || typeof document === "undefined") return undefined;
    document.body.classList.add("is-converter-modal-open");
    return () => {
      document.body.classList.remove("is-converter-modal-open");
    };
  }, [open]);

  const isLunarMode = convertMode === "lunar2solar";

  // Kiểm tra tháng Âm đang chọn có tháng nhuận thực tế trong năm đó hay không
  const hasValidLeapForLunarInput = useMemo(() => {
    if (!isLunarMode) return false;
    return LunarEngine.getLunarMonthDays(inputMonth, inputYear, 1) > 0;
  }, [isLunarMode, inputMonth, inputYear]);

  const effectiveLeapFlag = isLunarMode && isLeapInput && hasValidLeapForLunarInput ? 1 : 0;

  const maxInputDays = useMemo(() => {
    if (!isLunarMode) {
      return new Date(inputYear, inputMonth, 0).getDate();
    }
    const lunarDays = LunarEngine.getLunarMonthDays(inputMonth, inputYear, effectiveLeapFlag);
    return lunarDays > 0 ? lunarDays : 30;
  }, [isLunarMode, inputYear, inputMonth, effectiveLeapFlag]);

  const safeInputDay = Math.min(Math.max(1, inputDay), maxInputDays);

  // Tính kết quả quy đổi Dương ⇄ Âm qua LunarEngine
  const conversion = useMemo(() => {
    let sDay = safeInputDay;
    let sMonth = inputMonth;
    let sYear = inputYear;

    if (isLunarMode) {
      let converted = LunarEngine.convertLunar2Solar(
        safeInputDay,
        inputMonth,
        inputYear,
        effectiveLeapFlag
      );
      if (!converted || !converted.sDay) {
        converted = LunarEngine.convertLunar2Solar(safeInputDay, inputMonth, inputYear, 0);
      }
      if (converted && converted.sDay > 0) {
        sDay = converted.sDay;
        sMonth = converted.sMonth;
        sYear = converted.sYear;
      } else {
        const fallback = getVietnamDateParts();
        sDay = fallback.day;
        sMonth = fallback.month;
        sYear = fallback.year;
      }
    } else {
      sDay = clampSolarDay(safeInputDay, inputMonth, inputYear);
    }

    const info = LunarEngine.getFullDayInfo(sDay, sMonth, sYear, 9);
    const isoDate = `${sYear}-${pad2(sMonth)}-${pad2(sDay)}`;

    return {
      sDay,
      sMonth,
      sYear,
      isoDate,
      info,
    };
  }, [isLunarMode, safeInputDay, inputMonth, inputYear, effectiveLeapFlag]);

  const { sDay, sMonth, sYear, isoDate, info } = conversion;

  const dayOptions = useMemo(
    () =>
      Array.from({ length: maxInputDays }, (_, idx) => {
        const d = idx + 1;
        return {
          value: d,
          label: pad2(d),
        };
      }),
    [maxInputDays]
  );

  const monthOptions = useMemo(() => {
    const metaList = isLunarMode ? LUNAR_MONTH_META : SOLAR_MONTH_META;
    return Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      return {
        value: m,
        label: `Tháng ${pad2(m)}`,
        subLabel: metaList[idx] || "",
      };
    });
  }, [isLunarMode]);

  const yearOptions = useMemo(() => {
    const list = [];
    for (let y = MIN_YEAR; y <= MAX_YEAR; y += 1) {
      list.push({
        value: y,
        label: String(y),
        subLabel: getYearCanChi(y),
      });
    }
    return list;
  }, []);

  const switchConvertMode = useCallback(
    (nextMode) => {
      if (nextMode === convertMode) return;
      if (nextMode === "lunar2solar") {
        setInputDay(info.lunarDay);
        setInputMonth(info.lunarMonth);
        setInputYear(Math.min(MAX_YEAR, Math.max(MIN_YEAR, info.lunarYear)));
        setIsLeapInput(Boolean(info.lunarLeap));
      } else {
        setInputDay(sDay);
        setInputMonth(sMonth);
        setInputYear(Math.min(MAX_YEAR, Math.max(MIN_YEAR, sYear)));
        setIsLeapInput(false);
      }
      setConvertMode(nextMode);
    },
    [convertMode, info, sDay, sMonth, sYear]
  );

  const handleToggleLeap = () => {
    if (!isLunarMode) return;
    if (!hasValidLeapForLunarInput) {
      setIsLeapInput(false);
      return;
    }
    setIsLeapInput((prev) => !prev);
  };

  const handleResetToday = () => {
    const nowParts = getVietnamDateParts();
    if (convertMode === "solar2lunar") {
      setInputDay(nowParts.day);
      setInputMonth(nowParts.month);
      setInputYear(Math.min(MAX_YEAR, Math.max(MIN_YEAR, nowParts.year)));
      setIsLeapInput(false);
    } else {
      const lunarToday = LunarEngine.convertSolar2Lunar(
        nowParts.day,
        nowParts.month,
        nowParts.year
      );
      setInputDay(lunarToday.lunarDay);
      setInputMonth(lunarToday.lunarMonth);
      setInputYear(Math.min(MAX_YEAR, Math.max(MIN_YEAR, lunarToday.lunarYear)));
      setIsLeapInput(Boolean(lunarToday.lunarLeap));
    }
  };

  const navigateAndClose = (targetHref) => {
    onClose?.();
    navigate(targetHref);
  };

  if (!open) {
    return null;
  }

  const leapChecked = isLunarMode ? Boolean(effectiveLeapFlag) : Boolean(info.lunarLeap);
  const leapStatusText = !isLunarMode
    ? info.lunarLeap
      ? "Tự động (Tháng nhuận)"
      : "Tự động (Tháng thường)"
    : !hasValidLeapForLunarInput
      ? "Năm này không nhuận tháng này"
      : effectiveLeapFlag
        ? "Đang chọn: Tháng Nhuận"
        : "Tính theo: Tháng thường";

  const dayFortuneSub =
    info.fortuneStatus === "good"
      ? "Ngày Hoàng Đạo"
      : info.fortuneStatus === "bad"
        ? "Ngày Hắc Đạo"
        : "Ngày Bình Thường";

  const dayFortunePillText =
    info.fortuneStatus === "good"
      ? "Ngày Hoàng Đạo (Tốt)"
      : info.fortuneStatus === "bad"
        ? "Ngày Hắc Đạo (Xấu)"
        : "Ngày Bình Thường";

  const dmyStr = `${pad2(sDay)}/${pad2(sMonth)}/${sYear}`;
  const monthHref = `/lich-thang/${sYear}/${pad2(sMonth)}`;
  const dayHref = `/lich-ngay/${isoDate}`;

  const statCards = [
    {
      key: "day-canchi",
      href: dayHref,
      title: `Mở trang Chi Tiết Ngày ${dmyStr} (${info.dayCanChi})`,
      label: "Can chi ngày",
      value: info.dayCanChi,
      sub: dayFortuneSub,
      zodiacSrc: `/assets/icons/zodiac/${info.zodiacFile}.svg`,
    },
    {
      key: "month-canchi",
      href: monthHref,
      title: `Mở Lịch Tháng ${pad2(sMonth)}/${sYear} (${info.monthCanChi})`,
      label: "Can chi tháng",
      value: info.monthCanChi,
      sub: `${VI_LUNAR_MONTH_NAMES[info.lunarMonth] || `Tháng ${info.lunarMonth}`} (${
        info.isFullMonth ? "Đủ" : "Thiếu"
      })`,
      zodiacSrc: `/assets/icons/zodiac/${info.monthZodiacFile}.svg`,
    },
    {
      key: "day-napam",
      href: dayHref,
      title: `Xem chi tiết Mệnh ngày ${info.dayNapAm} (${dmyStr})`,
      label: "Mệnh ngày (Nạp âm)",
      value: info.dayNapAm,
      sub: info.elementInfo?.label || "",
      elementIconSrc: `/assets/icons/${info.elementInfo?.icon || "earth.svg"}`,
    },
    {
      key: "solar-term",
      href: dayHref,
      title: `Xem Tiết ${info.solarTerm} & Trực ${info.trucObj?.name || ""} (${dmyStr})`,
      label: "Tiết khí & Trực",
      value: info.solarTerm,
      sub: info.trucObj ? `Trực ${info.trucObj.name} • ${info.trucObj.short}` : "",
      elementIconSrc: "/assets/icons/sparkle.svg",
    },
  ];

  const modalNode = (
    <div
      className="converter-modal"
      id="converter-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="converter-modal-title"
      data-convert-mode={convertMode}
    >
      <div
        className="converter-modal__backdrop"
        id="converter-modal-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />

      <div ref={dialogRef} className="converter-modal__dialog" role="document">
        <header className="converter-modal__header">
          <div className="converter-modal__title-wrap">
            <span className="converter-modal__badge">
              <img
                src="/assets/icons/sparkle.svg"
                alt=""
                aria-hidden="true"
                className="converter-modal__badge-icon"
              />
              <span>Tiện ích Vạn Niên</span>
            </span>
            <h2 className="converter-modal__title" id="converter-modal-title">
              Đổi Ngày Âm <i className="ui-ico ui-ico--swap" aria-hidden="true" /> Dương
            </h2>
          </div>

          <div
            className="segmented-control converter-modal__tabs"
            id="converter-mode-tabs"
            role="tablist"
            aria-label="Chọn chiều quy đổi lịch"
            style={{
              "--seg-count": 2,
              "--seg-index": isLunarMode ? 1 : 0,
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={!isLunarMode}
              className={`segmented-control__item converter-modal__tab${
                !isLunarMode ? " is-active" : ""
              }`}
              data-convert-mode="solar2lunar"
              id="tab-solar2lunar"
              onClick={() => switchConvertMode("solar2lunar")}
            >
              <span>Dương lịch</span>
              <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
              <span>Âm lịch</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isLunarMode}
              className={`segmented-control__item converter-modal__tab${
                isLunarMode ? " is-active" : ""
              }`}
              data-convert-mode="lunar2solar"
              id="tab-lunar2solar"
              onClick={() => switchConvertMode("lunar2solar")}
            >
              <span>Âm lịch</span>
              <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
              <span>Dương lịch</span>
            </button>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="converter-modal__close-btn"
            id="converter-modal-close"
            aria-label="Đóng hộp thoại đổi ngày"
            title="Đóng (Esc)"
            onClick={onClose}
          >
            <i className="ui-ico ui-ico--close" aria-hidden="true" />
          </button>
        </header>

        <div className="converter-modal__control-bar">
          <div className="converter-modal__pickers">
            <div className="converter-modal__field">
              <span className="converter-modal__label" id="conv-day-label">
                {isLunarMode ? "Ngày Âm" : "Ngày Dương"}
              </span>
              <BentoPicker
                id="conv-day-dropdown"
                className="converter-modal__picker"
                variant="days"
                value={safeInputDay}
                options={dayOptions}
                onChange={(val) => setInputDay(Number(val))}
                headerTitle={
                  isLunarMode
                    ? `Chọn ngày Âm lịch (01 – ${pad2(maxInputDays)})`
                    : `Chọn ngày Dương lịch (01 – ${pad2(maxInputDays)})`
                }
                ariaLabel="Chọn ngày"
                renderSummary={() => (
                  <span className="converter-modal__summary-main">
                    <img
                      src="/assets/icons/calendar.svg"
                      alt=""
                      aria-hidden="true"
                      className="converter-modal__summary-icon icon"
                    />
                    <span id="conv-day-text">Ngày {pad2(safeInputDay)}</span>
                  </span>
                )}
              />
            </div>

            <div className="converter-modal__field">
              <span className="converter-modal__label" id="conv-month-label">
                {isLunarMode ? "Tháng Âm" : "Tháng Dương"}
              </span>
              <BentoPicker
                id="conv-month-dropdown"
                className="converter-modal__picker"
                variant="months"
                value={inputMonth}
                options={monthOptions}
                onChange={(val) => {
                  const nextMonth = Number(val);
                  setInputMonth(nextMonth);
                  if (isLunarMode && LunarEngine.getLunarMonthDays(nextMonth, inputYear, 1) === 0) {
                    setIsLeapInput(false);
                  }
                }}
                headerTitle={
                  isLunarMode
                    ? "Chọn tháng Âm lịch (1 – 12)"
                    : "Chọn tháng Dương lịch (1 – 12)"
                }
                ariaLabel="Chọn tháng"
                renderSummary={() => (
                  <span className="converter-modal__summary-main">
                    <img
                      src="/assets/icons/calendarCheck.svg"
                      alt=""
                      aria-hidden="true"
                      className="converter-modal__summary-icon icon"
                    />
                    <span id="conv-month-text">Tháng {pad2(inputMonth)}</span>
                  </span>
                )}
              />
            </div>

            <div className="converter-modal__field">
              <span className="converter-modal__label" id="conv-year-label">
                Năm tra cứu
              </span>
              <BentoPicker
                id="conv-year-dropdown"
                className="converter-modal__picker"
                variant="years"
                align="right"
                searchable={true}
                searchPlaceholder="Gõ năm hoặc Can Chi (vd: 1987, Bính Ngọ)..."
                pageSize={12}
                value={inputYear}
                options={yearOptions}
                onChange={(val) => {
                  const nextYear = Number(val);
                  setInputYear(nextYear);
                  if (isLunarMode && LunarEngine.getLunarMonthDays(inputMonth, nextYear, 1) === 0) {
                    setIsLeapInput(false);
                  }
                }}
                ariaLabel="Chọn năm"
                renderSummary={() => (
                  <span className="converter-modal__summary-main">
                    <img
                      src="/assets/icons/clock.svg"
                      alt=""
                      aria-hidden="true"
                      className="converter-modal__summary-icon icon"
                    />
                    <span id="conv-year-text">Năm {inputYear}</span>
                  </span>
                )}
              />
            </div>

            <div className="converter-modal__field" id="conv-leap-field">
              <span className="converter-modal__label" id="conv-leap-label">
                Chế độ tháng Âm
              </span>
              <button
                type="button"
                className={`converter-modal__leap-toggle${
                  !isLunarMode || !hasValidLeapForLunarInput
                    ? " is-disabled"
                    : leapChecked
                      ? " is-active"
                      : ""
                }`}
                id="conv-leap-toggle-btn"
                aria-pressed={leapChecked}
                onClick={handleToggleLeap}
                title={
                  !isLunarMode
                    ? "Chỉ dùng khi đổi từ Âm lịch sang Dương lịch"
                    : !hasValidLeapForLunarInput
                      ? "Tháng Âm đang chọn không có tháng nhuận trong năm này"
                      : "Bấm để chuyển đổi giữa Tháng thường và Tháng nhuận"
                }
              >
                <input
                  type="checkbox"
                  id="conv-leap-checkbox"
                  className="converter-modal__checkbox"
                  tabIndex={-1}
                  aria-hidden="true"
                  readOnly
                  checked={leapChecked}
                />
                <span className="converter-modal__leap-text" id="conv-leap-status-text">
                  {leapStatusText}
                </span>
              </button>
            </div>
          </div>
        </div>

        <section className="converter-modal__bento-body" aria-live="polite">
          <div className="converter-modal__hero-compare">
            <article className="converter-modal__date-card converter-modal__date-card--solar">
              <div className="converter-modal__date-top">
                <span className="converter-modal__date-tag">Dương lịch</span>
                <span className="converter-modal__date-badge" id="conv-res-weekday">
                  {info.bilingualWeekday}
                </span>
              </div>
              <strong className="converter-modal__date-num" id="conv-res-solar">
                {dmyStr}
              </strong>
              <span className="converter-modal__date-sub" id="conv-res-solar-full">
                {VI_SOLAR_MONTH_NAMES[sMonth]} ({info.solarMonthEnLabel}) • Năm {sYear}
              </span>
              <img
                src="/assets/icons/calendar.svg"
                alt=""
                aria-hidden="true"
                className="converter-modal__date-watermark"
              />
            </article>

            <button
              type="button"
              className="converter-modal__swap-btn"
              id="conv-swap-direction-btn"
              title="Đảo chiều quy đổi Âm Dương"
              aria-label="Đảo chiều quy đổi Âm Dương"
              onClick={() =>
                switchConvertMode(isLunarMode ? "solar2lunar" : "lunar2solar")
              }
            >
              <i className="ui-ico ui-ico--swap" aria-hidden="true" />
            </button>

            <article className="converter-modal__date-card converter-modal__date-card--lunar">
              <div className="converter-modal__date-top">
                <span className="converter-modal__date-tag" id="conv-res-lunar-tag">
                  Âm lịch • {info.isFullMonth ? "Tháng Đủ" : "Tháng Thiếu"}
                  {info.lunarLeap ? " • Nhuận" : ""}
                </span>
                <span
                  className="converter-modal__date-badge converter-modal__date-badge--primary"
                  id="conv-res-year-canchi"
                >
                  Năm {info.yearCanChi}
                </span>
              </div>
              <strong className="converter-modal__date-num" id="conv-res-lunar">
                {pad2(info.lunarDay)}/{pad2(info.lunarMonth)}/{info.lunarYear}
              </strong>
              <span className="converter-modal__date-sub" id="conv-res-year-napam">
                Mệnh năm: {info.yearNapAm}
              </span>
              <img
                src={`/assets/icons/zodiac/${info.yearZodiacFile}.svg`}
                alt=""
                aria-hidden="true"
                className="converter-modal__date-zodiac"
                id="conv-res-year-zodiac"
              />
            </article>
          </div>

          <div className="converter-modal__stats-grid">
            {statCards.map((card) => (
              <article
                key={card.key}
                role="link"
                tabIndex={0}
                title={card.title}
                aria-label={card.title}
                className="converter-modal__stat-card"
                onClick={() => navigateAndClose(card.href)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    navigateAndClose(card.href);
                  }
                }}
              >
                <div
                  className={`converter-modal__stat-icon-box${
                    card.elementIconSrc ? " converter-modal__stat-icon-box--element" : ""
                  }`}
                >
                  {card.zodiacSrc ? (
                    <img
                      src={card.zodiacSrc}
                      alt=""
                      aria-hidden="true"
                      className="converter-modal__stat-zodiac"
                    />
                  ) : (
                    <img
                      src={card.elementIconSrc}
                      alt=""
                      aria-hidden="true"
                      className="converter-modal__stat-element-icon"
                    />
                  )}
                </div>

                <div className="converter-modal__stat-content">
                  <span className="converter-modal__stat-label">{card.label}</span>
                  <strong className="converter-modal__stat-value">{card.value}</strong>
                  <span className="converter-modal__stat-sub">{card.sub}</span>
                </div>

                {card.zodiacSrc ? (
                  <img
                    src={card.zodiacSrc}
                    alt=""
                    aria-hidden="true"
                    className="converter-modal__stat-bg-zodiac"
                  />
                ) : null}
              </article>
            ))}
          </div>

          <div className="converter-modal__hours-section">
            <div className="converter-modal__hours-head">
              <div className="converter-modal__hours-title-group">
                <span
                  className="converter-modal__fortune-pill"
                  id="conv-res-fortune-pill"
                  data-fortune={info.fortuneStatus || "normal"}
                >
                  <span className="converter-modal__fortune-dot" aria-hidden="true" />
                  <span id="conv-res-fortune-title">{dayFortunePillText}</span>
                </span>
                <h3 className="converter-modal__hours-heading">
                  6 Khung Giờ Hoàng Đạo Trong Ngày
                </h3>
              </div>
              <span className="converter-modal__hours-note">
                Chọn giờ lành để xuất hành, khai trương, cầu tài
              </span>
            </div>

            <div className="converter-modal__hours-grid" id="conv-res-hours-grid">
              {(info.goodHourCards || []).map((card) => {
                const shortName = String(card.hourCanChi || "").replace(/^Giờ\s+/i, "");
                return (
                  <article
                    key={`${card.hourCanChi}-${card.range}`}
                    className="converter-modal__hour-card"
                    title={`Giờ Hoàng Đạo: ${card.hourCanChi} (${card.range})`}
                  >
                    <div className="converter-modal__hour-top">
                      <span className="converter-modal__hour-dot" aria-hidden="true" />
                      <strong className="converter-modal__hour-name">{shortName}</strong>
                    </div>
                    <span className="converter-modal__hour-time">{card.range}</span>
                    <img
                      src={`/assets/icons/zodiac/${card.icon}`}
                      alt=""
                      aria-hidden="true"
                      className="converter-modal__hour-zodiac"
                    />
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        <footer className="converter-modal__footer">
          <button
            type="button"
            className="btn converter-modal__today-btn"
            id="conv-btn-today"
            onClick={handleResetToday}
          >
            <img src="/assets/icons/calendar.svg" alt="" aria-hidden="true" className="icon" />
            <span>Về Hôm Nay</span>
          </button>

          <button
            type="button"
            className="btn converter-modal__jump-btn"
            id="conv-btn-jump"
            onClick={() => navigateAndClose(dayHref)}
          >
            <span>Xem chi tiết ngày này trên Lịch</span>
            <span aria-hidden="true">
              <i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
            </span>
          </button>
        </footer>
      </div>
    </div>
  );

  if (disablePortal || typeof document === "undefined") {
    return modalNode;
  }

  return createPortal(modalNode, document.body);
}

export default ConverterModal;
