/**
 * Script tự động tạo database lichphongthuy_dev (nếu chưa có)
 * và chạy migration SQL khởi tạo 001_init_schema.sql trên PostgreSQL 18.
 *
 * Cách chạy: npm run db:init (từ thư mục gốc hoặc apps/api)
 */
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");
const env = require("#config/env.js");

async function ensureDatabaseExists() {
  const dbName = env.db.database;
  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Tên database không hợp lệ: "${dbName}"`);
  }

  const adminClient = new Client({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: "postgres",
  });

  await adminClient.connect();
  try {
    const verRes = await adminClient.query("SHOW server_version;");
    const pgVersion = verRes.rows[0]?.server_version || "unknown";
    console.log(`[DB Init] Đã kết nối PostgreSQL ${pgVersion} (${env.db.host}:${env.db.port})`);

    const checkRes = await adminClient.query(
      "SELECT 1 FROM pg_database WHERE datname = $1;",
      [dbName]
    );

    if (checkRes.rowCount === 0) {
      await adminClient.query(`CREATE DATABASE "${dbName}" ENCODING 'UTF8';`);
      console.log(`[DB Init] Đã tạo mới database "${dbName}".`);
    } else {
      console.log(`[DB Init] Database "${dbName}" đã tồn tại — tiếp tục đồng bộ schema.`);
    }
  } finally {
    await adminClient.end();
  }
}

async function applyInitialSchema() {
  const sqlPath = path.join(__dirname, "..", "sql", "001_init_schema.sql");
  const sqlContent = fs.readFileSync(sqlPath, "utf8");

  const appClient = env.db.connectionUrlOverride
    ? new Client({ connectionString: env.db.connectionString })
    : new Client({
        host: env.db.host,
        port: env.db.port,
        user: env.db.user,
        password: env.db.password,
        database: env.db.database,
      });

  await appClient.connect();
  try {
    await appClient.query("BEGIN;");
    await appClient.query(sqlContent);
    await appClient.query("COMMIT;");

    const enumRes = await appClient.query(`
      SELECT t.typname AS enum_name
      FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE t.typtype = 'e' AND n.nspname = 'public'
      ORDER BY t.typname;
    `);

    const tableRes = await appClient.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
      ORDER BY table_name;
    `);

    console.log(
      `[DB Init] Enums (${enumRes.rowCount}):`,
      enumRes.rows.map((r) => r.enum_name).join(", ")
    );
    console.log(
      `[DB Init] Tables (${tableRes.rowCount}):`,
      tableRes.rows.map((r) => r.table_name).join(", ")
    );
    console.log("[DB Init] HOÀN TẤT khởi tạo CSDL lichphongthuy_dev!");
  } catch (err) {
    await appClient.query("ROLLBACK;").catch(() => {});
    throw err;
  } finally {
    await appClient.end();
  }
}

async function main() {
  if (!env.db.connectionUrlOverride && (!env.db.password || env.db.password === "YOUR_POSTGRES_PASSWORD")) {
    console.error(
      "[DB Init] LỖI: Chưa điền mật khẩu PostgreSQL trong apps/api/.env (dòng DB_PASSWORD=...)."
    );
    process.exit(1);
  }

  await ensureDatabaseExists();
  await applyInitialSchema();
}

main().catch((err) => {
  console.error("[DB Init] Thất bại:", err.message || err.code || err);
  process.exit(1);
});
