const prismaConfig = require("#config/prisma.js");

const DEFAULT_HEALTH_PING_TIMEOUT_MS = 2000;

function runWithTimeout(promise, timeoutMs) {
  const safeTimeout =
    Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
      ? Number(timeoutMs)
      : DEFAULT_HEALTH_PING_TIMEOUT_MS;

  let timer = null;
  const timeoutPromise = new Promise((_resolve, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Database health ping timed out after ${safeTimeout}ms`);
      err.code = "HEALTH_DB_TIMEOUT";
      reject(err);
    }, safeTimeout);
    if (typeof timer.unref === "function") {
      timer.unref();
    }
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) {
      clearTimeout(timer);
    }
  });
}

/**
 * Repository kiểm tra kết nối trực tiếp tới PostgreSQL 18 qua Prisma ORM kèm timeout ngắn.
 * - `includeDetails = false` (public production): truy vấn nhẹ nhất `SELECT 1`.
 * - `includeDetails = true` (dev/test/admin): lấy thêm tên DB, phiên bản PostgreSQL & giờ máy chủ.
 *
 * @param {{ includeDetails?: boolean, timeoutMs?: number }} [options]
 */
async function pingDatabase(options = {}) {
  const includeDetails =
    options?.includeDetails !== undefined ? Boolean(options.includeDetails) : true;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_HEALTH_PING_TIMEOUT_MS;
  const prisma = prismaConfig.getPrismaClient();

  if (!includeDetails) {
    await runWithTimeout(prisma.$queryRaw`SELECT 1 AS ok`, timeoutMs);
    return { ok: true };
  }

  const rows = await runWithTimeout(
    prisma.$queryRaw`
      SELECT
        1 AS ok,
        current_database() AS database_name,
        current_setting('server_version') AS server_version,
        now() AS server_time
    `,
    timeoutMs
  );
  const row = rows[0] || {};
  return {
    ok: true,
    databaseName: row.database_name,
    serverVersion: row.server_version,
    serverTime: row.server_time,
  };
}

module.exports = {
  DEFAULT_HEALTH_PING_TIMEOUT_MS,
  pingDatabase,
};
