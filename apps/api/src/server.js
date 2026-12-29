const env = require("#config/env.js");
const db = require("#config/db.js");
const prismaConfig = require("#config/prisma.js");
const redisConfig = require("#config/redis.js");
const emailQueue = require("#queues/email.queue.js");
const emailWorker = require("#queues/email.worker.js");
const scheduler = require("#queues/scheduler.js");
const mailService = require("#services/mail.service.js");
const createApp = require("./app.js");

const app = createApp();

if (env.queue.inProcess) {
  const { mode } = emailWorker.startEmailWorker();
  console.log(
    `[Email Worker] Khởi chạy in-process thành công (queue: ${mode}, mail: ${env.mail.driver})`
  );
}

if (env.scheduler.enabled && env.scheduler.inProcess) {
  const { tasks, timezone } = scheduler.startScheduler();
  console.log(
    `[Scheduler] Khởi chạy in-process thành công (${tasks.join(", ")}) — timezone: ${timezone}`
  );
}

const onServerListening = () => {
  const displayHost = env.host || "localhost";
  console.log(
    `[API Server] Đang chạy tại http://${displayHost}:${env.port}${env.apiPrefix} (env: ${env.nodeEnv})`
  );
};

const server = env.host
  ? app.listen(env.port, env.host, onServerListening)
  : app.listen(env.port, onServerListening);

async function gracefulShutdown(signal) {
  console.log(`\n[API Server] Nhận tín hiệu ${signal}, đang đóng kết nối an toàn...`);
  server.close(async () => {
    await scheduler.stopScheduler().catch((err) => {
      console.error("[API Server] Lỗi khi dừng Scheduler:", err.message);
    });
    await emailWorker.stopEmailWorker().catch((err) => {
      console.error("[API Server] Lỗi khi dừng Email Worker:", err.message);
    });
    await emailQueue.closeEmailQueue().catch((err) => {
      console.error("[API Server] Lỗi khi đóng Email Queue:", err.message);
    });
    mailService.closeMailTransporter();
    await redisConfig.closeRedis().catch((err) => {
      console.error("[API Server] Lỗi khi đóng Redis Client:", err.message);
    });
    await prismaConfig.disconnectPrisma().catch((err) => {
      console.error("[API Server] Lỗi khi đóng PrismaClient:", err.message);
    });
    await db.closePool().catch((err) => {
      console.error("[API Server] Lỗi khi đóng PostgreSQL Pool:", err.message);
    });
    console.log("[API Server] Đã tắt hoàn toàn.");
    process.exit(0);
  });
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
