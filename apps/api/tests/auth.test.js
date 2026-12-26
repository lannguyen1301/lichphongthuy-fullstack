const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.NODE_ENV = "test";

const env = require("#config/env.js");
const db = require("#config/db.js");
const createApp = require("../src/app.js");
const { hashToken } = require("#utils/jwt.js");
const tokenBlacklist = require("#utils/tokenBlacklist.js");
const { requireAuth, optionalAuth, requireRole } = require("#middlewares/auth.middleware.js");
const notFoundHandler = require("#middlewares/notFound.middleware.js");
const errorHandler = require("#middlewares/error.middleware.js");
const userRepository = require("#repositories/user.repository.js");
const refreshTokenRepository = require("#repositories/refreshToken.repository.js");
const emailVerificationRepository = require("#repositories/emailVerification.repository.js");

function startTestServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${port}`,
      });
    });
  });
}

function closeTestServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

/**
 * Mô phỏng kho dữ liệu PostgreSQL hỗ trợ Transaction (BEGIN / COMMIT / ROLLBACK)
 * để kiểm thử chính xác hành vi commit thu hồi phiên khi phát hiện Token Reuse.
 */
function createInMemoryAuthStore() {
  let state = {
    users: [],
    refreshTokens: [],
    emailVerifications: [],
  };

  let txSnapshot = null;
  const fakeClient = {
    inTx: false,
    async query(sql) {
      const normalized = sql.trim().toUpperCase();
      if (normalized === "BEGIN") {
        txSnapshot = structuredClone(state);
        this.inTx = true;
      } else if (normalized === "COMMIT") {
        txSnapshot = null;
        this.inTx = false;
      } else if (normalized === "ROLLBACK") {
        if (txSnapshot) {
          state = txSnapshot;
          txSnapshot = null;
        }
        this.inTx = false;
      }
      return { rows: [], rowCount: 0 };
    },
    release() {},
  };

  const originals = {
    getClient: db.getClient,
    findByEmail: userRepository.findByEmail,
    findById: userRepository.findById,
    createUser: userRepository.createUser,
    createRefreshToken: refreshTokenRepository.createRefreshToken,
    findByTokenHashForUpdate: refreshTokenRepository.findByTokenHashForUpdate,
    rotateRefreshToken: refreshTokenRepository.rotateRefreshToken,
    revokeByTokenHash: refreshTokenRepository.revokeByTokenHash,
    revokeAllActiveByUserId: refreshTokenRepository.revokeAllActiveByUserId,
    createVerificationToken: emailVerificationRepository.createVerificationToken,
  };

  db.getClient = async () => fakeClient;

  userRepository.findByEmail = async (email) => {
    const found = state.users.find((u) => u.email === email);
    return found ? structuredClone(found) : null;
  };

  userRepository.findById = async (id) => {
    const found = state.users.find((u) => u.id === id);
    return found ? structuredClone(found) : null;
  };

  userRepository.createUser = async ({ email, passwordHash, fullName, themeElement = "earth" }) => {
    if (email !== email.toLowerCase()) {
      const checkErr = new Error("new row for relation \"users\" violates check constraint \"chk_users_email_lower\"");
      checkErr.code = "23514";
      throw checkErr;
    }
    if (state.users.some((u) => u.email === email)) {
      const dupErr = new Error("duplicate key value violates unique constraint \"users_email_key\"");
      dupErr.code = "23505";
      throw dupErr;
    }
    const now = new Date().toISOString();
    const record = {
      id: crypto.randomUUID(),
      email,
      password_hash: passwordHash,
      full_name: fullName,
      avatar_url: null,
      role: "user",
      is_verified: false,
      theme_element: themeElement,
      birth_date: null,
      birth_hour_known: false,
      birth_hour_key: null,
      gender: null,
      vegan_schedule: null,
      created_at: now,
      updated_at: now,
    };
    state.users.push(record);
    return structuredClone(record);
  };

  refreshTokenRepository.createRefreshToken = async ({
    userId,
    tokenHash,
    userAgent = null,
    ipAddress = null,
    expiresAt,
  }) => {
    if (state.refreshTokens.some((t) => t.token_hash === tokenHash)) {
      const dupErr = new Error("duplicate token_hash");
      dupErr.code = "23505";
      throw dupErr;
    }
    const record = {
      id: crypto.randomUUID(),
      user_id: userId,
      token_hash: tokenHash,
      replaced_by_token_hash: null,
      user_agent: userAgent,
      ip_address: ipAddress,
      is_revoked: false,
      revoked_at: null,
      expires_at: new Date(expiresAt).toISOString(),
      created_at: new Date().toISOString(),
    };
    state.refreshTokens.push(record);
    return structuredClone(record);
  };

  refreshTokenRepository.findByTokenHashForUpdate = async (tokenHash) => {
    const found = state.refreshTokens.find((t) => t.token_hash === tokenHash);
    return found ? structuredClone(found) : null;
  };

  refreshTokenRepository.rotateRefreshToken = async ({
    oldTokenId,
    newTokenHash,
    userId,
    userAgent = null,
    ipAddress = null,
    expiresAt,
  }) => {
    const oldToken = state.refreshTokens.find((t) => t.id === oldTokenId);
    if (!oldToken) {
      throw new Error("Old refresh token not found");
    }
    const now = new Date().toISOString();
    oldToken.is_revoked = true;
    oldToken.revoked_at = now;
    oldToken.replaced_by_token_hash = newTokenHash;

    const newRecord = {
      id: crypto.randomUUID(),
      user_id: userId,
      token_hash: newTokenHash,
      replaced_by_token_hash: null,
      user_agent: userAgent,
      ip_address: ipAddress,
      is_revoked: false,
      revoked_at: null,
      expires_at: new Date(expiresAt).toISOString(),
      created_at: now,
    };
    state.refreshTokens.push(newRecord);
    return structuredClone(newRecord);
  };

  refreshTokenRepository.revokeByTokenHash = async (tokenHash) => {
    const found = state.refreshTokens.find((t) => t.token_hash === tokenHash && !t.is_revoked);
    if (!found) return false;
    found.is_revoked = true;
    found.revoked_at = new Date().toISOString();
    return true;
  };

  refreshTokenRepository.revokeAllActiveByUserId = async (userId) => {
    const now = new Date().toISOString();
    let count = 0;
    for (const token of state.refreshTokens) {
      if (token.user_id === userId && !token.is_revoked) {
        token.is_revoked = true;
        token.revoked_at = now;
        count += 1;
      }
    }
    return count;
  };

  emailVerificationRepository.createVerificationToken = async ({
    userId,
    tokenHash,
    purpose = "verify_email",
    expiresAt,
  }) => {
    const record = {
      id: crypto.randomUUID(),
      user_id: userId,
      token_hash: tokenHash,
      purpose,
      expires_at: new Date(expiresAt).toISOString(),
      used_at: null,
      created_at: new Date().toISOString(),
    };
    state.emailVerifications.push(record);
    return structuredClone(record);
  };

  function restore() {
    db.getClient = originals.getClient;
    Object.assign(userRepository, {
      findByEmail: originals.findByEmail,
      findById: originals.findById,
      createUser: originals.createUser,
    });
    Object.assign(refreshTokenRepository, {
      createRefreshToken: originals.createRefreshToken,
      findByTokenHashForUpdate: originals.findByTokenHashForUpdate,
      rotateRefreshToken: originals.rotateRefreshToken,
      revokeByTokenHash: originals.revokeByTokenHash,
      revokeAllActiveByUserId: originals.revokeAllActiveByUserId,
    });
    emailVerificationRepository.createVerificationToken = originals.createVerificationToken;
    tokenBlacklist.clearAll();
  }

  return {
    getState: () => state,
    restore,
  };
}

test("1. Chuẩn Validate Input chặn email sai, mật khẩu yếu / quá 72 bytes và XSS trong fullName", async () => {
  const store = createInMemoryAuthStore();
  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    // 1a. Email sai, mật khẩu thiếu số, fullName chứa thẻ HTML
    const badRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "not-an-email",
        password: "short",
        fullName: "<script>alert(1)</script>",
      }),
    });
    const badBody = await badRes.json();

    assert.equal(badRes.status, 400);
    assert.equal(badBody.success, false);
    assert.equal(badBody.meta.code, "VALIDATION_ERROR");
    assert.equal(Array.isArray(badBody.meta.errors), true);
    assert.equal(badBody.meta.errors.length >= 3, true);

    // 1b. Mật khẩu vượt ngưỡng 72 bytes của bcrypt
    const over72Res = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "longpass@example.com",
        password: "A1" + "a".repeat(75),
        fullName: "Nguyễn Văn A",
      }),
    });
    const over72Body = await over72Res.json();
    assert.equal(over72Res.status, 400);
    assert.equal(over72Body.meta.code, "VALIDATION_ERROR");
  } finally {
    store.restore();
    await closeTestServer(server);
  }
});

test("2. POST /auth/register băm mật khẩu bcrypt, ép email chữ thường, chống leo quyền và cấp luôn cặp token", async () => {
  const store = createInMemoryAuthStore();
  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "NodeTest/22",
      },
      body: JSON.stringify({
        email: "  Minh.PhongThuy@Example.COM ",
        password: "Password123!",
        fullName: "  Trần Minh  ",
        themeElement: "wood",
        role: "admin",
        isVerified: true,
      }),
    });
    const body = await res.json();

    assert.equal(res.status, 201);
    assert.equal(body.success, true);
    assert.equal(body.data.user.email, "minh.phongthuy@example.com");
    assert.equal(body.data.user.fullName, "Trần Minh");
    assert.equal(body.data.user.themeElement, "wood");
    assert.equal(body.data.user.role, "user");
    assert.equal(body.data.user.isVerified, false);
    assert.equal("password_hash" in body.data.user, false);
    assert.equal("passwordHash" in body.data.user, false);
    assert.equal(typeof body.data.tokens.accessToken, "string");
    assert.equal(typeof body.data.tokens.refreshToken, "string");

    // Kiểm tra bản ghi DB thực tế dùng bcrypt hash và SHA-256 refresh token hash
    const dbUser = store.getState().users[0];
    assert.equal(dbUser.password_hash.startsWith("$2b$") || dbUser.password_hash.startsWith("$2a$"), true);
    assert.notEqual(dbUser.password_hash, "Password123!");

    const dbToken = store.getState().refreshTokens[0];
    assert.equal(dbToken.token_hash, hashToken(body.data.tokens.refreshToken));
    assert.equal(dbToken.is_revoked, false);
    assert.equal(dbToken.replaced_by_token_hash, null);

    // Đăng ký trùng email (kể cả khác hoa/thường) -> 409 EMAIL_ALREADY_EXISTS
    const dupRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "MINH.PHONGTHUY@example.com",
        password: "Password123!",
        fullName: "Người Khác",
      }),
    });
    const dupBody = await dupRes.json();
    assert.equal(dupRes.status, 409);
    assert.equal(dupBody.meta.code, "EMAIL_ALREADY_EXISTS");
  } finally {
    store.restore();
    await closeTestServer(server);
  }
});

test("3. POST /auth/login xác thực đúng mật khẩu và trả 401 INVALID_CREDENTIALS đồng nhất khi sai", async () => {
  const store = createInMemoryAuthStore();
  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "user1@example.com",
        password: "Secret123",
        fullName: "Lê Hoàng",
      }),
    });

    // Sai mật khẩu
    const wrongPassRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "user1@example.com",
        password: "WrongPassword9",
      }),
    });
    const wrongPassBody = await wrongPassRes.json();
    assert.equal(wrongPassRes.status, 401);
    assert.equal(wrongPassBody.meta.code, "INVALID_CREDENTIALS");

    // Email không tồn tại -> thông báo và mã lỗi y hệt để chống dò email
    const unknownRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "nobody@example.com",
        password: "Secret123",
      }),
    });
    const unknownBody = await unknownRes.json();
    assert.equal(unknownRes.status, 401);
    assert.equal(unknownBody.meta.code, "INVALID_CREDENTIALS");
    assert.equal(unknownBody.message, wrongPassBody.message);

    // Đăng nhập đúng (có khoảng trắng + viết hoa email)
    const okRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "  USER1@example.com ",
        password: "Secret123",
      }),
    });
    const okBody = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.equal(okBody.success, true);
    assert.equal(okBody.data.user.email, "user1@example.com");
    assert.equal(typeof okBody.data.tokens.accessToken, "string");
    assert.equal(typeof okBody.data.tokens.refreshToken, "string");
  } finally {
    store.restore();
    await closeTestServer(server);
  }
});

test("4. Middleware requireAuth, optionalAuth, requireRole và GET /auth/me phân biệt rõ các mã lỗi token", async () => {
  const store = createInMemoryAuthStore();
  const app = createApp();

  // Dựng thêm mini app kiểm thử optionalAuth & requireRole
  const rbacApp = express();
  rbacApp.get("/optional", optionalAuth, (req, res) => res.json({ user: req.user }));
  rbacApp.get("/admin-only", requireAuth, requireRole("admin"), (_req, res) =>
    res.json({ secret: true })
  );
  rbacApp.use(notFoundHandler);
  rbacApp.use(errorHandler);

  const mainSrv = await startTestServer(app);
  const rbacSrv = await startTestServer(rbacApp);

  try {
    const regRes = await fetch(`${mainSrv.baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "me@example.com",
        password: "Password123",
        fullName: "Phạm Bảo",
      }),
    });
    const regBody = await regRes.json();
    const { accessToken, refreshToken } = regBody.data.tokens;
    const userId = regBody.data.user.id;

    // 4a. Thiếu header Authorization
    const noHeaderRes = await fetch(`${mainSrv.baseUrl}/api/v1/auth/me`);
    const noHeaderBody = await noHeaderRes.json();
    assert.equal(noHeaderRes.status, 401);
    assert.equal(noHeaderBody.meta.code, "AUTH_HEADER_MISSING");

    // 4b. Cố tình truyền refreshToken vào Bearer header -> phải bị chặn vì khác secret/type
    const wrongTypeRes = await fetch(`${mainSrv.baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${refreshToken}` },
    });
    const wrongTypeBody = await wrongTypeRes.json();
    assert.equal(wrongTypeRes.status, 401);
    assert.equal(wrongTypeBody.meta.code, "ACCESS_TOKEN_INVALID");

    // 4c. Access Token đã hết hạn -> phải trả đúng mã ACCESS_TOKEN_EXPIRED
    const expiredAccess = jwt.sign(
      {
        sub: userId,
        email: "me@example.com",
        role: "user",
        jti: crypto.randomUUID(),
        type: "access",
      },
      env.auth.accessSecret,
      { expiresIn: "-5s" }
    );
    const expRes = await fetch(`${mainSrv.baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${expiredAccess}` },
    });
    const expBody = await expRes.json();
    assert.equal(expRes.status, 401);
    assert.equal(expBody.meta.code, "ACCESS_TOKEN_EXPIRED");

    // 4d. Access Token hợp lệ -> 200 GET /auth/me
    const meRes = await fetch(`${mainSrv.baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const meBody = await meRes.json();
    assert.equal(meRes.status, 200);
    assert.equal(meBody.data.user.id, userId);
    assert.equal(meBody.data.user.email, "me@example.com");

    // 4e. optionalAuth: không gửi token -> user: null; gửi token hợp lệ -> có req.user
    const guestRes = await fetch(`${rbacSrv.baseUrl}/optional`);
    const guestBody = await guestRes.json();
    assert.equal(guestRes.status, 200);
    assert.equal(guestBody.user, null);

    const optUserRes = await fetch(`${rbacSrv.baseUrl}/optional`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const optUserBody = await optUserRes.json();
    assert.equal(optUserRes.status, 200);
    assert.equal(optUserBody.user.id, userId);

    // 4f. requireRole("admin") chặn user thường (403) và cho phép admin (200)
    const forbidRes = await fetch(`${rbacSrv.baseUrl}/admin-only`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    const forbidBody = await forbidRes.json();
    assert.equal(forbidRes.status, 403);
    assert.equal(forbidBody.meta.code, "INSUFFICIENT_PERMISSIONS");

    const adminToken = jwt.sign(
      {
        sub: userId,
        email: "me@example.com",
        role: "admin",
        jti: crypto.randomUUID(),
        type: "access",
      },
      env.auth.accessSecret,
      { expiresIn: "5m" }
    );
    const allowRes = await fetch(`${rbacSrv.baseUrl}/admin-only`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(allowRes.status, 200);
  } finally {
    store.restore();
    await closeTestServer(mainSrv.server);
    await closeTestServer(rbacSrv.server);
  }
});

test("5. POST /auth/refresh thực hiện Rotation, ghi replaced_by_token_hash/revoked_at và phát hiện Reuse khóa toàn bộ phiên", async () => {
  const store = createInMemoryAuthStore();
  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    // Thiết bị 1: Đăng ký -> nhận refreshTokenA
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "rotation@example.com",
        password: "Password123",
        fullName: "Vũ Hải",
      }),
    });
    const { refreshToken: tokenA } = (await regRes.json()).data.tokens;

    // Thiết bị 2: Đăng nhập thêm 1 phiên độc lập -> nhận refreshTokenDevice2
    const login2Res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "rotation@example.com",
        password: "Password123",
      }),
    });
    const { refreshToken: tokenDevice2 } = (await login2Res.json()).data.tokens;

    // Bước 1: Thiết bị 1 xoay vòng tokenA -> nhận tokenB
    const rotRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: tokenA }),
    });
    const rotBody = await rotRes.json();

    assert.equal(rotRes.status, 200);
    const { accessToken: newAccess, refreshToken: tokenB } = rotBody.data.tokens;
    assert.notEqual(tokenB, tokenA);
    assert.equal(typeof newAccess, "string");

    // Kiểm tra cột replaced_by_token_hash & revoked_at trên bản ghi tokenA
    const hashA = hashToken(tokenA);
    const hashB = hashToken(tokenB);
    const hashDev2 = hashToken(tokenDevice2);

    const recordA = store.getState().refreshTokens.find((t) => t.token_hash === hashA);
    const recordB = store.getState().refreshTokens.find((t) => t.token_hash === hashB);
    assert.equal(recordA.is_revoked, true);
    assert.notEqual(recordA.revoked_at, null);
    assert.equal(recordA.replaced_by_token_hash, hashB);
    assert.equal(recordB.is_revoked, false);
    assert.equal(recordB.replaced_by_token_hash, null);

    // Bước 2: Kẻ tấn công (hoặc nạn nhân bị đánh cắp trước đó) đem dùng lại tokenA!
    const reuseRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: tokenA }),
    });
    const reuseBody = await reuseRes.json();

    assert.equal(reuseRes.status, 401);
    assert.equal(reuseBody.meta.code, "REFRESH_TOKEN_REUSED");

    // Xác minh lệnh thu hồi toàn bộ phiên của user đã được COMMIT (không bị ROLLBACK!)
    const afterB = store.getState().refreshTokens.find((t) => t.token_hash === hashB);
    const afterDev2 = store.getState().refreshTokens.find((t) => t.token_hash === hashDev2);
    assert.equal(afterB.is_revoked, true);
    assert.notEqual(afterB.revoked_at, null);
    assert.equal(afterDev2.is_revoked, true);
    assert.notEqual(afterDev2.revoked_at, null);

    // Bước 3: Thử dùng tokenB (vốn chưa từng xoay vòng) sau sự cố Reuse -> phải bị chặn 401 REFRESH_TOKEN_REVOKED
    const blockedRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: tokenB }),
    });
    const blockedBody = await blockedRes.json();
    assert.equal(blockedRes.status, 401);
    assert.equal(blockedBody.meta.code, "REFRESH_TOKEN_REVOKED");

    // Bước 4: Refresh Token giả mạo chữ ký -> 401 REFRESH_TOKEN_INVALID
    const forgedRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: `${tokenB}tampered` }),
    });
    const forgedBody = await forgedRes.json();
    assert.equal(forgedRes.status, 401);
    assert.equal(forgedBody.meta.code, "REFRESH_TOKEN_INVALID");

    // Bước 5: Refresh Token đã hết hạn -> 401 REFRESH_TOKEN_EXPIRED và tự động đánh dấu is_revoked = true
    const userId = store.getState().users[0].id;
    const expiredRefresh = jwt.sign(
      { sub: userId, jti: crypto.randomUUID(), type: "refresh" },
      env.auth.refreshSecret,
      { expiresIn: "-10s" }
    );
    await refreshTokenRepository.createRefreshToken({
      userId,
      tokenHash: hashToken(expiredRefresh),
      expiresAt: new Date(Date.now() - 10000),
    });

    const expiredRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: expiredRefresh }),
    });
    const expiredBody = await expiredRes.json();
    assert.equal(expiredRes.status, 401);
    assert.equal(expiredBody.meta.code, "REFRESH_TOKEN_EXPIRED");
    const expiredRecord = store
      .getState()
      .refreshTokens.find((t) => t.token_hash === hashToken(expiredRefresh));
    assert.equal(expiredRecord.is_revoked, true);
  } finally {
    store.restore();
    await closeTestServer(server);
  }
});

test("6. POST /auth/logout và POST /auth/logout-all thu hồi refreshToken + blacklist tức thì accessToken", async () => {
  const store = createInMemoryAuthStore();
  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    // Phiên 1
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "logout@example.com",
        password: "Password123",
        fullName: "Đỗ Nam",
      }),
    });
    const session1 = (await regRes.json()).data.tokens;

    // Logout phiên 1 kèm Bearer accessToken
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session1.accessToken}`,
      },
      body: JSON.stringify({ refreshToken: session1.refreshToken }),
    });
    assert.equal(logoutRes.status, 200);

    // Access Token của phiên 1 dù còn hạn JWT vẫn phải bị từ chối ngay (ACCESS_TOKEN_REVOKED)
    const meAfterLogout = await fetch(`${baseUrl}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${session1.accessToken}` },
    });
    const meAfterLogoutBody = await meAfterLogout.json();
    assert.equal(meAfterLogout.status, 401);
    assert.equal(meAfterLogoutBody.meta.code, "ACCESS_TOKEN_REVOKED");

    // Refresh Token của phiên 1 cũng đã bị thu hồi (REFRESH_TOKEN_REVOKED, KHÔNG phải REUSED vì replaced_by_token_hash = null)
    const refreshAfterLogout = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session1.refreshToken }),
    });
    const refreshAfterLogoutBody = await refreshAfterLogout.json();
    assert.equal(refreshAfterLogout.status, 401);
    assert.equal(refreshAfterLogoutBody.meta.code, "REFRESH_TOKEN_REVOKED");

    // Mở thêm 2 phiên mới rồi gọi /auth/logout-all
    const s2 = (
      await (
        await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "logout@example.com", password: "Password123" }),
        })
      ).json()
    ).data.tokens;
    const s3 = (
      await (
        await fetch(`${baseUrl}/api/v1/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: "logout@example.com", password: "Password123" }),
        })
      ).json()
    ).data.tokens;

    const logoutAllRes = await fetch(`${baseUrl}/api/v1/auth/logout-all`, {
      method: "POST",
      headers: { Authorization: `Bearer ${s2.accessToken}` },
    });
    const logoutAllBody = await logoutAllRes.json();
    assert.equal(logoutAllRes.status, 200);
    assert.equal(logoutAllBody.data.revokedSessions, 2);

    // Phiên s3 cũng bị thu hồi refreshToken
    const s3RefreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: s3.refreshToken }),
    });
    assert.equal(s3RefreshRes.status, 401);
  } finally {
    store.restore();
    await closeTestServer(server);
  }
});

test(
  "7. Tích hợp trực tiếp PostgreSQL 18 (lichphongthuy_dev): Transaction FOR UPDATE, Rotation & Reuse Detection trên SQL thật",
  { skip: !env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false },
  async () => {
    const app = createApp();
    const { server, baseUrl } = await startTestServer(app);
    const uniqueEmail = `auth_pg18_${crypto.randomUUID()}@test.lichphongthuy.local`;
    let createdUserId = null;

    try {
      // 1. Register trực tiếp vào bảng users & refresh_tokens trên PostgreSQL 18
      const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "PostgreSQL18-IntegrationTest",
        },
        body: JSON.stringify({
          email: uniqueEmail.toUpperCase(),
          password: "Pg18Password!",
          fullName: "Kiểm Thử PostgreSQL 18",
          themeElement: "water",
        }),
      });
      const regBody = await regRes.json();
      assert.equal(regRes.status, 201);
      createdUserId = regBody.data.user.id;
      const firstRefresh = regBody.data.tokens.refreshToken;

      // 2. Rotation thật với SELECT ... FOR UPDATE trong Transaction PostgreSQL
      const rotRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: firstRefresh }),
      });
      const rotBody = await rotRes.json();
      assert.equal(rotRes.status, 200);
      const secondRefresh = rotBody.data.tokens.refreshToken;

      // Đối chiếu trực tiếp cột trong bảng refresh_tokens của PostgreSQL 18
      const firstCheck = await db.query(
        "SELECT is_revoked, revoked_at, replaced_by_token_hash FROM refresh_tokens WHERE token_hash = $1",
        [hashToken(firstRefresh)]
      );
      assert.equal(firstCheck.rowCount, 1);
      assert.equal(firstCheck.rows[0].is_revoked, true);
      assert.notEqual(firstCheck.rows[0].revoked_at, null);
      assert.equal(firstCheck.rows[0].replaced_by_token_hash, hashToken(secondRefresh));

      // 3. Phát hiện Reuse trên SQL thật và xác minh COMMIT thu hồi secondRefresh
      const reuseRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: firstRefresh }),
      });
      const reuseBody = await reuseRes.json();
      assert.equal(reuseRes.status, 401);
      assert.equal(reuseBody.meta.code, "REFRESH_TOKEN_REUSED");

      const secondCheck = await db.query(
        "SELECT is_revoked, revoked_at FROM refresh_tokens WHERE token_hash = $1",
        [hashToken(secondRefresh)]
      );
      assert.equal(secondCheck.rows[0].is_revoked, true);
      assert.notEqual(secondCheck.rows[0].revoked_at, null);
    } finally {
      tokenBlacklist.clearAll();
      if (createdUserId) {
        await db.query("DELETE FROM users WHERE id = $1", [createdUserId]);
      }
      await db.closePool();
      await closeTestServer(server);
    }
  }
);
