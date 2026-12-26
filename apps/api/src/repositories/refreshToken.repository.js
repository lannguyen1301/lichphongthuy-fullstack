const prismaConfig = require("#config/prisma.js");

/**
 * Ánh xạ bản ghi RefreshToken từ Prisma model (camelCase) hoặc $queryRaw (snake_case)
 * về chuẩn DTO snake_case thống nhất cho tầng Service.
 */
function toRefreshTokenRow(record) {
  if (!record) return null;
  return {
    id: record.id,
    user_id: record.userId ?? record.user_id,
    token_hash: record.tokenHash ?? record.token_hash,
    replaced_by_token_hash:
      record.replacedByTokenHash !== undefined
        ? record.replacedByTokenHash
        : (record.replaced_by_token_hash ?? null),
    user_agent:
      record.userAgent !== undefined ? record.userAgent : (record.user_agent ?? null),
    ip_address:
      record.ipAddress !== undefined ? record.ipAddress : (record.ip_address ?? null),
    is_revoked: record.isRevoked ?? record.is_revoked,
    revoked_at:
      record.revokedAt !== undefined ? record.revokedAt : (record.revoked_at ?? null),
    expires_at: record.expiresAt ?? record.expires_at,
    created_at: record.createdAt ?? record.created_at,
  };
}

/**
 * Lưu bản ghi Refresh Token mới (chỉ lưu mã băm SHA-256)
 */
async function createRefreshToken(
  { userId, tokenHash, userAgent = null, ipAddress = null, expiresAt },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const created = await executor.refreshToken.create({
    data: {
      userId,
      tokenHash,
      userAgent,
      ipAddress,
      expiresAt: expiresAt instanceof Date ? expiresAt : new Date(expiresAt),
    },
  });
  return toRefreshTokenRow(created);
}

/**
 * Tra cứu và khóa dòng (SELECT ... FOR UPDATE) qua $queryRaw tham số hóa trong Transaction
 * để chống Race Condition khi nhiều request cùng gọi /auth/refresh đồng thời.
 */
async function findByTokenHashForUpdate(tokenHash, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const rows = await executor.$queryRaw`
    SELECT
      id,
      user_id,
      token_hash,
      replaced_by_token_hash,
      user_agent,
      ip_address,
      is_revoked,
      revoked_at,
      expires_at,
      created_at
    FROM refresh_tokens
    WHERE token_hash = ${tokenHash}
    FOR UPDATE
  `;
  return rows[0] ? toRefreshTokenRow(rows[0]) : null;
}

/**
 * Xoay vòng Refresh Token nguyên tử trong Transaction:
 * 1. Đánh dấu token cũ is_revoked = true, revoked_at = now(), replaced_by_token_hash = newTokenHash
 * 2. Chèn bản ghi Refresh Token kế nhiệm
 */
async function rotateRefreshToken(
  { oldTokenId, newTokenHash, userId, userAgent = null, ipAddress = null, expiresAt },
  tx = null
) {
  const performRotation = async (executor) => {
    await executor.refreshToken.update({
      where: { id: oldTokenId },
      data: {
        isRevoked: true,
        revokedAt: new Date(),
        replacedByTokenHash: newTokenHash,
      },
    });

    const inserted = await executor.refreshToken.create({
      data: {
        userId,
        tokenHash: newTokenHash,
        userAgent,
        ipAddress,
        expiresAt: expiresAt instanceof Date ? expiresAt : new Date(expiresAt),
      },
    });

    return toRefreshTokenRow(inserted);
  };

  if (tx && typeof tx.$queryRaw === "function") {
    return performRotation(tx);
  }

  return prismaConfig.getPrismaClient().$transaction((innerTx) => performRotation(innerTx));
}

/**
 * Thu hồi một Refresh Token đơn lẻ khi người dùng đăng xuất hoặc token hết hạn
 */
async function revokeByTokenHash(tokenHash, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const result = await executor.refreshToken.updateMany({
    where: {
      tokenHash,
      isRevoked: false,
    },
    data: {
      isRevoked: true,
      revokedAt: new Date(),
    },
  });
  return result.count > 0;
}

/**
 * Thu hồi toàn bộ Refresh Token còn hoạt động của một người dùng
 * (dùng khi Logout All, đổi mật khẩu hoặc phát hiện Token Reuse bất thường)
 */
async function revokeAllActiveByUserId(userId, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const result = await executor.refreshToken.updateMany({
    where: {
      userId,
      isRevoked: false,
    },
    data: {
      isRevoked: true,
      revokedAt: new Date(),
    },
  });
  return result.count;
}

/**
 * Dọn dẹp các bản ghi Refresh Token đã quá hạn trước thời điểm cutoffDate
 * @param {Date|string} cutoffDate
 * @param {any} [tx=null]
 */
async function deleteExpiredBefore(cutoffDate, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const cutoff = cutoffDate instanceof Date ? cutoffDate : new Date(cutoffDate);
  const result = await executor.refreshToken.deleteMany({
    where: {
      expiresAt: { lt: cutoff },
    },
  });
  return result.count;
}

module.exports = {
  toRefreshTokenRow,
  createRefreshToken,
  findByTokenHashForUpdate,
  rotateRefreshToken,
  revokeByTokenHash,
  revokeAllActiveByUserId,
  deleteExpiredBefore,
};
