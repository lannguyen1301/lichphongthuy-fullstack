const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const env = require("#config/env.js");
const apiRoutes = require("#routes/index.js");
const ApiError = require("#utils/ApiError.js");
const { SERVABLE_UPLOAD_PATH_REGEX } = require("#utils/uploadPaths.js");
const { createCsrfOriginGuard } = require("#middlewares/security.middleware.js");
const notFoundHandler = require("#middlewares/notFound.middleware.js");
const errorHandler = require("#middlewares/error.middleware.js");

// Khởi tạo sẵn Memory Worker in-process khi chạy ở chế độ memory để xử lý job bất đồng bộ
if (env.queue.inProcess && env.queue.driver === "memory") {
  require("#queues/email.worker.js");
}

const UPLOADED_FILE_PATH_REGEX = SERVABLE_UPLOAD_PATH_REGEX;

function uploadedFilesGuard(req, res, next) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return next(ApiError.notFound("Không tìm thấy tài nguyên yêu cầu", { code: "NOT_FOUND" }));
  }
  if (!UPLOADED_FILE_PATH_REGEX.test(req.path)) {
    return next(ApiError.notFound("Không tìm thấy tài nguyên yêu cầu", { code: "NOT_FOUND" }));
  }
  return next();
}

function createUploadsStatic() {
  return express.static(env.upload.dir, {
    dotfiles: "deny",
    index: false,
    redirect: false,
    extensions: false,
    fallthrough: true,
    maxAge: "1y",
    immutable: true,
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; img-src 'self'; sandbox");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    },
  });
}

function createApp(options = {}) {
  const app = express();

  app.disable("x-powered-by");
  app.set(
    "trust proxy",
    options.trustProxy !== undefined ? options.trustProxy : env.http.trustProxy
  );

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: false,
      hsts: env.isProd ? { maxAge: 15552000, includeSubDomains: true } : false,
    })
  );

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
      exposedHeaders: ["Content-Disposition", "X-Export-Row-Count", "X-Export-Truncated"],
    })
  );

  app.use(createCsrfOriginGuard());

  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // Phục vụ file tĩnh đã upload (avatar & ảnh mặt bằng) — chỉ cho phép đúng mẫu đường dẫn do hệ thống sinh
  app.use(env.upload.publicPath, uploadedFilesGuard, createUploadsStatic());

  // Mount toàn bộ API v1
  app.use(env.apiPrefix, apiRoutes);

  // Xử lý 404 và lỗi tập trung
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
