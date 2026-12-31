"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BentoModal,
  BentoPicker,
  GenderToggle,
  SlidingPills,
} from "@/components/bento/index.js";
import { LunarEngine } from "@/services/enginesClient.js";
import { BRANCHES, HOUR_RANGES, calculateTrungTang } from "../utils/dungsu-engine.js";

function pad2(n) {
  return String(n ?? "").padStart(2, "0");
}

function getDaysInSolarMonth(year, month) {
  return new Date(Number(year), Number(month), 0).getDate();
}

const INPUT_MODE_OPTIONS = [
  { value: "solar", label: "Dương lịch (tự quy đổi)" },
  { value: "lunar", label: "Nhập trực tiếp Âm lịch" },
];

const HOUR_OPTIONS = BRANCHES.map((br, idx) => ({
  value: idx,
  label: `Giờ ${br}`,
  subLabel: HOUR_RANGES[idx],
}));

const MONTH_SOLAR_OPTIONS = Array.from({ length: 12 }, (_, idx) => ({
  value: idx + 1,
  label: `Tháng ${pad2(idx + 1)}`,
  shortLabel: `T${pad2(idx + 1)}`,
}));

const MONTH_LUNAR_OPTIONS = Array.from({ length: 12 }, (_, idx) => ({
  value: idx + 1,
  label: `Tháng ${idx + 1} ÂL`,
  shortLabel: `Tháng ${idx + 1}`,
}));

const DAY_LUNAR_OPTIONS = Array.from({ length: 30 }, (_, idx) => ({
  value: idx + 1,
  label: `Ngày ${pad2(idx + 1)} ÂL`,
  shortLabel: pad2(idx + 1),
}));

const AGE_OPTIONS = Array.from({ length: 120 }, (_, idx) => ({
  value: idx + 1,
  label: `${idx + 1} tuổi mụ`,
  shortLabel: String(idx + 1),
}));

const BIRTH_YEAR_OPTIONS = Array.from({ length: 131 }, (_, idx) => {
  const y = 2030 - idx;
  return { value: y, label: `Năm ${y}`, shortLabel: String(y) };
});

const DEATH_YEAR_OPTIONS = Array.from({ length: 131 }, (_, idx) => {
  const y = 2050 - idx;
  return { value: y, label: `Năm ${y}`, shortLabel: String(y) };
});

const PALACE_GLOSSARY = Object.freeze({
  nhap_mo: {
    key: "nhap_mo",
    title: "Nhập Mộ — Nhóm Tứ Mộ (Thìn • Tuất • Sửu • Mùi)",
    badge: "Cung Cát Hòa • Hóa giải",
    groupName: "Tứ Mộ (Thổ)",
    meaning:
      "Tứ Mộ gồm 4 địa chi Thìn, Tuất, Sửu, Mùi. Trong phép bấm đốt hiếu sự cổ truyền, các mốc rơi vào cung Nhập Mộ tượng trưng cho sự an nghỉ trọn vẹn, mồ yên mả đẹp.",
    role:
      "Cung Nhập Mộ thường được xem là điểm cân bằng tích cực; khi xuất hiện 1–2 cung Nhập Mộ cùng lúc với cung Trùng, dân gian quan niệm có tác dụng tiết chế và hóa giải đáng kể.",
    guidance:
      "Gia đình yên tâm tổ chức lễ tang trang nghiêm, chu đáo, giữ tinh thần bình tĩnh và chăm lo sức khỏe người thân trong những ngày hậu sự.",
  },
  thien_di: {
    key: "thien_di",
    title: "Thiên Di — Nhóm Tứ Sinh (Dần • Thân • Tỵ • Hợi)",
    badge: "Cung Bình Hòa • Thanh thản",
    groupName: "Tứ Sinh (Dịch Mã)",
    meaning:
      "Tứ Sinh gồm 4 địa chi Dần, Thân, Tỵ, Hợi. Trong phép tính Trùng Tang, cung Thiên Di mang nghĩa chuyển dịch, rời đi nhẹ nhàng và không phạm Trùng.",
    role:
      "Đây là cung trung tính – thanh thản, cho thấy người đã khuất ra đi tự nhiên theo quy luật sinh tử, không vướng bận hay gây lo ngại.",
    guidance:
      "Nên chọn khung giờ khâm liệm, di quan và hạ huyệt phù hợp điều kiện thực tế của gia đình, kết hợp đọc kinh cầu siêu hoặc tưởng niệm ấm cúng.",
  },
  trung_tang: {
    key: "trung_tang",
    title: "Trùng Tang — Nhóm Tứ Chính (Tý • Ngọ • Mão • Dậu)",
    badge: "Cung Cần Lưu Tâm",
    groupName: "Tứ Chính",
    meaning:
      "Tứ Chính gồm 4 địa chi Tý, Ngọ, Mão, Dậu. Trong tập quán dân gian, khi mốc tuổi, tháng, ngày hoặc giờ rơi vào nhóm này thường gọi là cung Trùng Tang.",
    role:
      "Cần xét tổng thể cả 4 cung thay vì chỉ nhìn 1 cung riêng lẻ (nếu có cung Nhập Mộ đi kèm thì mức độ đã giảm nhẹ nhiều). Phép tính này là tư liệu văn hóa cổ truyền, không phải lời khẳng định định mệnh.",
    guidance:
      "Tuyệt đối không hoang mang hay tin vào các dịch vụ hù dọa tốn kém. Gia đình chỉ cần cẩn trọng chọn ngày giờ an táng tránh Sát Chủ – Thọ Tử, giữ nếp sống hiếu thuận và làm việc thiện hồi hướng công đức cho người đã khuất.",
  },
});

const STEP_EXPLANATIONS = Object.freeze({
  "Cung Tuổi mụ":
    "Khởi đếm hàng chục tuổi mụ tại cung Dần (Nam, đi thuận) hoặc cung Thân (Nữ, đi nghịch), sau đó đi tiếp số lẻ từng năm để định vị cung Tuổi.",
  "Cung Tháng mất (ÂL)":
    "Từ cung liền kề sau cung Tuổi, tiếp tục bấm theo chiều Nam thuận / Nữ nghịch đúng số Tháng mất theo Âm lịch (1–12).",
  "Cung Ngày mất (ÂL)":
    "Từ cung Tháng mất, nhảy sang cung kế tiếp và đếm đúng số Ngày mất theo Âm lịch (1–30) để xác định cung Ngày.",
  "Cung Giờ mất":
    "Từ cung Ngày mất, nhảy sang cung kế tiếp và đếm theo thứ tự 12 canh giờ (Tý = 1 .. Hợi = 12) để định vị cung Giờ mất.",
});

/**
 * TrungTangPanel — Chế độ 2: Bấm Đốt Tính Trùng Tang (Hiếu sự).
 * - Mặc định nhập theo Dương lịch và dùng LunarEngine tự động quy đổi sang Ngày/Tháng Âm lịch & Tuổi Mụ chuẩn.
 * - Giữ chế độ phụ Nhập trực tiếp Âm lịch (100% dùng BentoPicker đồng bộ, không input type="number").
 * - Hỗ trợ phản hồi highlight kết quả + cuộn mượt trên Mobile + BentoModal giải nghĩa từng cung/nhãn.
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
  const [inputMode, setInputMode] = useState("solar"); // "solar" | "lunar"

  // State chế độ Dương lịch mặc định: Sinh 1952, mất 23/12/2026 DL (= 15/11/2026 ÂL, 75 tuổi mụ)
  const [birthSolarYear, setBirthSolarYear] = useState(1952);
  const [useExactBirthDate, setUseExactBirthDate] = useState(false);
  const [birthSolarMonth, setBirthSolarMonth] = useState(6);
  const [birthSolarDay, setBirthSolarDay] = useState(15);

  const [deathSolarYear, setDeathSolarYear] = useState(2026);
  const [deathSolarMonth, setDeathSolarMonth] = useState(12);
  const [deathSolarDay, setDeathSolarDay] = useState(23);

  const [isResultPulsing, setIsResultPulsing] = useState(false);
  const [activeTermModal, setActiveTermModal] = useState(null);

  const resultCardRef = useRef(null);
  const pulseTimerRef = useRef(null);

  const birthDayOptions = useMemo(() => {
    const maxD = getDaysInSolarMonth(birthSolarYear, birthSolarMonth);
    return Array.from({ length: maxD }, (_, idx) => ({
      value: idx + 1,
      label: `Ngày ${pad2(idx + 1)}`,
      shortLabel: pad2(idx + 1),
    }));
  }, [birthSolarYear, birthSolarMonth]);

  const deathDayOptions = useMemo(() => {
    const maxD = getDaysInSolarMonth(deathSolarYear, deathSolarMonth);
    return Array.from({ length: maxD }, (_, idx) => ({
      value: idx + 1,
      label: `Ngày ${pad2(idx + 1)}`,
      shortLabel: pad2(idx + 1),
    }));
  }, [deathSolarYear, deathSolarMonth]);

  const safeBirthDay = Math.min(birthSolarDay, birthDayOptions.length);
  const safeDeathDay = Math.min(deathSolarDay, deathDayOptions.length);

  // Tự động quy đổi Dương lịch -> Âm lịch & Tuổi Mụ chuẩn qua LunarEngine
  const solarConversion = useMemo(() => {
    const deathInfo = LunarEngine.getFullDayInfo(
      safeDeathDay,
      deathSolarMonth,
      deathSolarYear,
      9
    );
    let birthLunarYear = Number(birthSolarYear) || 1952;
    let birthNote = `Năm ${birthLunarYear}`;

    if (useExactBirthDate) {
      const birthInfo = LunarEngine.getFullDayInfo(
        safeBirthDay,
        birthSolarMonth,
        birthSolarYear,
        9
      );
      birthLunarYear = birthInfo?.lunarYear || birthLunarYear;
      birthNote =
        birthLunarYear < birthSolarYear
          ? `${pad2(safeBirthDay)}/${pad2(birthSolarMonth)}/${birthSolarYear} DL (trước Tết → ${birthLunarYear} ÂL)`
          : `${pad2(safeBirthDay)}/${pad2(birthSolarMonth)}/${birthSolarYear} DL (${birthLunarYear} ÂL)`;
    }

    const deathLunarYear = deathInfo?.lunarYear || deathSolarYear;
    const rawTuoiMu = deathLunarYear - birthLunarYear + 1;
    const isInvalidOrder = rawTuoiMu < 1;
    const computedTuoiMu = Math.max(1, Math.min(120, rawTuoiMu));
    const computedLunarMonth = Math.max(1, Math.min(12, Math.abs(deathInfo?.lunarMonth || 1)));
    const computedLunarDay = Math.max(1, Math.min(30, deathInfo?.lunarDay || 1));

    return {
      birthLunarYear,
      birthNote,
      deathLunarYear,
      deathYearCanChi: deathInfo?.yearCanChi || "",
      deathLunarMonth: computedLunarMonth,
      deathLunarDay: computedLunarDay,
      deathLunarLeap: Boolean(deathInfo?.lunarLeap),
      tuoiMu: computedTuoiMu,
      isInvalidOrder,
      deathSolarStr: `${pad2(safeDeathDay)}/${pad2(deathSolarMonth)}/${deathSolarYear}`,
      deathLunarStr: `${pad2(computedLunarDay)}/${pad2(computedLunarMonth)}/${deathLunarYear}${
        deathInfo?.lunarLeap ? " (Nhuận)" : ""
      } ÂL`,
    };
  }, [
    birthSolarYear,
    useExactBirthDate,
    birthSolarMonth,
    safeBirthDay,
    deathSolarYear,
    deathSolarMonth,
    safeDeathDay,
  ]);

  // Đồng bộ kết quả quy đổi sang DungSuView (phục vụ Chia sẻ & Hỏi AI Luận Sâu)
  useEffect(() => {
    if (inputMode !== "solar") return;
    const nextAgeStr = String(solarConversion.tuoiMu);
    const nextMonthStr = String(solarConversion.deathLunarMonth);
    const nextDayStr = String(solarConversion.deathLunarDay);

    if (String(tuoiMu) !== nextAgeStr) onChangeTuoiMu?.(nextAgeStr);
    if (String(deathMonth) !== nextMonthStr) onChangeDeathMonth?.(nextMonthStr);
    if (String(deathDay) !== nextDayStr) onChangeDeathDay?.(nextDayStr);
  }, [
    inputMode,
    solarConversion.tuoiMu,
    solarConversion.deathLunarMonth,
    solarConversion.deathLunarDay,
    tuoiMu,
    deathMonth,
    deathDay,
    onChangeTuoiMu,
    onChangeDeathMonth,
    onChangeDeathDay,
  ]);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const effectiveTuoiMu =
    inputMode === "solar" ? solarConversion.tuoiMu : Math.max(1, Math.min(120, Number(tuoiMu) || 75));
  const effectiveDeathMonth =
    inputMode === "solar"
      ? solarConversion.deathLunarMonth
      : Math.max(1, Math.min(12, Number(deathMonth) || 1));
  const effectiveDeathDay =
    inputMode === "solar"
      ? solarConversion.deathLunarDay
      : Math.max(1, Math.min(30, Number(deathDay) || 1));

  const result = useMemo(
    () =>
      calculateTrungTang({
        gender,
        tuoiMu: effectiveTuoiMu,
        deathMonth: effectiveDeathMonth,
        deathDay: effectiveDeathDay,
        deathHourIdx: Number(deathHourIdx) || 0,
      }),
    [gender, effectiveTuoiMu, effectiveDeathMonth, effectiveDeathDay, deathHourIdx]
  );

  const triggerResultFeedback = () => {
    if (pulseTimerRef.current) window.clearTimeout(pulseTimerRef.current);
    setIsResultPulsing(true);
    pulseTimerRef.current = window.setTimeout(() => {
      setIsResultPulsing(false);
      pulseTimerRef.current = null;
    }, 950);

    if (typeof window !== "undefined" && window.innerWidth < 992) {
      resultCardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    triggerResultFeedback();
  };

  const openPalaceModal = (palaceKey, stepContext = null) => {
    const base = PALACE_GLOSSARY[palaceKey] || PALACE_GLOSSARY.thien_di;
    setActiveTermModal({
      ...base,
      stepContext,
    });
  };

  return (
    <section className="ds-tt-workspace" aria-label="Công cụ tính Trùng Tang">
      {/* Trái: Form nhập thông tin người mất */}
      <article className="ds-card ds-tt-form-card">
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
            <span className="ds-field__label">1. Kiểu nhập dữ liệu</span>
            <SlidingPills
              idPrefix="ds-tt-input-mode"
              value={inputMode}
              onChange={setInputMode}
              options={INPUT_MODE_OPTIONS}
              size="sm"
              fullWidth={true}
              ariaLabel="Chọn kiểu nhập Dương lịch hoặc Âm lịch"
              className="ds-tt-mode-pills"
            />
          </div>

          <div className="ds-field">
            <span className="ds-field__label">2. Giới tính người mất</span>
            <GenderToggle
              value={gender}
              onChange={onChangeGender}
              labels={{
                male: "Nam • Khởi Dần (thuận)",
                female: "Nữ • Khởi Thân (nghịch)",
              }}
              ariaLabel="Chọn giới tính người mất"
              className="ds-gender-seg"
            />
          </div>

          {inputMode === "solar" ? (
            <>
              <div className="ds-field">
                <div className="ds-tt-field-head">
                  <span className="ds-field__label">3. Năm sinh người mất (Dương lịch)</span>
                  <button
                    type="button"
                    className="ds-tt-inline-toggle"
                    aria-pressed={useExactBirthDate}
                    onClick={() => setUseExactBirthDate((prev) => !prev)}
                  >
                    {useExactBirthDate ? "Chỉ chọn Năm sinh" : "+ Thêm Ngày/Tháng sinh"}
                  </button>
                </div>

                {useExactBirthDate ? (
                  <div className="ds-tt-date-grid">
                    <BentoPicker
                      id="tt-birth-day"
                      value={safeBirthDay}
                      onChange={(val) => setBirthSolarDay(Number(val))}
                      options={birthDayOptions}
                      variant="days"
                      size="sm"
                      headerTitle="Chọn Ngày Sinh (DL)"
                      ariaLabel="Chọn ngày sinh Dương lịch"
                    />
                    <BentoPicker
                      id="tt-birth-month"
                      value={birthSolarMonth}
                      onChange={(val) => setBirthSolarMonth(Number(val))}
                      options={MONTH_SOLAR_OPTIONS}
                      variant="months"
                      size="sm"
                      headerTitle="Chọn Tháng Sinh (DL)"
                      ariaLabel="Chọn tháng sinh Dương lịch"
                    />
                    <BentoPicker
                      id="tt-birth-year"
                      value={birthSolarYear}
                      onChange={(val) => setBirthSolarYear(Number(val))}
                      options={BIRTH_YEAR_OPTIONS}
                      variant="years"
                      size="sm"
                      align="right"
                      searchable={true}
                      searchPlaceholder="Gõ năm sinh (VD: 1952)..."
                      headerTitle="Chọn Năm Sinh (DL)"
                      ariaLabel="Chọn năm sinh Dương lịch"
                    />
                  </div>
                ) : (
                  <BentoPicker
                    id="tt-birth-year-only"
                    value={birthSolarYear}
                    onChange={(val) => setBirthSolarYear(Number(val))}
                    options={BIRTH_YEAR_OPTIONS}
                    variant="years"
                    searchable={true}
                    searchPlaceholder="Gõ năm sinh (VD: 1952)..."
                    headerTitle="Chọn Năm Sinh Dương Lịch"
                    ariaLabel="Chọn năm sinh Dương lịch"
                    className="ds-range-picker"
                  />
                )}
              </div>

              <div className="ds-field">
                <span className="ds-field__label">4. Ngày mất (Dương lịch)</span>
                <div className="ds-tt-date-grid">
                  <BentoPicker
                    id="tt-death-solar-day"
                    value={safeDeathDay}
                    onChange={(val) => setDeathSolarDay(Number(val))}
                    options={deathDayOptions}
                    variant="days"
                    size="sm"
                    headerTitle="Chọn Ngày Mất (DL)"
                    ariaLabel="Chọn ngày mất Dương lịch"
                  />
                  <BentoPicker
                    id="tt-death-solar-month"
                    value={deathSolarMonth}
                    onChange={(val) => setDeathSolarMonth(Number(val))}
                    options={MONTH_SOLAR_OPTIONS}
                    variant="months"
                    size="sm"
                    headerTitle="Chọn Tháng Mất (DL)"
                    ariaLabel="Chọn tháng mất Dương lịch"
                  />
                  <BentoPicker
                    id="tt-death-solar-year"
                    value={deathSolarYear}
                    onChange={(val) => setDeathSolarYear(Number(val))}
                    options={DEATH_YEAR_OPTIONS}
                    variant="years"
                    size="sm"
                    align="right"
                    searchable={true}
                    searchPlaceholder="Gõ năm mất (VD: 2026)..."
                    headerTitle="Chọn Năm Mất (DL)"
                    ariaLabel="Chọn năm mất Dương lịch"
                  />
                </div>
              </div>

              <div className="ds-field">
                <span className="ds-field__label">5. Canh giờ mất</span>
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

              <div
                className={`ds-tt-conv-summary${solarConversion.isInvalidOrder ? " is-warn" : ""}`}
                id="tt-solar-conversion-summary"
                aria-live="polite"
              >
                <span className="ds-tt-conv-summary__eyebrow">
                  Tự động quy đổi sang Âm lịch chuẩn GMT+7
                </span>
                <p className="ds-tt-conv-summary__line">
                  Ngày mất <strong>{solarConversion.deathSolarStr} DL</strong> →{" "}
                  <strong>{solarConversion.deathLunarStr}</strong>
                  {solarConversion.deathYearCanChi ? ` (${solarConversion.deathYearCanChi})` : ""}
                </p>
                <p className="ds-tt-conv-summary__meta">
                  Sinh: <strong>{solarConversion.birthNote}</strong> • Tuổi mụ:{" "}
                  <strong>{solarConversion.tuoiMu} tuổi</strong>{" "}
                  <span>
                    ({solarConversion.deathLunarYear} − {solarConversion.birthLunarYear} + 1)
                  </span>
                </p>
                {solarConversion.isInvalidOrder ? (
                  <p className="ds-tt-conv-summary__warn">
                    Lưu ý: Năm mất đang nhỏ hơn năm sinh, hệ thống tạm tính mốc tối thiểu 1 tuổi mụ.
                  </p>
                ) : null}
              </div>
            </>
          ) : (
            <>
              <div className="ds-tt-grid-2">
                <div className="ds-field">
                  <span className="ds-field__label">3. Tuổi mụ lúc mất</span>
                  <BentoPicker
                    id="tt-age-picker"
                    value={effectiveTuoiMu}
                    onChange={(val) => onChangeTuoiMu(String(val))}
                    options={AGE_OPTIONS}
                    variant="years"
                    searchable={true}
                    searchPlaceholder="Gõ tuổi mụ (1–120)..."
                    headerTitle="Chọn Tuổi Mụ Lúc Mất"
                    ariaLabel="Chọn tuổi mụ lúc mất"
                    className="ds-range-picker"
                  />
                </div>

                <div className="ds-field">
                  <span className="ds-field__label">4. Tháng mất (Âm lịch)</span>
                  <BentoPicker
                    id="tt-lunar-month-picker"
                    value={effectiveDeathMonth}
                    onChange={(val) => onChangeDeathMonth(String(val))}
                    options={MONTH_LUNAR_OPTIONS}
                    variant="months"
                    align="right"
                    headerTitle="Chọn Tháng Mất Âm Lịch (1–12)"
                    ariaLabel="Chọn tháng mất Âm lịch"
                    className="ds-range-picker"
                  />
                </div>
              </div>

              <div className="ds-tt-grid-2">
                <div className="ds-field">
                  <span className="ds-field__label">5. Ngày mất (Âm lịch)</span>
                  <BentoPicker
                    id="tt-lunar-day-picker"
                    value={effectiveDeathDay}
                    onChange={(val) => onChangeDeathDay(String(val))}
                    options={DAY_LUNAR_OPTIONS}
                    variant="days"
                    headerTitle="Chọn Ngày Mất Âm Lịch (1–30)"
                    ariaLabel="Chọn ngày mất Âm lịch"
                    className="ds-range-picker"
                  />
                </div>

                <div className="ds-field">
                  <span className="ds-field__label">6. Canh giờ mất</span>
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
            </>
          )}

          <div className="ds-tt-actions">
            <button type="submit" className="ds-btn ds-btn--primary" id="tt-calculate-btn">
              <i className="ds-sym ds-sym--sparkle" aria-hidden="true" />
              <span>Tính 4 cung Trùng Tang</span>
            </button>
          </div>
        </form>
      </article>

      {/* Phải: Kết quả 4 cung & giải thích điềm tĩnh */}
      <article
        ref={resultCardRef}
        className={`ds-card ds-tt-result-card${isResultPulsing ? " is-pulsing" : ""}`}
        aria-live="polite"
      >
        <header className="ds-card__head">
          <div className="ds-tt-result-head-inner">
            <h2 className="ds-card__title">Kết Quả Bấm Cung</h2>
            <p className="ds-card__sub">
              Kết quả tự động cập nhật tức thì. Bấm vào từng thẻ cung hoặc nhãn bên dưới để xem giải
              nghĩa chi tiết cho người mới:
            </p>
            <div className="ds-tt-glossary-pills" role="group" aria-label="Giải nghĩa 3 nhóm cung">
              <button
                type="button"
                className="ds-tt-glossary-pill ds-tt-glossary-pill--good"
                onClick={() => openPalaceModal("nhap_mo")}
              >
                <span>Tứ Mộ: Nhập Mộ</span>
                <span className="ds-tt-help-dot" aria-hidden="true">
                  ?
                </span>
              </button>
              <button
                type="button"
                className="ds-tt-glossary-pill ds-tt-glossary-pill--neutral"
                onClick={() => openPalaceModal("thien_di")}
              >
                <span>Tứ Sinh: Thiên Di</span>
                <span className="ds-tt-help-dot" aria-hidden="true">
                  ?
                </span>
              </button>
              <button
                type="button"
                className="ds-tt-glossary-pill ds-tt-glossary-pill--bad"
                onClick={() => openPalaceModal("trung_tang")}
              >
                <span>Tứ Chính: Trùng Tang</span>
                <span className="ds-tt-help-dot" aria-hidden="true">
                  ?
                </span>
              </button>
            </div>
          </div>
        </header>

        <div
          className={`ds-tt-verdict${isResultPulsing ? " is-highlighted" : ""}`}
          id="tt-verdict-box"
          data-tone={result.verdictTone}
        >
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
              <button
                key={step.stepLabel}
                type="button"
                className="ds-tt-step-card ds-tt-step-card--interactive"
                aria-haspopup="dialog"
                title={`Bấm để xem giải nghĩa ${palaceText} tại cung ${step.branch}`}
                onClick={() => openPalaceModal(step.key, step)}
              >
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
                <span className="ds-tt-step-card__cta">Xem giải nghĩa (?) →</span>
              </button>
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

      {/* Modal Giải Nghĩa Các Cung Trùng Tang */}
      <BentoModal
        open={Boolean(activeTermModal)}
        onClose={() => setActiveTermModal(null)}
        category="Giải nghĩa Thuật ngữ Hiếu sự"
        title={activeTermModal?.title || ""}
        metaPills={
          activeTermModal
            ? [
                { label: activeTermModal.badge, highlight: true },
                { label: activeTermModal.groupName },
                ...(activeTermModal.stepContext
                  ? [
                      {
                        label: `${activeTermModal.stepContext.stepLabel}: Cung ${activeTermModal.stepContext.branch}`,
                      },
                    ]
                  : []),
              ]
            : []
        }
      >
        {activeTermModal ? (
          <div className="ds-tt-modal-body">
            {activeTermModal.stepContext ? (
              <div className="ds-tt-modal-box ds-tt-modal-box--step">
                <strong>
                  Cách tính {activeTermModal.stepContext.stepLabel} (
                  {activeTermModal.stepContext.input})
                </strong>
                <p>
                  {STEP_EXPLANATIONS[activeTermModal.stepContext.stepLabel] ||
                    activeTermModal.stepContext.desc}
                </p>
              </div>
            ) : null}

            <div className="ds-tt-modal-box">
              <strong>Tên gọi &amp; Ý nghĩa cổ truyền</strong>
              <p>{activeTermModal.meaning}</p>
            </div>

            <div className="ds-tt-modal-box">
              <strong>Vai trò khi xét đủ 4 cung</strong>
              <p>{activeTermModal.role}</p>
            </div>

            <div className="ds-tt-modal-box ds-tt-modal-box--calm">
              <strong>Lưu ý ôn hòa cho người mới</strong>
              <p>{activeTermModal.guidance}</p>
            </div>
          </div>
        ) : null}
      </BentoModal>
    </section>
  );
}

export default TrungTangPanel;
