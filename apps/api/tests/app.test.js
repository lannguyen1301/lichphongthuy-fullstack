const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

process.env.NODE_ENV = "test";

const createApp = require("../src/app.js");
const ApiError = require("#utils/ApiError.js");
const asyncHandler = require("#utils/asyncHandler.js");
const healthRepository = require("#repositories/health.repository.js");
const env = require("#config/env.js");
const sharedEngines = require("@lichphongthuy/shared-engines");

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

test("1. GET /api/v1/health trả chuẩn cấu trúc JSON { success, data, message, meta } qua MVCS + Repository", async () => {
  const originalIsConfigured = env.db.isConfigured;
  const originalPing = healthRepository.pingDatabase;

  env.db.isConfigured = true;
  healthRepository.pingDatabase = async () => ({
    databaseName: "lichphongthuy_dev",
    serverVersion: "18.4",
    serverTime: "2026-12-25T15:00:00.000Z",
  });

  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: "http://localhost:5173" },
    });
    const body = await res.json();

    assert.equal(res.status, 200);
    assert.equal(res.headers.get("access-control-allow-origin"), "http://localhost:5173");
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.equal(body.success, true);
    assert.equal(body.data.service, "lichphongthuy-api");
    assert.equal(body.data.status, "up");
    assert.equal(body.data.database.status, "up");
    assert.equal(body.data.database.name, "lichphongthuy_dev");
    assert.equal(body.data.database.version, "18.4");
    assert.equal(typeof body.message, "string");
    assert.equal(typeof body.meta.timestamp, "string");
  } finally {
    env.db.isConfigured = originalIsConfigured;
    healthRepository.pingDatabase = originalPing;
    await closeTestServer(server);
  }
});

test("2. Route không tồn tại trả 404 theo chuẩn errorHandler", async () => {
  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    const res = await fetch(`${baseUrl}/api/v1/unknown-endpoint`);
    const body = await res.json();

    assert.equal(res.status, 404);
    assert.equal(body.success, false);
    assert.equal(body.data, null);
    assert.equal(body.meta.code, "ROUTE_NOT_FOUND");
  } finally {
    await closeTestServer(server);
  }
});

test("3. errorHandler xử lý JSON sai cú pháp (400), ApiError nghiệp vụ và mã lỗi PostgreSQL 23505 (409)", async () => {
  const express = require("express");
  const notFoundHandler = require("#middlewares/notFound.middleware.js");
  const errorHandler = require("#middlewares/error.middleware.js");

  const app = express();
  app.use(express.json());

  app.post("/test-json", (req, res) => res.json({ ok: true, body: req.body }));
  app.get(
    "/test-api-error",
    asyncHandler(async () => {
      throw ApiError.badRequest("Số điện thoại không hợp lệ", {
        code: "INVALID_PHONE",
        errors: [{ field: "phone", issue: "Phải đủ 10 chữ số" }],
      });
    })
  );
  app.get(
    "/test-pg-unique",
    asyncHandler(async () => {
      const pgErr = new Error("duplicate key value violates unique constraint");
      pgErr.code = "23505";
      throw pgErr;
    })
  );

  app.use(notFoundHandler);
  app.use(errorHandler);

  const { server, baseUrl } = await startTestServer(app);

  try {
    // 3a. Malformed JSON
    const badJsonRes = await fetch(`${baseUrl}/test-json`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{ broken_json: ",
    });
    const badJsonBody = await badJsonRes.json();
    assert.equal(badJsonRes.status, 400);
    assert.equal(badJsonBody.success, false);
    assert.equal(badJsonBody.meta.code, "INVALID_JSON_BODY");

    // 3b. ApiError
    const apiErrRes = await fetch(`${baseUrl}/test-api-error`);
    const apiErrBody = await apiErrRes.json();
    assert.equal(apiErrRes.status, 400);
    assert.equal(apiErrBody.success, false);
    assert.equal(apiErrBody.meta.code, "INVALID_PHONE");
    assert.equal(apiErrBody.meta.errors.length, 1);

    // 3c. PostgreSQL 23505 Unique Violation
    const pgErrRes = await fetch(`${baseUrl}/test-pg-unique`);
    const pgErrBody = await pgErrRes.json();
    assert.equal(pgErrRes.status, 409);
    assert.equal(pgErrBody.success, false);
    assert.equal(pgErrBody.meta.code, "DB_UNIQUE_VIOLATION");
  } finally {
    await closeTestServer(server);
  }
});

test("4. CORS chặn Origin lạ với mã 403 CORS_NOT_ALLOWED & Workspace liên kết được @lichphongthuy/shared-engines", async () => {
  assert.equal(typeof sharedEngines.SimEngine.analyzePhone, "function");
  assert.equal(typeof sharedEngines.KyMonEngine.buildChart, "function");

  const app = createApp();
  const { server, baseUrl } = await startTestServer(app);

  try {
    const res = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: "https://evil-site.example.com" },
    });
    const body = await res.json();
    assert.equal(res.status, 403);
    assert.equal(body.success, false);
    assert.equal(body.meta.code, "CORS_NOT_ALLOWED");
  } finally {
    await closeTestServer(server);
  }
});
