const prismaConfig = require("#config/prisma.js");

const VERIFICATION_PURPOSES = Object.freeze({
  VERIFY_EMAIL: "verify_email",
  RESET_PASSWORD: "reset_password",
});

/**
 * Ánh xạ bản ghi EmailVerification từ Prisma model (camelCase) hoặc $queryRaw (snake_case)
 * về chuẩn DTO snake_case thống nhất cho tầng Service.
 */
function toEmailVerificationRow(record) {
  if (!record) return null;
  return {
    id: record.id,
    user_id: record.userId ?? record.user_id,
    token_hash: record.tokenHash ?? record.token_hash,
    purpose: record.purpose,
    expires_at: record.expiresAt ?? record.expires_at,
    used_at: record.usedAt !== undefined ? record.usedAt : (record.used_at ?? null),
    created_at: record.createdAt ?? record.created_at,
  };
}

/**
 * Tạo mới bản ghi xác thực email hoặc đặt lại mật khẩu (chỉ lưu SHA-256 token_hash)
 * @param {{ userId: string, tokenHash: string, purpose?: string, expiresAt: Date|string }} params
 * @param {any} [tx=null]
 */
async function createVerificationToken(
  { userId, tokenHash, purpose = VERIFICATION_PURPOSES.VERIFY_EMAIL, expiresAt },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const created = await executor.emailVerification.create({
    data: {
      userId,
      tokenHash,
      purpose,
      expiresAt: expiresAt instanceof Date ? expiresAt : new Date(expiresAt),
    },
  });
  return toEmailVerificationRow(created);
}

/**
 * Lấy bản ghi mới nhất theo (user_id, purpose) để kiểm tra thời gian chờ (cooldown) chống spam
 */
async function findLatestByUserAndPurpose(userId, purpose, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.emailVerification.findFirst({
    where: {
      userId,
      purpose,
    },
    orderBy: {
      createdAt: "desc",
    },
  });
  return toEmailVerificationRow(record);
}

/**
 * Vô hiệu hóa toàn bộ token cũ chưa sử dụng cùng (user_id, purpose) trước khi cấp mã mới
 */
async function invalidatePendingByUserAndPurpose(userId, purpose, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const result = await executor.emailVerification.updateMany({
    where: {
      userId,
      purpose,
      usedAt: null,
    },
    data: {
      usedAt: new Date(),
    },
  });
  return result.count;
}

/**
 * Tra cứu và khóa dòng (SELECT ... FOR UPDATE) qua $queryRaw tham số hóa trong Transaction
 * để chống Race Condition khi người dùng bấm đúp hoặc gửi nhiều request tiêu thụ cùng 1 token.
 */
async function findByTokenHashForUpdate(tokenHash, purpose, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const rows = await executor.$queryRaw`
    SELECT
      id,
      user_id,
      token_hash,
      purpose,
      expires_at,
      used_at,
      created_at
    FROM email_verifications
    WHERE token_hash = ${tokenHash} AND purpose = ${purpose}
    FOR UPDATE
  `;
  return rows[0] ? toEmailVerificationRow(rows[0]) : null;
}

/**
 * Đánh dấu token đã được sử dụng (giữ nguyên used_at cũ nếu đã có — tương đương COALESCE(used_at, now()))
 */
async function markTokenUsed(id, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const existing = await executor.emailVerification.findUnique({
    where: { id },
  });
  if (!existing) {
    return null;
  }
  if (existing.usedAt !== null) {
    return toEmailVerificationRow(existing);
  }

  try {
    const updated = await executor.emailVerification.update({
      where: { id },
      data: { usedAt: new Date() },
    });
    return toEmailVerificationRow(updated);
  } catch (err) {
    if (prismaConfig.isRecordNotFoundError(err)) {
      return null;
    }
    throw err;
  }
}

/**
 * Dọn dẹp các bản ghi Email Verification / Reset Password đã quá hạn trước cutoffDate
 * @param {Date|string} cutoffDate
 * @param {any} [tx=null]
 */
async function deleteExpiredBefore(cutoffDate, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const cutoff = cutoffDate instanceof Date ? cutoffDate : new Date(cutoffDate);
  const result = await executor.emailVerification.deleteMany({
    where: {
      expiresAt: { lt: cutoff },
    },
  });
  return result.count;
}

module.exports = {
  VERIFICATION_PURPOSES,
  toEmailVerificationRow,
  createVerificationToken,
  findLatestByUserAndPurpose,
  invalidatePendingByUserAndPurpose,
  findByTokenHashForUpdate,
  markTokenUsed,
  deleteExpiredBefore,
};
