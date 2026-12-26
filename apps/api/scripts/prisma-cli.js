/**
 * Wrapper điều phối Prisma CLI cho apps/api:
 * 1. Luôn nạp #config/env.js để tự động tổng hợp DATABASE_URL từ DB_HOST/PORT/USER/PASSWORD/NAME
 *    (người dùng không bắt buộc phải sửa lại .env của Chặng 1).
 * 2. Hỗ trợ lệnh đặc biệt `sync` (baseline an toàn trên PostgreSQL 18 đã có sẵn 8 bảng từ 001_init_schema.sql,
 *    hoặc tự tạo DB + migrate deploy nếu chạy trên máy mới trắng hoàn toàn).
 *
 * Ví dụ:
 *   node scripts/prisma-cli.js generate
 *   node scripts/prisma-cli.js sync
 *   node scripts/prisma-cli.js migrate status
 *   node scripts/prisma-cli.js db seed
 */
const path = require("node:path");
const childProcess = require("node:child_process");
const { Client } = require("pg");
const env = require("#config/env.js");

const API_ROOT = path.resolve(__dirname, "..");
const SCHEMA_PATH = path.join(API_ROOT, "prisma", "schema.prisma");
const BASELINE_MIGRATION_NAME = "0001_init_schema";

function resolvePrismaBin() {
  const prismaPkgPath = require.resolve("prisma/package.json", { paths: [API_ROOT] });
  const prismaPkg = require(prismaPkgPath);
  const binRel =
    typeof prismaPkg.bin === "string" ? prismaPkg.bin : prismaPkg.bin?.prisma || "build/index.js";
  return path.resolve(path.dirname(prismaPkgPath), binRel);
}

function runPrismaCommand(prismaArgs, { allowFailure = false } = {}) {
  const prismaBin = resolvePrismaBin();
  const hasSchemaArg = prismaArgs.some((arg) => arg === "--schema" || arg.startsWith("--schema="));
  const subcommand = prismaArgs[0] || "";
  const subcommand2 = prismaArgs[1] || "";

  // Lệnh `prisma db seed` không nhận cờ --schema ở một số phiên bản Prisma 6
  const skipSchemaFlag =
    (subcommand === "db" && subcommand2 === "seed") ||
    subcommand === "version" ||
    subcommand === "-v" ||
    subcommand === "--version";

  const finalArgs =
    !hasSchemaArg && !skipSchemaFlag
      ? [...prismaArgs, "--schema", SCHEMA_PATH]
      : [...prismaArgs];

  const childEnv = {
    ...process.env,
    DATABASE_URL: process.env.DATABASE_URL || env.db.connectionString,
  };

  const result = childProcess.spawnSync(process.execPath, [prismaBin, ...finalArgs], {
    cwd: API_ROOT,
    env: childEnv,
    stdio: "inherit",
  });

  if (result.error) {
    throw result.error;
  }

  if (!allowFailure && result.status !== 0) {
    process.exit(result.status || 1);
  }

  return result.status || 0;
}

async function ensureDatabaseExistsIfNeeded() {
  if (env.db.connectionUrlOverride) {
    return;
  }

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
    const checkRes = await adminClient.query(
      "SELECT 1 FROM pg_database WHERE datname = $1;",
      [dbName]
    );
    if (checkRes.rowCount === 0) {
      await adminClient.query(`CREATE DATABASE "${dbName}" ENCODING 'UTF8';`);
      console.log(`[Prisma Sync] Đã tạo mới database "${dbName}" trên PostgreSQL 18.`);
    }
  } finally {
    await adminClient.end();
  }
}

async function inspectDatabaseState() {
  const appClient = new Client({
    connectionString: process.env.DATABASE_URL || env.db.connectionString,
  });

  await appClient.connect();
  try {
    const tablesRes = await appClient.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE';
    `);
    const tableSet = new Set(tablesRes.rows.map((r) => r.table_name));
    const hasUsersTable = tableSet.has("users");
    const hasPrismaMigrations = tableSet.has("_prisma_migrations");

    let hasBaselineApplied = false;
    if (hasPrismaMigrations) {
      const migRes = await appClient.query(
        `SELECT 1 FROM "_prisma_migrations" WHERE migration_name = $1 AND finished_at IS NOT NULL LIMIT 1;`,
        [BASELINE_MIGRATION_NAME]
      );
      hasBaselineApplied = migRes.rowCount > 0;
    }

    return {
      hasUsersTable,
      hasPrismaMigrations,
      hasBaselineApplied,
      existingTableCount: tableSet.size,
    };
  } finally {
    await appClient.end();
  }
}

async function syncBaselineOrMigrate() {
  if (!env.db.isConfigured) {
    console.error(
      "[Prisma Sync] LỖI: Chưa cấu hình kết nối PostgreSQL trong apps/api/.env (DB_PASSWORD hoặc DATABASE_URL)."
    );
    process.exit(1);
  }

  await ensureDatabaseExistsIfNeeded();
  const state = await inspectDatabaseState();

  if (state.hasUsersTable && !state.hasBaselineApplied) {
    console.log(
      `[Prisma Sync] Phát hiện CSDL PostgreSQL 18 đã có sẵn ${state.existingTableCount} bảng từ Chặng 1 -> Thực hiện Baseline "${BASELINE_MIGRATION_NAME}" (bảo toàn 100% dữ liệu, CHECK & Triggers)...`
    );
    runPrismaCommand(["migrate", "resolve", "--applied", BASELINE_MIGRATION_NAME]);
  } else if (!state.hasUsersTable) {
    console.log(
      `[Prisma Sync] CSDL đang trống -> Áp dụng migration khởi tạo "${BASELINE_MIGRATION_NAME}"...`
    );
    runPrismaCommand(["migrate", "deploy"]);
  } else {
    console.log(
      `[Prisma Sync] Baseline "${BASELINE_MIGRATION_NAME}" đã được ghi nhận trước đó.`
    );
  }

  runPrismaCommand(["migrate", "status"]);
  runPrismaCommand(["generate"]);
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.error("Cách dùng: node scripts/prisma-cli.js <sync | generate | migrate ... | db seed>");
    process.exit(1);
  }

  if (args[0] === "sync") {
    await syncBaselineOrMigrate();
    return;
  }

  // Các lệnh cần kết nối trực tiếp tới PostgreSQL phải kiểm tra cấu hình trước
  const requiresDb = args[0] === "migrate" || args[0] === "db" || args[0] === "studio";
  if (requiresDb && !env.db.isConfigured) {
    console.error(
      "[Prisma CLI] LỖI: Chưa cấu hình mật khẩu PostgreSQL trong apps/api/.env (DB_PASSWORD hoặc DATABASE_URL)."
    );
    process.exit(1);
  }

  runPrismaCommand(args);
}

main().catch((err) => {
  console.error("[Prisma CLI] Thất bại:", err.message || err);
  process.exit(1);
});
