const { Pool } = require("pg");
const env = require("#config/env.js");

let pool = null;
const closeHooks = new Set();

function registerCloseHook(hookFn) {
  if (typeof hookFn === "function") {
    closeHooks.add(hookFn);
  }
}

/**
 * Khởi tạo lười (lazy singleton) pg.Pool kết nối PostgreSQL 18
 */
function getPool() {
  if (!pool) {
    const poolConfig = env.db.connectionUrlOverride
      ? {
          connectionString: env.db.connectionString,
          max: env.db.max,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
        }
      : {
          host: env.db.host,
          port: env.db.port,
          user: env.db.user,
          password: env.db.password,
          database: env.db.database,
          max: env.db.max,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
        };

    pool = new Pool(poolConfig);

    pool.on("error", (err) => {
      console.error("[PostgreSQL Pool] Lỗi kết nối nền:", err.message);
    });
  }
  return pool;
}

/**
 * Thực thi truy vấn SQL tham số hóa ($1, $2...) chống SQL Injection
 * @param {string} text - Câu lệnh SQL
 * @param {Array<any>} [params=[]] - Mảng tham số truyền an toàn
 */
async function query(text, params = []) {
  return getPool().query(text, params);
}

/**
 * Lấy client riêng phục vụ Transaction (BEGIN / COMMIT / ROLLBACK)
 */
async function defaultGetClient() {
  return getPool().connect();
}

/**
 * Kiểm tra xem db.getClient có đang bị unit test monkey-patch (createInMemoryAuthStore) hay không
 */
function isGetClientMocked() {
  return module.exports.getClient !== defaultGetClient;
}

/**
 * Đóng toàn bộ kết nối trong Pool & các ORM hook (Prisma) khi tắt server hoặc kết thúc test
 */
async function closePool() {
  for (const hookFn of closeHooks) {
    await hookFn().catch(() => {});
  }
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = {
  getPool,
  query,
  getClient: defaultGetClient,
  isGetClientMocked,
  registerCloseHook,
  closePool,
};
