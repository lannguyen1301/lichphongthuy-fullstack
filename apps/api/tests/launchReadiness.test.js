const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const express = require("express");

process.env.NODE_ENV = "test";

const env = require("#config/env.js");
const prismaConfig = require("#config/prisma.js");
const createApp = require("../src/app.js");
const healthRepository = require("#repositories/health.repository.js");
const healthService = require("#services/health.service.js");
const notFoundHandler = require("#middlewares/notFound.middleware.js");
const errorHandler = require("#middlewares/error.middleware.js");
const {
  setGeneralRateLimitEnabledForTest,
  resetGeneralRateLimitStore,
} = require("#middlewares/rateLimit.middleware.js");
const {
  createAiRateLimiter,
  setAiRateLimitEnabledForTest,
  resetAiRateLimitStore,
} = require("#middlewares/aiRateLimit.middleware.js");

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

test("LR-API-1. GET /api/v1/health: trả 200, Cache-Control: no-store, đủ status/db/uptime/timestamp, timeout ngắn & không lộ secret", async () => {
  const originalIsProd = env.isProd;
  const originalIsConfigured = env.db.isConfigured;
  const originalPing = healthRepository.pingDatabase;
  const originalGetPrisma = prismaConfig.getPrismaClient;

  env.isProd = true;
  env.db.isConfigured = true;
  healthRepository.pingDatabase = async (opts) => {
    assert.equal(opts?.includeDetails, false, "Production public /health phải gọi SELECT 1 nhẹ");
    return { ok: true };
  };

  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    // 1a. DB online -> 200 + Cache-Control: no-store + JSON rõ ràng không lộ biến môi trường
    const res = await fetch(`${baseUrl}/api/v1/health`);
    const body = await res.json();
    const rawJson = JSON.stringify(body);

    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    assert.equal(body.success, true);
    assert.equal(body.data.status, "up");
    assert.equal(body.data.db?.status, "up");
    assert.equal(typeof body.data.db?.latencyMs, "number");
    assert.equal(typeof body.data.uptime, "number");
    assert.ok(body.data.uptime >= 0);
    assert.equal(typeof body.data.timestamp, "string");
    assert.ok(!Number.isNaN(Date.parse(body.data.timestamp)));

    // Tuyệt đối không lộ secret / connection string / tên DB ở production
    assert.equal(body.data.environment, undefined);
    assert.equal(body.data.database?.name, undefined);
    assert.equal(body.data.database?.version, undefined);
    assert.equal(rawJson.includes("postgresql://"), false);
    assert.equal(rawJson.includes(env.auth.accessSecret), false);
    assert.equal(rawJson.includes(env.auth.refreshSecret), false);
    if (env.db.password) {
      assert.equal(rawJson.includes(env.db.password), false);
    }

    // 1b. DB timeout / down -> vẫn trả 200 degraded + Cache-Control: no-store, không lộ chi tiết lỗi nội bộ
    healthRepository.pingDatabase = async () => {
      const err = new Error("connect ETIMEDOUT postgresql://secret_user:secret_pass@10.0.0.8:5432/prod");
      err.code = "HEALTH_DB_TIMEOUT";
      throw err;
    };

    const degradedRes = await fetch(`${baseUrl}/api/v1/health`);
    const degradedBody = await degradedRes.json();
    const degradedRaw = JSON.stringify(degradedBody);

    assert.equal(degradedRes.status, 200);
    assert.equal(degradedRes.headers.get("cache-control"), "no-store");
    assert.equal(degradedBody.data.status, "degraded");
    assert.equal(degradedBody.data.db?.status, "down");
    assert.equal(degradedBody.data.database?.message, undefined);
    assert.equal(degradedRaw.includes("secret_pass"), false);
    assert.equal(degradedRaw.includes("10.0.0.8"), false);

    // 1c. Kiểm chứng trực tiếp cơ chế timeout ngắn trong healthRepository.pingDatabase
    healthRepository.pingDatabase = originalPing;
    let queryCount = 0;
    prismaConfig.getPrismaClient = () => ({
      $queryRaw() {
        queryCount += 1;
        return new Promise(() => {
          // Cố tình treo để kiểm chứng Promise.race timeout ngắn
        });
      },
    });

    await assert.rejects(
      () => healthRepository.pingDatabase({ includeDetails: false, timeoutMs: 40 }),
      (err) => err && err.code === "HEALTH_DB_TIMEOUT"
    );
    assert.equal(queryCount, 1);

    const timedOutHealth = await healthService.getSystemHealth({
      includeDetails: false,
      dbTimeoutMs: 40,
    });
    assert.equal(timedOutHealth.status, "degraded");
    assert.equal(timedOutHealth.db.status, "down");
  } finally {
    env.isProd = originalIsProd;
    env.db.isConfigured = originalIsConfigured;
    healthRepository.pingDatabase = originalPing;
    prismaConfig.getPrismaClient = originalGetPrisma;
    await closeTestServer(server);
  }
});

test("LR-API-2. Security Headers (Helmet) & CORS Strict: đầy đủ header bảo mật và không mở '*' khi bật credentials", async () => {
  const originalIsProd = env.isProd;
  const originalIsConfigured = env.db.isConfigured;
  const originalPing = healthRepository.pingDatabase;

  env.isProd = true;
  env.db.isConfigured = true;
  healthRepository.pingDatabase = async () => ({ ok: true });

  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    const allowedOrigin = env.corsOrigins[0];
    const okRes = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: allowedOrigin },
    });

    assert.equal(okRes.status, 200);
    assert.equal(okRes.headers.get("x-powered-by"), null);
    assert.equal(okRes.headers.get("x-content-type-options"), "nosniff");
    assert.equal(okRes.headers.get("x-frame-options"), "SAMEORIGIN");
    assert.equal(okRes.headers.get("cross-origin-resource-policy"), "cross-origin");
    assert.equal(
      okRes.headers.get("strict-transport-security"),
      "max-age=15552000; includeSubDomains"
    );
    assert.equal(okRes.headers.get("access-control-allow-origin"), allowedOrigin);
    assert.notEqual(okRes.headers.get("access-control-allow-origin"), "*");
    assert.equal(okRes.headers.get("access-control-allow-credentials"), "true");

    const blockedRes = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: "https://untrusted-attacker.example" },
    });
    const blockedBody = await blockedRes.json();
    assert.equal(blockedRes.status, 403);
    assert.equal(blockedRes.headers.get("access-control-allow-origin"), null);
    assert.equal(blockedBody.meta?.code, "CORS_NOT_ALLOWED");
  } finally {
    env.isProd = originalIsProd;
    env.db.isConfigured = originalIsConfigured;
    healthRepository.pingDatabase = originalPing;
    await closeTestServer(server);
  }
});

test("LR-API-3. Rate Limit Auth & AI SSE trả HTTP 429 tiếng Việt thân thiện khi vượt ngưỡng và hỗ trợ tắt linh hoạt cho test", async () => {
  const originalAuthMax = env.rateLimit.authMax;

  // 3a. Auth rate limit trên /api/v1/auth/login (bật qua test override)
  env.rateLimit.authMax = 2;
  setGeneralRateLimitEnabledForTest(true);
  await resetGeneralRateLimitStore();

  const app = createApp();
  const mainSrv = await startTestServer(app);

  // 3b. AI SSE rate limit độc lập với burst = 2/phút để kiểm chứng 429 + toggle tắt
  const aiApp = express();
  const aiBurstLimiter = createAiRateLimiter({
    scope: "lr_ai_burst",
    guestPerMin: 2,
    guestPerDay: 10,
    guestConcurrent: 2,
  });
  aiApp.post("/api/v1/ai/consult", aiBurstLimiter, (_req, res) => {
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.end("event: done\ndata: {}\n\n");
  });
  aiApp.use(errorHandler);
  const aiSrv = await startTestServer(aiApp);

  try {
    // 2 lượt đầu đi qua Rate Limit (dừng ở validate body 400 -> không bị 429)
    for (let i = 0; i < 2; i += 1) {
      const r = await fetch(`${mainSrv.baseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      assert.equal(r.status, 400);
      assert.equal(r.headers.get("x-ratelimit-limit"), "2");
    }

    // Lượt thứ 3 vượt ngưỡng -> HTTP 429 + Retry-After + thông báo tiếng Việt thân thiện
    const authBlocked = await fetch(`${mainSrv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const authBlockedBody = await authBlocked.json();
    assert.equal(authBlocked.status, 429);
    assert.equal(authBlockedBody.success, false);
    assert.equal(authBlockedBody.meta?.code, "AUTH_RATE_LIMIT_EXCEEDED");
    assert.ok(Number(authBlocked.headers.get("retry-after")) >= 1);
    assert.match(authBlockedBody.message, /Quá nhiều yêu cầu xác thực/i);

    // Tắt override cho môi trường test -> không còn bị chặn 429
    setGeneralRateLimitEnabledForTest(false);
    const authBypassed = await fetch(`${mainSrv.baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(authBypassed.status, 400);

    // Kiểm chứng AI SSE Rate Limit: 2 lượt đầu trả SSE 200, lượt 3 trả HTTP 429 tiếng Việt
    for (let i = 0; i < 2; i += 1) {
      const aiOk = await fetch(`${aiSrv.baseUrl}/api/v1/ai/consult`, { method: "POST" });
      assert.equal(aiOk.status, 200);
      assert.equal(aiOk.headers.get("x-ratelimit-limit"), "2");
      await aiOk.text();
    }

    const aiBlocked = await fetch(`${aiSrv.baseUrl}/api/v1/ai/consult`, { method: "POST" });
    const aiBlockedBody = await aiBlocked.json();
    assert.equal(aiBlocked.status, 429);
    assert.equal(aiBlockedBody.success, false);
    assert.equal(aiBlockedBody.meta?.code, "AI_BURST_RATE_LIMIT");
    assert.ok(Number(aiBlocked.headers.get("retry-after")) >= 1);
    assert.match(aiBlockedBody.message, /quá nhanh|Vui lòng chờ/i);

    // Override tắt AI rate limit trong test -> lượt tiếp theo qua ngay 200
    setAiRateLimitEnabledForTest(false);
    const aiBypassed = await fetch(`${aiSrv.baseUrl}/api/v1/ai/consult`, { method: "POST" });
    assert.equal(aiBypassed.status, 200);
    await aiBypassed.text();
  } finally {
    env.rateLimit.authMax = originalAuthMax;
    setGeneralRateLimitEnabledForTest(null);
    setAiRateLimitEnabledForTest(null);
    await resetGeneralRateLimitStore();
    await resetAiRateLimitStore();
    await closeTestServer(mainSrv.server);
    await closeTestServer(aiSrv.server);
  }
});

test("LR-API-4. Global Error Handler ở production không bao giờ lộ stack trace hay chi tiết SQL / Prisma", async () => {
  const originalIsProd = env.isProd;
  const originalIsDev = env.isDev;

  const errApp = express();
  errApp.get("/err-unhandled", () => {
    const err = new Error("Fatal crash on postgresql://admin:TopSecret99@db.internal:5432/lpt");
    err.stack = "Error: Fatal crash\n    at secretFunction (/srv/app/src/services/auth.service.js:42:9)";
    throw err;
  });
  errApp.get("/err-sql", () => {
    const pgErr = new Error('relation "private_audit_secrets" does not exist in SELECT * FROM private_audit_secrets');
    pgErr.code = "42P01";
    pgErr.severity = "ERROR";
    pgErr.routine = "parserOpenTable";
    throw pgErr;
  });
  errApp.get("/err-prisma", () => {
    const pErr = new Error("PrismaClientKnownRequestError on table public.refresh_tokens");
    pErr.name = "PrismaClientKnownRequestError";
    pErr.code = "P2021";
    throw pErr;
  });
  errApp.use(notFoundHandler);
  errApp.use(errorHandler);

  const { server, baseUrl } = await startTestServer(errApp);

  try {
    env.isProd = true;
    env.isDev = false;

    const cases = [
      { path: "/err-unhandled", expectedCode: "INTERNAL_SERVER_ERROR" },
      { path: "/err-sql", expectedCode: "DATABASE_ERROR" },
      { path: "/err-prisma", expectedCode: "DATABASE_ERROR" },
    ];

    for (const item of cases) {
      const res = await fetch(`${baseUrl}${item.path}`);
      const body = await res.json();
      const serialized = JSON.stringify(body);

      assert.equal(res.status, 500);
      assert.equal(body.success, false);
      assert.equal(body.meta?.code, item.expectedCode);
      assert.equal(body.meta?.stack, undefined);
      assert.equal(serialized.includes("TopSecret99"), false);
      assert.equal(serialized.includes("secretFunction"), false);
      assert.equal(serialized.includes("private_audit_secrets"), false);
      assert.equal(serialized.includes("refresh_tokens"), false);
      assert.equal(serialized.includes("PrismaClient"), false);
    }
  } finally {
    env.isProd = originalIsProd;
    env.isDev = originalIsDev;
    await closeTestServer(server);
  }
});
