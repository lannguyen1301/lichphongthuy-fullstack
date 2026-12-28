const { Prisma } = require("@prisma/client");
const prismaConfig = require("#config/prisma.js");
const { TS_MICRO_SQL_FORMAT, sliceKeysetPage, reorderByIds } = require("#utils/cursor.js");
const { formatDateOnly, parseDateOnly } = require("#utils/dateOnly.js");

const ORDER_BY_MAP = Object.freeze({
  createdAt_desc: [{ createdAt: "desc" }, { id: "asc" }],
  createdAt_asc: [{ createdAt: "asc" }, { id: "asc" }],
  fullName_asc: [{ fullName: "asc" }, { id: "asc" }],
  birthDate_asc: [{ birthDate: "asc" }, { id: "asc" }],
  birthDate_desc: [{ birthDate: "desc" }, { id: "asc" }],
});

function toFamilyMemberDto(record) {
  if (!record) return null;
  return {
    id: record.id,
    fullName: record.fullName,
    relation: record.relation,
    birthDate: formatDateOnly(record.birthDate),
    birthHourKnown: record.birthHourKnown,
    birthHourKey: record.birthHourKey,
    gender: record.gender,
    note: record.note,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

/**
 * QUY TẮC SỞ HỮU: mọi hàm bên dưới đều nhận userId bắt buộc và đưa vào điều kiện WHERE,
 * nên không tồn tại đường nào truy cập family_members mà không qua chủ sở hữu.
 */
function assertUserId(userId) {
  if (typeof userId !== "string" || !userId) {
    throw new TypeError("familyMember.repository: userId là bắt buộc");
  }
}

function buildWhere(userId, relation) {
  return {
    userId,
    ...(relation ? { relation: { equals: relation, mode: "insensitive" } } : {}),
  };
}

async function countByUser(userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  return executor.familyMember.count({ where: { userId } });
}

async function listByUser(
  userId,
  { page = 1, limit = 20, relation = null, sort = "createdAt_desc" } = {},
  tx = null
) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const where = buildWhere(userId, relation);

  const [records, total] = await Promise.all([
    executor.familyMember.findMany({
      where,
      orderBy: ORDER_BY_MAP[sort] || ORDER_BY_MAP.createdAt_desc,
      skip: (page - 1) * limit,
      take: limit,
    }),
    executor.familyMember.count({ where }),
  ]);

  return { items: records.map(toFamilyMemberDto), total };
}

/**
 * Keyset (cursor) pagination — Chặng 5.3. Chỉ hỗ trợ sort `createdAt_desc` (created_at DESC, id ASC).
 * Khớp index idx_family_members_user_created. Khóa thời gian là chuỗi microsecond (xem utils/cursor.js).
 */
async function listKeysetByUser(
  userId,
  { limit = 20, relation = null, cursorKeys = null } = {},
  tx = null
) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);

  const conds = [Prisma.sql`user_id = ${userId}::uuid`];
  if (relation) conds.push(Prisma.sql`lower(relation) = lower(${relation})`);
  if (cursorKeys) {
    const [t, i] = cursorKeys;
    conds.push(
      Prisma.sql`(created_at <= ${t}::timestamptz AND (created_at < ${t}::timestamptz OR id > ${i}::uuid))`
    );
  }

  const keyRows = await executor.$queryRaw`
    SELECT id,
           to_char(created_at AT TIME ZONE 'UTC', ${TS_MICRO_SQL_FORMAT}) AS "tsKey"
    FROM family_members
    WHERE ${Prisma.join(conds, " AND ")}
    ORDER BY created_at DESC, id ASC
    LIMIT ${limit + 1}
  `;

  const { pageRows, hasMore } = sliceKeysetPage(keyRows, limit);
  const ids = pageRows.map((r) => r.id);
  const records = ids.length
    ? await executor.familyMember.findMany({ where: { userId, id: { in: ids } } })
    : [];
  const last = pageRows[pageRows.length - 1];

  return {
    items: reorderByIds(records, ids).map(toFamilyMemberDto),
    hasMore,
    nextKeys: last ? [last.tsKey, last.id] : null,
  };
}

async function findByIdAndUser(id, userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.familyMember.findFirst({ where: { id, userId } });
  return toFamilyMemberDto(record);
}

async function create(userId, data, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.familyMember.create({
    data: {
      userId,
      fullName: data.fullName,
      relation: data.relation,
      birthDate: parseDateOnly(data.birthDate),
      birthHourKnown: data.birthHourKnown,
      birthHourKey: data.birthHourKey,
      gender: data.gender,
      note: data.note ?? null,
    },
  });
  return toFamilyMemberDto(record);
}

/**
 * Cập nhật có kiểm tra sở hữu: where { id, userId } — không khớp -> P2025 -> trả null
 */
async function updateByIdAndUser(id, userId, patch, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const data = {};
  if (patch.fullName !== undefined) data.fullName = patch.fullName;
  if (patch.relation !== undefined) data.relation = patch.relation;
  if (patch.birthDate !== undefined) data.birthDate = parseDateOnly(patch.birthDate);
  if (patch.birthHourKnown !== undefined) data.birthHourKnown = patch.birthHourKnown;
  if (patch.birthHourKey !== undefined) data.birthHourKey = patch.birthHourKey;
  if (patch.gender !== undefined) data.gender = patch.gender;
  if (patch.note !== undefined) data.note = patch.note;

  try {
    const record = await executor.familyMember.update({
      where: { id, userId },
      data,
    });
    return toFamilyMemberDto(record);
  } catch (err) {
    if (prismaConfig.isRecordNotFoundError(err)) return null;
    throw err;
  }
}

/**
 * @returns {Promise<boolean>} true nếu đã xóa (đúng chủ sở hữu), false nếu không tồn tại / không phải của user
 */
async function deleteByIdAndUser(id, userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const result = await executor.familyMember.deleteMany({ where: { id, userId } });
  return result.count > 0;
}

/**
 * Thống kê theo user: tổng, theo quan hệ, theo giới tính, số người đã biết giờ sinh
 */
async function getStatsByUser(userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);

  const [total, byRelation, byGender, withKnownBirthHour] = await Promise.all([
    executor.familyMember.count({ where: { userId } }),
    executor.familyMember.groupBy({
      by: ["relation"],
      where: { userId },
      _count: { _all: true },
      orderBy: [{ relation: "asc" }],
    }),
    executor.familyMember.groupBy({
      by: ["gender"],
      where: { userId },
      _count: { _all: true },
      orderBy: [{ gender: "asc" }],
    }),
    executor.familyMember.count({ where: { userId, birthHourKnown: true } }),
  ]);

  return {
    total,
    byRelation: byRelation.map((r) => ({ relation: r.relation, count: r._count._all })),
    byGender: byGender.map((g) => ({ gender: g.gender, count: g._count._all })),
    withKnownBirthHour,
  };
}

module.exports = {
  toFamilyMemberDto,
  countByUser,
  listKeysetByUser,
  listByUser,
  findByIdAndUser,
  create,
  updateByIdAndUser,
  deleteByIdAndUser,
  getStatsByUser,
};
