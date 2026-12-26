const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");

process.env.NODE_ENV = "test";

const env = require("#config/env.js");
const db = require("#config/db.js");
const createApp = require("../src/app.js");
const { hashToken } = require("#utils/jwt.js");
const tokenBlacklist = require("#utils/tokenBlacklist.js");
const mailService = require("#services/mail.service.js");
const emailQueue = require("#queues/email.queue.js");
const emailWorker = require("#queues/email.worker.js");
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

function extractTokenFromActionUrl(actionUrl) {
  const parsed = new URL(actionUrl);
  return parsed.searchParams.get("token");
}

/**
 * Kho dữ liệu in-memory hỗ trợ Transaction (BEGIN / COMMIT / ROLLBACK) cho đủ 3 bảng:
 * users, refresh_tokens và email_verifications.
 */
function createInMemoryVerificationStore() {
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
    markEmailVerified: userRepository.markEmailVerified,
    updatePasswordHash: userRepository.updatePasswordHash,
    createRefreshToken: refreshTokenRepository.createRefreshToken,
    findRefreshForUpdate: refreshTokenRepository.findByTokenHashForUpdate,
    rotateRefreshToken: refreshTokenRepository.rotateRefreshToken,
    revokeByTokenHash: refreshTokenRepository.revokeByTokenHash,
    revokeAllActiveByUserId: refreshTokenRepository.revokeAllActiveByUserId,
    createVerificationToken: emailVerificationRepository.createVerificationToken,
    findLatestByUserAndPurpose: emailVerificationRepository.findLatestByUserAndPurpose,
    invalidatePendingByUserAndPurpose:
      emailVerificationRepository.invalidatePendingByUserAndPurpose,
    findVerificationForUpdate: emailVerificationRepository.findByTokenHashForUpdate,
    markTokenUsed: emailVerificationRepository.markTokenUsed,
  };

  db.getClient = async () => fakeClient;

  // --- Users ---
  userRepository.findByEmail = async (email) => {
    const found = state.users.find((u) => u.email === email);
    return found ? structuredClone(found) : null;
  };

  userRepository.findById = async (id) => {
    const found = state.users.find((u) => u.id === id);
    return found ? structuredClone(found) : null;
  };

  userRepository.createUser = async ({ email, passwordHash, fullName, themeElement = "earth" }) => {
    if (state.users.some((u) => u.email === email)) {
      const dupErr = new Error("duplicate email");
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

  userRepository.markEmailVerified = async (userId) => {
    const found = state.users.find((u) => u.id === userId);
    if (!found) return null;
    found.is_verified = true;
    found.updated_at = new Date().toISOString();
    return structuredClone(found);
  };

  userRepository.updatePasswordHash = async (userId, passwordHash) => {
    const found = state.users.find((u) => u.id === userId);
    if (!found) return null;
    found.password_hash = passwordHash;
    found.updated_at = new Date().toISOString();
    return structuredClone(found);
  };

  // --- Refresh Tokens ---
  refreshTokenRepository.createRefreshToken = async ({
    userId,
    tokenHash,
    userAgent = null,
    ipAddress = null,
    expiresAt,
  }) => {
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
    const now = new Date().toISOString();
    oldToken.is_revoked = true;
    oldToken.revoked_at = now;
    oldToken.replaced_by_token_hash = newTokenHash;

    const next = {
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
    state.refreshTokens.push(next);
    return structuredClone(next);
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

  // --- Email Verifications ---
  emailVerificationRepository.createVerificationToken = async ({
    userId,
    tokenHash,
    purpose = "verify_email",
    expiresAt,
  }) => {
    if (state.emailVerifications.some((v) => v.token_hash === tokenHash)) {
      const dupErr = new Error("duplicate verification token_hash");
      dupErr.code = "23505";
      throw dupErr;
    }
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

  emailVerificationRepository.findLatestByUserAndPurpose = async (userId, purpose) => {
    const matches = state.emailVerifications
      .filter((v) => v.user_id === userId && v.purpose === purpose)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return matches[0] ? structuredClone(matches[0]) : null;
  };

  emailVerificationRepository.invalidatePendingByUserAndPurpose = async (userId, purpose) => {
    const now = new Date().toISOString();
    let count = 0;
    for (const item of state.emailVerifications) {
      if (item.user_id === userId && item.purpose === purpose && item.used_at === null) {
        item.used_at = now;
        count += 1;
      }
    }
    return count;
  };

  emailVerificationRepository.findByTokenHashForUpdate = async (tokenHash, purpose) => {
    const found = state.emailVerifications.find(
      (v) => v.token_hash === tokenHash && v.purpose === purpose
    );
    return found ? structuredClone(found) : null;
  };

  emailVerificationRepository.markTokenUsed = async (id) => {
    const found = state.emailVerifications.find((v) => v.id === id);
    if (!found) return null;
    if (!found.used_at) {
      found.used_at = new Date().toISOString();
    }
    return structuredClone(found);
  };

  function restore() {
    db.getClient = originals.getClient;
    Object.assign(userRepository, {
      findByEmail: originals.findByEmail,
      findById: originals.findById,
      createUser: originals.createUser,
      markEmailVerified: originals.markEmailVerified,
      updatePasswordHash: originals.updatePasswordHash,
    });
    Object.assign(refreshTokenRepository, {
      createRefreshToken: originals.createRefreshToken,
      findByTokenHashForUpdate: originals.findRefreshForUpdate,
      rotateRefreshToken: originals.rotateRefreshToken,
      revokeByTokenHash: originals.revokeByTokenHash,
      revokeAllActiveByUserId: originals.revokeAllActiveByUserId,
    });
    Object.assign(emailVerificationRepository, {
      createVerificationToken: originals.createVerificationToken,
      findLatestByUserAndPurpose: originals.findLatestByUserAndPurpose,
      invalidatePendingByUserAndPurpose: originals.invalidatePendingByUserAndPurpose,
      findByTokenHashForUpdate: originals.findVerificationForUpdate,
      markTokenUsed: originals.markTokenUsed,
    });
    tokenBlacklist.clearAll();
    mailService.clearOutbox();
    mailService.closeMailTransporter();
    emailQueue.clearMemoryQueue();
    emailWorker.startEmailWorker({ driver: "memory" });
  }

  return {
    getState: () => state,
    restore,
  };
}

test("1. POST /auth/register đẩy job gửi mail xác thực bất đồng bộ, cho phép đăng nhập khi isVerified=false và xác thực 1 lần qua POST /auth/verify-email", async () => {
  const store = createInMemoryVerificationStore();
  mailService.clearOutbox();
  emailQueue.clearMemoryQueue();
  emailWorker.startEmailWorker({ driver: "memory" });

  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    // 1a. Đăng ký tài khoản mới
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "verify.user@example.com",
        password: "Password123!",
        fullName: 'Trần "Minh" & Bảo',
        themeElement: "metal",
      }),
    });
    const regBody = await regRes.json();

    assert.equal(regRes.status, 201);
    assert.equal(regBody.data.user.isVerified, false);

    // Chờ Queue Worker xử lý xong job gửi email xác thực
    await emailQueue.waitForEmailQueueIdle();

    const outbox = mailService.getOutbox();
    assert.equal(outbox.length, 1);
    assert.equal(outbox[0].to, "verify.user@example.com");
    assert.equal(outbox[0].category, "verify_email");
    // Kiểm tra escape HTML ký tự đặc biệt trong fullName
    assert.equal(outbox[0].html.includes("Trần &quot;Minh&quot; &amp; Bảo"), true);

    const rawVerifyToken = extractTokenFromActionUrl(outbox[0].meta.verifyUrl);
    assert.equal(typeof rawVerifyToken, "string");
    assert.equal(rawVerifyToken.length, 64);

    // DB chỉ lưu bản băm SHA-256, tuyệt đối không lưu rawVerifyToken
    const dbVerification = store.getState().emailVerifications[0];
    assert.notEqual(dbVerification.token_hash, rawVerifyToken);
    assert.equal(dbVerification.token_hash, hashToken(rawVerifyToken));
    assert.equal(dbVerification.purpose, "verify_email");
    assert.equal(dbVerification.used_at, null);

    // 1b. Khi isVerified = false người dùng vẫn đăng nhập & gọi /auth/me bình thường
    const loginBeforeVerify = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "verify.user@example.com",
        password: "Password123!",
      }),
    });
    const loginBeforeBody = await loginBeforeVerify.json();
    assert.equal(loginBeforeVerify.status, 200);
    assert.equal(loginBeforeBody.data.user.isVerified, false);

    // 1c. Token sai định dạng rỗng -> 400 VALIDATION_ERROR; token không tồn tại -> 400 VERIFICATION_TOKEN_INVALID
    const emptyTokenRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: "   " }),
    });
    assert.equal(emptyTokenRes.status, 400);
    assert.equal((await emptyTokenRes.json()).meta.code, "VALIDATION_ERROR");

    const invalidTokenRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: "f".repeat(64) }),
    });
    assert.equal(invalidTokenRes.status, 400);
    assert.equal((await invalidTokenRes.json()).meta.code, "VERIFICATION_TOKEN_INVALID");

    // 1d. Xác thực email thành công với rawVerifyToken
    const verifyRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: rawVerifyToken }),
    });
    const verifyBody = await verifyRes.json();

    assert.equal(verifyRes.status, 200);
    assert.equal(verifyBody.success, true);
    assert.equal(verifyBody.data.user.isVerified, true);
    assert.notEqual(store.getState().emailVerifications[0].used_at, null);

    // 1e. Dùng lại cùng token lần thứ 2 -> phải bị chặn 400 VERIFICATION_TOKEN_USED
    const secondVerifyRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: rawVerifyToken }),
    });
    assert.equal(secondVerifyRes.status, 400);
    assert.equal((await secondVerifyRes.json()).meta.code, "VERIFICATION_TOKEN_USED");

    // 1f. Kiểm tra trường hợp token hết hạn -> 400 VERIFICATION_TOKEN_EXPIRED
    const expiredRaw = crypto.randomBytes(32).toString("hex");
    await emailVerificationRepository.createVerificationToken({
      userId: regBody.data.user.id,
      tokenHash: hashToken(expiredRaw),
      purpose: "verify_email",
      expiresAt: new Date(Date.now() - 60_000),
    });

    const expiredRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: expiredRaw }),
    });
    assert.equal(expiredRes.status, 400);
    assert.equal((await expiredRes.json()).meta.code, "VERIFICATION_TOKEN_EXPIRED");
  } finally {
    store.restore();
    await closeTestServer(server);
  }
});

test("2. POST /auth/resend-verification chống User Enumeration, chặn spam trong thời gian Cooldown và thu hồi mã cũ khi gửi mã mới", async () => {
  const store = createInMemoryVerificationStore();
  mailService.clearOutbox();
  emailQueue.clearMemoryQueue();
  emailWorker.startEmailWorker({ driver: "memory" });

  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    // 2a. Gọi resend cho email không tồn tại -> vẫn trả 200 thông điệp trung lập, không gửi mail
    const unknownRes = await fetch(`${baseUrl}/api/v1/auth/resend-verification`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ghost@example.com" }),
    });
    const unknownBody = await unknownRes.json();
    assert.equal(unknownRes.status, 200);
    await emailQueue.waitForEmailQueueIdle();
    assert.equal(mailService.getOutbox().length, 0);

    // 2b. Đăng ký user thật -> nhận mail #1
    await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "resend@example.com",
        password: "Password123!",
        fullName: "Nguyễn Hải",
      }),
    });
    await emailQueue.waitForEmailQueueIdle();
    assert.equal(mailService.getOutbox().length, 1);
    const firstToken = extractTokenFromActionUrl(mailService.getOutbox()[0].meta.verifyUrl);

    // 2c. Gọi resend ngay lập tức khi chưa qua Cooldown 60s -> trả 200 cùng message nhưng không enqueue thêm mail
    const cooldownRes = await fetch(`${baseUrl}/api/v1/auth/resend-verification`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "RESEND@example.com" }),
    });
    const cooldownBody = await cooldownRes.json();
    assert.equal(cooldownRes.status, 200);
    assert.equal(cooldownBody.message, unknownBody.message);
    await emailQueue.waitForEmailQueueIdle();
    assert.equal(mailService.getOutbox().length, 1);

    // 2d. Lùi thời điểm tạo mã #1 qua ngưỡng Cooldown -> gọi resend sẽ vô hiệu hóa mã #1 và gửi mã #2
    store.getState().emailVerifications[0].created_at = new Date(
      Date.now() - (env.emailToken.resendCooldownSeconds + 5) * 1000
    ).toISOString();

    const resendOkRes = await fetch(`${baseUrl}/api/v1/auth/resend-verification`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "resend@example.com" }),
    });
    assert.equal(resendOkRes.status, 200);
    await emailQueue.waitForEmailQueueIdle();
    assert.equal(mailService.getOutbox().length, 2);

    const secondToken = extractTokenFromActionUrl(mailService.getOutbox()[1].meta.verifyUrl);
    assert.notEqual(secondToken, firstToken);

    // Mã #1 cũ phải bị từ chối vì đã bị thay thế (VERIFICATION_TOKEN_USED)
    const oldTokenTry = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: firstToken }),
    });
    assert.equal(oldTokenTry.status, 400);
    assert.equal((await oldTokenTry.json()).meta.code, "VERIFICATION_TOKEN_USED");

    // Mã #2 mới xác thực thành công
    const newTokenTry = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: secondToken }),
    });
    assert.equal(newTokenTry.status, 200);

    // 2e. Khi đã xác thực rồi, gọi resend tiếp vẫn trả 200 trung lập và không phát sinh mail thừa
    store.getState().emailVerifications[1].created_at = new Date(
      Date.now() - 120_000
    ).toISOString();
    const afterVerifiedRes = await fetch(`${baseUrl}/api/v1/auth/resend-verification`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "resend@example.com" }),
    });
    assert.equal(afterVerifiedRes.status, 200);
    await emailQueue.waitForEmailQueueIdle();
    assert.equal(mailService.getOutbox().length, 2);
  } finally {
    store.restore();
    await closeTestServer(server);
  }
});

test("3. POST /auth/forgot-password & /auth/reset-password tách biệt purpose, đổi mật khẩu mới và thu hồi toàn bộ Refresh Token cũ", async () => {
  const store = createInMemoryVerificationStore();
  mailService.clearOutbox();
  emailQueue.clearMemoryQueue();
  emailWorker.startEmailWorker({ driver: "memory" });

  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    // Thiết bị 1: Đăng ký
    const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "reset.flow@example.com",
        password: "OldPassword123",
        fullName: "Lê Thanh",
      }),
    });
    const regBody = await regRes.json();
    const refreshDevice1 = regBody.data.tokens.refreshToken;
    await emailQueue.waitForEmailQueueIdle();

    const verifyOnlyToken = extractTokenFromActionUrl(mailService.getOutbox()[0].meta.verifyUrl);

    // Thiết bị 2: Đăng nhập thêm phiên thứ 2
    const login2Res = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "reset.flow@example.com",
        password: "OldPassword123",
      }),
    });
    const refreshDevice2 = (await login2Res.json()).data.tokens.refreshToken;

    // 3a. Bảo mật chéo: Đem token verify_email nộp vào endpoint reset-password -> PHẢI BỊ CHẶN
    const crossPurposeRes = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: verifyOnlyToken,
        newPassword: "HackedPassword99",
      }),
    });
    assert.equal(crossPurposeRes.status, 400);
    assert.equal((await crossPurposeRes.json()).meta.code, "RESET_TOKEN_INVALID");

    // 3b. Forgot password cho email lạ -> 200 trung lập, không gửi mail
    const unknownForgotRes = await fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "nobody@example.com" }),
    });
    assert.equal(unknownForgotRes.status, 200);
    await emailQueue.waitForEmailQueueIdle();
    assert.equal(mailService.getOutbox().length, 1);

    // 3c. Forgot password cho tài khoản thật -> gửi mail reset_password
    const forgotRes = await fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "  RESET.FLOW@example.com " }),
    });
    assert.equal(forgotRes.status, 200);
    await emailQueue.waitForEmailQueueIdle();
    assert.equal(mailService.getOutbox().length, 2);

    const resetMail = mailService.getOutbox()[1];
    assert.equal(resetMail.category, "reset_password");
    const rawResetToken = extractTokenFromActionUrl(resetMail.meta.resetUrl);
    assert.equal(rawResetToken.length, 64);

    // 3d. Mật khẩu mới quá yếu -> 400 VALIDATION_ERROR và KHÔNG làm mất hiệu lực rawResetToken
    const weakPassRes = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: rawResetToken,
        newPassword: "weak",
      }),
    });
    assert.equal(weakPassRes.status, 400);
    assert.equal((await weakPassRes.json()).meta.code, "VALIDATION_ERROR");

    // 3e. Đặt lại mật khẩu hợp lệ -> đổi hash mật khẩu & thu hồi cả 2 phiên Refresh Token cũ
    const resetRes = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: rawResetToken,
        newPassword: "NewSecurePassword88!",
      }),
    });
    const resetBody = await resetRes.json();
    assert.equal(resetRes.status, 200);
    assert.equal(resetBody.data.revokedSessions, 2);

    // Đăng nhập bằng mật khẩu cũ phải thất bại; mật khẩu mới phải thành công
    const oldLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "reset.flow@example.com",
        password: "OldPassword123",
      }),
    });
    assert.equal(oldLoginRes.status, 401);

    const newLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "reset.flow@example.com",
        password: "NewSecurePassword88!",
      }),
    });
    assert.equal(newLoginRes.status, 200);

    // Cả 2 Refresh Token cũ trên Thiết bị 1 và Thiết bị 2 đều đã bị thu hồi
    for (const oldRefresh of [refreshDevice1, refreshDevice2]) {
      const refreshTry = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: oldRefresh }),
      });
      assert.equal(refreshTry.status, 401);
      assert.equal((await refreshTry.json()).meta.code, "REFRESH_TOKEN_REVOKED");
    }

    // Dùng lại rawResetToken lần 2 -> 400 RESET_TOKEN_USED
    const reuseResetRes = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: rawResetToken,
        newPassword: "AnotherPassword99!",
      }),
    });
    assert.equal(reuseResetRes.status, 400);
    assert.equal((await reuseResetRes.json()).meta.code, "RESET_TOKEN_USED");
  } finally {
    store.restore();
    await closeTestServer(server);
  }
});

test("4. Queue Adapter (memory & bullmq) xử lý bất đồng bộ, tự động Retry Exponential Backoff khi SMTP lỗi tạm thời và chịu lỗi an toàn", async () => {
  mailService.clearOutbox();
  emailQueue.clearMemoryQueue();

  try {
    // 4a. Tạm dừng Worker để kiểm chứng job nằm ở trạng thái "waiting" (non-blocking producer)
    await emailWorker.stopEmailWorker();
    assert.equal(emailWorker.isEmailWorkerRunning(), false);

    const smtpCalls = [];
    let attemptCounter = 0;

    mailService.setMailDriver("smtp");
    mailService.setCustomTransporter({
      async sendMail(mailOptions) {
        attemptCounter += 1;
        smtpCalls.push(mailOptions);
        if (attemptCounter < 3) {
          throw new Error(`SMTP temporary timeout (#${attemptCounter})`);
        }
        return {
          messageId: "<smtp-ok-attempt-3@lichphongthuy.vn>",
          accepted: [mailOptions.to],
        };
      },
    });

    const queuedJob = await emailQueue.enqueueVerifyEmail(
      {
        to: "retry.smtp@example.com",
        fullName: "Phạm Kiên",
        verifyUrl: "http://localhost:5173/verify-email?token=" + "a".repeat(64),
        expiresHours: 24,
      },
      { attempts: 3, backoffDelayMs: 15 }
    );

    const beforeStartSnap = emailQueue.getMemoryQueueSnapshot();
    assert.equal(beforeStartSnap.length, 1);
    assert.equal(beforeStartSnap[0].id, queuedJob.id);
    assert.equal(beforeStartSnap[0].status, "waiting");

    // 4b. Bật lại Worker -> thất bại 2 lần đầu, retry backoff và thành công ở lần thứ 3
    emailWorker.startEmailWorker({ driver: "memory" });
    await emailQueue.waitForEmailQueueIdle();

    const afterRetrySnap = emailQueue
      .getMemoryQueueSnapshot()
      .find((j) => j.id === queuedJob.id);
    assert.equal(afterRetrySnap.status, "completed");
    assert.equal(afterRetrySnap.attemptsMade, 3);
    assert.equal(smtpCalls.length, 3);
    assert.equal(smtpCalls[2].to, "retry.smtp@example.com");
    assert.equal(smtpCalls[2].subject.includes("Xác thực"), true);

    // 4c. Khi SMTP lỗi vĩnh viễn vượt quá maxAttempts -> chuyển sang "failed", lưu lastError, không crash tiến trình
    mailService.setCustomTransporter({
      async sendMail() {
        throw new Error("535 Authentication credentials invalid");
      },
    });

    const doomedJob = await emailQueue.enqueueResetPasswordEmail(
      {
        to: "fail@example.com",
        fullName: "Người Dùng",
        resetUrl: "http://localhost:5173/reset-password?token=" + "b".repeat(64),
      },
      { attempts: 2, backoffDelayMs: 10 }
    );

    await emailQueue.waitForEmailQueueIdle();
    const failedSnap = emailQueue.getMemoryQueueSnapshot().find((j) => j.id === doomedJob.id);
    assert.equal(failedSnap.status, "failed");
    assert.equal(failedSnap.attemptsMade, 2);
    assert.equal(failedSnap.lastError, "535 Authentication credentials invalid");

    // 4d. Kiểm chứng nhánh BullMQ Producer Adapter truyền đúng tên job, payload & exponential backoff
    const capturedBullAdds = [];
    emailQueue.setQueueDriver("bullmq", {
      bullQueueFactory: (queueName) => ({
        async add(name, data, opts) {
          capturedBullAdds.push({ queueName, name, data, opts });
          return { id: "bull-job-101" };
        },
        async close() {},
      }),
    });

    const bullRes = await emailQueue.enqueueVerifyEmail(
      {
        to: "bullmq@example.com",
        fullName: "BullMQ User",
        verifyUrl: "http://localhost:5173/verify-email?token=" + "c".repeat(64),
      },
      { attempts: 4, backoffDelayMs: 5000 }
    );

    assert.equal(bullRes.driver, "bullmq");
    assert.equal(bullRes.id, "bull-job-101");
    assert.equal(capturedBullAdds.length, 1);
    assert.equal(capturedBullAdds[0].queueName, emailQueue.EMAIL_QUEUE_NAME);
    assert.equal(capturedBullAdds[0].name, emailQueue.EMAIL_JOBS.SEND_VERIFY_EMAIL);
    assert.equal(capturedBullAdds[0].opts.attempts, 4);
    assert.deepEqual(capturedBullAdds[0].opts.backoff, {
      type: "exponential",
      delay: 5000,
    });
  } finally {
    await emailQueue.closeEmailQueue();
    mailService.closeMailTransporter();
    mailService.clearOutbox();
    emailWorker.startEmailWorker({ driver: "memory" });
  }
});

test("5. Job nhắc lịch Rằm / Mùng 1 / Ngày Ăn Chay (SEND_LUNAR_REMINDER_EMAIL) render đúng chuẩn trung lập & chống XSS trong HTML", async () => {
  mailService.clearOutbox();
  emailQueue.clearMemoryQueue();
  emailWorker.startEmailWorker({ driver: "memory" });

  try {
    await emailQueue.enqueueLunarReminderEmail({
      to: "ram@example.com",
      fullName: "Cô Lan <img src=x onerror=alert(1)>",
      reminderType: "ram",
      lunarDateText: "15/11 năm Bính Ngọ",
      solarDateText: "23/12/2026",
      note: "Chuẩn bị hoa tươi & trái cây <script>evil()</script>",
      calendarUrl: "javascript:alert('xss')",
    });

    await emailQueue.enqueueLunarReminderEmail({
      to: "mung1@example.com",
      fullName: "Anh Tuấn",
      reminderType: "mung_1",
      lunarDateText: "01/12 năm Bính Ngọ",
      solarDateText: "08/01/2027",
    });

    await emailQueue.enqueueLunarReminderEmail({
      to: "vegan@example.com",
      fullName: "Chị Mai",
      reminderType: "vegan",
      lunarDateText: "14/11 năm Bính Ngọ",
      solarDateText: "22/12/2026",
      note: "Lịch chay 4 ngày/tháng",
    });

    await emailQueue.waitForEmailQueueIdle();

    const outbox = mailService.getOutbox();
    assert.equal(outbox.length, 3);

    const [ramMail, mung1Mail, veganMail] = outbox;
    assert.equal(ramMail.subject.includes("Nhắc lịch Ngày Rằm"), true);
    assert.equal(ramMail.html.includes("<script>"), false);
    assert.equal(ramMail.html.includes("<img src=x"), false);
    assert.equal(ramMail.html.includes("javascript:alert"), false);
    assert.equal(ramMail.html.includes("&lt;img src=x onerror=alert(1)&gt;"), true);

    assert.equal(mung1Mail.subject.includes("Mùng 1 Âm lịch"), true);
    assert.equal(veganMail.subject.includes("Ngày Ăn Chay"), true);
    assert.equal(veganMail.text.includes("Lịch chay 4 ngày/tháng"), true);
  } finally {
    mailService.clearOutbox();
    emailQueue.clearMemoryQueue();
  }
});

test(
  "6. Tích hợp trực tiếp PostgreSQL 18 (lichphongthuy_dev): Bảng email_verifications, Verify Email & Reset Password thu hồi phiên trên SQL thật",
  { skip: !env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false },
  async () => {
    mailService.clearOutbox();
    emailQueue.clearMemoryQueue();
    emailWorker.startEmailWorker({ driver: "memory" });

    const app = createApp();
    const { server, baseUrl } = await startTestServer(app);
    const uniqueEmail = `verify_pg18_${crypto.randomUUID()}@test.lichphongthuy.local`;
    let createdUserId = null;

    try {
      // 1. Đăng ký user trên PostgreSQL 18 thật -> tự tạo bản ghi email_verifications & gửi mail qua Queue
      const regRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: uniqueEmail,
          password: "InitialPg18Pass!",
          fullName: "Kiểm Thử Verify PG18",
        }),
      });
      const regBody = await regRes.json();
      assert.equal(regRes.status, 201);
      createdUserId = regBody.data.user.id;
      const initialRefreshToken = regBody.data.tokens.refreshToken;

      await emailQueue.waitForEmailQueueIdle();
      assert.equal(mailService.getOutbox().length, 1);
      const rawVerifyToken = extractTokenFromActionUrl(mailService.getOutbox()[0].meta.verifyUrl);

      // Đối chiếu trực tiếp bảng email_verifications trên PostgreSQL 18
      const dbVerCheck1 = await db.query(
        "SELECT purpose, used_at, token_hash FROM email_verifications WHERE user_id = $1 AND purpose = 'verify_email'",
        [createdUserId]
      );
      assert.equal(dbVerCheck1.rowCount, 1);
      assert.equal(dbVerCheck1.rows[0].used_at, null);
      assert.equal(dbVerCheck1.rows[0].token_hash, hashToken(rawVerifyToken));

      // 2. Xác thực email trên PostgreSQL 18 thật (SELECT ... FOR UPDATE)
      const verifyRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: rawVerifyToken }),
      });
      assert.equal(verifyRes.status, 200);

      const dbUserAfterVerify = await db.query(
        "SELECT is_verified FROM users WHERE id = $1",
        [createdUserId]
      );
      assert.equal(dbUserAfterVerify.rows[0].is_verified, true);

      // 3. Quên mật khẩu & Đặt lại mật khẩu trên PostgreSQL 18 thật -> thu hồi refresh_tokens cũ
      const forgotRes = await fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: uniqueEmail }),
      });
      assert.equal(forgotRes.status, 200);

      await emailQueue.waitForEmailQueueIdle();
      assert.equal(mailService.getOutbox().length, 2);
      const rawResetToken = extractTokenFromActionUrl(mailService.getOutbox()[1].meta.resetUrl);

      const resetRes = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: rawResetToken,
          newPassword: "UpdatedPg18Pass99!",
        }),
      });
      assert.equal(resetRes.status, 200);

      // Kiểm tra trực tiếp trong PostgreSQL: refresh_tokens cũ đã is_revoked = true
      const dbRefreshCheck = await db.query(
        "SELECT is_revoked, revoked_at FROM refresh_tokens WHERE token_hash = $1",
        [hashToken(initialRefreshToken)]
      );
      assert.equal(dbRefreshCheck.rows[0].is_revoked, true);
      assert.notEqual(dbRefreshCheck.rows[0].revoked_at, null);

      // Đăng nhập với mật khẩu mới thành công trên PostgreSQL 18
      const newLoginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: uniqueEmail,
          password: "UpdatedPg18Pass99!",
        }),
      });
      assert.equal(newLoginRes.status, 200);
    } finally {
      mailService.clearOutbox();
      emailQueue.clearMemoryQueue();
      if (createdUserId) {
        await db.query("DELETE FROM users WHERE id = $1", [createdUserId]);
      }
      await db.closePool();
      await closeTestServer(server);
    }
  }
);
