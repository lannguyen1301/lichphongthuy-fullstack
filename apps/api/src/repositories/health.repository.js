const prismaConfig = require("#config/prisma.js");

/**
 * Repository kiểm tra kết nối trực tiếp tới PostgreSQL 18 qua Prisma ORM
 */
async function pingDatabase() {
  const prisma = prismaConfig.getPrismaClient();
  const rows = await prisma.$queryRaw`
    SELECT
      current_database() AS database_name,
      current_setting('server_version') AS server_version,
      now() AS server_time
  `;
  const row = rows[0];
  return {
    databaseName: row.database_name,
    serverVersion: row.server_version,
    serverTime: row.server_time,
  };
}

module.exports = {
  pingDatabase,
};
