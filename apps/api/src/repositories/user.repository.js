const prismaConfig = require("#config/prisma.js");

/**
 * Chuẩn hóa cột @db.Date (Prisma trả về Date ở mốc 00:00:00.000Z UTC) sang chuỗi "YYYY-MM-DD"
 * để triệt tiêu hoàn toàn sai lệch múi giờ UTC / GMT+7 khi tính Âm lịch & hiển thị API.
 * @param {Date|string|null|undefined} value
 * @returns {string|null}
 */
function formatDateOnly(value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, 10) : null;
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return null;
}

/**
 * Ánh xạ Prisma User model (camelCase) về DTO bảng users (snake_case)
 * giữ tương thích 100% với tầng Service & bộ Test hiện có.
 */
function toUserRow(record) {
  if (!record) return null;
  return {
    id: record.id,
    email: record.email,
    password_hash: record.passwordHash,
    full_name: record.fullName,
    avatar_url: record.avatarUrl,
    role: record.role,
    is_verified: record.isVerified,
    theme_element: record.themeElement,
    birth_date: formatDateOnly(record.birthDate),
    birth_hour_known: record.birthHourKnown,
    birth_hour_key: record.birthHourKey,
    gender: record.gender,
    vegan_schedule: record.veganSchedule,
    created_at: record.createdAt,
    updated_at: record.updatedAt,
  };
}

const USER_REMINDER_SELECT = Object.freeze({
  id: true,
  email: true,
  fullName: true,
  isVerified: true,
  themeElement: true,
  birthDate: true,
  birthHourKnown: true,
  birthHourKey: true,
  gender: true,
  veganSchedule: true,
});

function toUserReminderRow(record) {
  if (!record) return null;
  return {
    id: record.id,
    email: record.email,
    full_name: record.fullName,
    is_verified: record.isVerified,
    theme_element: record.themeElement,
    birth_date: formatDateOnly(record.birthDate),
    birth_hour_known: record.birthHourKnown,
    birth_hour_key: record.birthHourKey,
    gender: record.gender,
    vegan_schedule: record.veganSchedule,
  };
}

/**
 * Tìm người dùng theo email đã chuẩn hóa chữ thường
 * @param {string} email
 * @param {any} [tx=null]
 */
async function findByEmail(email, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.user.findUnique({
    where: { email },
  });
  return toUserRow(record);
}

/**
 * Tìm người dùng theo UUID
 * @param {string} id
 * @param {any} [tx=null]
 */
async function findById(id, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.user.findUnique({
    where: { id },
  });
  return toUserRow(record);
}

/**
 * Tạo mới người dùng với mật khẩu đã băm bcrypt
 * @param {{ email: string, passwordHash: string, fullName: string, themeElement?: string }} params
 * @param {any} [tx=null]
 */
async function createUser(
  { email, passwordHash, fullName, themeElement = "earth" },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const created = await executor.user.create({
    data: {
      email,
      passwordHash,
      fullName,
      themeElement,
    },
  });
  return toUserRow(created);
}

/**
 * Đánh dấu tài khoản đã xác thực email thành công (is_verified = true)
 * @param {string} userId
 * @param {any} [tx=null]
 */
async function markEmailVerified(userId, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  try {
    const updated = await executor.user.update({
      where: { id: userId },
      data: { isVerified: true },
    });
    return toUserRow(updated);
  } catch (err) {
    if (prismaConfig.isRecordNotFoundError(err)) {
      return null;
    }
    throw err;
  }
}

/**
 * Cập nhật mật khẩu mới đã băm bcrypt cho người dùng
 * @param {string} userId
 * @param {string} passwordHash
 * @param {any} [tx=null]
 */
async function updatePasswordHash(userId, passwordHash, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  try {
    const updated = await executor.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
    return toUserRow(updated);
  } catch (err) {
    if (prismaConfig.isRecordNotFoundError(err)) {
      return null;
    }
    throw err;
  }
}

/**
 * Lấy danh sách người dùng đã xác thực email theo lô (UUID cursor pagination)
 * phục vụ Cronjob gửi nhắc Thời vận sáng & nhắc lịch Rằm / Mùng 1 / Ăn chay.
 * @param {{ afterId?: string|null, limit?: number }} [params]
 * @param {any} [tx=null]
 */
async function findVerifiedUsersBatch({ afterId = null, limit = 200 } = {}, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const safeLimit = Math.min(1000, Math.max(1, Number(limit) || 200));

  const records = await executor.user.findMany({
    where: {
      isVerified: true,
      ...(afterId ? { id: { gt: afterId } } : {}),
    },
    orderBy: { id: "asc" },
    take: safeLimit,
    select: USER_REMINDER_SELECT,
  });

  return records.map(toUserReminderRow);
}

module.exports = {
  formatDateOnly,
  toUserRow,
  findByEmail,
  findById,
  createUser,
  markEmailVerified,
  updatePasswordHash,
  findVerifiedUsersBatch,
};
