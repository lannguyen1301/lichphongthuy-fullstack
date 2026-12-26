const express = require("express");
const cors = require("cors");
const env = require("#config/env.js");
const apiRoutes = require("#routes/index.js");
const ApiError = require("#utils/ApiError.js");
const notFoundHandler = require("#middlewares/notFound.middleware.js");
const errorHandler = require("#middlewares/error.middleware.js");

// Khởi tạo sẵn Memory Worker in-process khi chạy ở chế độ memory để xử lý job bất đồng bộ
if (env.queue.inProcess && env.queue.driver === "memory") {
  require("#queues/email.worker.js");
}

function createApp() {
  const app = express();

  app.disable("x-powered-by");

  app.use(
    cors({
      origin(origin, callback) {
        // Cho phép server-to-server, curl, Postman hoặc cùng origin không gửi header Origin
        if (!origin || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(
          ApiError.forbidden(`Origin "${origin}" không nằm trong danh sách CORS cho phép`, {
            code: "CORS_NOT_ALLOWED",
          })
        );
      },
      credentials: true,
    })
  );

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // Mount toàn bộ API v1
  app.use(env.apiPrefix, apiRoutes);

  // Xử lý 404 và lỗi tập trung
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
