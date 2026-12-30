const crypto = require("node:crypto");
const {
  LunarEngine,
  DestinyEngine,
  ensureEnginesReady,
} = require("@lichphongthuy/shared-engines");
const ApiError = require("#utils/ApiError.js");
const simService = require("#services/sim.service.js");
const kymonService = require("#services/kymon.service.js");
const phitinhService = require("#services/phitinh.service.js");
const birthContextService = require("#services/birthContext.service.js");
const {
  normalizeSubTopic,
  sanitizePageSummary,
} = require("#services/ai/promptBuilder.js");

const SUBTOPIC_TITLE_PREFIX = {
  tuvi: "Luận Tử Vi Nam Phái",
  xemtuoi: "Luận Xem Tuổi Hợp – Xung",
  battrach: "Luận Bát Trạch Minh Cảnh",
  saohan: "Luận Sao Hạn & 5 Đại Hạn",
  xongdat: "Luận Tuổi Xông Đất Đầu Năm",
  dungsu: "Luận Trạch Nhật Dụng Sự",
};

const SOLAR_HISTORICAL_MILESTONES = {
  "1/1": ["Tết Dương lịch — Khởi đầu năm mới"],
  "3/2": ["Kỷ niệm ngày thành lập Đảng Cộng sản Việt Nam (03/02/1930)"],
  "27/2": ["Ngày Thầy thuốc Việt Nam (27/02) — Tri ân ngành Y tế"],
  "8/3": ["Ngày Quốc tế Phụ nữ & Khởi nghĩa Hai Bà Trưng"],
  "26/3": ["Ngày truyền thống thanh niên Việt Nam (26/03)"],
  "30/4": ["Ngày Giải phóng miền Nam, thống nhất đất nước (30/04/1975)"],
  "1/5": ["Ngày Quốc tế Lao động (01/05)"],
  "7/5": ["Kỷ niệm Chiến thắng Điện Biên Phủ (07/05/1954)"],
  "19/5": ["Kỷ niệm ngày sinh Chủ tịch Hồ Chí Minh (19/05/1890)"],
  "1/6": ["Ngày Quốc tế Thiếu nhi (01/06)"],
  "28/6": ["Ngày Gia đình Việt Nam (28/06) — Gìn giữ nếp nhà Việt"],
  "27/7": ["Ngày Thương binh - Liệt sĩ (27/07) — Đạo lý Uống nước nhớ nguồn"],
  "19/8": ["Kỷ niệm Cách mạng Tháng Tám thành công (19/08/1945)"],
  "2/9": ["Ngày Quốc khánh nước Cộng hòa Xã hội Chủ nghĩa Việt Nam (02/09/1945)"],
  "10/10": ["Kỷ niệm Ngày Giải phóng Thủ đô (10/10/1954)"],
  "20/10": ["Ngày Phụ nữ Việt Nam (20/10)"],
  "20/11": ["Ngày Nhà giáo Việt Nam (20/11) — Truyền thống Tôn sư trọng đạo"],
  "23/11": ["Ngày Di sản Văn hóa Việt Nam (23/11)"],
  "22/12": ["Ngày thành lập Quân đội Nhân dân Việt Nam (22/12/1944)"],
};

const LUNAR_CULTURAL_MILESTONES = {
  "1/1": ["Mùng 1 Tết Nguyên Đán — Tết Cổ truyền dân tộc"],
  "2/1": ["Mùng 2 Tết Nguyên Đán — Tri ân họ hàng, gia đạo"],
  "3/1": ["Mùng 3 Tết Nguyên Đán — Mùng 3 Tết Thầy"],
  "15/1": ["Rằm Tháng Giêng (Tết Nguyên Tiêu) — Lễ cầu an đầu năm"],
  "3/3": ["Tết Hàn Thực (03/03 Âm lịch) — Nhớ về cội nguồn"],
  "10/3": ["Giỗ Tổ Hùng Vương (10/03 Âm lịch) — Quốc lễ hướng về đất Tổ Phong Châu"],
  "15/4": ["Đại lễ Phật Đản (15/04 Âm lịch) — Hướng thiện & từ bi"],
  "5/5": ["Tết Đoan Ngọ (05/05 Âm lịch) — Tiết giao mùa giữ gìn sức khỏe"],
  "15/7": ["Lễ Vu Lan Báo Hiếu (15/07 Âm lịch) — Đạo hiếu văn hóa Việt"],
  "15/8": ["Tết Trung Thu (Rằm tháng Tám) — Đoàn viên gia đình"],
  "9/9": ["Tết Trùng Cửu (09/09 Âm lịch) — Kính lão đắc thọ"],
  "10/10": ["Tết Thường Tân / Tết Cơm Mới (10/10 Âm lịch) — Tri ân mùa màng"],
  "23/12": ["Lễ Ông Công Ông Táo (23 tháng Chạp) — Sum họp cuối năm"],
};

function pad2(n) {
  return String(n ?? 0).padStart(2, "0");
}

function getVietnamTodayParts() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = {};
  for (const p of formatter.formatToParts(new Date())) {
    parts[p.type] = p.value;
  }
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute) || 0;
  return {
    year,
    month,
    day,
    hour,
    minute,
    isoDate: `${year}-${pad2(month)}-${pad2(day)}`,
  };
}

function parseSolarDateInput(input = {}) {
  if (input.date) {
    const str = String(input.date).trim();
    const match = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) {
      throw ApiError.badRequest("Định dạng ngày phải là YYYY-MM-DD", {
        code: "INVALID_DATE_FORMAT",
      });
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
      probe.getUTCFullYear() !== year ||
      probe.getUTCMonth() !== month - 1 ||
      probe.getUTCDate() !== day
    ) {
      throw ApiError.badRequest(`Ngày Dương lịch "${str}" không tồn tại`, {
        code: "INVALID_CALENDAR_DATE",
      });
    }
    return { year, month, day, isoDate: str };
  }

  if (input.year && input.month && input.day) {
    const year = Number(input.year);
    const month = Number(input.month);
    const day = Number(input.day);
    const isoDate = `${year}-${pad2(month)}-${pad2(day)}`;
    return parseSolarDateInput({ date: isoDate });
  }

  const nowVn = getVietnamTodayParts();
  return {
    year: nowVn.year,
    month: nowVn.month,
    day: nowVn.day,
    isoDate: nowVn.isoDate,
  };
}

function normalizeElementSystem(raw) {
  const s = String(raw || "lacthu")
    .trim()
    .toLowerCase();
  if (s === "hado" || s === "ha_do") return "hado";
  return "lacthu";
}

function stableStringify(value) {
  if (value === null || value === undefined || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`)
    .join(",")}}`;
}

function computeDeterministicHash(payload) {
  return crypto.createHash("sha256").update(stableStringify(payload)).digest("hex");
}

function compactHexagram(hex) {
  if (!hex) return null;
  return {
    num: hex.num,
    name: hex.name,
    symbol: hex.symbol,
    nature: hex.nature || hex.tone || undefined,
    summary: hex.summary || hex.meaning || undefined,
  };
}

function compactSimSingleAnalysis(analysis, personalization) {
  const bc = analysis.layers?.batCuc || {};
  const nh = analysis.layers?.nguHanh || {};
  const ic = analysis.layers?.iching || {};
  const v9 = analysis.layers?.van9LinhDong || {};

  return {
    mode: "analyze",
    digits: analysis.digits,
    formatted: analysis.formatted,
    phoneMode: analysis.mode,
    carrier: analysis.carrier?.name || analysis.carrier || null,
    elementSystem: nh.system || "lacthu",
    totalScore: analysis.totalScore,
    grade: analysis.grade,
    lacThuPalace: analysis.lacThuPalace
      ? {
          num: analysis.lacThuPalace.num ?? analysis.lacThuPalace.palace,
          name: analysis.lacThuPalace.name,
          element: analysis.lacThuPalace.element,
        }
      : null,
    batCuc: {
      score: bc.score,
      maxScore: bc.maxScore,
      goodCount: bc.goodCount,
      badCount: bc.badCount,
      trailingZero: bc.trailingZero,
      trailingFive: bc.trailingFive,
      highlights: (bc.highlights || []).slice(0, 6),
      warnings: (bc.warnings || []).slice(0, 6),
      combinations: (bc.combinations || []).slice(0, 9).map((c) => ({
        pair: c.pair,
        star: c.starName || c.name || c.star,
        type: c.type || c.nature,
        neutralized: Boolean(c.neutralized || c.isNeutralized),
      })),
    },
    nguHanh: {
      score: nh.score,
      maxScore: nh.maxScore,
      dominantElement: nh.dominantElement || nh.tailElement || null,
      counts: nh.counts || nh.distribution || null,
      dungThanMatch: nh.dungThanMatch || nh.personalFit || null,
    },
    iching: {
      score: ic.score,
      maxScore: ic.maxScore,
      movingLine: ic.movingLine,
      primaryHex: compactHexagram(ic.primaryHex),
      nuclearHex: compactHexagram(ic.nuclearHex),
      transformedHex: compactHexagram(ic.transformedHex),
    },
    van9LinhDong: {
      score: v9.score,
      maxScore: v9.maxScore,
      num80: v9.num80 ?? v9.number80 ?? null,
      verdict: v9.verdict || v9.label || null,
      period9Fit: v9.period9Fit || v9.van9Note || null,
    },
    career: analysis.practicalGuide?.career
      ? {
          key: analysis.practicalGuide.career.key,
          label: analysis.practicalGuide.career.label,
          fitNote: analysis.practicalGuide.career.fitNote || analysis.practicalGuide.career.advice,
        }
      : null,
    personalization:
      personalization && personalization.source !== "none"
        ? {
            source: personalization.source,
            simUserProfile: personalization.simUserProfile,
            bazi: personalization.bazi
              ? {
                  dayMasterElementVi: personalization.bazi.dayMasterElementVi,
                  strengthLabel: personalization.bazi.strengthLabel,
                  dungThanVi: personalization.bazi.dungThanVi,
                  hyThanVi: personalization.bazi.hyThanVi,
                  kyThanVi: personalization.bazi.kyThanVi,
                }
              : null,
          }
        : { source: "none" },
  };
}

async function serializeSimContext(contextInput = {}, authUserId = null) {
  const elementSystem = normalizeElementSystem(contextInput.elementSystem);
  const isCompare =
    contextInput.mode === "compare" || Boolean(contextInput.phoneA && contextInput.phoneB);

  if (isCompare) {
    const { comparison, personalization } = await simService.compareSim(
      {
        ...contextInput,
        elementSystem,
      },
      authUserId
    );

    const canonicalContext = {
      mode: "compare",
      elementSystem,
      winner: comparison.winner,
      scoreDiff: comparison.scoreDiff,
      summary: comparison.summary || null,
      phoneA: compactSimSingleAnalysis(comparison.phoneA, personalization),
      phoneB: compactSimSingleAnalysis(comparison.phoneB, personalization),
    };

    return {
      defaultTitle: `Luận so sánh SIM ${comparison.phoneA.formatted} vs ${comparison.phoneB.formatted}`,
      canonicalContext,
    };
  }

  const { analysis, personalization } = await simService.analyzeSim(
    {
      ...contextInput,
      elementSystem,
    },
    authUserId
  );

  return {
    defaultTitle: `Luận SIM ${analysis.formatted} (${analysis.totalScore}/100)`,
    canonicalContext: compactSimSingleAnalysis(analysis, personalization),
  };
}

async function serializeKyMonContext(contextInput = {}) {
  const solar = parseSolarDateInput(contextInput);
  const nowVn = getVietnamTodayParts();
  const hour = Number.isInteger(Number(contextInput.hour))
    ? Math.min(23, Math.max(0, Number(contextInput.hour)))
    : nowVn.hour;
  const minute = Number.isInteger(Number(contextInput.minute))
    ? Math.min(59, Math.max(0, Number(contextInput.minute)))
    : 0;

  const basePayload = {
    year: solar.year,
    month: solar.month,
    day: solar.day,
    hour,
    minute,
    ...(contextInput.purposeId ? { purposeId: String(contextInput.purposeId).trim() } : {}),
  };

  const { chart, purposeAnalysis } = await kymonService.buildKyMonChart(basePayload);

  let phoneMatch = null;
  if (contextInput.phone && String(contextInput.phone).trim()) {
    const matched = await kymonService.matchKyMonPhone({
      ...basePayload,
      phone: String(contextInput.phone).trim(),
    });
    const pm = matched.phoneMatch;
    phoneMatch = {
      tail4: pm.tail4,
      rawPalace: pm.rawPalace,
      activePalace: pm.activePalace,
      mappedToKhon2: pm.mappedToKhon2,
      relationToDay: pm.relationToDay,
      palaceName: pm.cell?.palace?.name || null,
      gate: pm.cell?.gate?.name || null,
      star: pm.cell?.star?.name || null,
      deity: pm.cell?.deity?.name || null,
      score: pm.cell?.score ?? null,
    };
  }

  const canonicalContext = {
    solarDateTime: `${solar.isoDate} ${pad2(hour)}:${pad2(minute)}`,
    solarTerm: chart.solarTerm?.name || chart.solarTerm,
    isYangDun: chart.isYangDun,
    dunLabel: chart.dunLabel,
    juNumber: chart.juNumber,
    juLabel: chart.juLabel,
    yuanLabel: chart.yuanLabel,
    pillars: {
      year: chart.pillars?.year?.label,
      month: chart.pillars?.month?.label,
      day: chart.pillars?.day?.label,
      hour: chart.pillars?.hour?.label,
    },
    zhiFu: chart.zhiFu?.name || chart.zhiFu,
    zhiShi: chart.zhiShi?.name || chart.zhiShi,
    bestDirections: (chart.bestDirections || []).slice(0, 3),
    avoidDirections: (chart.avoidDirections || []).slice(0, 3),
    palaces: (chart.cells || []).map((c) => ({
      palaceNum: c.palaceNum,
      name: c.palace?.name,
      dir: c.palace?.dir,
      gate: c.gate?.name || null,
      star: c.star?.name || null,
      deity: c.deity?.name || null,
      heavenStem: c.heavenStem?.vi || c.heavenStem || null,
      earthStem: c.earthStem?.vi || c.earthStem || null,
      score: c.score,
      tone: c.tone,
      flags: (c.flags || []).map((f) => f.label || f.code || f),
    })),
    purposeAnalysis: purposeAnalysis
      ? {
          purposeId: purposeAnalysis.purpose?.id,
          purposeLabel: purposeAnalysis.purpose?.label,
          verdictTone: purposeAnalysis.verdictTone,
          verdictLabel: purposeAnalysis.verdictLabel,
          relationToDay: purposeAnalysis.relationToDay,
          primaryPalace: purposeAnalysis.primaryCell?.palace?.name || null,
          primaryDir: purposeAnalysis.primaryCell?.palace?.dir || null,
        }
      : null,
    phoneMatch,
  };

  return {
    defaultTitle: `Luận Kỳ Môn ${solar.isoDate} ${pad2(hour)}:${pad2(minute)} (${chart.juLabel})`,
    canonicalContext,
  };
}

async function serializePhiTinhContext(contextInput = {}, authUserId = null) {
  const isHouseMode =
    contextInput.mode === "house" || typeof contextInput.degree === "number";

  if (isHouseMode) {
    const degree = Number(contextInput.degree ?? 180);
    if (!Number.isFinite(degree) || degree < 0 || degree > 360) {
      throw ApiError.badRequest("Độ hướng nhà (degree) phải nằm trong khoảng 0..360", {
        code: "INVALID_HOUSE_DEGREE",
      });
    }

    const { chart } = await phitinhService.buildHouseChart(
      {
        ...contextInput,
        degree,
      },
      authUserId
    );

    const canonicalContext = {
      mode: "house",
      period: chart.period,
      annualYear: chart.annualYear,
      isSubstitute: chart.isSubstitute,
      chartTypeLabel: chart.chartTypeLabel,
      degree: chart.resolved?.degree,
      sittingMountain: chart.resolved?.sitting?.name,
      facingMountain: chart.resolved?.facing?.name,
      formations: chart.formations || [],
      userCungPhi: chart.userCungPhi
        ? {
            quai: chart.userCungPhi.quai,
            element: chart.userCungPhi.element,
            group: chart.userCungPhi.group,
          }
        : null,
      palaces: (chart.cells || []).map((c) => ({
        luoshu: c.luoshu,
        name: c.palace?.name,
        dir: c.palace?.dir,
        stars: c.stars,
        isSittingPalace: c.isSittingPalace,
        isFacingPalace: c.isFacingPalace,
        tone: c.tone,
        isUserGoodDir: Boolean(c.isUserGoodDir),
        isDoubleLucky: Boolean(c.isDoubleLucky),
      })),
    };

    return {
      defaultTitle: `Luận Phi Tinh Nhà Vận ${chart.period} — Tọa ${canonicalContext.sittingMountain} Hướng ${canonicalContext.facingMountain}`,
      canonicalContext,
    };
  }

  const solar = parseSolarDateInput(contextInput);
  const nowVn = getVietnamTodayParts();
  const hour = Number.isInteger(Number(contextInput.hour))
    ? Math.min(23, Math.max(0, Number(contextInput.hour)))
    : nowVn.hour;
  const minute = Number.isInteger(Number(contextInput.minute))
    ? Math.min(59, Math.max(0, Number(contextInput.minute)))
    : 0;

  const { chart } = await phitinhService.buildTimeChart(
    {
      ...contextInput,
      year: solar.year,
      month: solar.month,
      day: solar.day,
      hour,
      minute,
    },
    authUserId
  );

  const canonicalContext = {
    mode: "time",
    solarDateTime: `${solar.isoDate} ${pad2(hour)}:${pad2(minute)}`,
    solarTerm: chart.currentTietName,
    dunLabel: chart.dunLabel,
    centers: chart.centers,
    userCungPhi: chart.userCungPhi
      ? {
          quai: chart.userCungPhi.quai,
          element: chart.userCungPhi.element,
          group: chart.userCungPhi.group,
        }
      : null,
    palaces: (chart.cells || []).map((c) => ({
      luoshu: c.luoshu,
      name: c.palace?.name,
      dir: c.palace?.dir,
      stars: c.stars,
      score: c.score,
      tone: c.tone,
      isDoubleLucky: Boolean(c.isDoubleLucky),
    })),
  };

  return {
    defaultTitle: `Luận Thời Không Phi Tinh ${solar.isoDate} ${pad2(hour)}:${pad2(minute)}`,
    canonicalContext,
  };
}

async function serializeBaziContext(contextInput = {}, authUserId = null) {
  ensureEnginesReady();
  const ctx = await birthContextService.resolvePersonalizationContext(
    authUserId,
    contextInput
  );

  let destiny = ctx.destiny;
  if (!destiny && contextInput.birthDate) {
    destiny = DestinyEngine.buildDestinyProfile({
      fullName: contextInput.fullName,
      birthDate: contextInput.birthDate,
      birthHourKnown: contextInput.birthHourKnown,
      birthHourKey: contextInput.birthHourKey,
      gender: contextInput.gender,
    });
  }

  const targetSolar = parseSolarDateInput({
    date: contextInput.targetDate || contextInput.date,
  });
  const daySnap = LunarEngine.getFullDayInfo(
    targetSolar.day,
    targetSolar.month,
    targetSolar.year,
    12
  );

  const canonicalContext = {
    targetDay: {
      solarDate: targetSolar.isoDate,
      lunarDate: `${pad2(daySnap.lunarDay)}/${pad2(daySnap.lunarMonth)}/${daySnap.lunarYear}${
        daySnap.lunarLeap ? " (Nhuận)" : ""
      }`,
      solarTerm: daySnap.solarTerm,
      pillars: {
        year: daySnap.yearCanChi,
        month: daySnap.monthCanChi,
        day: daySnap.dayCanChi,
      },
      dayNapAm: daySnap.dayNapAm,
      truc: daySnap.trucObj?.name,
      auspiciousLabel: daySnap.fortuneLabel,
      directions: daySnap.directions,
      goodHours: daySnap.goodHoursStr,
    },
    destiny: destiny
      ? {
          solarBirthDate: destiny.solar?.isoDate,
          lunarBirthDate: destiny.lunar
            ? `${pad2(destiny.lunar.day)}/${pad2(destiny.lunar.month)}/${destiny.lunar.year}`
            : null,
          birthHourKnown: destiny.birthHourKnown,
          gender: destiny.gender,
          yearNapAm: destiny.yearNapAm,
          menhElementVi: destiny.menhElementVi,
          pillars: {
            year: { label: destiny.pillars.year.label, napAm: destiny.pillars.year.napAm },
            month: { label: destiny.pillars.month.label, napAm: destiny.pillars.month.napAm },
            day: { label: destiny.pillars.day.label, napAm: destiny.pillars.day.napAm },
            hour: destiny.pillars.hour
              ? { label: destiny.pillars.hour.label, napAm: destiny.pillars.hour.napAm }
              : null,
          },
          bazi: destiny.bazi,
          cungPhi: destiny.cungPhi
            ? {
                quai: destiny.cungPhi.quai,
                element: destiny.cungPhi.element,
                group: destiny.cungPhi.group,
              }
            : null,
        }
      : null,
  };

  const titleSuffix = destiny?.solar?.isoDate
    ? `Bản mệnh ${destiny.solar.isoDate}`
    : `Thời vận ngày ${targetSolar.isoDate}`;

  return {
    defaultTitle: `Luận Bát Tự & Thời Vận — ${titleSuffix}`,
    canonicalContext,
  };
}

/**
 * Chuẩn hóa ngữ cảnh Deterministic cho phiên tư vấn AI (`sim`, `kymon`, `phitinh`, `bazi`),
 * hỗ trợ tùy chọn `subTopic` (6 chuyên mục mở rộng) và `pageSummary` (tóm tắt kết quả màn hình).
 */
async function serializeConsultationContext({
  feature,
  contextInput = {},
  subTopic = null,
  pageSummary = "",
  authUserId = null,
} = {}) {
  ensureEnginesReady();
  const cleanFeature = String(feature || "")
    .trim()
    .toLowerCase();

  let serialized;
  switch (cleanFeature) {
    case "sim":
      serialized = await serializeSimContext(contextInput, authUserId);
      break;
    case "kymon":
      serialized = await serializeKyMonContext(contextInput);
      break;
    case "phitinh":
      serialized = await serializePhiTinhContext(contextInput, authUserId);
      break;
    case "bazi":
      serialized = await serializeBaziContext(contextInput, authUserId);
      break;
    default:
      throw ApiError.badRequest(
        `Phân hệ AI "${cleanFeature}" chưa được hỗ trợ (hỗ trợ: sim, kymon, phitinh, bazi)`,
        { code: "UNSUPPORTED_AI_FEATURE" }
      );
  }

  const cleanSubTopic = normalizeSubTopic(subTopic || contextInput?.subTopic);
  const cleanPageSummary = sanitizePageSummary(pageSummary || contextInput?.pageSummary);

  let canonicalContext = serialized.canonicalContext;
  let defaultTitle = serialized.defaultTitle;

  if (cleanSubTopic || cleanPageSummary) {
    canonicalContext = {
      ...serialized.canonicalContext,
      ...(cleanSubTopic ? { subTopic: cleanSubTopic } : {}),
      ...(cleanPageSummary ? { pageSummary: cleanPageSummary } : {}),
    };

    if (cleanSubTopic && SUBTOPIC_TITLE_PREFIX[cleanSubTopic]) {
      const firstLine = cleanPageSummary ? cleanPageSummary.split("\n")[0].trim() : "";
      const suffix = firstLine ? ` — ${firstLine.slice(0, 96)}` : "";
      defaultTitle = `${SUBTOPIC_TITLE_PREFIX[cleanSubTopic]}${suffix}`.slice(0, 190);
    }
  }

  const contextHash = computeDeterministicHash({
    feature: cleanFeature,
    canonicalContext,
  });

  return {
    feature: cleanFeature,
    subTopic: cleanSubTopic,
    pageSummary: cleanPageSummary,
    defaultTitle,
    canonicalContext,
    contextHash,
  };
}

/**
 * Nén ngữ cảnh Lịch Vạn Niên & Sự kiện lịch sử - văn hóa Việt Nam cho pipeline Tri ân lịch sử (4.1).
 */
function serializeHistoricalDayContext({ date, topic = "" } = {}) {
  const solar = parseSolarDateInput(date ? { date } : {});
  const info = LunarEngine.getFullDayInfo(solar.day, solar.month, solar.year, 8);
  const publicHolidays = LunarEngine.getVietnamPublicHolidays(solar.year);

  const commemorations = [];
  if (publicHolidays.has(solar.isoDate)) {
    commemorations.push(publicHolidays.get(solar.isoDate));
  }

  const solarKey = `${solar.day}/${solar.month}`;
  if (SOLAR_HISTORICAL_MILESTONES[solarKey]) {
    for (const item of SOLAR_HISTORICAL_MILESTONES[solarKey]) {
      if (!commemorations.includes(item)) commemorations.push(item);
    }
  }

  const lunarKey = `${info.lunarDay}/${info.lunarMonth}`;
  if (!info.lunarLeap && LUNAR_CULTURAL_MILESTONES[lunarKey]) {
    for (const item of LUNAR_CULTURAL_MILESTONES[lunarKey]) {
      if (!commemorations.includes(item)) commemorations.push(item);
    }
  }

  if (info.lunarDay === 1 && commemorations.length === 0) {
    commemorations.push("Ngày Sóc (Mùng 1 Âm lịch) — Khởi đầu chu kỳ trăng mới");
  } else if (info.lunarDay === 15 && commemorations.length === 0) {
    commemorations.push("Ngày Vọng (Rằm Âm lịch) — Trăng tròn viên mãn");
  }

  if (topic && String(topic).trim()) {
    commemorations.unshift(String(topic).trim());
  }

  return {
    solarDate: solar.isoDate,
    solarDisplay: `${pad2(solar.day)}/${pad2(solar.month)}/${solar.year}`,
    lunar: {
      day: info.lunarDay,
      month: info.lunarMonth,
      year: info.lunarYear,
      isLeap: Boolean(info.lunarLeap),
    },
    lunarDisplay: `${pad2(info.lunarDay)}/${pad2(info.lunarMonth)} Âm lịch${
      info.lunarLeap ? " (Nhuận)" : ""
    }`,
    pillars: {
      year: info.yearCanChi,
      month: info.monthCanChi,
      day: info.dayCanChi,
    },
    napAm: {
      year: info.yearNapAm,
      month: info.monthNapAm,
      day: info.dayNapAm,
    },
    solarTerm: info.solarTerm,
    truc: info.trucObj,
    auspicious: {
      status: info.fortuneStatus,
      label: info.fortuneLabel,
    },
    directions: info.directions,
    goodHoursSummary: info.goodHoursStr,
    commemorations,
  };
}

module.exports = {
  stableStringify,
  computeDeterministicHash,
  parseSolarDateInput,
  getVietnamTodayParts,
  serializeConsultationContext,
  serializeHistoricalDayContext,
};
