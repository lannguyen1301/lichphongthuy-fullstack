/**
 * CLI Script sao lưu CSDL PostgreSQL 18 ra định dạng nén .sql.gz
 * và tự động dọn các bản sao lưu cũ quá hạn BACKUP_RETENTION_DAYS.
 *
 * Cách chạy: npm run db:backup (từ thư mục gốc monorepo hoặc apps/api)
 */
const env = require("#config/env.js");
const backupService = require("#services/backup.service.js");

function formatBytesToKB(bytes) {
  return `${(Number(bytes || 0) / 1024).toFixed(2)} KB`;
}

async function main() {
  if (!env.db.isConfigured) {
    console.error(
      "[DB Backup] LỖI: Chưa cấu hình mật khẩu PostgreSQL trong apps/api/.env (DB_PASSWORD hoặc DATABASE_URL)."
    );
    process.exit(1);
  }

  console.log(
    `[DB Backup] Bắt đầu sao lưu database "${env.db.database}" (${env.db.host}:${env.db.port})...`
  );

  const result = await backupService.runDatabaseBackup();

  console.log(`[DB Backup] Binary   : ${result.pgDumpBin}`);
  console.log(`[DB Backup] File     : ${result.filePath}`);
  console.log(`[DB Backup] Kích cỡ  : ${formatBytesToKB(result.sizeBytes)} (${result.durationMs}ms)`);

  if (result.deletedOldFiles.length > 0) {
    console.log(
      `[DB Backup] Đã dọn ${result.deletedOldFiles.length} bản cũ (> ${env.backup.retentionDays} ngày): ${result.deletedOldFiles.join(", ")}`
    );
  } else {
    console.log(
      `[DB Backup] Không có bản sao lưu cũ nào vượt quá ${env.backup.retentionDays} ngày cần xóa.`
    );
  }

  console.log("[DB Backup] HOÀN TẤT sao lưu PostgreSQL an toàn!");
}

main().catch((err) => {
  console.error("[DB Backup] Thất bại:", err.message || err);
  process.exit(1);
});
