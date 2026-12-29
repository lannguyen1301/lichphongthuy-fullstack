/**
 * Cấu hình PM2 Production — Lịch Phong Thủy v2 (All-in-one VPS Ubuntu)
 *
 * Lưu ý kiến trúc:
 * - Cả 2 tiến trình chỉ bind vào loopback (127.0.0.1), tuyệt đối không phơi cổng 3000/4000 ra Internet.
 * - `lpt-api` chạy `exec_mode: "fork"` + `instances: 1` để tránh nhân bản Cronjob Scheduler
 *   (tử vi ngày mới, nhắc lịch âm, dọn token) và In-process BullMQ Email Worker.
 * - `kill_timeout` đủ dài để `server.js` đóng sạch kết nối SSE, BullMQ, Redis và PostgreSQL Pool.
 */
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..", "..");
const LOG_DIR = process.env.PM2_LOG_DIR || path.join(ROOT_DIR, "logs", "pm2");

function resolveNextBin() {
  try {
    return require.resolve("next/dist/bin/next", {
      paths: [path.join(ROOT_DIR, "apps", "web"), ROOT_DIR],
    });
  } catch (_err) {
    return path.join(ROOT_DIR, "node_modules", "next", "dist", "bin", "next");
  }
}

module.exports = {
  apps: [
    {
      name: "lpt-api",
      cwd: path.join(ROOT_DIR, "apps", "api"),
      script: "src/server.js",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      kill_timeout: 10000,
      listen_timeout: 10000,
      max_restarts: 10,
      restart_delay: 3000,
      env: {
        NODE_ENV: "production",
        TZ: "Asia/Ho_Chi_Minh",
        HOST: "127.0.0.1",
        PORT: 4000,
      },
      out_file: path.join(LOG_DIR, "lpt-api.out.log"),
      error_file: path.join(LOG_DIR, "lpt-api.error.log"),
      merge_logs: true,
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
    },
    {
      name: "lpt-web",
      cwd: path.join(ROOT_DIR, "apps", "web"),
      script: resolveNextBin(),
      args: "start -H 127.0.0.1 -p 3000",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "768M",
      kill_timeout: 5000,
      listen_timeout: 10000,
      max_restarts: 10,
      restart_delay: 3000,
      env: {
        NODE_ENV: "production",
        TZ: "Asia/Ho_Chi_Minh",
        HOSTNAME: "127.0.0.1",
        PORT: 3000,
        INTERNAL_API_ORIGIN: "http://127.0.0.1:4000",
      },
      out_file: path.join(LOG_DIR, "lpt-web.out.log"),
      error_file: path.join(LOG_DIR, "lpt-web.error.log"),
      merge_logs: true,
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
    },
  ],
};
