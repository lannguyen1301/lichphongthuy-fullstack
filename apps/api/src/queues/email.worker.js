const env = require("#config/env.js");
const mailService = require("#services/mail.service.js");
const {
  EMAIL_QUEUE_NAME,
  EMAIL_JOBS,
  registerMemoryProcessor,
  getQueueDriver,
  closeEmailQueue,
} = require("#queues/email.queue.js");

let isWorkerRunning = false;
let activeWorkerMode = null; // "memory" | "bullmq"
let bullWorker = null;
let bullWorkerConnection = null;

/**
 * Bộ xử lý nghiệp vụ cho từng loại Email Job trong hàng đợi
 * @param {{ id: string, name: string, data: Record<string, any>, attemptsMade?: number }} job
 */
async function processEmailJob(job) {
  switch (job.name) {
    case EMAIL_JOBS.SEND_VERIFY_EMAIL:
      return mailService.sendVerifyEmail(job.data);

    case EMAIL_JOBS.SEND_RESET_PASSWORD_EMAIL:
      return mailService.sendResetPasswordEmail(job.data);

    case EMAIL_JOBS.SEND_LUNAR_REMINDER_EMAIL:
      return mailService.sendLunarReminderEmail(job.data);

    case EMAIL_JOBS.SEND_DAILY_FORTUNE_EMAIL:
      return mailService.sendDailyFortuneEmail(job.data);

    default:
      throw new Error(`Loại Email Job không hợp lệ hoặc chưa được hỗ trợ: "${job.name}"`);
  }
}

/**
 * Khởi động Email Worker theo Queue Driver hiện hành ("memory" hoặc "bullmq")
 */
function startEmailWorker({ driver = getQueueDriver(), concurrency = 5 } = {}) {
  if (isWorkerRunning && activeWorkerMode === driver) {
    return { mode: activeWorkerMode, running: true };
  }

  if (driver === "bullmq") {
    const { Worker } = require("bullmq");
    const IORedis = require("ioredis");

    bullWorkerConnection = new IORedis(env.queue.redisUrl, {
      maxRetriesPerRequest: null,
    });

    bullWorker = new Worker(EMAIL_QUEUE_NAME, processEmailJob, {
      connection: bullWorkerConnection,
      concurrency,
    });

    bullWorker.on("completed", (job) => {
      if (!env.isTest) {
        console.info(`[Email Worker] Đã gửi thành công job ${job.name} (#${job.id})`);
      }
    });

    bullWorker.on("failed", (job, err) => {
      if (!env.isTest) {
        console.error(
          `[Email Worker] Job ${job?.name} (#${job?.id}) lỗi (attempt ${job?.attemptsMade}):`,
          err.message
        );
      }
    });

    isWorkerRunning = true;
    activeWorkerMode = "bullmq";
    return { mode: "bullmq", running: true };
  }

  // Memory Worker (in-process async queue)
  registerMemoryProcessor(processEmailJob);
  isWorkerRunning = true;
  activeWorkerMode = "memory";
  return { mode: "memory", running: true };
}

/**
 * Dừng Email Worker an toàn khi tắt server hoặc trong bộ test
 */
async function stopEmailWorker() {
  if (activeWorkerMode === "memory") {
    registerMemoryProcessor(null);
  }

  if (bullWorker) {
    await bullWorker.close().catch(() => {});
    bullWorker = null;
  }

  if (bullWorkerConnection) {
    await bullWorkerConnection.quit().catch(() => {});
    bullWorkerConnection = null;
  }

  isWorkerRunning = false;
  activeWorkerMode = null;
}

function isEmailWorkerRunning() {
  return isWorkerRunning;
}

// Tự động gắn Memory Worker in-process khi chạy ở chế độ memory + QUEUE_IN_PROCESS=true
if (env.queue.inProcess && env.queue.driver === "memory") {
  startEmailWorker({ driver: "memory" });
}

// Cho phép chạy tách riêng tiến trình Worker độc lập: `npm run worker:email`
if (require.main === module) {
  const { mode } = startEmailWorker();
  console.log(`[Email Worker] Đang lắng nghe hàng đợi "${EMAIL_QUEUE_NAME}" (driver: ${mode})`);

  const shutdown = async (signal) => {
    console.log(`\n[Email Worker] Nhận tín hiệu ${signal}, đang đóng Worker...`);
    await stopEmailWorker();
    await closeEmailQueue();
    mailService.closeMailTransporter();
    console.log("[Email Worker] Đã tắt hoàn toàn.");
    process.exit(0);
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

module.exports = {
  processEmailJob,
  startEmailWorker,
  stopEmailWorker,
  isEmailWorkerRunning,
};
