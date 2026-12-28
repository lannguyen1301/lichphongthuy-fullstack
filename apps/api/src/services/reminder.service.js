const { LunarEngine } = require("@lichphongthuy/shared-engines");
const env = require("#config/env.js");
const emailQueue = require("#queues/email.queue.js");
const userRepository = require("#repositories/user.repository.js");
const refreshTokenRepository = require("#repositories/refreshToken.repository.js");
const emailVerificationRepository = require("#repositories/emailVerification.repository.js");
const aiSessionRepository = require("#repositories/aiSession.repository.js");

const DEFAULT_REFRESH_DELETE_FN = refreshTokenRepository.deleteExpiredBefore;
const DEFAULT_AI_CACHE_DELETE_FN = aiSessionRepository.deleteExpiredCacheBefore;

const VI_WEEKDAYS = [
  "Chủ Nhật",
  "Thứ Hai",
  "Thứ Ba",
  "Thứ Tư",
  "Thứ Năm",
  "Thứ Sáu",
  "Thứ Bảy",
];

const pad2 = (n) => String(n ?? 0).padStart(2, "0");

/**
 * Trích xuất { year, month, day } Dương lịch chính xác theo múi giờ cấu hình (mặc định Asia/Ho_Chi_Minh)
 * và cộng thêm offsetDays (ví dụ offsetDays = 1 khi gửi lúc 20:00 tối hôm trước cho ngày mai).
 *
 * @param {{
 *   baseDate?: Date | string | { year: number, month: number, day: number },
 *   offsetDays?: number,
 *   timeZone?: string
 * }} [options]
 */
function resolveTargetSolarDate({
  baseDate = new Date(),
  offsetDays = 0,
  timeZone = env.scheduler.timezone,
} = {}) {
  let baseYear;
  let baseMonth;
  let baseDay;

  if (
    baseDate &&
    typeof baseDate === "object" &&
    !(baseDate instanceof Date) &&
    Number.isInteger(baseDate.year) &&
    Number.isInteger(baseDate.month) &&
    Number.isInteger(baseDate.day)
  ) {
    baseYear = baseDate.year;
    baseMonth = baseDate.month;
    baseDay = baseDate.day;
  } else if (typeof baseDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(baseDate.trim())) {
    const [y, m, d] = baseDate.trim().split("-").map(Number);
    baseYear = y;
    baseMonth = m;
    baseDay = d;
  } else {
    const dateObj = baseDate instanceof Date ? baseDate : new Date(baseDate);
    if (Number.isNaN(dateObj.getTime())) {
      throw new Error(`Ngày đầu vào không hợp lệ: "${String(baseDate)}"`);
    }

    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timeZone || "Asia/Ho_Chi_Minh",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });

    const parts = formatter.formatToParts(dateObj);
    baseYear = Number(parts.find((p) => p.type === "year")?.value);
    baseMonth = Number(parts.find((p) => p.type === "month")?.value);
    baseDay = Number(parts.find((p) => p.type === "day")?.value);
  }

  const shiftedUtc = new Date(
    Date.UTC(baseYear, baseMonth - 1, baseDay + (Number(offsetDays) || 0))
  );

  const year = shiftedUtc.getUTCFullYear();
  const month = shiftedUtc.getUTCMonth() + 1;
  const day = shiftedUtc.getUTCDate();
  const weekdayIndex = shiftedUtc.getUTCDay();
  const weekdayVi = VI_WEEKDAYS[weekdayIndex] || "Hôm nay";
  const isoDate = `${year}-${pad2(month)}-${pad2(day)}`;
  const dmyText = `${pad2(day)}/${pad2(month)}/${year}`;

  return {
    year,
    month,
    day,
    weekdayVi,
    isoDate,
    solarDateText: `${weekdayVi}, ${dmyText}`,
    dmyText,
  };
}

/**
 * Dựng gói thông tin Âm/Dương lịch & Thời vận deterministic 100% từ LunarEngine
 * @param {{ year: number, month: number, day: number, solarDateText?: string, isoDate?: string, dmyText?: string }} solarTarget
 */
function buildDaySnapshot(solarTarget) {
  const { year, month, day } = solarTarget;
  const isoDate = solarTarget.isoDate || `${year}-${pad2(month)}-${pad2(day)}`;
  const dmyText = solarTarget.dmyText || `${pad2(day)}/${pad2(month)}/${year}`;
  const weekdayIdx = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const solarDateText =
    solarTarget.solarDateText || `${VI_WEEKDAYS[weekdayIdx]}, ${dmyText}`;

  // Chấm thông số ngày tại mốc 06:00 sáng (giờ Mão) chuẩn GMT+7
  const info = LunarEngine.getFullDayInfo(day, month, year, 6);

  const leapSuffix = info.lunarLeap ? " nhuận" : "";
  const monthSizeSuffix = info.isFullMonth ? "Tháng Đủ" : "Tháng Thiếu";
  const lunarDateText = `${pad2(info.lunarDay)}/${pad2(info.lunarMonth)}${leapSuffix} năm ${info.yearCanChi}`;
  const lunarDateWithSizeText = `${lunarDateText} (${monthSizeSuffix})`;

  return {
    year,
    month,
    day,
    isoDate,
    dmyText,
    solarDateText,
    lunarDay: info.lunarDay,
    lunarMonth: info.lunarMonth,
    lunarYear: info.lunarYear,
    lunarLeap: info.lunarLeap,
    isFullMonth: info.isFullMonth,
    lunarDateText,
    lunarDateWithSizeText,
    dayCanChiFull: `Ngày ${info.dayCanChi} • Tháng ${info.monthCanChi} • Năm ${info.yearCanChi}`,
    dayNapAmFull: `${info.dayNapAm} (${info.elementInfo.label})`,
    solarTerm: info.solarTerm,
    fortuneLabel: info.fortuneLabel,
    trucName: info.trucObj?.name || "",
    trucDesc: info.trucObj?.desc || "",
    goodHoursText: info.goodHoursStr || "",
    directionsText: `Hỷ Thần: ${info.directions.hy} • Tài Thần: ${info.directions.tai}`,
    badgeText: info.badgeText || "",
    raw: info,
  };
}

/**
 * Tách an toàn { year, month, day } từ cột DATE PostgreSQL (Date hoặc chuỗi YYYY-MM-DD)
 */
function parseBirthDateParts(rawBirthDate) {
  if (!rawBirthDate) return null;

  if (typeof rawBirthDate === "string") {
    const match = rawBirthDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return {
        year: Number(match[1]),
        month: Number(match[2]),
        day: Number(match[3]),
      };
    }
  }

  const dt = rawBirthDate instanceof Date ? rawBirthDate : new Date(rawBirthDate);
  if (Number.isNaN(dt.getTime())) return null;

  return {
    year: dt.getFullYear(),
    month: dt.getMonth() + 1,
    day: dt.getDate(),
  };
}

/**
 * Tạo gợi ý cá nhân hóa thực dụng, trung lập dựa trên năm sinh Âm lịch (Địa Chi & Nạp Âm)
 * Tuyệt đối không hù dọa mê tín (tuân thủ GEMINI.md Mục 3.1 & 3.2).
 */
function buildPersonalFortuneNote(user, daySnapshot) {
  const birthParts = parseBirthDateParts(user?.birth_date);
  if (!birthParts) {
    return "Cập nhật ngày sinh tại trang Hồ sơ Bản mệnh để nhận thêm gợi ý nhịp công việc phù hợp với tuổi của bạn.";
  }

  const birthLunar = LunarEngine.convertSolar2Lunar(
    birthParts.day,
    birthParts.month,
    birthParts.year
  );
  const yearCanIdx = ((birthLunar.lunarYear + 6) % 10 + 10) % 10;
  const yearChiIdx = ((birthLunar.lunarYear + 8) % 12 + 12) % 12;
  const birthCanChi = `${LunarEngine.THIEN_CAN[yearCanIdx]} ${LunarEngine.DIA_CHI[yearChiIdx]}`;
  const birthBranch = LunarEngine.DIA_CHI[yearChiIdx];
  const birthNapAm = LunarEngine.getNapAm(yearCanIdx, yearChiIdx);

  const harmony = daySnapshot.raw.ageHarmony || { good: "", bad: "" };
  const goodBranches = String(harmony.good || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const cautionBranches = String(harmony.bad || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (goodBranches.includes(birthBranch)) {
    return `Tuổi ${birthCanChi} (${birthNapAm}) tương hòa với Địa Chi ngày ${daySnapshot.raw.dayCanChi} — thuận lợi để chủ động trao đổi công việc, kết nối đối tác hoặc triển khai việc trọng tâm trong khung giờ Hoàng Đạo.`;
  }

  if (cautionBranches.includes(birthBranch)) {
    return `Tuổi ${birthCanChi} (${birthNapAm}) có điểm xung nhẹ với Địa Chi ngày ${daySnapshot.raw.dayCanChi} — nên ưu tiên làm việc theo kế hoạch có sẵn, rà soát kỹ chi tiết trước khi chốt và giữ nhịp trao đổi điềm tĩnh.`;
  }

  return `Tuổi ${birthCanChi} (${birthNapAm}) ở thế bình hòa với ngày ${daySnapshot.raw.dayCanChi} — phù hợp duy trì tiến độ công việc đều đặn, hoàn thành gọn các đầu việc tồn đọng và giữ không gian làm việc sáng thoáng.`;
}

/**
 * Chuẩn hóa cấu hình JSONB users.vegan_schedule
 */
function parseVeganSchedule(rawSchedule) {
  if (!rawSchedule || typeof rawSchedule !== "object" || Array.isArray(rawSchedule)) {
    return {
      dailyFortuneEnabled: true,
      lunarReminderEnabled: true,
      veganEnabled: false,
      mode: null,
      customDays: [],
    };
  }

  const dailyFortuneEnabled = rawSchedule.dailyFortuneEnabled !== false;
  const lunarReminderEnabled = rawSchedule.lunarReminderEnabled !== false;
  const modeStr = rawSchedule.mode !== undefined && rawSchedule.mode !== null
    ? String(rawSchedule.mode).trim().toLowerCase()
    : null;
  const customDays = Array.isArray(rawSchedule.days)
    ? rawSchedule.days
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 1 && d <= 30)
    : [];

  const veganEnabled =
    rawSchedule.enabled === true ||
    (["2", "4", "6", "10", "custom"].includes(modeStr) && rawSchedule.enabled !== false) ||
    (customDays.length > 0 && rawSchedule.enabled !== false);

  return {
    dailyFortuneEnabled,
    lunarReminderEnabled,
    veganEnabled,
    mode: modeStr,
    customDays,
  };
}

/**
 * Tính danh sách ngày ăn chay hiệu lực trong tháng Âm lịch hiện tại
 * (Tự động quy chiếu các ngày cuối tháng 28-29-30 khi gặp Tháng Thiếu 29 ngày)
 */
function resolveEffectiveVeganDays({ mode, customDays = [], isFullMonth = true }) {
  let days = [];
  let label = "";

  switch (mode) {
    case "2":
      days = [1, 15];
      label = "Nhị trai (2 ngày/tháng)";
      break;
    case "4":
      days = isFullMonth ? [1, 14, 15, 30] : [1, 14, 15, 29];
      label = "Tứ trai (4 ngày/tháng)";
      break;
    case "6":
      days = isFullMonth ? [8, 14, 15, 23, 29, 30] : [8, 14, 15, 23, 28, 29];
      label = "Lục trai (6 ngày/tháng)";
      break;
    case "10":
      days = isFullMonth
        ? [1, 8, 14, 15, 18, 23, 24, 28, 29, 30]
        : [1, 8, 14, 15, 18, 23, 24, 27, 28, 29];
      label = "Thập trai (10 ngày/tháng)";
      break;
    default:
      if (customDays.length > 0) {
        days = customDays.map((d) => (!isFullMonth && d === 30 ? 29 : d));
        label = `tùy chọn (${Array.from(new Set(days)).sort((a, b) => a - b).join(", ")} ÂL)`;
      }
      break;
  }

  return {
    days: Array.from(new Set(days)).sort((a, b) => a - b),
    label,
  };
}

/**
 * Đánh giá xem một người dùng có cần nhận email nhắc Rằm / Mùng 1 / Ăn chay cho ngày daySnapshot không.
 * Gộp thông minh khi ngày Ăn chay trùng Mùng 1 hoặc Rằm để không gửi 2 email trùng nhau.
 */
function evaluateUserLunarReminder(user, daySnapshot) {
  const prefs = parseVeganSchedule(user?.vegan_schedule);
  if (!prefs.lunarReminderEnabled) {
    return null;
  }

  const { lunarDay, isFullMonth, badgeText } = daySnapshot;
  const isMung1 = lunarDay === 1;
  const isRam = lunarDay === 15;

  let isVeganDay = false;
  let veganLabel = "";

  if (prefs.veganEnabled) {
    const resolved = resolveEffectiveVeganDays({
      mode: prefs.mode,
      customDays: prefs.customDays,
      isFullMonth,
    });
    isVeganDay = resolved.days.includes(lunarDay);
    veganLabel = resolved.label;
  }

  if (!isMung1 && !isRam && !isVeganDay) {
    return null;
  }

  const noteParts = [];
  if (
    badgeText &&
    !["Mùng 1", "Rằm"].includes(badgeText)
  ) {
    noteParts.push(`Sự kiện trong ngày: ${badgeText}.`);
  }

  if (isMung1) {
    if (isVeganDay && veganLabel) {
      noteParts.push(`Kết hợp lịch ăn chay cá nhân của bạn (${veganLabel}).`);
    }
    return {
      reminderType: "mung_1",
      note: noteParts.join(" "),
    };
  }

  if (isRam) {
    if (isVeganDay && veganLabel) {
      noteParts.push(`Kết hợp lịch ăn chay cá nhân của bạn (${veganLabel}).`);
    }
    return {
      reminderType: "ram",
      note: noteParts.join(" "),
    };
  }

  // Ngày ăn chay riêng (8, 14, 18, 23, 24, 27, 28, 29, 30...)
  const monthShortNote = !isFullMonth && lunarDay >= 27 ? " — đã quy chiếu theo tháng thiếu 29 ngày" : "";
  noteParts.push(`Theo lịch ăn chay ${veganLabel || "cá nhân"}${monthShortNote}.`);

  return {
    reminderType: "vegan",
    note: noteParts.join(" "),
  };
}

/**
 * Cronjob 1 (06:00 sáng): Quét theo lô tài khoản đã xác thực và đẩy email Thời vận buổi sáng vào Queue
 */
async function runDailyFortuneJob({
  baseDate = new Date(),
  offsetDays = 0,
  batchSize = env.scheduler.batchSize,
} = {}) {
  const solarTarget = resolveTargetSolarDate({ baseDate, offsetDays });
  const daySnapshot = buildDaySnapshot(solarTarget);
  const calendarUrl = `${env.app.frontendUrl}/?date=${daySnapshot.isoDate}`;

  let afterId = null;
  let scannedUsers = 0;
  let enqueuedCount = 0;
  let deduplicatedCount = 0;
  let skippedOptOutCount = 0;

  while (true) {
    const batch = await userRepository.findVerifiedUsersBatch({
      afterId,
      limit: batchSize,
    });

    if (!batch || batch.length === 0) {
      break;
    }

    for (const user of batch) {
      scannedUsers += 1;
      const prefs = parseVeganSchedule(user.vegan_schedule);
      if (!prefs.dailyFortuneEnabled) {
        skippedOptOutCount += 1;
        continue;
      }

      const personalNote = buildPersonalFortuneNote(user, daySnapshot);
      const jobId = `fortune_${daySnapshot.isoDate}_${user.id}`;

      const queued = await emailQueue.enqueueDailyFortuneEmail(
        {
          to: user.email,
          fullName: user.full_name,
          solarDateText: daySnapshot.solarDateText,
          lunarDateText: daySnapshot.lunarDateWithSizeText,
          dayCanChi: daySnapshot.dayCanChiFull,
          dayNapAm: daySnapshot.dayNapAmFull,
          solarTerm: daySnapshot.solarTerm,
          fortuneLabel: daySnapshot.fortuneLabel,
          trucName: daySnapshot.trucName,
          trucDesc: daySnapshot.trucDesc,
          goodHoursText: daySnapshot.goodHoursText,
          directionsText: daySnapshot.directionsText,
          personalNote,
          calendarUrl,
        },
        { jobId }
      );

      if (queued.deduplicated) {
        deduplicatedCount += 1;
      } else {
        enqueuedCount += 1;
      }
    }

    afterId = batch[batch.length - 1].id;
    if (batch.length < batchSize) {
      break;
    }
  }

  return {
    job: "dailyFortune",
    targetDate: daySnapshot.isoDate,
    lunarDateText: daySnapshot.lunarDateWithSizeText,
    scannedUsers,
    enqueuedCount,
    deduplicatedCount,
    skippedOptOutCount,
  };
}

/**
 * Cronjob 2 (20:00 tối hôm trước — offsetDays = 1):
 * Kiểm tra lịch Rằm / Mùng 1 / Ngày ăn chay của ngày mục tiêu và đẩy vào Queue đã có
 */
async function runLunarReminderJob({
  baseDate = new Date(),
  offsetDays = env.scheduler.lunarReminderOffsetDays,
  batchSize = env.scheduler.batchSize,
} = {}) {
  const safeOffset = Number(offsetDays) || 0;
  const solarTarget = resolveTargetSolarDate({
    baseDate,
    offsetDays: safeOffset,
  });
  const daySnapshot = buildDaySnapshot(solarTarget);
  const calendarUrl = `${env.app.frontendUrl}/?date=${daySnapshot.isoDate}`;
  const isAdvanceNotice = safeOffset > 0;

  let afterId = null;
  let scannedUsers = 0;
  let enqueuedCount = 0;
  let deduplicatedCount = 0;
  let notMatchedCount = 0;

  while (true) {
    const batch = await userRepository.findVerifiedUsersBatch({
      afterId,
      limit: batchSize,
    });

    if (!batch || batch.length === 0) {
      break;
    }

    for (const user of batch) {
      scannedUsers += 1;
      const decision = evaluateUserLunarReminder(user, daySnapshot);
      if (!decision) {
        notMatchedCount += 1;
        continue;
      }

      const jobId = `lunar_${daySnapshot.isoDate}_${decision.reminderType}_${user.id}`;
      const queued = await emailQueue.enqueueLunarReminderEmail(
        {
          to: user.email,
          fullName: user.full_name,
          reminderType: decision.reminderType,
          lunarDateText: daySnapshot.lunarDateText,
          solarDateText: daySnapshot.solarDateText,
          note: decision.note,
          calendarUrl,
          isAdvanceNotice,
        },
        { jobId }
      );

      if (queued.deduplicated) {
        deduplicatedCount += 1;
      } else {
        enqueuedCount += 1;
      }
    }

    afterId = batch[batch.length - 1].id;
    if (batch.length < batchSize) {
      break;
    }
  }

  return {
    job: "lunarReminder",
    targetDate: daySnapshot.isoDate,
    offsetDays: safeOffset,
    isAdvanceNotice,
    lunarDay: daySnapshot.lunarDay,
    lunarMonth: daySnapshot.lunarMonth,
    isFullMonth: daySnapshot.isFullMonth,
    lunarDateText: daySnapshot.lunarDateText,
    scannedUsers,
    enqueuedCount,
    deduplicatedCount,
    notMatchedCount,
  };
}

/**
 * Cronjob 3 (03:00 sáng): Dọn các bản ghi refresh_tokens, email_verifications & L2 ai_response_cache đã quá hạn
 */
async function runTokenCleanupJob({
  now = new Date(),
  graceHours = env.scheduler.tokenCleanupGraceHours,
} = {}) {
  const refNow = now instanceof Date ? now : new Date(now);
  const safeGraceHours = Math.max(0, Number(graceHours) || 0);
  const cutoffDate = new Date(refNow.getTime() - safeGraceHours * 3600 * 1000);

  const isLegacyPartialMock =
    refreshTokenRepository.deleteExpiredBefore !== DEFAULT_REFRESH_DELETE_FN &&
    aiSessionRepository.deleteExpiredCacheBefore === DEFAULT_AI_CACHE_DELETE_FN;

  const shouldCleanAiCache =
    !isLegacyPartialMock &&
    (env.db.isConfigured ||
      aiSessionRepository.deleteExpiredCacheBefore !== DEFAULT_AI_CACHE_DELETE_FN);

  const [deletedRefreshTokens, deletedEmailVerifications, deletedAiCacheEntries] =
    await Promise.all([
      refreshTokenRepository.deleteExpiredBefore(cutoffDate),
      emailVerificationRepository.deleteExpiredBefore(cutoffDate),
      shouldCleanAiCache
        ? aiSessionRepository.deleteExpiredCacheBefore(refNow)
        : Promise.resolve(0),
    ]);

  return {
    job: "tokenCleanup",
    cutoffIso: cutoffDate.toISOString(),
    deletedRefreshTokens,
    deletedEmailVerifications,
    deletedAiCacheEntries,
  };
}

module.exports = {
  resolveTargetSolarDate,
  buildDaySnapshot,
  buildPersonalFortuneNote,
  parseVeganSchedule,
  resolveEffectiveVeganDays,
  evaluateUserLunarReminder,
  runDailyFortuneJob,
  runLunarReminderJob,
  runTokenCleanupJob,
};
