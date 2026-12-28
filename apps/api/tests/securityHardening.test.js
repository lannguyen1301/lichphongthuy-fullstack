const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { pathToFileURL } = require("node:url");
const express = require("express");

process.env.NODE_ENV = "test";

const env = require("#config/env.js");
const createApp = require("../src/app.js");
const { signAccessToken } = require("#utils/jwt.js");
const {
  isSafePlainText,
  redactSensitiveTokens,
} = require("#utils/sanitize.js");
const { createCsrfOriginGuard } = require("#middlewares/security.middleware.js");
const notFoundHandler = require("#middlewares/notFound.middleware.js");
const errorHandler = require("#middlewares/error.middleware.js");
const healthRepository = require("#repositories/health.repository.js");
const uploadService = require("#services/upload.service.js");
const mailService = require("#services/mail.service.js");
const { registerBodySchema } = require("#validations/auth.validation.js");
const { consultAiBodySchema } = require("#validations/ai.validation.js");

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

function buildValidPngBuffer(width = 64, height = 64) {
  const buf = Buffer.alloc(45);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "latin1");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8;
  buf[25] = 6;
  return buf;
}

test("1. HTTP Security Headers: Helmet trên API, HSTS khi production, giữ nguyên CORP/CSP trên /uploads & headers() Next.js", async () => {
  const originalIsProd = env.isProd;
  const avatarUuid = crypto.randomUUID();
  const avatarsDir = path.join(env.upload.dir, "avatars");
  const avatarFilePath = path.join(avatarsDir, `${avatarUuid}.png`);

  fs.mkdirSync(avatarsDir, { recursive: true });
  fs.writeFileSync(avatarFilePath, buildValidPngBuffer(64, 64));

  const devApp = createApp();
  const devSrv = await startTestServer(devApp);

  let prodSrv = null;

  try {
    // 1a. Kiểm tra Helmet trên API ở dev/test (không bật HSTS)
    const apiRes = await fetch(`${devSrv.baseUrl}/api/v1/health`);
    assert.equal(apiRes.status, 200);
    assert.equal(apiRes.headers.get("x-powered-by"), null);
    assert.equal(apiRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(apiRes.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(apiRes.headers.get("cross-origin-resource-policy"), "cross-origin");
    assert.equal(apiRes.headers.get("strict-transport-security"), null);

    // 1b. Kiểm tra static /uploads/* giữ nguyên CSP sandbox riêng và CORP cross-origin
    const uploadRes = await fetch(`${devSrv.baseUrl}/uploads/avatars/${avatarUuid}.png`);
    assert.equal(uploadRes.status, 200);
    assert.equal(uploadRes.headers.get("cross-origin-resource-policy"), "cross-origin");
    assert.equal(
      uploadRes.headers.get("content-security-policy"),
      "default-src 'none'; img-src 'self'; sandbox"
    );
    assert.equal(uploadRes.headers.get("x-content-type-options"), "nosniff");

    // 1c. Kiểm tra HSTS tự động bật khi env.isProd = true
    env.isProd = true;
    const prodApp = createApp();
    prodSrv = await startTestServer(prodApp);

    const prodRes = await fetch(`${prodSrv.baseUrl}/api/v1/health`);
    assert.equal(prodRes.status, 200);
    assert.equal(
      prodRes.headers.get("strict-transport-security"),
      "max-age=15552000; includeSubDomains"
    );

    // 1d. Kiểm tra cấu hình security headers trên apps/web/next.config.mjs
    const nextConfigPath = path.resolve(__dirname, "..", "..", "web", "next.config.mjs");
    const nextConfigMod = await import(pathToFileURL(nextConfigPath).href);
    const nextConfig = nextConfigMod.default;

    assert.equal(nextConfig.poweredByHeader, false);
    assert.equal(typeof nextConfig.headers, "function");

    const headerRules = await nextConfig.headers();
    const globalRule = headerRules.find((r) => r.source === "/:path*");
    assert.ok(globalRule, "next.config.mjs phải khai báo rule headers cho /:path*");

    const headerMap = Object.fromEntries(
      globalRule.headers.map((h) => [h.key.toLowerCase(), h.value])
    );
    assert.equal(headerMap["x-frame-options"], "SAMEORIGIN");
    assert.equal(headerMap["x-content-type-options"], "nosniff");
    assert.equal(headerMap["referrer-policy"], "strict-origin-when-cross-origin");
    assert.match(headerMap["permissions-policy"], /camera=\(\)/);
  } finally {
    env.isProd = originalIsProd;
    fs.rmSync(avatarFilePath, { force: true });
    await closeTestServer(devSrv.server);
    if (prodSrv) {
      await closeTestServer(prodSrv.server);
    }
  }
});

test("2. CORS Strict Origin: parseCorsOrigins fail-fast ở production, từ chối wildcard '*' & xử lý chuẩn Preflight OPTIONS", async () => {
  // 2a. Unit test hàm thuần parseCorsOrigins
  assert.throws(
    () => env.parseCorsOrigins("", "production"),
    /production bắt buộc cấu hình danh sách CORS_ORIGIN/
  );
  assert.throws(
    () => env.parseCorsOrigins(undefined, "production"),
    /production bắt buộc cấu hình danh sách CORS_ORIGIN/
  );
  assert.throws(
    () => env.parseCorsOrigins("*", "production"),
    /không được phép sử dụng wildcard/
  );
  assert.throws(
    () => env.parseCorsOrigins("https://lichphongthuy.vn,https://*.lichphongthuy.vn", "production"),
    /không được phép sử dụng wildcard/
  );
  assert.throws(
    () => env.parseCorsOrigins("ftp://lichphongthuy.vn", "production"),
    /chỉ chấp nhận giao thức http/
  );
  assert.throws(
    () => env.parseCorsOrigins("https://lichphongthuy.vn/api/v1", "production"),
    /chỉ được chứa origin thuần/
  );

  const normalized = env.parseCorsOrigins(
    "https://lichphongthuy.vn/, https://WWW.LICHPHONGTHUY.VN/ , https://lichphongthuy.vn",
    "production"
  );
  assert.deepEqual(normalized, [
    "https://lichphongthuy.vn",
    "https://www.lichphongthuy.vn",
  ]);

  // 2b. HTTP Preflight OPTIONS cho origin hợp lệ vs origin lạ
  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    const allowedPreflight = await fetch(`${baseUrl}/api/v1/profile`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:5173",
        "Access-Control-Request-Method": "PATCH",
        "Access-Control-Request-Headers": "Content-Type, Authorization",
      },
    });
    assert.equal(allowedPreflight.status, 204);
    assert.equal(
      allowedPreflight.headers.get("access-control-allow-origin"),
      "http://localhost:5173"
    );
    assert.equal(allowedPreflight.headers.get("access-control-allow-credentials"), "true");

    const blockedPreflight = await fetch(`${baseUrl}/api/v1/profile`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://malicious-origin.example",
        "Access-Control-Request-Method": "PATCH",
      },
    });
    const blockedBody = await blockedPreflight.json();
    assert.equal(blockedPreflight.status, 403);
    assert.equal(blockedPreflight.headers.get("access-control-allow-origin"), null);
    assert.equal(blockedBody.meta.code, "CORS_NOT_ALLOWED");
  } finally {
    await closeTestServer(server);
  }
});

test("3. XSS Sanitization & Word-Boundary: không báo giả tiếng Việt nhưng chặn HTML tag, on*=, javascript: & control chars", async () => {
  const originalIsProd = env.isProd;

  // 3a. Tiếng Việt có dấu & không dấu chứa vần "on" + dấu "=" không bị báo giả
  assert.equal(
    isSafePlainText("Nguyễn Văn Ánh — Chọn hướng Đông Nam, bàn làm việc trọn vẹn, sơn vàng"),
    true
  );
  assert.equal(
    isSafePlainText("chon = 1, con = 2, son = 3, on dinh = tot, kinh doanh online = kha quan"),
    true
  );
  assert.equal(
    isSafePlainText(
      "Điểm SIM > 7.5 và < 9.0 có hợp mệnh Mộc không?\nKinh doanh online = ổn định",
      { multiline: true, allowComparisonOperators: true }
    ),
    true
  );

  // Chặn chính xác inline event handler, thẻ HTML, script protocol và null byte
  assert.equal(isSafePlainText('Nguyen Van A" onmouseover=alert(1)'), false);
  assert.equal(isSafePlainText("javascript:alert(document.cookie)"), false);
  assert.equal(
    isSafePlainText("Xin hỏi <svg/onload=alert(1)> về quẻ này", {
      multiline: true,
      allowComparisonOperators: true,
    }),
    false
  );
  assert.equal(
    isSafePlainText("Câu hỏi chứa null byte \u0000 ẩn", {
      multiline: true,
      allowComparisonOperators: true,
    }),
    false
  );

  // 3b. Kiểm chứng _testChunkDelayMs bị khóa ở production trên consultAiBodySchema
  try {
    env.isProd = true;
    const prodAiParsed = consultAiBodySchema.safeParse({
      feature: "sim",
      question: "Điểm SIM > 8 có hợp kinh doanh không?",
      _testChunkDelayMs: 50,
    });
    assert.equal(prodAiParsed.success, false);
  } finally {
    env.isProd = originalIsProd;
  }

  // 3c. Kiểm chứng qua HTTP endpoints thật (auth/register, family-members query, readings, ai/consult)
  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);
  const userToken = signAccessToken({
    id: crypto.randomUUID(),
    email: "user_xss_check@lichphongthuy.vn",
    role: "user",
  }).token;

  try {
    const regXssRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "xss_test@lichphongthuy.vn",
        password: "SafePassword123",
        fullName: 'Le Van B" onfocus=alert(1)',
      }),
    });
    assert.equal(regXssRes.status, 400);
    assert.equal((await regXssRes.json()).meta.code, "VALIDATION_ERROR");

    const fmQueryXssRes = await fetch(
      `${baseUrl}/api/v1/family-members?relation=${encodeURIComponent("<script>alert(1)</script>")}`,
      {
        headers: { Authorization: `Bearer ${userToken}` },
      }
    );
    assert.equal(fmQueryXssRes.status, 400);
    assert.equal((await fmQueryXssRes.json()).meta.code, "VALIDATION_ERROR");

    const readingXssRes = await fetch(`${baseUrl}/api/v1/readings`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`,
      },
      body: JSON.stringify({
        feature: "sim",
        title: "javascript:alert(1)",
        inputPayload: { phone: "0912345678" },
      }),
    });
    assert.equal(readingXssRes.status, 400);
    assert.equal((await readingXssRes.json()).meta.code, "VALIDATION_ERROR");

    const aiXssRes = await fetch(`${baseUrl}/api/v1/ai/consult`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        feature: "sim",
        question: 'Luận giải giúp <img src=x onerror=alert(1)>',
      }),
    });
    assert.equal(aiXssRes.status, 400);
    assert.equal((await aiXssRes.json()).meta.code, "VALIDATION_ERROR");
  } finally {
    await closeTestServer(server);
  }
});

test("4. CSRF Origin/Referer Guard: chặn cross-site mutation nhưng cho phép server-to-server & multipart/form-data cùng Origin", async () => {
  const originalSaveAvatar = uploadService.saveAvatar;
  let capturedAvatarMeta = null;

  uploadService.saveAvatar = async (userId, uploadedImage) => {
    capturedAvatarMeta = { userId, mime: uploadedImage.mime, width: uploadedImage.width };
    return { avatarUrl: `/uploads/avatars/${crypto.randomUUID()}.png` };
  };

  // Kiểm tra middleware csrfOriginGuard độc lập với Origin: null và Origin lạ
  const guardOnlyApp = express();
  guardOnlyApp.use(createCsrfOriginGuard({ allowedOrigins: ["http://localhost:5173"] }));
  guardOnlyApp.post("/mutate", (_req, res) => res.json({ ok: true }));
  guardOnlyApp.use(errorHandler);

  const app = createApp();
  const mainSrv = await startTestServer(app);
  const guardSrv = await startTestServer(guardOnlyApp);

  const userId = crypto.randomUUID();
  const userToken = signAccessToken({
    id: userId,
    email: "csrf_avatar@lichphongthuy.vn",
    role: "user",
  }).token;

  try {
    // 4a. Origin: null (sandboxed iframe CSRF) -> 403 CSRF_ORIGIN_FORBIDDEN
    const nullOriginRes = await fetch(`${guardSrv.baseUrl}/mutate`, {
      method: "POST",
      headers: { Origin: "null" },
    });
    assert.equal(nullOriginRes.status, 403);
    assert.equal((await nullOriginRes.json()).meta.code, "CSRF_ORIGIN_FORBIDDEN");

    // 4b. Referer từ domain lạ khi thiếu Origin -> 403 CSRF_ORIGIN_FORBIDDEN trên full app
    const badRefererRes = await fetch(`${mainSrv.baseUrl}/api/v1/auth/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Referer: "https://evil-phishing.example/auto-submit.html",
      },
      body: JSON.stringify({ refreshToken: "dummy_token" }),
    });
    assert.equal(badRefererRes.status, 403);
    assert.equal((await badRefererRes.json()).meta.code, "CSRF_ORIGIN_FORBIDDEN");

    // 4c. Cross-site HTML <form> (Sec-Fetch-Site: cross-site + urlencoded, ẩn Origin/Referer) -> 403 CSRF_ORIGIN_FORBIDDEN
    const crossSiteFormRes = await fetch(`${mainSrv.baseUrl}/api/v1/auth/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Sec-Fetch-Site": "cross-site",
      },
      body: "refreshToken=dummy_token",
    });
    assert.equal(crossSiteFormRes.status, 403);
    assert.equal((await crossSiteFormRes.json()).meta.code, "CSRF_ORIGIN_FORBIDDEN");

    // 4d. Upload multipart/form-data hợp lệ cùng Origin qua Next.js rewrite (/api/v1/profile/avatar) -> 200 OK
    const formData = new FormData();
    const pngBlob = new Blob([buildValidPngBuffer(64, 64)], { type: "image/png" });
    formData.append("file", pngBlob, "avatar.png");

    const uploadRes = await fetch(`${mainSrv.baseUrl}/api/v1/profile/avatar`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${userToken}`,
        Origin: "http://localhost:5173",
        Referer: "http://localhost:5173/ho-so",
        "Sec-Fetch-Site": "same-origin",
      },
      body: formData,
    });
    const uploadBody = await uploadRes.json();
    assert.equal(uploadRes.status, 200);
    assert.equal(uploadBody.success, true);
    assert.deepEqual(capturedAvatarMeta, {
      userId,
      mime: "image/png",
      width: 64,
    });
  } finally {
    uploadService.saveAvatar = originalSaveAvatar;
    await closeTestServer(mainSrv.server);
    await closeTestServer(guardSrv.server);
  }
});

test("5. Hardening Production Error, 404 Query Redaction, Public /health Minimalism & Mail Console Redaction", async () => {
  const originalIsProd = env.isProd;
  const originalIsDev = env.isDev;
  const originalNodeEnv = env.nodeEnv;
  const originalIsConfigured = env.db.isConfigured;
  const originalPing = healthRepository.pingDatabase;
  const originalConsoleInfo = console.info;

  // App nhỏ kiểm chứng errorHandler & notFoundHandler khi chạy production
  const errApp = express();
  errApp.get("/boom-generic", () => {
    throw new Error("fatal db connect postgresql://postgres:SuperSecretPass@10.0.0.5:5432/prod");
  });
  errApp.get("/boom-prisma", () => {
    const prismaErr = new Error("Invalid `prisma.user.findUnique()` invocation: table `public.users`");
    prismaErr.name = "PrismaClientKnownRequestError";
    prismaErr.code = "P2021";
    throw prismaErr;
  });
  errApp.use(notFoundHandler);
  errApp.use(errorHandler);

  const mainApp = createApp();
  const errSrv = await startTestServer(errApp);
  const mainSrv = await startTestServer(mainApp);

  try {
    env.isProd = true;
    env.isDev = false;
    env.db.isConfigured = true;
    healthRepository.pingDatabase = async () => ({
      databaseName: "lichphongthuy_prod_internal",
      serverVersion: "18.4 (Ubuntu 18.4-1.pgdg24.04+1)",
      serverTime: "2026-12-28T12:00:00.000Z",
    });

    // 5a. 404 không phản chiếu query string chứa token bí mật
    const notFoundRes = await fetch(
      `${errSrv.baseUrl}/api/v1/duong-dan-sai?token=secret_reset_token_9999`
    );
    const notFoundBody = await notFoundRes.json();
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundBody.meta.code, "ROUTE_NOT_FOUND");
    assert.equal(notFoundBody.message.includes("secret_reset_token_9999"), false);

    // 5b. Lỗi 500 và lỗi nội bộ Prisma ở production tuyệt đối không lộ stack, connection string hay tên bảng
    const genericRes = await fetch(`${errSrv.baseUrl}/boom-generic`);
    const genericBody = await genericRes.json();
    assert.equal(genericRes.status, 500);
    assert.equal(genericBody.meta.code, "INTERNAL_SERVER_ERROR");
    assert.equal(genericBody.meta.stack, undefined);
    assert.equal(JSON.stringify(genericBody).includes("SuperSecretPass"), false);

    const prismaRes = await fetch(`${errSrv.baseUrl}/boom-prisma`);
    const prismaBody = await prismaRes.json();
    assert.equal(prismaRes.status, 500);
    assert.equal(prismaBody.meta.code, "DATABASE_ERROR");
    assert.equal(prismaBody.meta.stack, undefined);
    assert.equal(JSON.stringify(prismaBody).includes("public.users"), false);

    // 5c. GET /api/v1/health công khai ở production ẩn tên DB, version PostgreSQL và environment
    const healthRes = await fetch(`${mainSrv.baseUrl}/api/v1/health`);
    const healthBody = await healthRes.json();
    assert.equal(healthRes.status, 200);
    assert.equal(healthBody.data.status, "up");
    assert.equal(healthBody.data.database.status, "up");
    assert.equal(healthBody.data.database.name, undefined);
    assert.equal(healthBody.data.database.version, undefined);
    assert.equal(healthBody.data.environment, undefined);

    // 5d. Redact token trên console mail preview khi env.isProd = true
    assert.equal(
      redactSensitiveTokens("https://lichphongthuy.vn/reset-password?token=abcdef123456"),
      "https://lichphongthuy.vn/reset-password?token=[REDACTED_TOKEN]"
    );

    const capturedLogs = [];
    console.info = (msg) => capturedLogs.push(String(msg));
    mailService.setMailDriver("console");
    await mailService.sendResetPasswordEmail({
      to: "user@lichphongthuy.vn",
      fullName: "Người Dùng",
      resetUrl: "https://lichphongthuy.vn/reset-password?token=raw_secret_mail_token_777",
      expiresMinutes: 15,
    });
    assert.equal(capturedLogs.length, 1);
    assert.equal(capturedLogs[0].includes("raw_secret_mail_token_777"), false);
    assert.equal(capturedLogs[0].includes("[REDACTED_TOKEN]"), true);
  } finally {
    console.info = originalConsoleInfo;
    mailService.closeMailTransporter();
    env.isProd = originalIsProd;
    env.isDev = originalIsDev;
    env.nodeEnv = originalNodeEnv;
    env.db.isConfigured = originalIsConfigured;
    healthRepository.pingDatabase = originalPing;
    await closeTestServer(errSrv.server);
    await closeTestServer(mainSrv.server);
  }
});

test("6. RBAC (user / admin) & Anti Mass-Assignment: chặn tự gán role='admin' và bảo vệ GET /api/v1/admin/system", async () => {
  const originalIsConfigured = env.db.isConfigured;
  const originalPing = healthRepository.pingDatabase;

  env.db.isConfigured = true;
  healthRepository.pingDatabase = async () => ({
    databaseName: "lichphongthuy_dev",
    serverVersion: "18.4",
    serverTime: "2026-12-28T12:00:00.000Z",
  });

  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  const normalUserToken = signAccessToken({
    id: crypto.randomUUID(),
    email: "member@lichphongthuy.vn",
    role: "user",
  }).token;

  const adminToken = signAccessToken({
    id: crypto.randomUUID(),
    email: "admin@lichphongthuy.vn",
    role: "admin",
  }).token;

  try {
    // 6a. Chống Mass-Assignment trên POST /api/v1/auth/register (.strip() loại bỏ sạch role & isVerified trước khi xuống Service/Repository)
    const parsedRegister = registerBodySchema.safeParse({
      email: "hacker@lichphongthuy.vn",
      password: "ValidPassword123",
      fullName: "Thử Leo Thang Quyền",
      role: "admin",
      isVerified: true,
    });
    assert.equal(parsedRegister.success, true);
    assert.equal("role" in parsedRegister.data, false);
    assert.equal("isVerified" in parsedRegister.data, false);

    // 6b. Chống Mass-Assignment trên PATCH /api/v1/profile (gửi role: "admin" -> 400)
    const profileEscalateRes = await fetch(`${baseUrl}/api/v1/profile`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${normalUserToken}`,
      },
      body: JSON.stringify({
        fullName: "Người Dùng Thường",
        role: "admin",
      }),
    });
    const profileEscalateBody = await profileEscalateRes.json();
    assert.equal(profileEscalateRes.status, 400);
    assert.equal(profileEscalateBody.meta.code, "VALIDATION_ERROR");

    // 6c. GET /api/v1/admin/system với Guest -> 401
    const guestAdminRes = await fetch(`${baseUrl}/api/v1/admin/system`);
    assert.equal(guestAdminRes.status, 401);
    assert.equal((await guestAdminRes.json()).meta.code, "AUTH_HEADER_MISSING");

    // 6d. GET /api/v1/admin/system với role = 'user' -> 403 INSUFFICIENT_PERMISSIONS
    const userAdminRes = await fetch(`${baseUrl}/api/v1/admin/system`, {
      headers: { Authorization: `Bearer ${normalUserToken}` },
    });
    assert.equal(userAdminRes.status, 403);
    assert.equal((await userAdminRes.json()).meta.code, "INSUFFICIENT_PERMISSIONS");

    // 6e. GET /api/v1/admin/system với role = 'admin' -> 200, Cache-Control: no-store, không rò rỉ secret/connection string
    const adminRes = await fetch(`${baseUrl}/api/v1/admin/system`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const adminBody = await adminRes.json();
    const serialized = JSON.stringify(adminBody);

    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.headers.get("cache-control"), "no-store");
    assert.equal(adminBody.success, true);
    assert.equal(adminBody.data.actor.role, "admin");
    assert.equal(adminBody.data.health.database.name, "lichphongthuy_dev");
    assert.equal(adminBody.data.health.database.version, "18.4");
    assert.ok(Array.isArray(adminBody.data.runtime.corsOrigins));

    // Đảm bảo tuyệt đối không rò rỉ secret / connection string trong payload admin
    assert.equal(serialized.includes("postgresql://"), false);
    assert.equal(serialized.includes("redis://"), false);
    assert.equal(serialized.includes(env.auth.accessSecret), false);
    assert.equal(serialized.includes(env.auth.refreshSecret), false);
    assert.equal("password" in adminBody.data.runtime, false);
    assert.equal("connectionString" in adminBody.data.runtime, false);
  } finally {
    env.db.isConfigured = originalIsConfigured;
    healthRepository.pingDatabase = originalPing;
    await closeTestServer(server);
  }
});
