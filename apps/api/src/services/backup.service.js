const fs = require("node:fs");
const path = require("node:path");
const zlib = require("node:zlib");
const childProcess = require("node:child_process");
const { pipeline } = require("node:stream/promises");
const env = require("#config/env.js");

const pad2 = (n) => String(n ?? 0).padStart(2, "0");

/**
 * Tự động dò đường dẫn thực thi pg_dump an toàn trên cả Windows (Dev) và Linux (VPS Production):
 * 1. Ưu tiên PG_DUMP_PATH nếu được khai báo tường minh trong .env
 * 2. Kiểm tra pg_dump trong biến PATH hệ thống
 * 3. Riêng trên Windows, tự dò C:\Program Files\PostgreSQL\<ver>\bin\pg_dump.exe (ưu tiên bản mới nhất như 18)
 */
function resolvePgDumpBinary(customPath = env.backup.pgDumpPath) {
  const trimmed = String(customPath || "").trim();
  if (trimmed) {
    return trimmed;
  }

  const exeName = process.platform === "win32" ? "pg_dump.exe" : "pg_dump";
  const pathDirs = String(process.env.PATH || "")
    .split(path.delimiter)
    .map((item) => item.trim())
    .filter(Boolean);

  for (const dir of pathDirs) {
    const candidate = path.join(dir, exeName);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  if (process.platform === "win32") {
    const programFilesDirs = [
      process.env.ProgramFiles || "C:\\Program Files",
      process.env["ProgramFiles(x86)"],
    ].filter(Boolean);

    for (const baseDir of programFilesDirs) {
      const pgRoot = path.join(baseDir, "PostgreSQL");
      if (!fs.existsSync(pgRoot)) continue;

      const versions = fs
        .readdirSync(pgRoot, { withFileTypes: true })
        .filter((dirent) => dirent.isDirectory())
        .map((dirent) => dirent.name)
        .sort((a, b) => Number(b) - Number(a) || b.localeCompare(a));

      for (const ver of versions) {
        const candidate = path.join(pgRoot, ver, "bin", "pg_dump.exe");
        if (fs.existsSync(candidate)) {
          return candidate;
        }
      }
    }
  }

  return "pg_dump";
}

/**
 * Xây dựng mảng đối số CLI cho pg_dump (không đi qua shell -> chống Command Injection)
 * và tách mật khẩu sang biến môi trường con PGPASSWORD (không lộ password trên CLI args).
 * Hỗ trợ cả cấu hình rời (DB_HOST/PORT/USER/PASSWORD/NAME) lẫn DATABASE_URL có ?schema=public của Prisma.
 */
function buildPgDumpExecutionConfig(dbConfig = env.db) {
  let host = dbConfig.host || "localhost";
  let port = String(dbConfig.port || 5432);
  let user = dbConfig.user || "postgres";
  let password = dbConfig.password || "";
  let database = dbConfig.database || "lichphongthuy_dev";
  let sslMode = null;

  if (dbConfig.connectionUrlOverride) {
    const parsed = new URL(dbConfig.connectionUrlOverride);
    host = parsed.hostname || host;
    port = parsed.port || port;
    user = parsed.username ? decodeURIComponent(parsed.username) : user;
    password = parsed.password ? decodeURIComponent(parsed.password) : password;
    const pathDb = parsed.pathname.replace(/^\/+/, "");
    if (pathDb) {
      database = decodeURIComponent(pathDb);
    }
    sslMode = parsed.searchParams.get("sslmode");
  }

  const safeDbLabel = String(database).replace(/[^a-zA-Z0-9_-]/g, "_") || "database";

  const args = [
    "--host",
    host,
    "--port",
    String(port),
    "--username",
    user,
    "--dbname",
    database,
    "--format=plain",
    "--encoding=UTF8",
    "--no-owner",
    "--no-privileges",
    "--no-password",
  ];

  const childEnv = {
    ...process.env,
    PGPASSWORD: password,
  };

  if (sslMode) {
    childEnv.PGSSLMODE = sslMode;
  }

  return {
    args,
    childEnv,
    safeDbLabel,
    database,
  };
}

function formatBackupTimestamp(date = new Date()) {
  const y = date.getFullYear();
  const m = pad2(date.getMonth() + 1);
  const d = pad2(date.getDate());
  const hh = pad2(date.getHours());
  const mm = pad2(date.getMinutes());
  const ss = pad2(date.getSeconds());
  return `${y}${m}${d}_${hh}${mm}${ss}`;
}

/**
 * Xóa các bản sao lưu cũ vượt quá thời hạn lưu trữ retentionDays
 */
function pruneExpiredBackups({
  backupDir = env.backup.dir,
  retentionDays = env.backup.retentionDays,
  now = new Date(),
} = {}) {
  if (!fs.existsSync(backupDir)) {
    return [];
  }

  const safeDays = Math.max(1, Number(retentionDays) || 7);
  const maxAgeMs = safeDays * 24 * 60 * 60 * 1000;
  const nowMs = (now instanceof Date ? now : new Date(now)).getTime();
  const deletedFiles = [];

  const entries = fs.readdirSync(backupDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    if (!/\.(sql\.gz|sql|dump)$/i.test(entry.name)) continue;

    const fullPath = path.join(backupDir, entry.name);
    const stat = fs.statSync(fullPath);
    if (nowMs - stat.mtimeMs > maxAgeMs) {
      fs.rmSync(fullPath, { force: true });
      deletedFiles.push(entry.name);
    }
  }

  return deletedFiles;
}

/**
 * Chạy sao lưu PostgreSQL bằng pg_dump, nén luồng trực tiếp sang .sql.gz qua file tạm nguyên tử (.tmp),
 * sau đó dọn dẹp các bản sao lưu cũ quá hạn retentionDays.
 */
async function runDatabaseBackup({
  dbConfig = env.db,
  backupDir = env.backup.dir,
  retentionDays = env.backup.retentionDays,
  pgDumpPath = env.backup.pgDumpPath,
  now = new Date(),
  spawnFn = childProcess.spawn,
} = {}) {
  if (!dbConfig.isConfigured) {
    throw new Error(
      "Chưa cấu hình mật khẩu kết nối PostgreSQL (DB_PASSWORD hoặc DATABASE_URL trong apps/api/.env)."
    );
  }

  const startedAt = Date.now();
  const pgDumpBin = resolvePgDumpBinary(pgDumpPath);
  const { args, childEnv, safeDbLabel, database } = buildPgDumpExecutionConfig(dbConfig);

  fs.mkdirSync(backupDir, { recursive: true });

  const refNow = now instanceof Date ? now : new Date(now);
  const timestamp = formatBackupTimestamp(refNow);
  const fileName = `${safeDbLabel}_${timestamp}.sql.gz`;
  const filePath = path.join(backupDir, fileName);
  const tempFilePath = `${filePath}.tmp`;

  let stderrText = "";

  try {
    const child = spawnFn(pgDumpBin, args, {
      env: childEnv,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    if (child.stderr) {
      child.stderr.on("data", (chunk) => {
        if (stderrText.length < 8192) {
          stderrText += chunk.toString("utf8");
        }
      });
    }

    const exitPromise = new Promise((resolve, reject) => {
      child.once("error", (err) => {
        reject(
          new Error(
            `Không thể khởi chạy pg_dump ("${pgDumpBin}"): ${err.message}. Hãy cài PostgreSQL client hoặc khai báo PG_DUMP_PATH.`
          )
        );
      });

      child.once("close", (code, signal) => {
        if (code !== 0) {
          const detail = stderrText.trim() || `exit code ${code ?? "null"} (signal: ${signal ?? "none"})`;
          reject(new Error(`pg_dump kết thúc với lỗi: ${detail}`));
          return;
        }
        resolve();
      });
    });

    const gzipStream = zlib.createGzip({ level: zlib.constants.Z_DEFAULT_COMPRESSION });
    const writeStream = fs.createWriteStream(tempFilePath);

    await Promise.all([
      pipeline(child.stdout, gzipStream, writeStream),
      exitPromise,
    ]);

    const tempStat = fs.statSync(tempFilePath);
    if (tempStat.size === 0) {
      throw new Error("File sao lưu sinh ra rỗng (0 bytes).");
    }

    fs.renameSync(tempFilePath, filePath);

    const finalStat = fs.statSync(filePath);
    const deletedOldFiles = pruneExpiredBackups({
      backupDir,
      retentionDays,
      now: refNow,
    });

    return {
      database,
      pgDumpBin,
      fileName,
      filePath,
      sizeBytes: finalStat.size,
      durationMs: Date.now() - startedAt,
      deletedOldFiles,
    };
  } catch (err) {
    fs.rmSync(tempFilePath, { force: true });
    throw err;
  }
}

module.exports = {
  resolvePgDumpBinary,
  buildPgDumpExecutionConfig,
  formatBackupTimestamp,
  pruneExpiredBackups,
  runDatabaseBackup,
};
