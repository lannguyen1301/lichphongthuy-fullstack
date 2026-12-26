const cron = require("node-cron");
const env = require("#config/env.js");
const db = require("#config/db.js");
const emailQueue = require("#queues/email.queue.js");
const emailWorker = require("#queues/email.worker.js");
const mailService = require("#services/mail.service.js");
const reminderService = require("#services/reminder.service.js");
const backupService = require("#services/backup.service.js");

const SCHEDULER_TASKS = Object.freeze({
  DAILY_FORTUNE: "dailyFortune",
  LUNAR_REMINDER: "lunarReminder",
  TOKEN_CLEANUP: "tokenCleanup",
  DB_BACKUP: "dbBackup",
});

let isRunning = false;
const scheduledTasks = new Map();
const activeLocks = new Set();
const taskStats = new Map();

function initTaskStat(taskName, cronExpr, timezone) {
  taskStats.set(taskName, {
    name: taskName,
    cronExpr,
    timezone,
    runCount: 0,
    lastRunAt: null,
    lastFinishedAt: null,
    lastStatus: "idle",
    lastError: null,
    lastResult: null,
  });
}

/**
 * Thực thi một tác vụ định kỳ kèm khóa chống chồng chéo (in-flight lock)
 * và cô lập lỗi để không bao giờ làm sập tiến trình API Server.
 */
async function executeGuardedTask(taskName, handlerFn) {
  if (activeLocks.has(taskName)) {
    if (!env.isTest) {
      console.warn(`[Scheduler] Bỏ qua lượt chạy "${taskName}" vì lượt trước chưa kết thúc.`);
    }
    return { skipped: true, reason: "already_running" };
  }

  activeLocks.add(taskName);
  const stat = taskStats.get(taskName);
  const startedIso = new Date().toISOString();
  if (stat) {
    stat.lastRunAt = startedIso;
    stat.lastStatus = "running";
  }

  try {
    const result = await handlerFn();
    const finishedIso = new Date().toISOString();
    if (stat) {
      stat.runCount += 1;
      stat.lastFinishedAt = finishedIso;
      stat.lastStatus = "completed";
      stat.lastError = null;
      stat.lastResult = result ?? null;
    }
    if (!env.isTest) {
      console.info(`[Scheduler] Hoàn tất "${taskName}":`, JSON.stringify(result));
    }
    return result;
  } catch (err) {
    const errorMessage = err && err.message ? err.message : String(err);
    const finishedIso = new Date().toISOString();
    if (stat) {
      stat.runCount += 1;
      stat.lastFinishedAt = finishedIso;
      stat.lastStatus = "failed";
      stat.lastError = errorMessage;
    }
    if (!env.isTest) {
      console.error(`[Scheduler] Lỗi khi chạy "${taskName}":`, errorMessage);
    }
    return { error: errorMessage };
  } finally {
    activeLocks.delete(taskName);
  }
}

function buildTaskDefinitions(overrides = {}) {
  const cronConfig = {
    ...env.scheduler.cron,
    ...(overrides.cron || {}),
  };
  const backupCronEnabled =
    overrides.backupCronEnabled !== undefined
      ? Boolean(overrides.backupCronEnabled)
      : env.backup.cronEnabled;

  const definitions = [
    {
      name: SCHEDULER_TASKS.DAILY_FORTUNE,
      cronExpr: cronConfig.dailyFortune,
      handler: () => reminderService.runDailyFortuneJob({ offsetDays: 0 }),
    },
    {
      name: SCHEDULER_TASKS.LUNAR_REMINDER,
      cronExpr: cronConfig.lunarReminder,
      handler: () =>
        reminderService.runLunarReminderJob({
          offsetDays: env.scheduler.lunarReminderOffsetDays,
        }),
    },
    {
      name: SCHEDULER_TASKS.TOKEN_CLEANUP,
      cronExpr: cronConfig.tokenCleanup,
      handler: () =>
        reminderService.runTokenCleanupJob({
          graceHours: env.scheduler.tokenCleanupGraceHours,
        }),
    },
  ];

  if (backupCronEnabled) {
    definitions.push({
      name: SCHEDULER_TASKS.DB_BACKUP,
      cronExpr: cronConfig.dbBackup,
      handler: async () => {
        if (!env.db.isConfigured) {
          return {
            skipped: true,
            reason: "db_not_configured",
          };
        }
        return backupService.runDatabaseBackup();
      },
    });
  }

  return definitions;
}

/**
 * Khởi động toàn bộ Cronjob theo múi giờ chuẩn (mặc định Asia/Ho_Chi_Minh)
 */
function startScheduler(options = {}) {
  const force = Boolean(options.force);
  if (!force && !env.scheduler.enabled) {
    return { running: false, reason: "disabled", tasks: [] };
  }

  if (isRunning) {
    return {
      running: true,
      timezone: env.scheduler.timezone,
      tasks: Array.from(scheduledTasks.keys()),
    };
  }

  const timezone = options.timezone || env.scheduler.timezone;
  const definitions = buildTaskDefinitions(options);

  // Kiểm tra tính hợp lệ của toàn bộ biểu thức Cron trước khi đăng ký
  for (const def of definitions) {
    if (!cron.validate(def.cronExpr)) {
      throw new Error(
        `[Scheduler Config Error] Biểu thức Cron không hợp lệ cho "${def.name}": "${def.cronExpr}"`
      );
    }
  }

  for (const def of definitions) {
    initTaskStat(def.name, def.cronExpr, timezone);
    const task = cron.schedule(
      def.cronExpr,
      () => executeGuardedTask(def.name, def.handler),
      {
        timezone,
        name: def.name,
      }
    );
    scheduledTasks.set(def.name, {
      task,
      cronExpr: def.cronExpr,
      handler: def.handler,
    });
  }

  isRunning = true;
  return {
    running: true,
    timezone,
    tasks: Array.from(scheduledTasks.keys()),
  };
}

/**
 * Kích hoạt ngay một tác vụ theo tên (phục vụ kiểm thử hoặc CLI điều hành)
 */
async function runTaskNow(taskName) {
  const entry = scheduledTasks.get(taskName);
  if (entry) {
    return executeGuardedTask(taskName, entry.handler);
  }

  const definitions = buildTaskDefinitions({ backupCronEnabled: true });
  const matched = definitions.find((d) => d.name === taskName);
  if (!matched) {
    throw new Error(`Tên tác vụ Scheduler không hợp lệ: "${taskName}"`);
  }
  if (!taskStats.has(taskName)) {
    initTaskStat(taskName, matched.cronExpr, env.scheduler.timezone);
  }
  return executeGuardedTask(taskName, matched.handler);
}

/**
 * Dừng toàn bộ Cronjob an toàn (Graceful Shutdown)
 */
async function stopScheduler() {
  for (const { task } of scheduledTasks.values()) {
    try {
      task.stop();
      if (typeof task.destroy === "function") {
        task.destroy();
      }
    } catch {
      // Bỏ qua lỗi đóng timer lẻ
    }
  }

  scheduledTasks.clear();
  activeLocks.clear();
  isRunning = false;
}

function isSchedulerRunning() {
  return isRunning;
}

function getSchedulerStatus() {
  const tasks = [];
  for (const [name, stat] of taskStats.entries()) {
    const scheduled = scheduledTasks.get(name);
    let nextRunIso = null;
    if (scheduled && typeof scheduled.task.getNextRun === "function") {
      const nextDate = scheduled.task.getNextRun();
      nextRunIso = nextDate instanceof Date ? nextDate.toISOString() : null;
    }
    tasks.push({
      ...structuredClone(stat),
      isLocked: activeLocks.has(name),
      nextRunAt: nextRunIso,
    });
  }

  return {
    running: isRunning,
    timezone: env.scheduler.timezone,
    tasks,
  };
}

// Cho phép tách riêng tiến trình Scheduler độc lập khi chạy Production cluster: `npm run scheduler`
if (require.main === module) {
  if (env.queue.driver === "memory" && !emailWorker.isEmailWorkerRunning()) {
    emailWorker.startEmailWorker({ driver: "memory" });
  }

  const started = startScheduler({ force: true });
  console.log(
    `[Scheduler] Đang chạy độc lập (${started.tasks.join(", ")}) — timezone: ${started.timezone}`
  );

  const shutdown = async (signal) => {
    console.log(`\n[Scheduler] Nhận tín hiệu ${signal}, đang dừng các Cronjob...`);
    await stopScheduler();
    await emailWorker.stopEmailWorker().catch(() => {});
    await emailQueue.closeEmailQueue().catch(() => {});
    mailService.closeMailTransporter();
    await db.closePool().catch(() => {});
    console.log("[Scheduler] Đã tắt hoàn toàn.");
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

module.exports = {
  SCHEDULER_TASKS,
  executeGuardedTask,
  startScheduler,
  runTaskNow,
  stopScheduler,
  isSchedulerRunning,
  getSchedulerStatus,
};
