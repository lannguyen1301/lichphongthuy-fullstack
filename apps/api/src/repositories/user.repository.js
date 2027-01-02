const prismaConfig = require("#config/prisma.js");
const { formatDateOnly, parseDateOnly } = require("#utils/dateOnly.js");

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
    status: record.status || "ACTIVE",
    suspended_at: record.suspendedAt || null,
    suspended_reason: record.suspendedReason || null,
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
  { email, passwordHash, fullName, themeElement = "earth", role = "user" },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const safeRole = role === "admin" ? "admin" : "user";
  const created = await executor.user.create({
    data: {
      email,
      passwordHash,
      fullName,
      themeElement,
      role: safeRole,
    },
  });
  return toUserRow(created);
}

/**
 * Cập nhật vai trò người dùng (dùng cho đồng bộ ADMIN_EMAILS hoặc CLI promote:admin)
 * @param {string} userId
 * @param {"user" | "admin"} role
 * @param {any} [tx=null]
 */
async function updateRole(userId, role, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const safeRole = role === "admin" ? "admin" : "user";
  try {
    const updated = await executor.user.update({
      where: { id: userId },
      data: { role: safeRole },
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

// ---------------------------------------------------------------------------
// Hồ sơ Bản mệnh (Chặng 2.2) — select allowlist, TUYỆT ĐỐI không trả passwordHash
// ---------------------------------------------------------------------------
const PROFILE_SELECT = Object.freeze({
  id: true,
  email: true,
  fullName: true,
  avatarUrl: true,
  role: true,
  status: true,
  suspendedAt: true,
  suspendedReason: true,
  isVerified: true,
  themeElement: true,
  birthDate: true,
  birthHourKnown: true,
  birthHourKey: true,
  gender: true,
  veganSchedule: true,
  createdAt: true,
  updatedAt: true,
});

function toProfileDto(record) {
  if (!record) return null;
  return {
    id: record.id,
    email: record.email,
    fullName: record.fullName,
    avatarUrl: record.avatarUrl,
    role: record.role,
    status: record.status || "ACTIVE",
    suspendedAt: record.suspendedAt || null,
    suspendedReason: record.suspendedReason || null,
    isVerified: record.isVerified,
    themeElement: record.themeElement,
    birthDate: formatDateOnly(record.birthDate),
    birthHourKnown: record.birthHourKnown,
    birthHourKey: record.birthHourKey,
    gender: record.gender,
    veganSchedule: record.veganSchedule,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Quản trị người dùng (Đợt 6) — select allowlist, TUYỆT ĐỐI không chọn passwordHash
// ---------------------------------------------------------------------------
const ADMIN_USER_SELECT = Object.freeze({
  id: true,
  email: true,
  fullName: true,
  avatarUrl: true,
  role: true,
  status: true,
  suspendedAt: true,
  suspendedReason: true,
  isVerified: true,
  themeElement: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      savedReadings: true,
      aiSessions: true,
    },
  },
});

function toAdminUserDto(record) {
  if (!record) return null;
  return {
    id: record.id,
    email: record.email,
    fullName: record.fullName,
    avatarUrl: record.avatarUrl || null,
    role: record.role,
    status: record.status || "ACTIVE",
    suspendedAt: record.suspendedAt || null,
    suspendedReason: record.suspendedReason || null,
    isVerified: Boolean(record.isVerified),
    themeElement: record.themeElement || "earth",
    savedReadingsCount: record._count?.savedReadings ?? 0,
    aiSessionsCount: record._count?.aiSessions ?? 0,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

async function listAdminUsers(
  { page = 1, limit = 10, search = null, role = null, status = null } = {},
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));

  const where = {};
  if (role === "user" || role === "admin") {
    where.role = role;
  }
  if (status === "ACTIVE" || status === "SUSPENDED") {
    where.status = status;
  }
  if (search && String(search).trim()) {
    const keyword = String(search).trim();
    where.OR = [
      { email: { contains: keyword, mode: "insensitive" } },
      { fullName: { contains: keyword, mode: "insensitive" } },
    ];
  }

  const [records, total] = await Promise.all([
    executor.user.findMany({
      where,
      select: ADMIN_USER_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    executor.user.count({ where }),
  ]);

  return {
    items: records.map(toAdminUserDto),
    total,
  };
}

async function updateUserStatus(
  userId,
  { status, suspendedAt = null, suspendedReason = null },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  try {
    const updated = await executor.user.update({
      where: { id: userId },
      data: {
        status,
        suspendedAt,
        suspendedReason,
      },
      select: ADMIN_USER_SELECT,
    });
    return toAdminUserDto(updated);
  } catch (err) {
    if (prismaConfig.isRecordNotFoundError(err)) {
      return null;
    }
    throw err;
  }
}

async function getUserOverviewStats(tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const now = Date.now();
  const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000);
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000);

  const [total, suspended, admins, newLast7Days, newLast30Days] = await Promise.all([
    executor.user.count(),
    executor.user.count({ where: { status: "SUSPENDED" } }),
    executor.user.count({ where: { role: "admin" } }),
    executor.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    executor.user.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
  ]);

  return {
    total,
    active: Math.max(0, total - suspended),
    suspended,
    admins,
    newLast7Days,
    newLast30Days,
  };
}

/**
 * Đếm tổng người dùng theo trạng thái ACTIVE / SUSPENDED phục vụ Analytics.
 */
async function getUserStatusCounts(tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const grouped = await executor.user.groupBy({
    by: ["status"],
    _count: { _all: true },
  });

  let active = 0;
  let suspended = 0;
  for (const row of grouped) {
    const count = Number(row._count?._all) || 0;
    if (row.status === "SUSPENDED") {
      suspended += count;
    } else if (row.status === "ACTIVE") {
      active += count;
    }
  }

  return {
    total: active + suspended,
    active,
    suspended,
  };
}

/**
 * Thống kê số lượng người dùng đăng ký mới theo từng ngày (GMT+7) trong khoảng [startAt, endExclusive).
 * @param {{ startAt: Date, endExclusive: Date, timeZone?: string }} params
 * @param {any} [tx=null]
 */
async function getUserGrowthByDay(
  { startAt, endExclusive, timeZone = "Asia/Ho_Chi_Minh" },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const rows = await executor.$queryRaw`
    SELECT
      to_char(created_at AT TIME ZONE ${timeZone}, 'YYYY-MM-DD') AS day,
      COUNT(*)::int AS count
    FROM users
    WHERE created_at >= ${startAt}
      AND created_at < ${endExclusive}
    GROUP BY 1
    ORDER BY 1 ASC
  `;

  return rows.map((row) => ({
    date: String(row.day),
    count: Number(row.count) || 0,
  }));
}

/**
 * Đọc hồ sơ của chính user (kèm số người thân qua _count)
 * @param {string} userId
 * @param {any} [tx=null]
 */
async function findProfileById(userId, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.user.findUnique({
    where: { id: userId },
    select: { ...PROFILE_SELECT, _count: { select: { familyMembers: true } } },
  });
  if (!record) return null;
  return {
    ...toProfileDto(record),
    familyMemberCount: record._count.familyMembers,
  };
}

async function updateProfileById(userId, data, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  try {
    const updated = await executor.user.update({
      where: { id: userId },
      data,
      select: PROFILE_SELECT,
    });
    return toProfileDto(updated);
  } catch (err) {
    if (prismaConfig.isRecordNotFoundError(err)) return null;
    throw err;
  }
}

/**
 * Cập nhật một phần hồ sơ: chỉ các field có trong whitelist mới được ghi xuống DB
 * @param {string} userId
 * @param {{ fullName?: string, themeElement?: string, birthDate?: string,
 *           birthHourKnown?: boolean, birthHourKey?: string|null, gender?: string }} patch
 * @param {any} [tx=null]
 */
async function updateProfile(userId, patch, tx = null) {
  const data = {};
  if (patch.fullName !== undefined) data.fullName = patch.fullName;
  if (patch.themeElement !== undefined) data.themeElement = patch.themeElement;
  if (patch.birthDate !== undefined) data.birthDate = parseDateOnly(patch.birthDate);
  if (patch.birthHourKnown !== undefined) data.birthHourKnown = patch.birthHourKnown;
  if (patch.birthHourKey !== undefined) data.birthHourKey = patch.birthHourKey;
  if (patch.gender !== undefined) data.gender = patch.gender;
  return updateProfileById(userId, data, tx);
}

/**
 * Xóa thông tin bản mệnh (ngày/giờ sinh/giới tính), không đụng tới tài khoản
 */
async function clearBirthInfo(userId, tx = null) {
  return updateProfileById(
    userId,
    { birthDate: null, birthHourKnown: false, birthHourKey: null, gender: null },
    tx
  );
}

/**
 * Cập nhật đường dẫn ảnh đại diện (chỉ được gọi từ tầng upload.service sau khi file đã được
 * kiểm định Magic Bytes) — PATCH /profile vẫn chặn avatarUrl để chống Mass Assignment.
 * @param {string} userId
 * @param {string|null} avatarUrl đường dẫn tương đối `/uploads/avatars/<uuid>.<ext>` hoặc null để gỡ
 * @param {any} [tx=null]
 */
async function updateAvatarUrl(userId, avatarUrl, tx = null) {
  return updateProfileById(userId, { avatarUrl }, tx);
}

/**
 * Ghi đè cấu hình ăn chay / thông báo (JSONB users.vegan_schedule)
 * @param {string} userId
 * @param {object} schedule JSON phẳng đã chuẩn hóa
 */
async function updateVeganSchedule(userId, schedule, tx = null) {
  return updateProfileById(userId, { veganSchedule: schedule }, tx);
}

module.exports = {
  formatDateOnly,
  findProfileById,
  updateProfile,
  clearBirthInfo,
  updateVeganSchedule,
  updateAvatarUrl,
  toUserRow,
  toAdminUserDto,
  findByEmail,
  findById,
  createUser,
  updateRole,
  markEmailVerified,
  updatePasswordHash,
  findVerifiedUsersBatch,
  listAdminUsers,
  updateUserStatus,
  getUserOverviewStats,
  getUserStatusCounts,
  getUserGrowthByDay,
};
