/**
 * Bộ chuẩn hóa Payload sạch cho các API Tra cứu & Saved Readings (`apps/api`).
 * Tuân thủ tuyệt đối Zod `.strict()`, `refinePersonalizationSources` và `refineSolarDateTime` của Backend:
 * - Tối đa 1 nguồn bản mệnh (`useMyProfile: true` | `familyMemberId` | `birthInfo` | `userProfile`).
 * - Chỉ gửi `date` ("YYYY-MM-DD") HOẶC bộ `(year, month, day)`, không bao giờ gửi đồng thời cả hai.
 * - Tinh bàn nhà Phi Tinh chỉ gửi `period` HOẶC `buildYear`, không bao giờ gửi đồng thời cả hai.
 */

function cleanInlineBirthInfo(birthInfo) {
  if (!birthInfo || typeof birthInfo !== "object") return null;
  const birthDate = typeof birthInfo.birthDate === "string" ? birthInfo.birthDate.trim() : "";
  if (!birthDate) return null;

  const known = Boolean(birthInfo.birthHourKnown && birthInfo.birthHourKey);
  const cleaned = {
    birthDate,
    birthHourKnown: known,
    birthHourKey: known ? String(birthInfo.birthHourKey).trim() : null,
  };

  if (birthInfo.gender === "male" || birthInfo.gender === "female") {
    cleaned.gender = birthInfo.gender;
  }

  const fullName = typeof birthInfo.fullName === "string" ? birthInfo.fullName.trim() : "";
  if (fullName) {
    cleaned.fullName = fullName;
  }

  return cleaned;
}

function cleanExplicitUserProfile(userProfile) {
  if (!userProfile || typeof userProfile !== "object") return null;
  const cleaned = {};
  for (const key of ["dungThan", "hyThan", "kyThan", "menhElement"]) {
    if (typeof userProfile[key] === "string" && userProfile[key].trim()) {
      cleaned[key] = userProfile[key].trim().toLowerCase();
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

/**
 * Trích xuất đúng tối đa 1 khóa cá nhân hóa hợp lệ (ưu tiên theo thứ tự tường minh).
 * @param {object} raw
 * @param {{ allowExplicitElements?: boolean }} [options]
 */
export function extractSinglePersonalizationField(
  raw = {},
  { allowExplicitElements = false } = {}
) {
  if (!raw || typeof raw !== "object") return {};

  if (raw.useMyProfile === true) {
    return { useMyProfile: true };
  }

  if (typeof raw.familyMemberId === "string" && raw.familyMemberId.trim()) {
    return { familyMemberId: raw.familyMemberId.trim() };
  }

  const birthInfo = cleanInlineBirthInfo(raw.birthInfo);
  if (birthInfo) {
    return { birthInfo };
  }

  if (allowExplicitElements) {
    const userProfile = cleanExplicitUserProfile(raw.userProfile);
    if (userProfile) {
      return { userProfile };
    }
  }

  return {};
}

/**
 * Chuẩn hóa mốc thời gian Dương lịch GMT+7 cho Kỳ Môn & Thời Không Phi Tinh.
 */
export function extractCleanSolarDateTimeFields(raw = {}) {
  if (!raw || typeof raw !== "object") return {};
  const out = {};

  const dateStr = typeof raw.date === "string" ? raw.date.trim() : "";
  if (dateStr) {
    out.date = dateStr;
  } else if (
    raw.year !== undefined &&
    raw.month !== undefined &&
    raw.day !== undefined &&
    raw.year !== null &&
    raw.month !== null &&
    raw.day !== null
  ) {
    out.year = Number(raw.year);
    out.month = Number(raw.month);
    out.day = Number(raw.day);
  }

  if (raw.hour !== undefined && raw.hour !== null && raw.hour !== "") {
    out.hour = Number(raw.hour);
  }
  if (raw.minute !== undefined && raw.minute !== null && raw.minute !== "") {
    out.minute = Number(raw.minute);
  }

  return out;
}

export function buildAnalyzeSimBody(raw = {}) {
  return {
    phone: String(raw.phone ?? "").trim(),
    elementSystem: raw.elementSystem === "hado" ? "hado" : "lacthu",
    career: typeof raw.career === "string" && raw.career.trim() ? raw.career.trim() : "sales",
    ...extractSinglePersonalizationField(raw, { allowExplicitElements: true }),
  };
}

export function buildCompareSimBody(raw = {}) {
  return {
    phoneA: String(raw.phoneA ?? "").trim(),
    phoneB: String(raw.phoneB ?? "").trim(),
    elementSystem: raw.elementSystem === "hado" ? "hado" : "lacthu",
    career: typeof raw.career === "string" && raw.career.trim() ? raw.career.trim() : "sales",
    ...extractSinglePersonalizationField(raw, { allowExplicitElements: true }),
  };
}

export function buildKyMonChartBody(raw = {}) {
  const out = extractCleanSolarDateTimeFields(raw);
  if (typeof raw.purposeId === "string" && raw.purposeId.trim()) {
    out.purposeId = raw.purposeId.trim();
  }
  return out;
}

export function buildKyMonPurposeBody(raw = {}) {
  return {
    ...extractCleanSolarDateTimeFields(raw),
    purposeId: String(raw.purposeId ?? "").trim(),
  };
}

export function buildKyMonMatchPhoneBody(raw = {}) {
  return {
    ...extractCleanSolarDateTimeFields(raw),
    phone: String(raw.phone ?? "").trim(),
  };
}

export function buildPhiTinhTimeChartBody(raw = {}) {
  const layers = raw.activeLayers || {};
  const activeLayers = {
    year: layers.year !== false,
    month: layers.month !== false,
    day: layers.day !== false,
    hour: layers.hour !== false,
  };

  return {
    ...extractCleanSolarDateTimeFields(raw),
    activeLayers,
    ...extractSinglePersonalizationField(raw, { allowExplicitElements: false }),
  };
}

export function buildPhiTinhHouseChartBody(raw = {}) {
  const out = {
    degree: Number(raw.degree ?? 180),
    useSubstitute:
      raw.useSubstitute === true || raw.useSubstitute === false ? raw.useSubstitute : "auto",
    ...extractSinglePersonalizationField(raw, { allowExplicitElements: false }),
  };

  // Chỉ gửi `buildYear` HOẶC `period` để không vi phạm superRefine của phitinhHouseChartBodySchema
  if (
    raw.buildYear !== undefined &&
    raw.buildYear !== null &&
    raw.buildYear !== "" &&
    raw.periodMode === "buildYear"
  ) {
    out.buildYear = Number(raw.buildYear);
  } else if (
    raw.buildYear !== undefined &&
    raw.buildYear !== null &&
    raw.buildYear !== "" &&
    (raw.period === undefined || raw.period === null || raw.period === "")
  ) {
    out.buildYear = Number(raw.buildYear);
  } else if (raw.period !== undefined && raw.period !== null && raw.period !== "") {
    out.period = Number(raw.period);
  }

  if (raw.annualYear !== undefined && raw.annualYear !== null && raw.annualYear !== "") {
    out.annualYear = Number(raw.annualYear);
  }

  return out;
}

/**
 * Trích ảnh mặt bằng đính kèm (chỉ dùng khi Lưu bản ghi; KHÔNG gửi lên endpoint tính toán Engine).
 * Backend sẽ kiểm tra lại mẫu đường dẫn & quyền sở hữu theo user đang đăng nhập.
 */
export function extractFloorplanFields(raw = {}) {
  const url = typeof raw.floorplanUrl === "string" ? raw.floorplanUrl.trim() : "";
  if (!url.startsWith("/uploads/floorplans/")) return {};
  const out = { floorplanUrl: url };
  const rotation = Number(raw.floorplanRotation);
  if (
    raw.floorplanRotation !== undefined &&
    raw.floorplanRotation !== null &&
    raw.floorplanRotation !== "" &&
    Number.isFinite(rotation) &&
    rotation >= 0 &&
    rotation <= 360
  ) {
    out.floorplanRotation = Math.round(rotation * 10) / 10;
  }
  return out;
}

/**
 * Đóng gói `inputPayload` chuẩn Deterministic cho `POST /api/v1/readings`.
 */
export function buildSavedReadingInputPayload(feature, rawInput = {}) {
  const mode = typeof rawInput.mode === "string" ? rawInput.mode.trim().toLowerCase() : "";

  if (feature === "sim") {
    const isCompare = mode === "compare" || ("phoneA" in rawInput && "phoneB" in rawInput);
    return isCompare
      ? { mode: "compare", ...buildCompareSimBody(rawInput) }
      : { mode: "analyze", ...buildAnalyzeSimBody(rawInput) };
  }

  if (feature === "kymon") {
    if (mode === "match_phone" || (!mode && "phone" in rawInput && rawInput.phone)) {
      return {
        mode: "match_phone",
        ...buildKyMonMatchPhoneBody(rawInput),
        ...extractFloorplanFields(rawInput),
      };
    }
    if (mode === "purpose" || (!mode && rawInput.purposeId)) {
      return {
        mode: "purpose",
        ...buildKyMonPurposeBody(rawInput),
        ...extractFloorplanFields(rawInput),
      };
    }
    const chartBody = buildKyMonChartBody(rawInput);
    delete chartBody.purposeId;
    return { mode: "chart", ...chartBody, ...extractFloorplanFields(rawInput) };
  }

  if (feature === "phitinh") {
    const isHouse = mode === "house" || (!mode && "degree" in rawInput);
    return isHouse
      ? {
          mode: "house",
          ...buildPhiTinhHouseChartBody(rawInput),
          ...extractFloorplanFields(rawInput),
        }
      : { mode: "time", ...buildPhiTinhTimeChartBody(rawInput) };
  }

  return { ...rawInput };
}
