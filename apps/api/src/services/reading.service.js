const ApiError = require("#utils/ApiError.js");
const prismaConfig = require("#config/prisma.js");
const { parseCursorRequest, buildCursorMeta } = require("#utils/cursor.js");
const {
  LunarEngine,
  DestinyEngine,
  loadEngineData,
} = require("@lichphongthuy/shared-engines");
const savedReadingRepository = require("#repositories/savedReading.repository.js");
const simService = require("#services/sim.service.js");
const kymonService = require("#services/kymon.service.js");
const phitinhService = require("#services/phitinh.service.js");
const uploadService = require("#services/upload.service.js");
const {
  MAX_SAVED_READINGS_PER_USER,
  MAX_PINNED_READINGS_PER_USER,
} = require("#validations/reading.validation.js");

const MAX_TX_RETRIES = 5;
const pad2 = (n) => String(n ?? 0).padStart(2, "0");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const DIA_CHI_NAMES = [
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

let _ichingByCodeCache = null;
function getIchingByCodeMap() {
  if (_ichingByCodeCache) return _ichingByCodeCache;
  const list = loadEngineData("iching.json");
  _ichingByCodeCache = new Map(
    (Array.isArray(list) ? list : []).map((hex) => [
      String(hex.code || (Array.isArray(hex.lines) ? hex.lines.join("") : "")),
      hex,
    ])
  );
  return _ichingByCodeCache;
}

function resolveSolarDateFromCalendar({ year, month, day, calendarType, isLeap = false }) {
  if (calendarType !== "lunar") {
    return { year, month, day };
  }
  let converted = LunarEngine.convertLunar2Solar(day, month, year, isLeap ? 1 : 0, 7);
  if ((!converted || !converted.sYear) && isLeap) {
    converted = LunarEngine.convertLunar2Solar(day, month, year, 0, 7);
  }
  if (!converted || !converted.sYear) {
    throw ApiError.badRequest("Không thể quy đổi ngày Âm lịch sang Dương lịch hợp lệ", {
      code: "INVALID_LUNAR_DATE",
    });
  }
  return {
    year: converted.sYear,
    month: converted.sMonth,
    day: converted.sDay,
  };
}

function readingNotFound() {
  // Luôn trả 404 đồng nhất để không lộ sự tồn tại của UUID thuộc tài khoản khác (chống IDOR)
  return ApiError.notFound("Không tìm thấy bản ghi lịch sử tra cứu", {
    code: "READING_NOT_FOUND",
  });
}

function isSerializationConflict(err) {
  return Boolean(err && (err.code === "P2034" || err.code === "40001"));
}

function truncateTitle(str) {
  const clean = String(str || "").trim();
  return clean.length <= 180 ? clean : `${clean.slice(0, 177)}...`;
}

function formatVnDateTime(payload) {
  return `${pad2(payload.day)}/${pad2(payload.month)}/${payload.year} ${pad2(payload.hour)}:${pad2(payload.minute)}`;
}

/**
 * Thực thi lại Shared Engine tương ứng từ `inputPayload` đã validate để sinh `resultSnapshot`
 * chuẩn Deterministic First — chặn hoàn toàn việc client tự sửa điểm hoặc nhồi JSON giả.
 */
async function computeDeterministicReading(userId, feature, inputPayload) {
  // floorplanUrl / floorplanRotation chỉ là metadata hiển thị, không đưa vào Engine
  const { mode, floorplanUrl: _floorplanUrl, floorplanRotation: _floorplanRotation, ...engineInput } =
    inputPayload;

  if (feature === "sim") {
    if (mode === "compare") {
      const resultSnapshot = await simService.compareSim(engineInput, userId);
      const { phoneA, phoneB } = resultSnapshot.comparison;
      return {
        autoTitle: truncateTitle(`So sánh SIM ${phoneA.formatted} vs ${phoneB.formatted}`),
        resultSnapshot,
      };
    }

    const resultSnapshot = await simService.analyzeSim(engineInput, userId);
    const { formatted, totalScore, grade } = resultSnapshot.analysis;
    return {
      autoTitle: truncateTitle(`SIM ${formatted} — ${totalScore}/100 (${grade.label})`),
      resultSnapshot,
    };
  }

  if (feature === "kymon") {
    const dtLabel = formatVnDateTime(engineInput);
    if (mode === "purpose") {
      const resultSnapshot = await kymonService.analyzeKyMonPurpose(engineInput);
      return {
        autoTitle: truncateTitle(
          `Kỳ Môn ${dtLabel} — ${resultSnapshot.purposeAnalysis.purpose.label} (${resultSnapshot.chart.juLabel})`
        ),
        resultSnapshot,
      };
    }

    if (mode === "match_phone") {
      const resultSnapshot = await kymonService.matchKyMonPhone(engineInput);
      return {
        autoTitle: truncateTitle(
          `Kỳ Môn SĐT *${resultSnapshot.phoneMatch.tail4} — ${dtLabel} (${resultSnapshot.chart.juLabel})`
        ),
        resultSnapshot,
      };
    }

    const resultSnapshot = await kymonService.buildKyMonChart(engineInput);
    return {
      autoTitle: truncateTitle(`Bàn Kỳ Môn ${dtLabel} (${resultSnapshot.chart.juLabel})`),
      resultSnapshot,
    };
  }

  if (feature === "phitinh") {
    if (mode === "house") {
      const resultSnapshot = await phitinhService.buildHouseChart(engineInput, userId);
      const { period, resolved } = resultSnapshot.chart;
      return {
        autoTitle: truncateTitle(
          `Tinh Bàn Nhà Vận ${period} — Tọa ${resolved.sitting.name} Hướng ${resolved.facing.name} (${resolved.degree}°)`
        ),
        resultSnapshot,
      };
    }

    const dtLabel = formatVnDateTime(engineInput);
    const resultSnapshot = await phitinhService.buildTimeChart(engineInput, userId);
    return {
      autoTitle: truncateTitle(
        `Thời Không Phi Tinh ${dtLabel} (${resultSnapshot.chart.dunLabel})`
      ),
      resultSnapshot,
    };
  }

  if (feature === "bazi") {
    const solar = resolveSolarDateFromCalendar(engineInput);
    const hasKnownHour = Boolean(engineInput.hourKey && engineInput.hourKey !== "unknown");
    const profile = DestinyEngine.buildDestinyProfile({
      birthDate: solar,
      birthHourKnown: hasKnownHour,
      birthHourKey: hasKnownHour ? engineInput.hourKey : null,
      birthHour: hasKnownHour && engineInput.hour !== undefined ? engineInput.hour : null,
      gender: engineInput.gender,
      fullName: engineInput.fullName,
    });
    if (!profile) {
      throw ApiError.badRequest("Không thể lập lá số Bát Tự từ ngày giờ sinh đã gửi", {
        code: "INVALID_BAZI_INPUT",
      });
    }

    const resultSnapshot = {
      calendarType: engineInput.calendarType,
      solar: profile.solar,
      lunar: profile.lunar,
      gender: engineInput.gender,
      fullName: engineInput.fullName || null,
      birthHourKnown: profile.birthHourKnown,
      birthHourKey: profile.birthHourKey,
      pillars: {
        year: profile.pillars.year,
        month: profile.pillars.month,
        day: profile.pillars.day,
        hour: profile.pillars.hour,
      },
      dayMaster: {
        can: profile.pillars.day.can,
        chi: profile.pillars.day.chi,
        label: profile.pillars.day.label,
        element: profile.bazi.dayMasterElement,
        elementVi: profile.bazi.dayMasterElementVi,
      },
      strength: {
        isStrong: profile.bazi.isStrongDayMaster,
        label: profile.bazi.strengthLabel,
        supportScore: profile.bazi.supportScore,
        drainScore: profile.bazi.drainScore,
      },
      yongShen: {
        dungThan: profile.bazi.dungThan,
        dungThanVi: profile.bazi.dungThanVi,
        hyThan: profile.bazi.hyThan,
        hyThanVi: profile.bazi.hyThanVi,
        kyThan: profile.bazi.kyThan,
        kyThanVi: profile.bazi.kyThanVi,
      },
      yearCanChi: profile.yearCanChi,
      napAm: profile.yearNapAm,
      menhElement: profile.menhElement,
      menhElementVi: profile.menhElementVi,
      cungPhi: profile.cungPhi || null,
    };

    const dateTag = `${pad2(engineInput.day)}/${pad2(engineInput.month)}/${engineInput.year}${
      engineInput.calendarType === "lunar" ? " ÂL" : ""
    }`;
    const namePart = engineInput.fullName ? ` ${engineInput.fullName}` : "";
    return {
      autoTitle: truncateTitle(
        `Bát Tự${namePart} (${dateTag}) — Nhật Chủ ${profile.pillars.day.can} ${profile.bazi.dayMasterElementVi} • Dụng Thần ${profile.bazi.dungThanVi}`
      ),
      resultSnapshot,
    };
  }

  if (feature === "tuvi") {
    const solar = resolveSolarDateFromCalendar(engineInput);
    const chiIdx = Number.isInteger(engineInput.hourChiIdx) ? engineInput.hourChiIdx : 0;
    const profile = DestinyEngine.buildDestinyProfile({
      birthDate: solar,
      birthHourKnown: true,
      birthHour: engineInput.hour ?? chiIdx * 2,
      gender: engineInput.gender,
      fullName: engineInput.fullName,
    });
    if (!profile) {
      throw ApiError.badRequest("Không thể tính thông số Tử Vi từ ngày giờ sinh đã gửi", {
        code: "INVALID_TUVI_INPUT",
      });
    }

    const lunarYear = profile.lunar?.year ?? solar.year;
    const yearStemIdx = (((lunarYear + 6) % 10) + 10) % 10;
    const yearChiIdx = (((lunarYear + 8) % 12) + 12) % 12;
    const isYangYear = yearStemIdx % 2 === 0;
    const yinYangGender = `${isYangYear ? "Dương" : "Âm"} ${
      engineInput.gender === "female" ? "Nữ" : "Nam"
    }`;
    const lunarYearCanChi = `${LunarEngine.THIEN_CAN[yearStemIdx]} ${LunarEngine.DIA_CHI[yearChiIdx]}`;
    const lunarYearNapAm = LunarEngine.getNapAm(yearStemIdx, yearChiIdx);
    const hourChiName = DIA_CHI_NAMES[chiIdx] || "Tý";

    const resultSnapshot = {
      calendarType: engineInput.calendarType,
      isLeap: Boolean(engineInput.isLeap),
      solar: profile.solar,
      lunar: profile.lunar,
      gender: engineInput.gender,
      yinYangGender,
      hourChiIdx: chiIdx,
      hourChiName,
      viewYear: engineInput.viewYear,
      fullName: engineInput.fullName || null,
      yearCanChi: lunarYearCanChi,
      napAm: lunarYearNapAm,
      menhElement: LunarEngine.resolveElementInfo(lunarYearNapAm).key,
      pillars: {
        year: profile.pillars.year.label,
        month: profile.pillars.month.label,
        day: profile.pillars.day.label,
        hour: profile.pillars.hour?.label || null,
      },
      summaryPreview: engineInput.summaryPreview ?? null,
    };

    const namePart = engineInput.fullName ? ` ${engineInput.fullName}` : "";
    return {
      autoTitle: truncateTitle(
        `Lá số Tử Vi${namePart} (${lunarYearCanChi} • ${yinYangGender}) — Hạn ${engineInput.viewYear}`
      ),
      resultSnapshot,
    };
  }

  if (feature === "iching") {
    const byCode = getIchingByCodeMap();
    const lines = engineInput.lines;
    const primaryBits = lines.map((s) => (s === 7 || s === 9 ? 1 : 0));
    const primaryCode = primaryBits.join("");
    const primaryHex = byCode.get(primaryCode);
    if (!primaryHex) {
      throw ApiError.badRequest("Không tìm thấy quẻ Kinh Dịch tương ứng với 6 hào đã gửi", {
        code: "INVALID_ICHING_LINES",
      });
    }

    const changingLines = [];
    for (let i = 0; i < 6; i += 1) {
      if (lines[i] === 6 || lines[i] === 9) {
        changingLines.push(i + 1);
      }
    }

    const nuclearCode = [
      primaryBits[1],
      primaryBits[2],
      primaryBits[3],
      primaryBits[2],
      primaryBits[3],
      primaryBits[4],
    ].join("");
    const nuclearHex = byCode.get(nuclearCode) || null;

    let transformedHex = null;
    if (changingLines.length > 0) {
      const transformedCode = lines
        .map((s) => (s === 6 ? 1 : s === 9 ? 0 : s === 7 ? 1 : 0))
        .join("");
      transformedHex = byCode.get(transformedCode) || null;
    }

    const resultSnapshot = {
      lines,
      primaryNumber: primaryHex.number,
      primaryName: primaryHex.name?.full || `Quẻ #${primaryHex.number}`,
      primaryShortName: primaryHex.name?.short || `Quẻ ${primaryHex.number}`,
      primarySlug: primaryHex.slug || pad2(primaryHex.number),
      primaryCode,
      primaryFortune: primaryHex.fortune?.label || "Bình Hòa",
      nuclearNumber: nuclearHex?.number ?? null,
      nuclearName: nuclearHex?.name?.full ?? null,
      nuclearSlug: nuclearHex?.slug ?? null,
      changingLines,
      transformedNumber: transformedHex?.number ?? null,
      transformedName: transformedHex?.name?.full ?? null,
      transformedShortName: transformedHex?.name?.short ?? null,
      transformedSlug: transformedHex?.slug ?? null,
      question: engineInput.question || null,
      castAt: engineInput.castAt || null,
    };

    const transLabel = transformedHex
      ? ` → Biến #${pad2(transformedHex.number)} ${transformedHex.name?.short || ""}`.trimEnd()
      : " (Quẻ Tĩnh)";

    return {
      autoTitle: truncateTitle(
        `Quẻ #${pad2(primaryHex.number)} ${resultSnapshot.primaryName}${transLabel}`
      ),
      resultSnapshot,
    };
  }

  throw ApiError.badRequest(`Chưa hỗ trợ engine tự động cho feature '${feature}'`, {
    code: "UNSUPPORTED_READING_FEATURE",
  });
}

async function runSerializableWithRetry(workFn) {
  for (let attempt = 1; attempt <= MAX_TX_RETRIES; attempt += 1) {
    try {
      return await prismaConfig.runInTransaction(workFn, {
        isolationLevel: "Serializable",
      });
    } catch (err) {
      if (isSerializationConflict(err) && attempt < MAX_TX_RETRIES) {
        await sleep(10 * attempt + Math.floor(Math.random() * 20));
        continue;
      }
      if (isSerializationConflict(err)) {
        throw ApiError.conflict("Hệ thống đang bận, vui lòng thử lại", {
          code: "TRANSACTION_CONFLICT",
        });
      }
      throw err;
    }
  }
  /* istanbul ignore next */
  throw ApiError.internal();
}

async function listReadings(userId, query) {
  // Cursor opt-in: `cursor` hiện diện ("" = trang đầu). Vắng mặt -> giữ nguyên offset page/limit.
  if (query.cursor !== undefined) {
    const { keys } = parseCursorRequest("savedReading", query.sort, query.cursor);
    const { items, hasMore, nextKeys } = await savedReadingRepository.listKeysetByUser(userId, {
      ...query,
      cursorKeys: keys,
    });
    return {
      items,
      meta: buildCursorMeta("savedReading", query.sort, { limit: query.limit, hasMore, nextKeys }),
    };
  }

  const { items, total } = await savedReadingRepository.listByUser(userId, query);
  return {
    items,
    meta: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

async function getStats(userId) {
  return {
    stats: await savedReadingRepository.getStatsByUser(userId),
    limits: {
      maxTotal: MAX_SAVED_READINGS_PER_USER,
      maxPinned: MAX_PINNED_READINGS_PER_USER,
    },
  };
}

async function getReading(userId, id) {
  const reading = await savedReadingRepository.findByIdAndUser(id, userId);
  if (!reading) throw readingNotFound();
  return { reading };
}

async function createReading(userId, { feature, title, isPinned, inputPayload }) {
  // Ảnh mặt bằng đính kèm bắt buộc thuộc chính user đang đăng nhập (chống IDOR / trỏ sang file người khác)
  if (inputPayload.floorplanUrl !== undefined) {
    uploadService.assertFloorplanUrlOwnedBy(userId, inputPayload.floorplanUrl);
  }

  // Tính toán deterministic ngoài transaction để giữ thời gian khóa DB cực ngắn
  const { autoTitle, resultSnapshot } = await computeDeterministicReading(
    userId,
    feature,
    inputPayload
  );
  const effectiveTitle = title ? truncateTitle(title) : autoTitle;

  const created = await runSerializableWithRetry(async (tx) => {
    const currentTotal = await savedReadingRepository.countByUser(userId, tx);
    if (currentTotal >= MAX_SAVED_READINGS_PER_USER) {
      throw ApiError.conflict(
        `Mỗi tài khoản chỉ được lưu tối đa ${MAX_SAVED_READINGS_PER_USER} bản ghi lịch sử tra cứu`,
        { code: "READING_LIMIT_REACHED" }
      );
    }

    if (isPinned) {
      const currentPinned = await savedReadingRepository.countPinnedByUser(userId, tx);
      if (currentPinned >= MAX_PINNED_READINGS_PER_USER) {
        throw ApiError.conflict(
          `Mỗi tài khoản chỉ được ghim tối đa ${MAX_PINNED_READINGS_PER_USER} bản ghi yêu thích`,
          { code: "PINNED_READING_LIMIT_REACHED" }
        );
      }
    }

    return savedReadingRepository.create(
      userId,
      {
        feature,
        title: effectiveTitle,
        inputPayload,
        resultSnapshot,
        isPinned,
      },
      tx
    );
  });

  return { reading: created };
}

async function updateReading(userId, id, patch) {
  // Nếu chuyển sang trạng thái ghim (isPinned = true), kiểm tra quota ghim trong transaction Serializable
  if (patch.isPinned === true) {
    const updated = await runSerializableWithRetry(async (tx) => {
      const existing = await savedReadingRepository.findByIdAndUser(id, userId, tx);
      if (!existing) throw readingNotFound();

      if (!existing.isPinned) {
        const currentPinned = await savedReadingRepository.countPinnedByUser(userId, tx);
        if (currentPinned >= MAX_PINNED_READINGS_PER_USER) {
          throw ApiError.conflict(
            `Mỗi tài khoản chỉ được ghim tối đa ${MAX_PINNED_READINGS_PER_USER} bản ghi yêu thích`,
            { code: "PINNED_READING_LIMIT_REACHED" }
          );
        }
      }

      return savedReadingRepository.updateByIdAndUser(id, userId, patch, tx);
    });

    if (!updated) throw readingNotFound();
    return { reading: updated };
  }

  const updated = await savedReadingRepository.updateByIdAndUser(id, userId, patch);
  if (!updated) throw readingNotFound();
  return { reading: updated };
}

async function deleteReading(userId, id) {
  const deleted = await savedReadingRepository.deleteByIdAndUser(id, userId);
  if (!deleted) throw readingNotFound();
  return { id };
}

module.exports = {
  listReadings,
  getStats,
  getReading,
  createReading,
  updateReading,
  deleteReading,
};
