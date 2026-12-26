const bcrypt = require("bcrypt");
const env = require("#config/env.js");
const db = require("#config/db.js");
const ApiError = require("#utils/ApiError.js");
const {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshTokenSignature,
} = require("#utils/jwt.js");
const tokenBlacklist = require("#utils/tokenBlacklist.js");
const userRepository = require("#repositories/user.repository.js");
const refreshTokenRepository = require("#repositories/refreshToken.repository.js");

// Hash giả định có cùng cost factor để chống Timing Attack dò email khi đăng nhập
const DUMMY_BCRYPT_HASH = bcrypt.hashSync(
  "lpt_v2_dummy_timing_guard_secret",
  env.auth.bcryptSaltRounds
);

/**
 * Chuyển đổi dòng dữ liệu PostgreSQL sang DTO sạch (tuyệt đối không lộ password_hash)
 */
function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    avatarUrl: row.avatar_url,
    role: row.role,
    isVerified: row.is_verified,
    themeElement: row.theme_element,
    birthDate: row.birth_date,
    birthHourKnown: row.birth_hour_known,
    birthHourKey: row.birth_hour_key,
    gender: row.gender,
    veganSchedule: row.vegan_schedule,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function issueSessionTokens(userRow, { userAgent = null, ipAddress = null } = {}, client = null) {
  const access = signAccessToken(userRow);
  const refresh = signRefreshToken(userRow);

  await refreshTokenRepository.createRefreshToken(
    {
      userId: userRow.id,
      tokenHash: refresh.tokenHash,
      userAgent,
      ipAddress,
      expiresAt: refresh.expiresAt,
    },
    client
  );

  return {
    accessToken: access.token,
    refreshToken: refresh.token,
    expiresIn: access.expiresInSeconds,
  };
}

/**
 * Đăng ký tài khoản mới và tự động khởi tạo phiên đăng nhập đầu tiên (is_verified = false)
 */
async function register({ email, password, fullName, themeElement = "earth" }, meta = {}) {
  const normalizedEmail = email.trim().toLowerCase();

  const existingUser = await userRepository.findByEmail(normalizedEmail);
  if (existingUser) {
    throw ApiError.conflict("Email này đã được sử dụng", {
      code: "EMAIL_ALREADY_EXISTS",
    });
  }

  const passwordHash = await bcrypt.hash(password, env.auth.bcryptSaltRounds);

  let createdUser;
  try {
    createdUser = await userRepository.createUser({
      email: normalizedEmail,
      passwordHash,
      fullName: fullName.trim(),
      themeElement,
    });
  } catch (err) {
    if (err && err.code === "23505") {
      throw ApiError.conflict("Email này đã được sử dụng", {
        code: "EMAIL_ALREADY_EXISTS",
      });
    }
    throw err;
  }

  const tokens = await issueSessionTokens(createdUser, meta);

  return {
    user: sanitizeUser(createdUser),
    tokens,
  };
}

/**
 * Đăng nhập bằng email + mật khẩu, trả cặp accessToken & refreshToken
 */
async function login({ email, password }, meta = {}) {
  const normalizedEmail = email.trim().toLowerCase();
  const userRow = await userRepository.findByEmail(normalizedEmail);

  if (!userRow) {
    await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    throw ApiError.unauthorized("Email hoặc mật khẩu không chính xác", {
      code: "INVALID_CREDENTIALS",
    });
  }

  const isPasswordValid = await bcrypt.compare(password, userRow.password_hash);
  if (!isPasswordValid) {
    throw ApiError.unauthorized("Email hoặc mật khẩu không chính xác", {
      code: "INVALID_CREDENTIALS",
    });
  }

  const tokens = await issueSessionTokens(userRow, meta);

  return {
    user: sanitizeUser(userRow),
    tokens,
  };
}

/**
 * Refresh Token Rotation trong Transaction PostgreSQL kèm cơ chế phát hiện Reuse bất thường
 */
async function refresh({ refreshToken }, meta = {}) {
  const { payload, isJwtExpired } = verifyRefreshTokenSignature(refreshToken);
  const incomingHash = hashToken(refreshToken);

  const client = await db.getClient();
  let inTransaction = false;

  try {
    await client.query("BEGIN");
    inTransaction = true;

    const storedToken = await refreshTokenRepository.findByTokenHashForUpdate(
      incomingHash,
      client
    );

    if (!storedToken) {
      await client.query("ROLLBACK");
      inTransaction = false;
      throw ApiError.unauthorized("Refresh Token không tồn tại hoặc không hợp lệ", {
        code: "REFRESH_TOKEN_INVALID",
      });
    }

    // 1. Phát hiện TÁI SỬ DỤNG BẤT THƯỜNG qua cột replaced_by_token_hash:
    // Token này đã từng được xoay vòng sang token mới trước đó nhưng bị đem gọi lại.
    // Bắt buộc thu hồi toàn bộ phiên của user_id và COMMIT trước khi ném lỗi 401.
    if (storedToken.replaced_by_token_hash !== null) {
      await refreshTokenRepository.revokeAllActiveByUserId(storedToken.user_id, client);
      await client.query("COMMIT");
      inTransaction = false;
      throw ApiError.unauthorized(
        "Phát hiện tái sử dụng Refresh Token bất thường. Toàn bộ phiên đăng nhập đã bị thu hồi để bảo vệ tài khoản.",
        { code: "REFRESH_TOKEN_REUSED" }
      );
    }

    // 2. Token đã bị thu hồi chủ động (do logout / logout-all hoặc sự cố trước đó)
    if (storedToken.is_revoked) {
      await client.query("ROLLBACK");
      inTransaction = false;
      throw ApiError.unauthorized("Refresh Token đã bị thu hồi", {
        code: "REFRESH_TOKEN_REVOKED",
      });
    }

    // 3. Kiểm tra thời hạn token
    const isDbExpired = new Date(storedToken.expires_at).getTime() <= Date.now();
    if (isJwtExpired || isDbExpired) {
      await refreshTokenRepository.revokeByTokenHash(incomingHash, client);
      await client.query("COMMIT");
      inTransaction = false;
      throw ApiError.unauthorized("Refresh Token đã hết hạn, vui lòng đăng nhập lại", {
        code: "REFRESH_TOKEN_EXPIRED",
      });
    }

    // 4. Đảm bảo chủ sở hữu token vẫn tồn tại hợp lệ
    const userRow = await userRepository.findById(storedToken.user_id, client);
    if (!userRow || userRow.id !== payload.sub) {
      await refreshTokenRepository.revokeByTokenHash(incomingHash, client);
      await client.query("COMMIT");
      inTransaction = false;
      throw ApiError.unauthorized("Tài khoản người dùng không còn hợp lệ", {
        code: "USER_NOT_FOUND",
      });
    }

    // 5. Xoay vòng cấp cặp token mới và liên kết replaced_by_token_hash
    const nextAccess = signAccessToken(userRow);
    const nextRefresh = signRefreshToken(userRow);

    await refreshTokenRepository.rotateRefreshToken(
      {
        oldTokenId: storedToken.id,
        newTokenHash: nextRefresh.tokenHash,
        userId: userRow.id,
        userAgent: meta.userAgent || null,
        ipAddress: meta.ipAddress || null,
        expiresAt: nextRefresh.expiresAt,
      },
      client
    );

    await client.query("COMMIT");
    inTransaction = false;

    return {
      tokens: {
        accessToken: nextAccess.token,
        refreshToken: nextRefresh.token,
        expiresIn: nextAccess.expiresInSeconds,
      },
    };
  } catch (err) {
    if (inTransaction) {
      await client.query("ROLLBACK").catch(() => {});
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Đăng xuất phiên hiện tại: thu hồi refreshToken trong DB và đưa accessToken jti (nếu còn hạn) vào Blacklist
 */
async function logout({ refreshToken, authorizationHeader = null }) {
  const incomingHash = hashToken(refreshToken);
  await refreshTokenRepository.revokeByTokenHash(incomingHash);

  if (authorizationHeader) {
    const match = authorizationHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1].trim()) {
      try {
        const accessPayload = verifyAccessToken(match[1].trim());
        tokenBlacklist.blacklistAccessToken(accessPayload.jti, accessPayload.exp);
      } catch (_err) {
        // Nếu Access Token đã hết hạn hoặc không hợp lệ thì bỏ qua để không cản trở thao tác Logout
      }
    }
  }

  return null;
}

/**
 * Đăng xuất khỏi tất cả thiết bị của người dùng hiện tại
 */
async function logoutAll({ userId, currentJti, currentExp }) {
  const revokedSessions = await refreshTokenRepository.revokeAllActiveByUserId(userId);
  if (currentJti) {
    tokenBlacklist.blacklistAccessToken(currentJti, currentExp);
  }
  return { revokedSessions };
}

/**
 * Lấy hồ sơ người dùng hiện tại theo ID từ Access Token
 */
async function getMe(userId) {
  const userRow = await userRepository.findById(userId);
  if (!userRow) {
    throw ApiError.unauthorized("Không tìm thấy tài khoản người dùng", {
      code: "USER_NOT_FOUND",
    });
  }
  return {
    user: sanitizeUser(userRow),
  };
}

module.exports = {
  sanitizeUser,
  register,
  login,
  refresh,
  logout,
  logoutAll,
  getMe,
};
