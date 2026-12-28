const ApiError = require("#utils/ApiError.js");
const { verifyAccessToken } = require("#utils/jwt.js");
const tokenBlacklist = require("#utils/tokenBlacklist.js");

function extractBearerToken(req) {
  const authHeader = req.get("authorization");
  if (!authHeader) {
    return { hasHeader: false, token: null };
  }

  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1].trim()) {
    throw ApiError.unauthorized("Định dạng header Authorization phải là 'Bearer <token>'", {
      code: "AUTH_SCHEME_INVALID",
    });
  }

  return { hasHeader: true, token: match[1].trim() };
}

async function authenticateAccessToken(token) {
  const payload = verifyAccessToken(token);

  if (await tokenBlacklist.isAccessTokenBlacklisted(payload.jti)) {
    throw ApiError.unauthorized("Access Token đã bị thu hồi khi đăng xuất", {
      code: "ACCESS_TOKEN_REVOKED",
    });
  }

  return {
    id: payload.sub,
    email: payload.email,
    role: payload.role,
    jti: payload.jti,
    exp: payload.exp,
  };
}

/**
 * Bắt buộc người dùng phải gửi Access Token hợp lệ trên header Authorization: Bearer.
 * Bọc try/catch đầy đủ vì Express 4 không tự bắt rejected Promise trong async middleware.
 */
async function requireAuth(req, _res, next) {
  try {
    const { hasHeader, token } = extractBearerToken(req);
    if (!hasHeader) {
      return next(
        ApiError.unauthorized("Thiếu header xác thực Authorization: Bearer", {
          code: "AUTH_HEADER_MISSING",
        })
      );
    }

    req.user = await authenticateAccessToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Cho phép cả khách vãng lai (req.user = null) và người dùng đã đăng nhập;
 * nếu có gửi header Authorization thì vẫn kiểm tra nghiêm ngặt để báo hết hạn chuẩn.
 */
async function optionalAuth(req, _res, next) {
  try {
    const { hasHeader, token } = extractBearerToken(req);
    if (!hasHeader) {
      req.user = null;
      return next();
    }

    req.user = await authenticateAccessToken(token);
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Phân quyền RBAC theo danh sách role cho phép ('user' | 'admin')
 * @param  {...string} allowedRoles
 */
function requireRole(...allowedRoles) {
  return function roleGuard(req, _res, next) {
    if (!req.user) {
      return next(
        ApiError.unauthorized("Yêu cầu đăng nhập trước khi kiểm tra quyền truy cập", {
          code: "AUTH_REQUIRED",
        })
      );
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(
        ApiError.forbidden("Bạn không có quyền truy cập tài nguyên này", {
          code: "INSUFFICIENT_PERMISSIONS",
        })
      );
    }

    return next();
  };
}

module.exports = {
  requireAuth,
  optionalAuth,
  requireRole,
};
