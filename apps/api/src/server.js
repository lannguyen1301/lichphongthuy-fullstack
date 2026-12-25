const env = require("#config/env.js");
const db = require("#config/db.js");
const createApp = require("./app.js");

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(
    `[API Server] Đang chạy tại http://localhost:${env.port}${env.apiPrefix} (env: ${env.nodeEnv})`
  );
});

async function gracefulShutdown(signal) {
  console.log(`\n[API Server] Nhận tín hiệu ${signal}, đang đóng kết nối an toàn...`);
  server.close(async () => {
    await db.closePool().catch((err) => {
      console.error("[API Server] Lỗi khi đóng PostgreSQL Pool:", err.message);
    });
    console.log("[API Server] Đã tắt hoàn toàn.");
    process.exit(0);
  });
}

process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
