const db = require("#config/db.js");

const REFRESH_TOKEN_COLUMNS = `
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
`;

/**
 * Lưu bản ghi Refresh Token mới (chỉ lưu mã băm SHA-256)
 */
async function createRefreshToken(
  { userId, tokenHash, userAgent = null, ipAddress = null, expiresAt },
  client = null
) {
  const executor = client || db;
  const result = await executor.query(
    `
      INSERT INTO refresh_tokens (user_id, token_hash, user_agent, ip_address, expires_at)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING ${REFRESH_TOKEN_COLUMNS}
    `,
    [userId, tokenHash, userAgent, ipAddress, expiresAt]
  );
  return result.rows[0];
}

/**
 * Tra cứu và khóa dòng (SELECT ... FOR UPDATE) trong Transaction để chống Race Condition
 * khi nhiều request cùng gọi /auth/refresh đồng thời.
 */
async function findByTokenHashForUpdate(tokenHash, client) {
  const executor = client || db;
  const result = await executor.query(
    `SELECT ${REFRESH_TOKEN_COLUMNS} FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE`,
    [tokenHash]
  );
  return result.rows[0] || null;
}

/**
 * Xoay vòng Refresh Token nguyên tử trong Transaction:
 * 1. Đánh dấu token cũ is_revoked = true, revoked_at = now(), replaced_by_token_hash = newTokenHash
 * 2. Chèn bản ghi Refresh Token kế nhiệm
 */
async function rotateRefreshToken(
  { oldTokenId, newTokenHash, userId, userAgent = null, ipAddress = null, expiresAt },
  client
) {
  const executor = client || db;
  await executor.query(
    `
      UPDATE refresh_tokens
      SET is_revoked = true,
          revoked_at = now(),
          replaced_by_token_hash = $1
      WHERE id = $2
    `,
    [newTokenHash, oldTokenId]
  );

  const inserted = await executor.query(
    `
      INSERT INTO refresh_tokens (user_id, token_hash, user_agent, ip_address, expires_at)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING ${REFRESH_TOKEN_COLUMNS}
    `,
    [userId, newTokenHash, userAgent, ipAddress, expiresAt]
  );

  return inserted.rows[0];
}

/**
 * Thu hồi một Refresh Token đơn lẻ khi người dùng đăng xuất hoặc token hết hạn
 */
async function revokeByTokenHash(tokenHash, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `
      UPDATE refresh_tokens
      SET is_revoked = true,
          revoked_at = COALESCE(revoked_at, now())
      WHERE token_hash = $1 AND is_revoked = false
      RETURNING id
    `,
    [tokenHash]
  );
  return result.rowCount > 0;
}

/**
 * Thu hồi toàn bộ Refresh Token còn hoạt động của một người dùng
 * (dùng khi Logout All hoặc khi phát hiện Token Reuse bất thường)
 */
async function revokeAllActiveByUserId(userId, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `
      UPDATE refresh_tokens
      SET is_revoked = true,
          revoked_at = now()
      WHERE user_id = $1 AND is_revoked = false
    `,
    [userId]
  );
  return result.rowCount;
}

/**
 * Dọn dẹp các bản ghi Refresh Token đã quá hạn trước thời điểm cutoffDate
 * @param {Date|string} cutoffDate
 * @param {import('pg').PoolClient|null} [client=null]
 */
async function deleteExpiredBefore(cutoffDate, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `DELETE FROM refresh_tokens WHERE expires_at < $1`,
    [cutoffDate]
  );
  return result.rowCount || 0;
}

module.exports = {
  createRefreshToken,
  findByTokenHashForUpdate,
  rotateRefreshToken,
  revokeByTokenHash,
  revokeAllActiveByUserId,
  deleteExpiredBefore,
};
