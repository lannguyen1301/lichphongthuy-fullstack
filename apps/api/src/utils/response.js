/**
 * Chuẩn hóa cấu trúc JSON trả về theo đúng quy ước dự án:
 * { success, data, message, meta }
 */
function sendSuccess(res, { statusCode = 200, data = null, message = "OK", meta = {} } = {}) {
  return res.status(statusCode).json({
    success: true,
    data,
    message,
    meta: {
      timestamp: new Date().toISOString(),
      ...meta,
    },
  });
}

function sendError(
  res,
  {
    statusCode = 500,
    message = "Lỗi máy chủ nội bộ",
    code = "INTERNAL_SERVER_ERROR",
    errors = null,
    meta = {},
  } = {}
) {
  return res.status(statusCode).json({
    success: false,
    data: null,
    message,
    meta: {
      code,
      errors,
      timestamp: new Date().toISOString(),
      ...meta,
    },
  });
}

module.exports = {
  sendSuccess,
  sendError,
};
