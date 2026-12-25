const db = require("#config/db.js");

/**
 * Repository kiểm tra kết nối trực tiếp tới PostgreSQL 18
 */
async function pingDatabase() {
  const result = await db.query(
    "SELECT current_database() AS database_name, current_setting('server_version') AS server_version, now() AS server_time;"
  );
  const row = result.rows[0];
  return {
    databaseName: row.database_name,
    serverVersion: row.server_version,
    serverTime: row.server_time,
  };
}

module.exports = {
  pingDatabase,
};
