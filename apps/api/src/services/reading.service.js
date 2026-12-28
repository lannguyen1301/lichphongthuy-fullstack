const ApiError = require("#utils/ApiError.js");
const prismaConfig = require("#config/prisma.js");
const { parseCursorRequest, buildCursorMeta } = require("#utils/cursor.js");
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
