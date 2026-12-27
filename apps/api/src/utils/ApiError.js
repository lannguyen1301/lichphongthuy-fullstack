/**
 * Lớp lỗi nghiệp vụ chuẩn hóa cho toàn bộ tầng Service / Controller / Middleware
 */
class ApiError extends Error {
  /**
   * @param {number} statusCode - HTTP Status Code (400, 401, 403, 404, 409, 422, 500...)
   * @param {string} message - Thông báo lỗi hiển thị cho client
   * @param {{ code?: string, errors?: any }} [options]
   */
  constructor(statusCode, message, { code = "API_ERROR", errors = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = "Dữ liệu đầu vào không hợp lệ", options = {}) {
    return new ApiError(400, message, { code: "BAD_REQUEST", ...options });
  }

  static unauthorized(message = "Chưa xác thực hoặc phiên đăng nhập đã hết hạn", options = {}) {
    return new ApiError(401, message, { code: "UNAUTHORIZED", ...options });
  }

  static forbidden(message = "Bạn không có quyền thực hiện thao tác này", options = {}) {
    return new ApiError(403, message, { code: "FORBIDDEN", ...options });
  }

  static notFound(message = "Không tìm thấy tài nguyên yêu cầu", options = {}) {
    return new ApiError(404, message, { code: "NOT_FOUND", ...options });
  }

  static conflict(message = "Dữ liệu bị trùng lặp hoặc xung đột", options = {}) {
    return new ApiError(409, message, { code: "CONFLICT", ...options });
  }

  static payloadTooLarge(message = "Tệp tải lên vượt quá dung lượng cho phép", options = {}) {
    return new ApiError(413, message, { code: "PAYLOAD_TOO_LARGE", ...options });
  }

  static unsupportedMediaType(message = "Định dạng tệp không được hỗ trợ", options = {}) {
    return new ApiError(415, message, { code: "UNSUPPORTED_MEDIA_TYPE", ...options });
  }

  static tooManyRequests(message = "Quá nhiều yêu cầu trong thời gian ngắn, vui lòng thử lại sau", options = {}) {
    return new ApiError(429, message, { code: "TOO_MANY_REQUESTS", ...options });
  }

  static serviceUnavailable(message = "Dịch vụ tạm thời gián đoạn, vui lòng thử lại sau", options = {}) {
    return new ApiError(503, message, { code: "SERVICE_UNAVAILABLE", ...options });
  }

  static internal(message = "Lỗi máy chủ nội bộ", options = {}) {
    return new ApiError(500, message, { code: "INTERNAL_SERVER_ERROR", ...options });
  }
}

module.exports = ApiError;
