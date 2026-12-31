// apps/web/src/features/bazi/utils/baziCalculator.js
// Lõi tính toán Bát Tự Deterministic 100% (dùng chung LunarEngine & DestinyEngine từ @lichphongthuy/shared-engines)

import { DestinyEngine, LunarEngine } from "@/services/enginesClient.js";
import {
  BRANCH_META,
  CHANGSHENG_START_BRANCH,
  DAY_MASTER_PROFILES,
  ELEMENT_INFO_MAP,
  ELEMENT_ORDER,
  LIFE_STAGES_12,
  MAX_YEAR,
  MIN_YEAR,
  NAP_AM_30,
  REGIONS_LIST,
  STEM_META,
  TAM_HOP_SHEN_SHA_BY_BRANCH,
  THIEN_AT_QUY_NHAN_BY_STEM,
  VAN_XUONG_BY_STEM,
  buildRemediesList,
} from "./baziConstants.js";

export function pad2(n) {
  return String(n ?? 0).padStart(2, "0");
}

export function getYearCanChi(year) {
  if (!LunarEngine?.THIEN_CAN || !LunarEngine?.DIA_CHI) return "";
  const stemIdx = (((year + 6) % 10) + 10) % 10;
  const branchIdx = (((year + 8) % 12) + 12) % 12;
  return `${LunarEngine.THIEN_CAN[stemIdx]} ${LunarEngine.DIA_CHI[branchIdx]}`;
}

export function getMaxDaysForSelection(calendarMode, selectedMonth, selectedYear) {
  if (calendarMode === "solar") {
    return new Date(selectedYear, selectedMonth, 0).getDate();
  }
  if (typeof LunarEngine?.convertLunar2Solar === "function") {
    const d30 = LunarEngine.convertLunar2Solar(30, selectedMonth, selectedYear, 0);
    if (d30 && d30.sDay > 0) {
      const verify = LunarEngine.getFullDayInfo(d30.sDay, d30.sMonth, d30.sYear);
      return verify?.lunarDay === 30 ? 30 : 29;
    }
  }
  return 29;
}

export function resolveEffectiveSolarDate(calendarMode, selectedDay, selectedMonth, selectedYear) {
  const safeYear = Number.isFinite(Number(selectedYear))
    ? Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.trunc(Number(selectedYear))))
    : 2026;
  const safeMonth = Number.isFinite(Number(selectedMonth))
    ? Math.min(12, Math.max(1, Math.trunc(Number(selectedMonth))))
    : 1;
  const numericDay = Number(selectedDay);

  if (calendarMode === "solar") {
    const maxD = new Date(Date.UTC(safeYear, safeMonth, 0)).getUTCDate();
    return {
      sYear: safeYear,
      sMonth: safeMonth,
      sDay: Number.isFinite(numericDay) ? Math.min(Math.max(1, Math.trunc(numericDay)), maxD) : 1,
    };
  }
  const maxLunarD = getMaxDaysForSelection("lunar", safeMonth, safeYear);
  const safeDay = Number.isFinite(numericDay)
    ? Math.min(Math.max(1, Math.trunc(numericDay)), maxLunarD)
    : 1;
  if (typeof LunarEngine?.convertLunar2Solar === "function") {
    const conv = LunarEngine.convertLunar2Solar(safeDay, safeMonth, safeYear, 0);
    if (conv && conv.sDay > 0) return conv;
  }
  return { sYear: safeYear, sMonth: safeMonth, sDay: safeDay };
}

export function resolveTenGod(dayStemIdx, targetStemIdx) {
  const dm = STEM_META[dayStemIdx];
  const tg = STEM_META[targetStemIdx];
  const samePol = dm.polarity === tg.polarity;
  const elemInfo = ELEMENT_INFO_MAP[dm.element];

  if (tg.element === dm.element) return samePol ? "Tỷ Kiên" : "Kiếp Tài";
  if (tg.element === elemInfo.generates) return samePol ? "Thực Thần" : "Thương Quan";
  if (tg.element === elemInfo.controls) return samePol ? "Thiên Tài" : "Chính Tài";
  if (tg.element === elemInfo.ctrlBy) return samePol ? "Thất Sát" : "Chính Quan";
  return samePol ? "Thiên Ấn" : "Chính Ấn";
}

export function resolveLifeStage(dayStemIdx, branchIdx) {
  const startBranch = CHANGSHENG_START_BRANCH[dayStemIdx];
  const isYang = STEM_META[dayStemIdx].polarity === 1;
  const offset = isYang
    ? (branchIdx - startBranch + 12) % 12
    : (startBranch - branchIdx + 12) % 12;
  return LIFE_STAGES_12[offset] || "Dưỡng";
}

export function getNapAmByStemBranch(stemIdx, branchIdx) {
  const sexagenaryIdx = (((6 * stemIdx - 5 * branchIdx) % 60) + 60) % 60;
  return NAP_AM_30[Math.floor(sexagenaryIdx / 2)] || "Thiên Hà Thủy";
}

export function computePillarShenSha({ dayStemIdx, dayBranchIdx, yearBranchIdx, targetBranchIdx }) {
  const tags = [];
  const addTag = (label) => {
    if (label && !tags.includes(label)) tags.push(label);
  };

  if (THIEN_AT_QUY_NHAN_BY_STEM[dayStemIdx]?.includes(targetBranchIdx)) {
    addTag("Thiên Ất Quý Nhân");
  }
  if (VAN_XUONG_BY_STEM[dayStemIdx] === targetBranchIdx) {
    addTag("Văn Xương");
  }

  const refBranches = [yearBranchIdx, dayBranchIdx];
  for (const refBr of refBranches) {
    const rule = TAM_HOP_SHEN_SHA_BY_BRANCH[refBr];
    if (!rule) continue;
    if (rule.dichMa === targetBranchIdx) addTag("Dịch Mã");
    if (rule.daoHoa === targetBranchIdx) addTag("Đào Hoa");
    if (rule.hoaCai === targetBranchIdx) addTag("Hoa Cái");
  }

  return tags;
}

export function computeBoundaryNotices({ solarDate, baziYear, selectedHourKey, isUnknownHour }) {
  const notices = [];
  const { sYear, sMonth, sDay } = solarDate;
  const baziYearCanChi = getYearCanChi(baziYear);
  const dateLabel = `${pad2(sDay)}/${pad2(sMonth)}/${sYear}`;

  if (sMonth === 2 && sDay >= 2 && sDay <= 6) {
    notices.push({
      id: "lap-xuan",
      badge: "Ranh giới Lập Xuân",
      segments: [
        { text: "Ngày " },
        { strong: dateLabel },
        { text: " nằm sát tiết " },
        { strong: "Lập Xuân" },
        {
          text: " (thường giao tiết ngày 03–05/02 DL). Trong Tử Bình Bát Tự, Trụ Năm đổi theo Lập Xuân chứ không theo Mùng 1 Tết — hiện hệ thống tính Trụ Năm ",
        },
        { strong: baziYearCanChi },
        { text: "." },
      ],
    });
  } else if (baziYear !== sYear) {
    notices.push({
      id: "tru-nam",
      badge: "Lưu ý Trụ Năm",
      segments: [
        { text: "Ngày Dương lịch " },
        { strong: dateLabel },
        { text: " nằm trước tiết Lập Xuân nên Trụ Năm tính theo " },
        { strong: `${baziYearCanChi} (${baziYear})` },
        { text: "." },
      ],
    });
  }

  if (selectedHourKey === "ty") {
    notices.push({
      id: "gio-ty",
      badge: "Ranh giới Giờ Tý",
      segments: [
        { text: "Canh " },
        { strong: "Giờ Tý (23:00 – 01:00)" },
        {
          text: " giao nhau qua nửa đêm: Tý sớm (00:00–01:00) thuộc ngày mới; Tý muộn (23:00–24:00) có trường phái giữ Trụ Ngày cũ hoặc chuyển sang ngày mới. Bạn nên đối chiếu cả hai nếu sinh sau 23:00.",
        },
      ],
    });
  }

  if (isUnknownHour) {
    notices.push({
      id: "tam-tru",
      badge: "Chế độ Tam Trụ",
      segments: [
        { text: "Bạn đang chọn " },
        { strong: "Chưa rõ giờ sinh" },
        { text: " — hệ thống lập chuẩn " },
        { strong: "Tam Trụ (6 chữ: Năm · Tháng · Ngày)" },
        { text: " và bỏ qua Trụ Giờ khi tính Ngũ Hành, Dụng Thần để tránh sai lệch." },
      ],
    });
  }

  return notices;
}

export function getBranchKeyFromHour24(hour24) {
  if (typeof LunarEngine?.getBranchIndexFromHour === "function") {
    const idx = LunarEngine.getBranchIndexFromHour(hour24);
    return BRANCH_META[idx]?.key || "hoi";
  }
  const normalized = ((Number(hour24) || 0) + 1) % 24;
  return BRANCH_META[Math.floor(normalized / 2)]?.key || "hoi";
}

export function calculateBaziChart({
  calendarMode = "solar",
  selectedDay = 13,
  selectedMonth = 11,
  selectedYear = 2026,
  selectedHourKey = "hoi",
  selectedGender = "male",
  selectedLongitude = 106.6,
  referenceYear = 2026,
  subjectName = "",
}) {
  if (!LunarEngine?.getFullDayInfo) return null;

  const safeYear = Math.min(MAX_YEAR, Math.max(MIN_YEAR, Number(selectedYear) || referenceYear));
  const safeMonth = Math.min(12, Math.max(1, Number(selectedMonth) || 1));
  const safeGender = selectedGender === "female" ? "female" : "male";
  const safeLon = REGIONS_LIST.some((r) => r.lon === Number(selectedLongitude))
    ? Number(selectedLongitude)
    : 106.6;

  const solarDate = resolveEffectiveSolarDate(calendarMode, selectedDay, safeMonth, safeYear);
  const { sDay, sMonth, sYear } = solarDate;
  const isUnknownHour = selectedHourKey === "unknown";
  const hourIdx = isUnknownHour
    ? 6
    : Math.max(
        0,
        BRANCH_META.findIndex((b) => b.key === selectedHourKey)
      );
  const representativeHour24 = isUnknownHour ? 12 : hourIdx === 0 ? 0 : hourIdx * 2 - 1;

  const dayInfo = LunarEngine.getFullDayInfo(sDay, sMonth, sYear, representativeHour24);
  const isoDate = `${sYear}-${pad2(sMonth)}-${pad2(sDay)}`;

  // Chuẩn hóa Trụ Năm theo mốc Lập Xuân (khớp 1:1 bazi.js)
  const baziYear = sMonth < 2 || (sMonth === 2 && sDay < 4) ? sYear - 1 : sYear;
  const yearStemIdx = (((baziYear + 6) % 10) + 10) % 10;
  const yearBranchIdx = (((baziYear + 8) % 12) + 12) % 12;
  const monthStemIdx = ((yearStemIdx % 5) * 2 + dayInfo.lunarMonth + 1) % 10;
  const monthBranchIdx = dayInfo.monthChiIdx;
  const dayStemIdx = (dayInfo.jd + 9) % 10;
  const dayBranchIdx = dayInfo.dayChiIdx;
  const ratHourStemIdx = ((dayStemIdx % 5) * 2) % 10;
  const hourStemIdx = (ratHourStemIdx + hourIdx) % 10;
  const hourBranchIdx = hourIdx;

  const baziYearNapAm = getNapAmByStemBranch(yearStemIdx, yearBranchIdx);
  const baziYearZodiac = BRANCH_META[yearBranchIdx]?.zodiac || `${dayInfo.yearZodiacFile}.svg`;

  const thaiStemIdx = (monthStemIdx + 1) % 10;
  const thaiBranchIdx = (monthBranchIdx + 3) % 12;
  const thaiNguyenCanChi = `${STEM_META[thaiStemIdx].name} ${BRANCH_META[thaiBranchIdx].name}`;

  const diffMinutesFloat = (safeLon - 105.0) * 4;
  const sign = diffMinutesFloat >= 0 ? "+" : "-";
  const absMins = Math.floor(Math.abs(diffMinutesFloat));
  const absSecs = Math.round((Math.abs(diffMinutesFloat) - absMins) * 60);
  const trueSolarLabel = `${sign}${pad2(absMins)} phút ${pad2(absSecs)} giây (${safeLon}°Đ)`;

  // Tái sử dụng DestinyEngine có sẵn cho Cung Phi Bát Trạch & hồ sơ chuẩn
  let destinyProfile = null;
  try {
    if (typeof DestinyEngine?.buildDestinyProfile === "function") {
      destinyProfile = DestinyEngine.buildDestinyProfile({
        fullName: subjectName.trim() || "Đương số",
        birthDate: isoDate,
        birthHourKnown: !isUnknownHour,
        birthHourKey: isUnknownHour ? null : BRANCH_META[hourIdx]?.key || null,
        gender: safeGender,
      });
    }
  } catch {
    destinyProfile = null;
  }

  const rawPillars = [
    {
      id: "year",
      shortTitle: "TRỤ NĂM",
      fullTitle: "Trụ Năm (Niên Trụ)",
      subRole: "Gốc rễ Tổ tiên & Thời niên thiếu",
      stemIdx: yearStemIdx,
      branchIdx: yearBranchIdx,
      isDayMaster: false,
      isUnknown: false,
    },
    {
      id: "month",
      shortTitle: "TRỤ THÁNG",
      fullTitle: "Trụ Tháng (Nguyệt Trụ)",
      subRole: "Nguyệt Lệnh, Sự nghiệp & Cha mẹ",
      stemIdx: monthStemIdx,
      branchIdx: monthBranchIdx,
      isDayMaster: false,
      isUnknown: false,
    },
    {
      id: "day",
      shortTitle: "TRỤ NGÀY",
      fullTitle: "Trụ Ngày (Nhật Chủ)",
      subRole: "Bản thân (Nhật Nguyên) & Phối ngẫu",
      stemIdx: dayStemIdx,
      branchIdx: dayBranchIdx,
      isDayMaster: true,
      isUnknown: false,
    },
    {
      id: "hour",
      shortTitle: "TRỤ GIỜ",
      fullTitle: "Trụ Giờ (Thời Trụ)",
      subRole: "Hậu vận, Con cái & Thành tựu",
      stemIdx: hourStemIdx,
      branchIdx: hourBranchIdx,
      isDayMaster: false,
      isUnknown: isUnknownHour,
    },
  ];

  const elementScores = { metal: 0, wood: 0, water: 0, fire: 0, earth: 0 };

  const pillars = rawPillars.map((p) => {
    if (p.isUnknown) {
      return {
        ...p,
        canchi: "Chưa xác định",
        tenGod: "Khuyết giờ",
        napAm: "Chưa rõ giờ sinh",
        lifeStage: "--",
        hiddenDetails: [],
        shenSha: [],
      };
    }

    const stemObj = STEM_META[p.stemIdx];
    const branchObj = BRANCH_META[p.branchIdx];
    const tenGod = p.isDayMaster ? "Nhật Chủ" : resolveTenGod(dayStemIdx, p.stemIdx);
    const napAm = getNapAmByStemBranch(p.stemIdx, p.branchIdx);
    const lifeStage = resolveLifeStage(dayStemIdx, p.branchIdx);
    const shenSha = computePillarShenSha({
      dayStemIdx,
      dayBranchIdx,
      yearBranchIdx,
      targetBranchIdx: p.branchIdx,
    });

    const weightMultiplier = p.id === "month" ? 1.5 : 1;
    elementScores[stemObj.element] += 12 * weightMultiplier;
    elementScores[branchObj.element] += 14 * weightMultiplier;

    const hiddenDetails = branchObj.hiddenStems.map((hStemIdx, idx) => {
      const hStem = STEM_META[hStemIdx];
      const hGod = resolveTenGod(dayStemIdx, hStemIdx);
      const hiddenWeight = idx === 0 ? 7 : idx === 1 ? 4 : 2;
      elementScores[hStem.element] += hiddenWeight;
      return {
        stemName: hStem.name,
        vnElem: hStem.vnElem,
        element: hStem.element,
        tenGod: hGod,
      };
    });

    return {
      ...p,
      stemObj,
      branchObj,
      canchi: `${stemObj.name} ${branchObj.name}`,
      tenGod,
      napAm,
      lifeStage,
      hiddenDetails,
      shenSha,
    };
  });

  const totalScore = Object.values(elementScores).reduce((a, b) => a + b, 0) || 100;
  const elementPercentages = {};
  const activeElements = [];
  const missingElements = [];

  for (const key of ELEMENT_ORDER) {
    const pct = Math.round((elementScores[key] / totalScore) * 100);
    elementPercentages[key] = pct;
    if (pct > 0) activeElements.push(key);
    else missingElements.push(ELEMENT_INFO_MAP[key].short);
  }

  const dmElemKey = STEM_META[dayStemIdx].element;
  const dmElemInfo = ELEMENT_INFO_MAP[dmElemKey];
  const supportPct =
    (elementPercentages[dmElemKey] || 0) + (elementPercentages[dmElemInfo.genBy] || 0);

  const tenGodGroups = [
    { name: "Ấn Tinh", sub: "Chính / Thiên Ấn", pct: elementPercentages[dmElemInfo.genBy] || 0 },
    { name: "Tỷ Kiếp", sub: "Tỷ Kiên / Kiếp Tài", pct: elementPercentages[dmElemKey] || 0 },
    {
      name: "Thực Thương",
      sub: "Thực / Thương Quan",
      pct: elementPercentages[dmElemInfo.generates] || 0,
    },
    { name: "Tài Tinh", sub: "Chính / Thiên Tài", pct: elementPercentages[dmElemInfo.controls] || 0 },
    { name: "Quan Sát", sub: "Chính Quan / Thất Sát", pct: elementPercentages[dmElemInfo.ctrlBy] || 0 },
  ];

  const scopeNote = isUnknownHour ? " (tính trên Tam Trụ)" : "";
  let strengthState = "Thân Cân Bằng";
  let yongShinKey = dmElemInfo.generates;
  let xiShinKey = dmElemInfo.controls;
  let jiShinKey = dmElemInfo.ctrlBy;
  let strengthAdvice = "";

  if (supportPct < 45) {
    strengthState = "Thân Nhược (Cần Sinh Trợ)";
    yongShinKey = dmElemInfo.genBy;
    xiShinKey = dmElemKey;
    jiShinKey = dmElemInfo.controls;
    strengthAdvice = `Nhật Chủ ${STEM_META[dayStemIdx].name} (${dmElemInfo.short}) có lực lượng Tỷ/Ấn đạt ${supportPct}%${scopeNote} — Thân Nhược. Dụng Thần ưu tiên là ${ELEMENT_INFO_MAP[yongShinKey].name} (Ấn Tinh sinh trợ) và Hỷ Thần là ${ELEMENT_INFO_MAP[xiShinKey].name} (Tỷ Kiếp tương trợ).`;
  } else if (supportPct > 56) {
    strengthState = "Thân Vượng (Cần Tiết Tú)";
    yongShinKey = dmElemInfo.generates;
    xiShinKey = dmElemInfo.controls;
    jiShinKey = dmElemInfo.genBy;
    strengthAdvice = `Nhật Chủ ${STEM_META[dayStemIdx].name} (${dmElemInfo.short}) có lực lượng Tỷ/Ấn đạt ${supportPct}%${scopeNote} — Thân Vượng. Dụng Thần ưu tiên là ${ELEMENT_INFO_MAP[yongShinKey].name} (Thực Thương khơi thông) và Hỷ Thần là ${ELEMENT_INFO_MAP[xiShinKey].name} (Tài Tinh).`;
  } else {
    strengthState = "Trung Hòa (Mệnh Cục Cân Bằng)";
    yongShinKey = dmElemInfo.generates;
    xiShinKey = dmElemInfo.genBy;
    jiShinKey = dmElemInfo.ctrlBy;
    strengthAdvice = `Nhật Chủ ${STEM_META[dayStemIdx].name} (${dmElemInfo.short}) đạt ngưỡng Trung Hòa lý tưởng (${supportPct}%${scopeNote}). Nên duy trì sự lưu thông qua ${ELEMENT_INFO_MAP[yongShinKey].name} và ${ELEMENT_INFO_MAP[xiShinKey].name}.`;
  }

  const isYangYear = STEM_META[yearStemIdx].polarity === 1;
  const isForwardLuck =
    (safeGender === "male" && isYangYear) || (safeGender === "female" && !isYangYear);
  const startAge = ((dayInfo.lunarDay + dayInfo.lunarMonth) % 7) + 2;
  const currentAge = Math.max(1, referenceYear - sYear + 1);

  const luckCycles8 = Array.from({ length: 8 }, (_, idx) => {
    const step = idx + 1;
    const stepOffset = isForwardLuck ? step : -step;
    const lStemIdx = (monthStemIdx + stepOffset + 100) % 10;
    const lBranchIdx = (monthBranchIdx + stepOffset + 120) % 12;
    const lStem = STEM_META[lStemIdx];
    const lBranch = BRANCH_META[lBranchIdx];
    const ageFrom = startAge + idx * 10;
    const ageTo = ageFrom + 9;
    const yearFrom = sYear + ageFrom;
    const yearTo = sYear + ageTo;
    const isCurrentLuck = currentAge >= ageFrom && currentAge <= ageTo;

    return {
      step,
      ageRange: `${ageFrom} – ${ageTo} tuổi`,
      yearRange: `${yearFrom} – ${yearTo}`,
      canchi: `${lStem.name} ${lBranch.name}`,
      stemObj: lStem,
      branchObj: lBranch,
      tenGod: resolveTenGod(dayStemIdx, lStemIdx),
      napAm: getNapAmByStemBranch(lStemIdx, lBranchIdx),
      lifeStage: resolveLifeStage(dayStemIdx, lBranchIdx),
      isCurrentLuck: isCurrentLuck || (idx === 0 && currentAge < startAge),
    };
  });

  const currentLiuNianInfo = LunarEngine.getFullDayInfo(15, 6, referenceYear);
  const currentLiuNianLabel = `Lưu niên hiện tại: ${referenceYear} ${currentLiuNianInfo.yearCanChi} (${currentLiuNianInfo.yearNapAm})`;

  const remedies = buildRemediesList(
    ELEMENT_INFO_MAP[yongShinKey],
    ELEMENT_INFO_MAP[xiShinKey],
    ELEMENT_INFO_MAP[jiShinKey]
  );

  const boundaryNotices = computeBoundaryNotices({
    solarDate,
    baziYear,
    selectedHourKey,
    isUnknownHour,
  });

  const genderDestinyTag = `${isYangYear ? "Dương" : "Âm"} ${
    safeGender === "male" ? "Nam" : "Nữ"
  } • ${isForwardLuck ? "Thuận hành" : "Nghịch hành"}`;

  return {
    subjectName: subjectName.trim(),
    isoDate,
    solarDate,
    baziYear,
    baziYearNapAm,
    baziYearZodiac,
    isUnknownHour,
    dayInfo,
    dayStemIdx,
    dayBranchIdx,
    dayMasterMeta: STEM_META[dayStemIdx],
    dayMasterProfile: DAY_MASTER_PROFILES[dayStemIdx],
    thaiNguyenCanChi,
    trueSolarLabel,
    isYangYear,
    isForwardLuck,
    genderDestinyTag,
    pillars,
    elementPercentages,
    tenGodGroups,
    activeElements,
    missingElements,
    supportPct,
    strengthState,
    strengthAdvice,
    yongShinKey,
    xiShinKey,
    jiShinKey,
    remedies,
    luckCycles8,
    currentLiuNianLabel,
    boundaryNotices,
    cungPhi: destinyProfile?.cungPhi || null,
  };
}
