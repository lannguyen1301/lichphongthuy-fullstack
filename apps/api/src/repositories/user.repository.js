const db = require("#config/db.js");

const USER_COLUMNS = `
  id,
  email,
  password_hash,
  full_name,
  avatar_url,
  role,
  is_verified,
  theme_element,
  birth_date,
  birth_hour_known,
  birth_hour_key,
  gender,
  vegan_schedule,
  created_at,
  updated_at
`;

/**
 * Tìm người dùng theo email đã chuẩn hóa chữ thường
 * @param {string} email
 * @param {import('pg').PoolClient|null} [client=null]
 */
async function findByEmail(email, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE email = $1 LIMIT 1`,
    [email]
  );
  return result.rows[0] || null;
}

/**
 * Tìm người dùng theo UUID
 * @param {string} id
 * @param {import('pg').PoolClient|null} [client=null]
 */
async function findById(id, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `SELECT ${USER_COLUMNS} FROM users WHERE id = $1 LIMIT 1`,
    [id]
  );
  return result.rows[0] || null;
}

/**
 * Tạo mới người dùng với mật khẩu đã băm bcrypt
 * @param {{ email: string, passwordHash: string, fullName: string, themeElement?: string }} params
 * @param {import('pg').PoolClient|null} [client=null]
 */
async function createUser(
  { email, passwordHash, fullName, themeElement = "earth" },
  client = null
) {
  const executor = client || db;
  const result = await executor.query(
    `
      INSERT INTO users (email, password_hash, full_name, theme_element)
      VALUES ($1, $2, $3, $4)
      RETURNING ${USER_COLUMNS}
    `,
    [email, passwordHash, fullName, themeElement]
  );
  return result.rows[0];
}

/**
 * Đánh dấu tài khoản đã xác thực email thành công (is_verified = true)
 * @param {string} userId
 * @param {import('pg').PoolClient|null} [client=null]
 */
async function markEmailVerified(userId, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `
      UPDATE users
      SET is_verified = true
      WHERE id = $1
      RETURNING ${USER_COLUMNS}
    `,
    [userId]
  );
  return result.rows[0] || null;
}

const USER_REMINDER_COLUMNS = `
  id,
  email,
  full_name,
  is_verified,
  theme_element,
  birth_date,
  birth_hour_known,
  birth_hour_key,
  gender,
  vegan_schedule
`;

/**
 * Cập nhật mật khẩu mới đã băm bcrypt cho người dùng
 * @param {string} userId
 * @param {string} passwordHash
 * @param {import('pg').PoolClient|null} [client=null]
 */
async function updatePasswordHash(userId, passwordHash, client = null) {
  const executor = client || db;
  const result = await executor.query(
    `
      UPDATE users
      SET password_hash = $2
      WHERE id = $1
      RETURNING ${USER_COLUMNS}
    `,
    [userId, passwordHash]
  );
  return result.rows[0] || null;
}

/**
 * Lấy danh sách người dùng đã xác thực email theo lô (UUID cursor pagination)
 * phục vụ Cronjob gửi nhắc Thời vận sáng & nhắc lịch Rằm / Mùng 1 / Ăn chay.
 * @param {{ afterId?: string|null, limit?: number }} [params]
 * @param {import('pg').PoolClient|null} [client=null]
 */
async function findVerifiedUsersBatch({ afterId = null, limit = 200 } = {}, client = null) {
  const executor = client || db;
  const safeLimit = Math.min(1000, Math.max(1, Number(limit) || 200));

  if (afterId) {
    const result = await executor.query(
      `
        SELECT ${USER_REMINDER_COLUMNS}
        FROM users
        WHERE is_verified = true AND id > $1
        ORDER BY id ASC
        LIMIT $2
      `,
      [afterId, safeLimit]
    );
    return result.rows;
  }

  const result = await executor.query(
    `
      SELECT ${USER_REMINDER_COLUMNS}
      FROM users
      WHERE is_verified = true
      ORDER BY id ASC
      LIMIT $1
    `,
    [safeLimit]
  );
  return result.rows;
}

module.exports = {
  findByEmail,
  findById,
  createUser,
  markEmailVerified,
  updatePasswordHash,
  findVerifiedUsersBatch,
};
