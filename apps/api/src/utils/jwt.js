const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");
const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");

/**
 * Băm chuỗi token bằng SHA-256 cố định (64 ký tự hex) để lưu và đối chiếu O(1)
 * qua Unique Index trên cột refresh_tokens.token_hash / replaced_by_token_hash.
 * @param {string} rawToken
 * @returns {string}
 */
function hashToken(rawToken) {
  return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

/**
 * Ký Access Token ngắn hạn (15–30 phút) đính kèm jti duy nhất hỗ trợ Blacklist khi Logout
 * @param {{ id: string, email: string, role: string }} user
 */
function signAccessToken(user) {
  const jti = crypto.randomUUID();
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role,
    jti,
    type: "access",
  };

  const token = jwt.sign(payload, env.auth.accessSecret, {
    expiresIn: env.auth.accessExpiresIn,
  });

  const decoded = jwt.decode(token);
  const expiresInSeconds =
    decoded && typeof decoded.exp === "number" && typeof decoded.iat === "number"
      ? Math.max(0, decoded.exp - decoded.iat)
      : 900;

  return {
    token,
    jti,
    expiresInSeconds,
    expiresAt:
      decoded && typeof decoded.exp === "number"
        ? new Date(decoded.exp * 1000)
        : new Date(Date.now() + expiresInSeconds * 1000),
  };
}

/**
 * Ký Refresh Token dài hạn (7–30 ngày) kèm jti ngẫu nhiên 122-bit để không trùng hash
 * kể cả khi cấp liên tiếp trong cùng một mili-giây.
 * @param {{ id: string }} user
 */
function signRefreshToken(user) {
  const jti = crypto.randomUUID();
  const payload = {
    sub: user.id,
    jti,
    type: "refresh",
  };

  const token = jwt.sign(payload, env.auth.refreshSecret, {
    expiresIn: env.auth.refreshExpiresIn,
  });

  const decoded = jwt.decode(token);
  const expiresAt =
    decoded && typeof decoded.exp === "number"
      ? new Date(decoded.exp * 1000)
      : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  return {
    token,
    jti,
    tokenHash: hashToken(token),
    expiresAt,
  };
}

/**
 * Xác thực Access Token trên header Authorization: Bearer
 * Phân tách rõ lỗi hết hạn (ACCESS_TOKEN_EXPIRED) và lỗi chữ ký/loại token (ACCESS_TOKEN_INVALID).
 * @param {string} token
 */
function verifyAccessToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, env.auth.accessSecret);
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized("Access Token đã hết hạn", {
        code: "ACCESS_TOKEN_EXPIRED",
      });
    }
    throw ApiError.unauthorized("Access Token không hợp lệ", {
      code: "ACCESS_TOKEN_INVALID",
    });
  }

  if (!payload || payload.type !== "access" || !payload.sub || !payload.jti) {
    throw ApiError.unauthorized("Loại token không hợp lệ cho xác thực truy cập", {
      code: "ACCESS_TOKEN_INVALID",
    });
  }

  return payload;
}

/**
 * Xác thực chữ ký HMAC của Refresh Token trước khi truy vấn PostgreSQL.
 * Sử dụng ignoreExpiration: true ở bước kiểm tra chữ ký để hệ thống vẫn phát hiện được
 * hành vi tái sử dụng bất thường (Reuse Detection) ngay cả khi token cũ đã quá hạn.
 * @param {string} token
 */
function verifyRefreshTokenSignature(token) {
  let payload;
  try {
    payload = jwt.verify(token, env.auth.refreshSecret, {
      ignoreExpiration: true,
    });
  } catch (_err) {
    throw ApiError.unauthorized("Refresh Token không hợp lệ hoặc đã bị thay đổi", {
      code: "REFRESH_TOKEN_INVALID",
    });
  }

  if (!payload || payload.type !== "refresh" || !payload.sub || !payload.jti) {
    throw ApiError.unauthorized("Loại token không hợp lệ cho làm mới phiên", {
      code: "REFRESH_TOKEN_INVALID",
    });
  }

  const isJwtExpired =
    typeof payload.exp === "number" && payload.exp * 1000 <= Date.now();

  return {
    payload,
    isJwtExpired,
  };
}

module.exports = {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshTokenSignature,
};
