/**
 * CLI Script chạy thủ công các luồng Nhắc thời vận sáng, Nhắc Rằm/Mùng 1/Ăn chay & Dọn token
 * để kiểm tra nhanh trên terminal mà không cần đợi đến giờ Cron.
 *
 * Ví dụ:
 *   npm run reminders:run
 *   npm run reminders:run -- --date=2026-12-22 --type=lunar --offset=1
 *   npm run reminders:run -- --date=2026-12-26 --type=fortune
 */
const env = require("#config/env.js");
const db = require("#config/db.js");
const prismaConfig = require("#config/prisma.js");
const emailQueue = require("#queues/email.queue.js");
const emailWorker = require("#queues/email.worker.js");
const mailService = require("#services/mail.service.js");
const reminderService = require("#services/reminder.service.js");

function parseCliArgs(argv) {
  const parsed = {
    date: null,
    type: "all", // all | fortune | lunar | cleanup
    offset: null,
  };

  for (const arg of argv) {
    if (arg.startsWith("--date=")) {
      parsed.date = arg.slice("--date=".length).trim();
    } else if (arg.startsWith("--type=")) {
      parsed.type = arg.slice("--type=".length).trim().toLowerCase();
    } else if (arg.startsWith("--offset=")) {
      const val = Number(arg.slice("--offset=".length).trim());
      if (Number.isInteger(val) && val >= 0) {
        parsed.offset = val;
      }
    }
  }

  return parsed;
}

async function main() {
  if (!env.db.isConfigured) {
    console.error(
      "[Reminders CLI] LỖI: Chưa cấu hình mật khẩu PostgreSQL trong apps/api/.env."
    );
    process.exit(1);
  }

  const cli = parseCliArgs(process.argv.slice(2));
  const baseDate = cli.date || new Date();

  if (env.queue.driver === "memory" && !emailWorker.isEmailWorkerRunning()) {
    emailWorker.startEmailWorker({ driver: "memory" });
  }

  try {
    if (cli.type === "all" || cli.type === "fortune") {
      const fortuneRes = await reminderService.runDailyFortuneJob({
        baseDate,
        offsetDays: cli.offset !== null ? cli.offset : 0,
      });
      console.log("[Reminders CLI] Kết quả Daily Fortune:", JSON.stringify(fortuneRes));
    }

    if (cli.type === "all" || cli.type === "lunar") {
      const lunarRes = await reminderService.runLunarReminderJob({
        baseDate,
        offsetDays:
          cli.offset !== null ? cli.offset : env.scheduler.lunarReminderOffsetDays,
      });
      console.log("[Reminders CLI] Kết quả Lunar Reminder:", JSON.stringify(lunarRes));
    }

    if (cli.type === "all" || cli.type === "cleanup") {
      const cleanupRes = await reminderService.runTokenCleanupJob();
      console.log("[Reminders CLI] Kết quả Token Cleanup:", JSON.stringify(cleanupRes));
    }

    await emailQueue.waitForEmailQueueIdle({ timeoutMs: 15000 });
  } finally {
    await emailWorker.stopEmailWorker().catch(() => {});
    await emailQueue.closeEmailQueue().catch(() => {});
    mailService.closeMailTransporter();
    await prismaConfig.disconnectPrisma().catch(() => {});
    await db.closePool().catch(() => {});
  }
}

main().catch((err) => {
  console.error("[Reminders CLI] Thất bại:", err.message || err);
  process.exit(1);
});
