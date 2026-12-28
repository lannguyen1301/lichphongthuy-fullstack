const { Prisma } = require("@prisma/client");
const prismaConfig = require("#config/prisma.js");
const { TS_MICRO_SQL_FORMAT, sliceKeysetPage, reorderByIds } = require("#utils/cursor.js");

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

function escapeLikePattern(value) {
  return String(value).replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/**
 * Keyset (cursor) pagination — Chặng 5.3. Chỉ hỗ trợ sort `pinnedFirst` và `createdAt_desc`.
 *
 * - Bước 1: $queryRaw chỉ lấy khóa (id, is_pinned, created_at dạng chuỗi microsecond) với `LIMIT limit+1`.
 *   Điều kiện `col <= x AND (col < x OR id > y)` giữ phần dẫn đầu là Index Cond để PostgreSQL SEEK thẳng tới
 *   vị trí cursor (OR-expansion thuần sẽ buộc quét lọc từ đầu). Với `pinnedFirst` dùng UNION ALL theo từng
 *   nhóm `is_pinned` để mỗi nhánh seek bằng equality.
 * - Bước 2: nạp bản ghi đầy đủ theo `id IN (...)` (luôn kèm userId để giữ ràng buộc sở hữu), sắp lại theo khóa.
 * Khớp index: idx_saved_readings_user_pinned_created / idx_saved_readings_user_created.
 */
async function listKeysetByUser(
  userId,
  {
    limit = 20,
    feature = null,
    isPinned = undefined,
    q = null,
    includeSnapshot = false,
    sort = "pinnedFirst",
    cursorKeys = null,
  } = {},
  tx = null
) {
  assertUserId(userId);
  if (sort !== "pinnedFirst" && sort !== "createdAt_desc") {
    throw new TypeError(`savedReading.repository: sort "${sort}" không hỗ trợ keyset`);
  }
  const executor = prismaConfig.getPrismaExecutor(tx);
  const pinnedFirst = sort === "pinnedFirst";

  const baseConds = [Prisma.sql`user_id = ${userId}::uuid`];
  if (feature) baseConds.push(Prisma.sql`feature = ${feature}::feature_type`);
  if (typeof isPinned === "boolean") baseConds.push(Prisma.sql`is_pinned = ${isPinned}::boolean`);
  if (q) baseConds.push(Prisma.sql`title ILIKE ${`%${escapeLikePattern(q)}%`}`);

  // Lưu ý: KHÔNG ép kiểu cột `id` trong SELECT (alias `id::text AS id` sẽ che cột gốc trong ORDER BY,
  // khiến PostgreSQL sort theo text và không dùng được index). Prisma $queryRaw trả uuid dưới dạng chuỗi sẵn.
  const cols = Prisma.sql`id, is_pinned AS "isPinned", created_at, to_char(created_at AT TIME ZONE 'UTC', ${TS_MICRO_SQL_FORMAT}) AS "tsKey"`;
  const tsCursorCond = (t, i) =>
    Prisma.sql`created_at <= ${t}::timestamptz AND (created_at < ${t}::timestamptz OR id > ${i}::uuid)`;

  let keyRows;
  if (pinnedFirst && cursorKeys) {
    // `is_pinned <= x` là range trên cột đứng giữa index nên cột created_at sau nó KHÔNG seek được.
    // Tách theo từng nhóm `is_pinned = const` (equality) để mỗi nhánh seek thẳng bằng index
    // (user_id, is_pinned DESC, created_at DESC, id), rồi gộp ≤ 2*(limit+1) dòng.
    const [p, t, i] = cursorKeys;
    const branch = (pinnedValue, withCursor) =>
      Prisma.sql`(SELECT ${cols} FROM saved_readings
        WHERE ${Prisma.join(
          [
            ...baseConds,
            Prisma.sql`is_pinned = ${pinnedValue}::boolean`,
            ...(withCursor ? [tsCursorCond(t, i)] : []),
          ],
          " AND "
        )}
        ORDER BY created_at DESC, id ASC LIMIT ${limit + 1})`;
    const branches = p ? [branch(true, true), branch(false, false)] : [branch(false, true)];
    keyRows = await executor.$queryRaw`
      SELECT * FROM (${Prisma.join(branches, " UNION ALL ")}) AS merged
      ORDER BY "isPinned" DESC, created_at DESC, id ASC
      LIMIT ${limit + 1}
    `;
  } else {
    const conds = [...baseConds];
    if (cursorKeys) conds.push(tsCursorCond(cursorKeys[0], cursorKeys[1]));
    const orderBy = pinnedFirst
      ? Prisma.sql`is_pinned DESC, created_at DESC, id ASC`
      : Prisma.sql`created_at DESC, id ASC`;
    keyRows = await executor.$queryRaw`
      SELECT ${cols}
      FROM saved_readings
      WHERE ${Prisma.join(conds, " AND ")}
      ORDER BY ${orderBy}
      LIMIT ${limit + 1}
    `;
  }

  const { pageRows, hasMore } = sliceKeysetPage(keyRows, limit);
  const ids = pageRows.map((r) => r.id);
  const records = ids.length
    ? await executor.savedReading.findMany({
        where: { userId, id: { in: ids } },
        select: includeSnapshot ? DETAIL_SELECT : SUMMARY_SELECT,
      })
    : [];

  const last = pageRows[pageRows.length - 1];
  const nextKeys = last
    ? pinnedFirst
      ? [last.isPinned, last.tsKey, last.id]
      : [last.tsKey, last.id]
    : null;

  return {
    items: reorderByIds(records, ids).map((r) => toSavedReadingDto(r, { includeSnapshot })),
    hasMore,
    nextKeys,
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
  listKeysetByUser,
  listByUser,
  findByIdAndUser,
  create,
  updateByIdAndUser,
  deleteByIdAndUser,
  getStatsByUser,
};
