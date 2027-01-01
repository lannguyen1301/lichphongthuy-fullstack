const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const { sendError } = require("#utils/response.js");
const { redactSensitiveTokens } = require("#utils/sanitize.js");

const MULTER_ERROR_MAP = Object.freeze({
  LIMIT_FILE_SIZE: {
    statusCode: 413,
    code: "FILE_TOO_LARGE",
    message: "Tệp tải lên vượt quá dung lượng tối đa cho phép",
  },
  LIMIT_UNEXPECTED_FILE: {
    statusCode: 400,
    code: "UNEXPECTED_FILE_FIELD",
    message: "Tên trường tệp không hợp lệ hoặc gửi nhiều hơn số tệp cho phép",
  },
  LIMIT_FILE_COUNT: {
    statusCode: 400,
    code: "TOO_MANY_FILES",
    message: "Mỗi lần chỉ được tải lên đúng 1 tệp",
  },
  LIMIT_FIELD_COUNT: {
    statusCode: 400,
    code: "TOO_MANY_FIELDS",
    message: "Yêu cầu chứa quá nhiều trường dữ liệu",
  },
  LIMIT_FIELD_KEY: {
    statusCode: 400,
    code: "UPLOAD_FIELD_INVALID",
    message: "Tên trường dữ liệu quá dài",
  },
  LIMIT_FIELD_VALUE: {
    statusCode: 400,
    code: "UPLOAD_FIELD_INVALID",
    message: "Giá trị trường dữ liệu quá dài",
  },
  LIMIT_PART_COUNT: {
    statusCode: 400,
    code: "UPLOAD_FIELD_INVALID",
    message: "Yêu cầu multipart có quá nhiều phần",
  },
});

function sendMulterError(res, err) {
  const mapped = MULTER_ERROR_MAP[err.code] || {
    statusCode: 400,
    code: "UPLOAD_INVALID",
    message: "Yêu cầu tải tệp không hợp lệ",
  };
  return sendError(res, {
    statusCode: mapped.statusCode,
    message: mapped.message,
    code: mapped.code,
  });
}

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

  // 2b. Lỗi từ Multer (upload multipart) -> ánh xạ sang mã HTTP chuẩn
  if (err && err.name === "MulterError") {
    return sendMulterError(res, err);
  }

  // 3. Ánh xạ các mã lỗi PostgreSQL & Prisma ORM để tuyệt đối không lộ chi tiết SQL / schema nội bộ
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
    if (err.code === "22001" || err.code === "P2000") {
      return sendError(res, {
        statusCode: 400,
        message: "Giá trị dữ liệu vượt quá độ dài tối đa cho phép",
        code: "DB_VALUE_TOO_LONG",
      });
    }
    if (err.code === "P2025") {
      return sendError(res, {
        statusCode: 404,
        message: "Không tìm thấy bản ghi dữ liệu yêu cầu",
        code: "DB_RECORD_NOT_FOUND",
      });
    }
  }

  const isPrismaInternalError =
    Boolean(err?.name && String(err.name).startsWith("PrismaClient")) ||
    Boolean(err?.code && /^P[1-5]\d{3}$/.test(String(err.code)));

  const isRawPostgresSqlError =
    Boolean(err?.code && /^(08|22|23|40|42|53|57)[0-9A-Z]{3}$/.test(String(err.code))) ||
    Boolean(err?.severity && err?.routine);

  if (isPrismaInternalError || isRawPostgresSqlError) {
    if (env.nodeEnv !== "test") {
      console.error(
        `[Database Error] ${err.name || "DatabaseError"} (${err.code || "NO_CODE"})`
      );
    }
    return sendError(res, {
      statusCode: 500,
      message: "Lỗi truy xuất cơ sở dữ liệu",
      code: "DATABASE_ERROR",
    });
  }

  // 4. Lỗi không lường trước (500) — tuyệt đối không trả stack ở production/test
  const isProdRuntime = Boolean(env.isProd) || process.env.NODE_ENV === "production";

  if (env.nodeEnv !== "test") {
    if (isProdRuntime) {
      const safeMsg = redactSensitiveTokens(err?.message || "Unknown internal error");
      console.error(`[Unhandled Error] ${err?.name || "Error"}: ${safeMsg}`);
    } else {
      console.error("[Unhandled Error]", err);
    }
  }

  const extraMeta = !isProdRuntime && env.isDev && err?.stack ? { stack: err.stack } : {};

  return sendError(res, {
    statusCode: 500,
    message: "Lỗi máy chủ nội bộ",
    code: "INTERNAL_SERVER_ERROR",
    meta: extraMeta,
  });
}

module.exports = errorHandler;
