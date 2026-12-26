const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const { sendError } = require("#utils/response.js");

/**
 * Middleware xử lý lỗi tập trung cho toàn bộ ứng dụng Express
 */
function errorHandler(err, _req, res, _next) {
  // 1. Lỗi parse JSON body không hợp lệ từ express.json()
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return sendError(res, {
      statusCode: 400,
      message: "Cú pháp JSON trong request body không hợp lệ",
      code: "INVALID_JSON_BODY",
    });
  }

  // 2. Lỗi nghiệp vụ chủ động ném qua ApiError
  if (err instanceof ApiError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      code: err.code,
      errors: err.errors,
    });
  }

  // 3. Ánh xạ các mã lỗi PostgreSQL & Prisma ORM phổ biến để không lộ chi tiết SQL nội bộ
  if (err && typeof err.code === "string") {
    if (err.code === "23505" || err.code === "P2002") {
      return sendError(res, {
        statusCode: 409,
        message: "Dữ liệu đã tồn tại trong hệ thống",
        code: "DB_UNIQUE_VIOLATION",
      });
    }
    if (err.code === "23503" || err.code === "P2003") {
      return sendError(res, {
        statusCode: 400,
        message: "Dữ liệu tham chiếu không tồn tại hoặc không hợp lệ",
        code: "DB_FOREIGN_KEY_VIOLATION",
      });
    }
    if (err.code === "22P02" || err.code === "P2023") {
      return sendError(res, {
        statusCode: 400,
        message: "Định dạng định danh hoặc kiểu dữ liệu không hợp lệ",
        code: "DB_INVALID_TEXT_REPRESENTATION",
      });
    }
  }

  // 4. Lỗi không lường trước (500)
  if (env.nodeEnv !== "test") {
    console.error("[Unhandled Error]", err);
  }

  const extraMeta = env.isDev && err?.stack ? { stack: err.stack } : {};

  return sendError(res, {
    statusCode: 500,
    message: "Lỗi máy chủ nội bộ",
    code: "INTERNAL_SERVER_ERROR",
    meta: extraMeta,
  });
}

module.exports = errorHandler;
