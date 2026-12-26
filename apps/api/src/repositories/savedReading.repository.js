const prismaConfig = require("#config/prisma.js");

const SUMMARY_SELECT = Object.freeze({
  id: true,
  feature: true,
  title: true,
  inputPayload: true,
  isPinned: true,
  createdAt: true,
});

const DETAIL_SELECT = Object.freeze({
  ...SUMMARY_SELECT,
  resultSnapshot: true,
});

const ORDER_BY_MAP = Object.freeze({
  pinnedFirst: [{ isPinned: "desc" }, { createdAt: "desc" }, { id: "asc" }],
  createdAt_desc: [{ createdAt: "desc" }, { id: "asc" }],
  createdAt_asc: [{ createdAt: "asc" }, { id: "asc" }],
  title_asc: [{ title: "asc" }, { createdAt: "desc" }, { id: "asc" }],
});

function toSavedReadingDto(record, { includeSnapshot = true } = {}) {
  if (!record) return null;
  const dto = {
    id: record.id,
    feature: record.feature,
    title: record.title,
    inputPayload: record.inputPayload,
    isPinned: record.isPinned,
    createdAt: record.createdAt,
  };
  if (includeSnapshot && Object.prototype.hasOwnProperty.call(record, "resultSnapshot")) {
    dto.resultSnapshot = record.resultSnapshot;
  }
  return dto;
}

/**
 * QUY TẮC SỞ HỮU (CHỐNG IDOR):
 * Mọi hàm truy cập bảng `saved_readings` đều bắt buộc có `userId` hợp lệ và đưa trực tiếp
 * vào mệnh đề `where`, tuyệt đối không mở hàm truy vấn đơn lẻ theo `id`.
 */
function assertUserId(userId) {
  if (typeof userId !== "string" || !userId) {
    throw new TypeError("savedReading.repository: userId là bắt buộc");
  }
}

function buildWhere(userId, { feature = null, isPinned = undefined, q = null } = {}) {
  return {
    userId,
    ...(feature ? { feature } : {}),
    ...(typeof isPinned === "boolean" ? { isPinned } : {}),
    ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
  };
}

async function countByUser(userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  return executor.savedReading.count({ where: { userId } });
}

async function countPinnedByUser(userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  return executor.savedReading.count({ where: { userId, isPinned: true } });
}

async function listByUser(
  userId,
  {
    page = 1,
    limit = 20,
    feature = null,
    isPinned = undefined,
    q = null,
    includeSnapshot = false,
    sort = "pinnedFirst",
  } = {},
  tx = null
) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const where = buildWhere(userId, { feature, isPinned, q });
  const select = includeSnapshot ? DETAIL_SELECT : SUMMARY_SELECT;

  const [records, total] = await Promise.all([
    executor.savedReading.findMany({
      where,
      select,
      orderBy: ORDER_BY_MAP[sort] || ORDER_BY_MAP.pinnedFirst,
      skip: (page - 1) * limit,
      take: limit,
    }),
    executor.savedReading.count({ where }),
  ]);

  return {
    items: records.map((r) => toSavedReadingDto(r, { includeSnapshot })),
    total,
  };
}

async function findByIdAndUser(id, userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.savedReading.findFirst({
    where: { id, userId },
    select: DETAIL_SELECT,
  });
  return toSavedReadingDto(record, { includeSnapshot: true });
}

async function create(userId, data, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.savedReading.create({
    data: {
      userId,
      feature: data.feature,
      title: data.title,
      inputPayload: data.inputPayload,
      resultSnapshot: data.resultSnapshot,
      isPinned: Boolean(data.isPinned),
    },
    select: DETAIL_SELECT,
  });
  return toSavedReadingDto(record, { includeSnapshot: true });
}

/**
 * Cập nhật `title` / `isPinned` có kiểm tra sở hữu `where: { id, userId }`.
 * Không tìm thấy hoặc thuộc về user khác -> Prisma ném P2025 -> trả về null.
 */
async function updateByIdAndUser(id, userId, patch, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const data = {};
  if (patch.title !== undefined) data.title = patch.title;
  if (patch.isPinned !== undefined) data.isPinned = patch.isPinned;

  try {
    const record = await executor.savedReading.update({
      where: { id, userId },
      data,
      select: DETAIL_SELECT,
    });
    return toSavedReadingDto(record, { includeSnapshot: true });
  } catch (err) {
    if (prismaConfig.isRecordNotFoundError(err)) return null;
    throw err;
  }
}

async function deleteByIdAndUser(id, userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const result = await executor.savedReading.deleteMany({
    where: { id, userId },
  });
  return result.count > 0;
}

async function getStatsByUser(userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);

  const [total, pinnedCount, byFeature] = await Promise.all([
    executor.savedReading.count({ where: { userId } }),
    executor.savedReading.count({ where: { userId, isPinned: true } }),
    executor.savedReading.groupBy({
      by: ["feature"],
      where: { userId },
      _count: { _all: true },
      orderBy: [{ feature: "asc" }],
    }),
  ]);

  return {
    total,
    pinnedCount,
    byFeature: byFeature.map((row) => ({
      feature: row.feature,
      count: row._count._all,
    })),
  };
}

module.exports = {
  toSavedReadingDto,
  countByUser,
  countPinnedByUser,
  listByUser,
  findByIdAndUser,
  create,
  updateByIdAndUser,
  deleteByIdAndUser,
  getStatsByUser,
};
