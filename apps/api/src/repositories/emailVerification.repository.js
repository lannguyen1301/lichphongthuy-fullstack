const db = require("#config/db.js");

const VERIFICATION_PURPOSES = Object.freeze({
  VERIFY_EMAIL: "verify_email",
  RESET_PASSWORD: "reset_password",
});

const EMAIL_VERIFICATION_COLUMNS = `
  id,
  user_id,
  token_hash,
  purpose,
  expires_at,
  used_at,
  created_at
`;

/**
 * Tạo mới bản ghi xác thực email hoặc đặt lại mật khẩu (chỉ lưu SHA-256 token_hash)
 * @param {{ userId: string, tokenHash: string, purpose?: string, expiresAt: Date|string }} params
 * @param {import('pg').PoolClient|null} [client=null]
 */
async function createVerificationToken(
  { userId, tokenHash, purpose = VERIFICATION_PURPOSES.VERIFY_EMAIL, expiresAt },
  client = null
) {
  const executor = client || db;
  const result = await executor.query(
    `
      INSERT INTO email_verifications (user_id, token_hash, purpose, expires_at)
      VALUES ($1, $2, $3, $4)
      RETURNING ${EMAIL_VERIFICATION_COLUMNS}
    `,
    [userId, tokenHash, purpose, expiresAt]
  );
  return result.rows[0];
}

/**
 * Lấy bản ghi mới nhất theo (user_id, purpose) để kiểm tra thời gian chờ (cooldown) chống spam
 */
async function findLatestByUserAndPurpose(userId, purpose, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `
      SELECT ${EMAIL_VERIFICATION_COLUMNS}
      FROM email_verifications
      WHERE user_id = $1 AND purpose = $2
      ORDER BY created_at DESC
      LIMIT 1
    `,
    [userId, purpose]
  );
  return result.rows[0] || null;
}

/**
 * Vô hiệu hóa toàn bộ token cũ chưa sử dụng cùng (user_id, purpose) trước khi cấp mã mới
 */
async function invalidatePendingByUserAndPurpose(userId, purpose, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `
      UPDATE email_verifications
      SET used_at = now()
      WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL
    `,
    [userId, purpose]
  );
  return result.rowCount;
}

/**
 * Tra cứu và khóa dòng (SELECT ... FOR UPDATE) trong Transaction để chống Race Condition
 * khi người dùng bấm đúp hoặc gửi nhiều request tiêu thụ cùng 1 token một lần.
 */
async function findByTokenHashForUpdate(tokenHash, purpose, client) {
  const executor = client || db;
  const result = await executor.query(
    `
      SELECT ${EMAIL_VERIFICATION_COLUMNS}
      FROM email_verifications
      WHERE token_hash = $1 AND purpose = $2
      FOR UPDATE
    `,
    [tokenHash, purpose]
  );
  return result.rows[0] || null;
}

/**
 * Đánh dấu token đã được sử dụng
 */
async function markTokenUsed(id, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `
      UPDATE email_verifications
      SET used_at = COALESCE(used_at, now())
      WHERE id = $1
      RETURNING ${EMAIL_VERIFICATION_COLUMNS}
    `,
    [id]
  );
  return result.rows[0] || null;
}

/**
 * Dọn dẹp các bản ghi Email Verification / Reset Password đã quá hạn trước cutoffDate
 * @param {Date|string} cutoffDate
 * @param {import('pg').PoolClient|null} [client=null]
 */
async function deleteExpiredBefore(cutoffDate, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `DELETE FROM email_verifications WHERE expires_at < $1`,
    [cutoffDate]
  );
  return result.rowCount || 0;
}

module.exports = {
  VERIFICATION_PURPOSES,
  createVerificationToken,
  findLatestByUserAndPurpose,
  invalidatePendingByUserAndPurpose,
  findByTokenHashForUpdate,
  markTokenUsed,
  deleteExpiredBefore,
};
