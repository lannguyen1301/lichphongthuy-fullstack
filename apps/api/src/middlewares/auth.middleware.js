const env = require("#config/env.js");
const db = require("#config/db.js");
const ApiError = require("#utils/ApiError.js");
const { verifyAccessToken } = require("#utils/jwt.js");
const tokenBlacklist = require("#utils/tokenBlacklist.js");
const userRepository = require("#repositories/user.repository.js");

const ACCOUNT_SUSPENDED_MESSAGE =
  "Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.";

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

function isAdminRole(role) {
  return String(role || "").trim().toLowerCase() === "admin";
}

function isSuspendedStatus(status) {
  return String(status || "ACTIVE").trim().toUpperCase() === "SUSPENDED";
}

async function loadLiveUserRow(userId) {
  if (!userId) return null;
  if (!env.db.isConfigured && !db.isGetClientMocked()) {
    return null;
  }
  return userRepository.findById(userId);
}

async function authenticateAccessToken(token) {
  const payload = verifyAccessToken(token);

  if (await tokenBlacklist.isAccessTokenBlacklisted(payload.jti)) {
    throw ApiError.unauthorized("Access Token đã bị thu hồi khi đăng xuất", {
      code: "ACCESS_TOKEN_REVOKED",
    });
  }

  const liveUser = await loadLiveUserRow(payload.sub);

  if (liveUser) {
    const liveStatus = String(liveUser.status || "ACTIVE").toUpperCase();
    if (isSuspendedStatus(liveStatus)) {
      throw ApiError.forbidden(ACCOUNT_SUSPENDED_MESSAGE, {
        code: "ACCOUNT_SUSPENDED",
      });
    }

    return {
      id: payload.sub,
      email: liveUser.email || payload.email,
      role: payload.role,
      dbRole: liveUser.role,
      status: liveStatus,
      fullName: liveUser.full_name || null,
      jti: payload.jti,
      exp: payload.exp,
      _liveUserFound: true,
    };
  }

  if (!env.isTest && env.db.isConfigured) {
    throw ApiError.unauthorized("Tài khoản người dùng không còn tồn tại hoặc không hợp lệ", {
      code: "USER_NOT_FOUND",
    });
  }

  return {
    id: payload.sub,
    email: payload.email,
    role: payload.role,
    dbRole: null,
    status: "ACTIVE",
    fullName: null,
    jti: payload.jti,
    exp: payload.exp,
    _liveUserFound: false,
  };
}

/**
 * Bắt buộc người dùng phải gửi Access Token hợp lệ trên header Authorization: Bearer
 * và tài khoản không ở trạng thái SUSPENDED.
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
 * nếu có gửi header Authorization thì vẫn kiểm tra nghiêm ngặt token & trạng thái SUSPENDED.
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
  const normalizedAllowed = allowedRoles.map((r) => String(r || "").trim().toLowerCase());
  return function roleGuard(req, _res, next) {
    if (!req.user) {
      return next(
        ApiError.unauthorized("Yêu cầu đăng nhập trước khi kiểm tra quyền truy cập", {
          code: "AUTH_REQUIRED",
        })
      );
    }

    const currentRole = String(req.user.role || "").trim().toLowerCase();
    if (!normalizedAllowed.includes(currentRole)) {
      return next(
        ApiError.forbidden("Bạn không có quyền truy cập tài nguyên này", {
          code: "INSUFFICIENT_PERMISSIONS",
        })
      );
    }

    return next();
  };
}

/**
 * Middleware bảo vệ toàn bộ khu vực Quản trị (`/api/v1/admin/*`):
 * 1. Đảm bảo đã xác thực Access Token hợp lệ (401 nếu chưa đăng nhập / token lỗi).
 * 2. Đối chiếu trực tiếp trạng thái & quyền mới nhất trong PostgreSQL:
 *    - Chặn ngay `403 ACCOUNT_SUSPENDED` nếu tài khoản bị khóa.
 *    - Chặn ngay `403 INSUFFICIENT_PERMISSIONS` nếu `role !== 'admin'`.
 */
async function requireAdmin(req, _res, next) {
  try {
    if (!req.user) {
      const { hasHeader, token } = extractBearerToken(req);
      if (!hasHeader) {
        return next(
          ApiError.unauthorized("Thiếu header xác thực Authorization: Bearer", {
            code: "AUTH_HEADER_MISSING",
          })
        );
      }
      req.user = await authenticateAccessToken(token);
    }

    if (isSuspendedStatus(req.user.status)) {
      return next(
        ApiError.forbidden(ACCOUNT_SUSPENDED_MESSAGE, {
          code: "ACCOUNT_SUSPENDED",
        })
      );
    }

    if (req.user._liveUserFound) {
      if (!isAdminRole(req.user.dbRole)) {
        return next(
          ApiError.forbidden("Bạn không có quyền truy cập khu vực quản trị", {
            code: "INSUFFICIENT_PERMISSIONS",
          })
        );
      }
      req.user.role = req.user.dbRole;
      return next();
    }

    // Trường hợp user chưa được nạp ở bước trước (vd: test gắn req.user thủ công)
    const liveUser = await loadLiveUserRow(req.user.id);
    if (liveUser) {
      const liveStatus = String(liveUser.status || "ACTIVE").toUpperCase();
      if (isSuspendedStatus(liveStatus)) {
        return next(
          ApiError.forbidden(ACCOUNT_SUSPENDED_MESSAGE, {
            code: "ACCOUNT_SUSPENDED",
          })
        );
      }
      if (!isAdminRole(liveUser.role)) {
        return next(
          ApiError.forbidden("Bạn không có quyền truy cập khu vực quản trị", {
            code: "INSUFFICIENT_PERMISSIONS",
          })
        );
      }
      req.user = {
        ...req.user,
        email: liveUser.email || req.user.email,
        role: liveUser.role,
        dbRole: liveUser.role,
        status: liveStatus,
        fullName: liveUser.full_name || req.user.fullName || null,
        _liveUserFound: true,
      };
      return next();
    }

    if (!env.isTest && env.db.isConfigured) {
      return next(
        ApiError.unauthorized("Tài khoản người dùng không còn tồn tại", {
          code: "USER_NOT_FOUND",
        })
      );
    }

    if (!isAdminRole(req.user.role)) {
      return next(
        ApiError.forbidden("Bạn không có quyền truy cập khu vực quản trị", {
          code: "INSUFFICIENT_PERMISSIONS",
        })
      );
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  ACCOUNT_SUSPENDED_MESSAGE,
  requireAuth,
  optionalAuth,
  requireRole,
  requireAdmin,
};
