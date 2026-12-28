const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");
const { EventEmitter } = require("node:events");
const express = require("express");

process.env.NODE_ENV = "test";

const { SimEngine, PhiTinhEngine } = require("@lichphongthuy/shared-engines");
const env = require("#config/env.js");
const redisConfig = require("#config/redis.js");
const createApp = require("../src/app.js");
const cacheService = require("#services/cache.service.js");
const aiService = require("#services/ai/ai.service.js");
const reminderService = require("#services/reminder.service.js");
const aiSessionRepository = require("#repositories/aiSession.repository.js");
const tokenBlacklist = require("#utils/tokenBlacklist.js");
const { resolveClientIp, normalizeIp } = require("#utils/clientIp.js");
const {
  AI_ACQUIRE_LUA,
  AI_RELEASE_CONC_LUA,
  createAiRateLimiter,
  resetAiRateLimitStore,
} = require("#middlewares/aiRateLimit.middleware.js");
const {
  WINDOW_RATE_LIMIT_LUA,
  createRateLimiter,
  setGeneralRateLimitEnabledForTest,
  resetGeneralRateLimitStore,
} = require("#middlewares/rateLimit.middleware.js");
const { requireAuth, optionalAuth } = require("#middlewares/auth.middleware.js");
const errorHandler = require("#middlewares/error.middleware.js");
const { createTestKit } = require("./helpers/apiTestKit.js");

const kit = createTestKit("redis_rl");
const SKIP_DB = !kit.env.db.isConfigured
  ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env"
  : false;

/**
 * Fake Redis Engine thực thi trung thực giao thức ioredis (lazyConnect, TTL ms, GET/SET PX/DEL/EXISTS/PTTL/PING)
 * và thông dịch chính xác 3 Lua Script nguyên tử của dự án (AI_ACQUIRE_LUA, AI_RELEASE_CONC_LUA, WINDOW_RATE_LIMIT_LUA).
 */
function createFakeRedisClient({ initialStatus = "wait", failConnect = false } = {}) {
  const emitter = new EventEmitter();
  const kv = new Map(); // key -> { value: string, expiresAtMs: number | null }

  const metrics = {
    connectCalls: 0,
    quitCalls: 0,
    disconnectCalls: 0,
    getCalls: 0,
    setCalls: 0,
    evalAcquireCalls: 0,
    evalReleaseCalls: 0,
    evalWindowCalls: 0,
  };

  let status = initialStatus;
  let crashed = false;

  function assertHealthy() {
    if (crashed || status !== "ready") {
      const err = new Error("Connection is closed / ECONNRESET");
      err.code = "ECONNRESET";
      throw err;
    }
  }

  function readEntry(key) {
    const entry = kv.get(key);
    if (!entry) return null;
    if (entry.expiresAtMs !== null && entry.expiresAtMs <= Date.now()) {
      kv.delete(key);
      return null;
    }
    return entry;
  }

  function pttlSync(key) {
    const entry = readEntry(key);
    if (!entry) return -2;
    if (entry.expiresAtMs === null) return -1;
    return Math.max(1, entry.expiresAtMs - Date.now());
  }

  function incrSync(key) {
    const entry = readEntry(key);
    const nextVal = (entry ? Number(entry.value) || 0 : 0) + 1;
    kv.set(key, {
      value: String(nextVal),
      expiresAtMs: entry ? entry.expiresAtMs : null,
    });
    return nextVal;
  }

  function pexpireSync(key, ttlMs) {
    const entry = readEntry(key);
    if (!entry) return 0;
    entry.expiresAtMs = Date.now() + Number(ttlMs);
    return 1;
  }

  const client = Object.assign(emitter, {
    metrics,
    kv,
    async connect() {
      metrics.connectCalls += 1;
      if (failConnect || crashed) {
        status = "reconnecting";
        const err = new Error("connect ECONNREFUSED 127.0.0.1:6379");
        err.code = "ECONNREFUSED";
        emitter.emit("error", err);
        throw err;
      }
      status = "ready";
      emitter.emit("ready");
    },
    async quit() {
      metrics.quitCalls += 1;
      status = "end";
      return "OK";
    },
    disconnect() {
      metrics.disconnectCalls += 1;
      status = "end";
    },
    async ping() {
      assertHealthy();
      return "PONG";
    },
    async get(key) {
      assertHealthy();
      metrics.getCalls += 1;
      const entry = readEntry(key);
      return entry ? entry.value : null;
    },
    async set(key, value, mode, ttlMs) {
      assertHealthy();
      metrics.setCalls += 1;
      const expiresAtMs =
        String(mode || "").toUpperCase() === "PX" ? Date.now() + Number(ttlMs) : null;
      kv.set(key, { value: String(value), expiresAtMs });
      return "OK";
    },
    async del(...keys) {
      assertHealthy();
      let deleted = 0;
      for (const k of keys.flat()) {
        if (kv.delete(k)) deleted += 1;
      }
      return deleted;
    },
    async exists(key) {
      assertHealthy();
      return readEntry(key) ? 1 : 0;
    },
    async pttl(key) {
      assertHealthy();
      return pttlSync(key);
    },
    async eval(script, numKeys, ...args) {
      assertHealthy();
      const keys = args.slice(0, numKeys);
      const argv = args.slice(numKeys);

      if (script === WINDOW_RATE_LIMIT_LUA) {
        metrics.evalWindowCalls += 1;
        const key = keys[0];
        const windowMs = Number(argv[0]);
        const current = incrSync(key);
        if (current === 1) {
          pexpireSync(key, windowMs);
        }
        let pttl = pttlSync(key);
        if (!pttl || pttl < 0) {
          pexpireSync(key, windowMs);
          pttl = windowMs;
        }
        return [current, pttl];
      }

      if (script === AI_ACQUIRE_LUA) {
        metrics.evalAcquireCalls += 1;
        const [gKey, cKey, mKey, dKey] = keys;
        const maxGlobal = Number(argv[0]);
        const maxConc = Number(argv[1]);
        const maxMin = Number(argv[2]);
        const maxDay = Number(argv[3]);
        const dayTtlMs = Number(argv[4]);
        const concLeaseMs = Number(argv[5]);
        const minWindowMs = Number(argv[6]);

        const gVal = Number(readEntry(gKey)?.value || "0");
        if (gVal >= maxGlobal) {
          const pttl = pttlSync(gKey);
          return [0, 1, pttl > 0 ? Math.ceil(pttl / 1000) : 3600, 0, 0];
        }

        const cVal = Number(readEntry(cKey)?.value || "0");
        if (cVal >= maxConc) {
          const pttl = pttlSync(cKey);
          return [0, 2, pttl > 0 ? Math.min(15, Math.ceil(pttl / 1000)) : 5, 0, 0];
        }

        const mVal = Number(readEntry(mKey)?.value || "0");
        if (mVal >= maxMin) {
          const pttl = pttlSync(mKey);
          return [0, 3, pttl > 0 ? Math.ceil(pttl / 1000) : 60, 0, 0];
        }

        const dVal = Number(readEntry(dKey)?.value || "0");
        if (dVal >= maxDay) {
          const pttl = pttlSync(dKey);
          return [0, 4, pttl > 0 ? Math.ceil(pttl / 1000) : 3600, 0, 0];
        }

        const nextG = incrSync(gKey);
        if (nextG === 1 || pttlSync(gKey) < 0) pexpireSync(gKey, dayTtlMs);

        incrSync(cKey);
        pexpireSync(cKey, concLeaseMs);

        const nextM = incrSync(mKey);
        if (nextM === 1 || pttlSync(mKey) < 0) pexpireSync(mKey, minWindowMs);

        const nextD = incrSync(dKey);
        if (nextD === 1 || pttlSync(dKey) < 0) pexpireSync(dKey, dayTtlMs);

        return [1, 0, 0, Math.max(0, maxMin - nextM), Math.max(0, maxDay - nextD)];
      }

      if (script === AI_RELEASE_CONC_LUA) {
        metrics.evalReleaseCalls += 1;
        const cKey = keys[0];
        const cur = Number(readEntry(cKey)?.value || "0");
        if (cur <= 1) {
          kv.delete(cKey);
          return 0;
        }
        const entry = readEntry(cKey);
        kv.set(cKey, { value: String(cur - 1), expiresAtMs: entry.expiresAtMs });
        return cur - 1;
      }

      throw new Error("Unsupported Lua script in FakeRedisClient");
    },
    simulateCrash() {
      crashed = true;
      status = "reconnecting";
      const err = new Error("Redis socket lost");
      err.code = "ECONNRESET";
      emitter.emit("error", err);
    },
    simulateReconnect() {
      crashed = false;
      status = "ready";
      emitter.emit("ready");
    },
  });

  Object.defineProperty(client, "status", {
    get() {
      return status;
    },
    enumerable: true,
    configurable: true,
  });

  return client;
}

function startCustomServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${server.address().port}`,
      });
    });
  });
}

function closeCustomServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

const createdSessionIds = [];
const createdCacheHashes = [];

test.before(async () => {
  if (!SKIP_DB) {
    await kit.start();
  }
});

test.after(async () => {
  setGeneralRateLimitEnabledForTest(null);
  await resetGeneralRateLimitStore();
  await resetAiRateLimitStore();
  await tokenBlacklist.clearAll();
  cacheService.clearMemoryCaches();
  redisConfig.setRedisClientForTest(null);
  await redisConfig.closeRedis();

  if (!SKIP_DB) {
    const prisma = kit.prisma();
    if (createdSessionIds.length > 0) {
      await prisma.aiSession.deleteMany({ where: { id: { in: createdSessionIds } } });
    }
    if (createdCacheHashes.length > 0) {
      await prisma.aiResponseCache.deleteMany({
        where: { inputHash: { in: createdCacheHashes } },
      });
    }
    await kit.cleanup();
  }
});

test("R5.2-1. Singleton Redis Manager: tự kích hoạt connect() nền khi lazyConnect=true, fallback mượt và closeRedis() gọi đúng quit() vs disconnect()", async () => {
  // 1. Khi Redis sẵn sàng: status từ "wait" -> connect() nền -> "ready", closeRedis() gọi quit()
  let readyFake = null;
  const managerUp = redisConfig.createRedisManager({
    enabled: true,
    silent: true,
    clientFactory: () => {
      readyFake = createFakeRedisClient({ initialStatus: "wait", failConnect: false });
      return readyFake;
    },
  });

  const client1 = managerUp.ensureRedisClient();
  assert.ok(client1);
  // connect() đã được kích hoạt chủ động không chặn luồng
  await new Promise((r) => setImmediate(r));
  assert.equal(readyFake.metrics.connectCalls, 1);
  assert.equal(readyFake.status, "ready");
  assert.equal(managerUp.getReadyRedis(), readyFake);

  const healthUp = await managerUp.getRedisHealth();
  assert.equal(healthUp.status, "up");
  assert.equal(healthUp.driver, "redis");
  assert.equal(typeof healthUp.latencyMs, "number");

  await managerUp.closeRedis();
  assert.equal(readyFake.metrics.quitCalls, 1, "Khi đang ready phải đóng bằng quit()");
  assert.equal(readyFake.metrics.disconnectCalls, 0);

  // 2. Khi Redis từ chối kết nối (ECONNREFUSED): không văng lỗi, getReadyRedis() trả null, closeRedis() gọi disconnect() hủy retry timer
  let downFake = null;
  const managerDown = redisConfig.createRedisManager({
    enabled: true,
    silent: true,
    clientFactory: () => {
      downFake = createFakeRedisClient({ initialStatus: "wait", failConnect: true });
      return downFake;
    },
  });

  managerDown.ensureRedisClient();
  await new Promise((r) => setImmediate(r));
  assert.equal(downFake.metrics.connectCalls, 1);
  assert.equal(downFake.status, "reconnecting");
  assert.equal(managerDown.getReadyRedis(), null);

  const healthFallback = await managerDown.getRedisHealth();
  assert.equal(healthFallback.status, "fallback_memory");
  assert.equal(healthFallback.driver, "memory");

  await managerDown.closeRedis();
  assert.equal(downFake.metrics.quitCalls, 0);
  assert.equal(
    downFake.metrics.disconnectCalls,
    1,
    "Khi chưa ready/reconnecting phải gọi disconnect() thay vì quit() để không treo tiến trình"
  );
});

test("R5.2-2. trust proxy & resolveClientIp: chống giả mạo X-Forwarded-For khi trustProxy=false, giải mã chuẩn sau Nginx khi trustProxy=1", async () => {
  assert.equal(normalizeIp("::ffff:203.0.113.45"), "203.0.113.45");
  assert.equal(resolveClientIp({ ip: "::ffff:127.0.0.1" }), "127.0.0.1");
  // Mock req trần không qua Express dù có gắn X-Forwarded-For giả cũng KHÔNG được tự tin tưởng
  assert.equal(
    resolveClientIp({
      headers: { "x-forwarded-for": "8.8.8.8" },
      socket: { remoteAddress: "::ffff:10.0.0.5" },
    }),
    "10.0.0.5"
  );

  // 1. App tắt trust proxy (mặc định local/direct): kẻ tấn công đổi X-Forwarded-For liên tục vẫn bị tính chung 1 IP socket
  const directApp = express();
  directApp.set("trust proxy", false);
  const strictIpLimiter = createRateLimiter({
    scope: "test_spoof",
    windowMs: 60_000,
    max: 2,
    enabled: true,
    code: "AUTH_RATE_LIMIT_EXCEEDED",
  });
  directApp.post("/login-probe", strictIpLimiter, (req, res) => {
    res.json({ ok: true, ip: resolveClientIp(req) });
  });
  directApp.use(errorHandler);

  const directSrv = await startCustomServer(directApp);
  try {
    const r1 = await fetch(`${directSrv.baseUrl}/login-probe`, {
      method: "POST",
      headers: { "X-Forwarded-For": "1.1.1.1" },
    });
    const r2 = await fetch(`${directSrv.baseUrl}/login-probe`, {
      method: "POST",
      headers: { "X-Forwarded-For": "2.2.2.2" },
    });
    const r3 = await fetch(`${directSrv.baseUrl}/login-probe`, {
      method: "POST",
      headers: { "X-Forwarded-For": "3.3.3.3" },
    });

    assert.equal(r1.status, 200);
    assert.equal((await r1.json()).ip, "127.0.0.1");
    assert.equal(r2.status, 200);
    assert.equal(r3.status, 429, "Giả mạo X-Forwarded-For không được phép vượt Rate Limit");
    assert.ok(Number(r3.headers.get("retry-after")) >= 1);
  } finally {
    await closeCustomServer(directSrv.server);
    await resetGeneralRateLimitStore();
  }

  // 2. App bật trust proxy = 1 (sau 1 lớp Nginx ở Production): tách đúng bucket theo IP khách thực
  const proxyApp = express();
  proxyApp.set("trust proxy", 1);
  const proxyLimiter = createRateLimiter({
    scope: "test_nginx",
    windowMs: 60_000,
    max: 1,
    enabled: true,
    code: "AUTH_RATE_LIMIT_EXCEEDED",
  });
  proxyApp.post("/login-probe", proxyLimiter, (req, res) => {
    res.json({ ok: true, ip: resolveClientIp(req) });
  });
  proxyApp.use(errorHandler);

  const proxySrv = await startCustomServer(proxyApp);
  try {
    // Client A gọi lần 1 -> 200, lần 2 (dù qua dạng ::ffff:) -> 429
    const a1 = await fetch(`${proxySrv.baseUrl}/login-probe`, {
      method: "POST",
      headers: { "X-Forwarded-For": "203.0.113.10" },
    });
    assert.equal(a1.status, 200);
    assert.equal((await a1.json()).ip, "203.0.113.10");

    const a2 = await fetch(`${proxySrv.baseUrl}/login-probe`, {
      method: "POST",
      headers: { "X-Forwarded-For": "::ffff:203.0.113.10" },
    });
    assert.equal(a2.status, 429);

    // Client B khác IP thực -> vẫn vào bình thường 200 (không bị kẹt chung IP Nginx 127.0.0.1!)
    const b1 = await fetch(`${proxySrv.baseUrl}/login-probe`, {
      method: "POST",
      headers: { "X-Forwarded-For": "198.51.100.77" },
    });
    assert.equal(b1.status, 200);
    assert.equal((await b1.json()).ip, "198.51.100.77");
  } finally {
    await closeCustomServer(proxySrv.server);
    await resetGeneralRateLimitStore();
  }
});

test("R5.2-3. Single-Flight Anti-Stampede, dọn sạch inFlightMap trong finally khi lỗi & Bounded Memory LRU eviction", async () => {
  const localCache = cacheService.createCacheService({
    getReadyRedis: () => null,
    memoryMaxEntries: 12,
  });

  // 1. Bắn 25 request đồng thời vào cùng 1 key khi cache trống -> computeFn chỉ chạy đúng 1 lần
  let computeCount = 0;
  const key = "lpt:v2:cache:div:test:stampede";
  const results = await Promise.all(
    Array.from({ length: 25 }, () =>
      localCache.remember(key, { ttlSeconds: 60 }, async () => {
        computeCount += 1;
        await new Promise((r) => setTimeout(r, 25));
        return { score: 95, nested: { label: "Đại Cát" } };
      })
    )
  );

  assert.equal(computeCount, 1, "Single-Flight phải hợp nhất 25 request đồng thời thành 1 lần tính");
  assert.equal(localCache.getInFlightCount(), 0);
  // Đảm bảo bản sao độc lập (sửa kết quả trả về không làm bẩn bản trong cache)
  results[0].nested.label = "Bị Sửa Bên Ngoài";
  const cachedAfterMutate = await localCache.getJson(key);
  assert.equal(cachedAfterMutate.nested.label, "Đại Cát");

  // 2. Khi computeFn ném lỗi -> finally bắt buộc xóa key khỏi inFlightMap để lượt sau gọi lại được
  const errKey = "lpt:v2:cache:div:test:error_cleanup";
  await assert.rejects(
    () =>
      localCache.remember(errKey, { ttlSeconds: 60 }, async () => {
        throw new Error("Engine transient error");
      }),
    /Engine transient error/
  );
  assert.equal(
    localCache.getInFlightCount(),
    0,
    "inFlightMap phải được dọn sạch trong khối finally sau khi Promise reject"
  );

  const recovered = await localCache.remember(errKey, { ttlSeconds: 60 }, async () => ({
    recovered: true,
  }));
  assert.deepEqual(recovered, { recovered: true });

  // 3. Bounded Memory LRU giới hạn đúng số phần tử tối đa (12)
  localCache.clearMemoryCaches();
  for (let i = 1; i <= 18; i += 1) {
    await localCache.setJson(`lpt:v2:lru:${i}`, { idx: i }, { ttlSeconds: 120, jitter: false });
  }
  assert.equal(localCache._pools.divination.size(), 12);
  assert.equal(await localCache.getJson("lpt:v2:lru:1"), null, "Phần tử cũ nhất phải bị evict");
  assert.deepEqual(await localCache.getJson("lpt:v2:lru:18"), { idx: 18 });
});

test("R5.2-4. Express 4 Async Middleware Safety (try/catch -> next(err)) & Idempotency cờ released của Lua Release aiRateLimit", async () => {
  const fakeRedis = createFakeRedisClient({ initialStatus: "ready" });

  // 1. Kiểm tra Lua Release của aiRateLimit chỉ chạy ĐÚNG 1 LẦN dù response phát cả finish lẫn close
  const aiLimiter = createAiRateLimiter({
    scope: "idem_test",
    getReadyRedis: () => fakeRedis,
    globalPerDay: 50,
    userPerMin: 10,
    userPerDay: 20,
    userConcurrent: 1,
  });

  const listeners = {};
  const headers = {};
  const fakeReq = { user: { id: "u-idem-1", role: "user" }, ip: "127.0.0.1" };
  const fakeRes = {
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    on(ev, fn) {
      listeners[ev] = listeners[ev] || [];
      listeners[ev].push(fn);
    },
  };

  let nextErr = "not_called";
  await aiLimiter(fakeReq, fakeRes, (err) => {
    nextErr = err || null;
  });

  assert.equal(nextErr, null);
  assert.equal(fakeRedis.metrics.evalAcquireCalls, 1);
  assert.equal(headers["x-ratelimit-remaining-minute"], "9");

  // Phát cả sự kiện finish VÀ close như Node http.ServerResponse thực tế
  for (const fn of listeners.finish || []) fn();
  for (const fn of listeners.close || []) fn();
  await new Promise((r) => setImmediate(r));

  assert.equal(
    fakeRedis.metrics.evalReleaseCalls,
    1,
    "Cờ idempotency released phải chặn gọi đúp AI_RELEASE_CONC_LUA khi finish và close cùng nổ"
  );

  // 2. Kiểm tra an toàn Express 4 khi async middleware gặp lỗi bất ngờ -> chuyển vào errorHandler trả 500 JSON, không treo request
  const errApp = express();
  const brokenLimiter = createRateLimiter({
    scope: "broken",
    enabled: true,
    keyStrategy: () => {
      throw new Error("Unexpected keyStrategy failure");
    },
  });
  errApp.get("/boom-rl", brokenLimiter, (_req, res) => res.json({ ok: true }));
  errApp.get(
    "/boom-auth",
    (req, _res, next) => {
      // Gắn req.get ném lỗi bất ngờ để kiểm chứng try/catch trong requireAuth & optionalAuth
      req.get = () => {
        throw new Error("Unexpected header reader failure");
      };
      next();
    },
    requireAuth,
    (_req, res) => res.json({ ok: true })
  );
  errApp.get(
    "/boom-opt-auth",
    (req, _res, next) => {
      req.get = () => {
        throw new Error("Unexpected optionalAuth failure");
      };
      next();
    },
    optionalAuth,
    (_req, res) => res.json({ ok: true })
  );
  errApp.use(errorHandler);

  const srv = await startCustomServer(errApp);
  try {
    for (const p of ["/boom-rl", "/boom-auth", "/boom-opt-auth"]) {
      const r = await fetch(`${srv.baseUrl}${p}`);
      assert.equal(r.status, 500);
      const body = await r.json();
      assert.equal(body.success, false);
      assert.equal(body.meta.code, "INTERNAL_SERVER_ERROR");
    }
  } finally {
    await closeCustomServer(srv.server);
  }
});

test(
  "R5.2-5. Cache Tra cứu (SIM, Kỳ Môn, Phi Tinh) trên Redis: Zero PII Leakage chéo giữa 2 User, gộp định dạng SĐT & tự đổi hash ngay khi sửa Profile",
  { skip: SKIP_DB },
  async () => {
    const fakeRedis = createFakeRedisClient({ initialStatus: "ready" });
    redisConfig.setRedisClientForTest(fakeRedis);
    cacheService.clearMemoryCaches();

    const userA = await kit.createUser({ fullName: "Nguyễn Bí Mật Chủ A" });
    const userB = await kit.createUser({ fullName: "Trần Độc Lập B" });

    // Tạo hồ sơ người thân có tên nhạy cảm cho User A
    const memberRes = await kit.request("POST", "/family-members", {
      token: userA.token,
      body: {
        fullName: "Phạm Thị Riêng Tư Tuyệt Đối",
        relation: "Vợ/Chồng",
        birthDate: "1996-09-22",
        birthHourKnown: true,
        birthHourKey: "ty_snake",
        gender: "female",
      },
    });
    assert.equal(memberRes.status, 201);
    const secretMemberId = memberRes.body.data.familyMember.id;

    // Đếm số lần thực chạy SimEngine & PhiTinhEngine
    let simEngineRuns = 0;
    let phitinhHouseRuns = 0;
    const origAnalyzePhone = SimEngine.analyzePhone;
    const origBuildHouse = PhiTinhEngine.buildHouseChart;
    SimEngine.analyzePhone = function (...args) {
      simEngineRuns += 1;
      return origAnalyzePhone.apply(this, args);
    };
    PhiTinhEngine.buildHouseChart = function (...args) {
      phitinhHouseRuns += 1;
      return origBuildHouse.apply(this, args);
    };

    try {
      // 1. User A tra SIM & Phi Tinh Nhà theo familyMemberId
      const simA = await kit.request("POST", "/sim/analyze", {
        token: userA.token,
        body: {
          phone: "0914.913.187",
          career: "invest",
          familyMemberId: secretMemberId,
        },
      });
      assert.equal(simA.status, 200);
      assert.equal(simA.body.data.personalization.subject.fullName, "Phạm Thị Riêng Tư Tuyệt Đối");
      assert.equal(simEngineRuns, 1);

      const houseA = await kit.request("POST", "/phitinh/house-chart", {
        token: userA.token,
        body: {
          degree: 180,
          period: 9,
          annualYear: 2026,
          familyMemberId: secretMemberId,
        },
      });
      assert.equal(houseA.status, 200);
      assert.equal(
        houseA.body.data.chart.userCungPhi.name,
        "Phạm Thị Riêng Tư Tuyệt Đối",
        "Caller A vẫn nhận đúng tên người thân của mình trên response"
      );
      assert.equal(phitinhHouseRuns, 1);

      // Kiểm tra trực tiếp toàn bộ chuỗi JSON đang nằm trong Redis: TUYỆT ĐỐI KHÔNG chứa PII của User A!
      assert.ok(fakeRedis.kv.size >= 2);
      for (const [rKey, entry] of fakeRedis.kv.entries()) {
        assert.equal(
          entry.value.includes("Phạm Thị Riêng Tư Tuyệt Đối"),
          false,
          `Key ${rKey} trong Redis không được chứa họ tên người dùng`
        );
        assert.equal(
          entry.value.includes(secretMemberId),
          false,
          `Key ${rKey} trong Redis không được chứa UUID familyMemberId`
        );
        assert.equal(entry.value.includes(userA.user.id), false);
      }

      // 2. User B tra cùng SĐT (nhưng viết dạng +84) và truyền birthInfo trùng ngày giờ sinh -> TRÚNG CACHE Toán học nhưng ZERO PII của A!
      const simB = await kit.request("POST", "/sim/analyze", {
        token: userB.token,
        body: {
          phone: "+84 914 913 187",
          career: "invest",
          birthInfo: {
            fullName: "Khách Xem Nhanh B",
            birthDate: "1996-09-22",
            birthHourKnown: true,
            birthHourKey: "ty_snake",
            gender: "female",
          },
        },
      });
      assert.equal(simB.status, 200);
      assert.equal(simEngineRuns, 1, "Định dạng +84 914 913 187 phải trúng Cache Redis đã tính");
      assert.equal(simB.body.data.analysis.input, "+84 914 913 187");
      assert.equal(simB.body.data.personalization.source, "birth_info");
      assert.equal(simB.body.data.personalization.subject.fullName, "Khách Xem Nhanh B");
      assert.equal(JSON.stringify(simB.body).includes("Phạm Thị Riêng Tư Tuyệt Đối"), false);
      assert.equal(JSON.stringify(simB.body).includes(secretMemberId), false);

      const houseB = await kit.request("POST", "/phitinh/house-chart", {
        token: userB.token,
        body: {
          degree: 180,
          period: 9,
          annualYear: 2026,
          birthInfo: {
            fullName: "Khách Xem Nhanh B",
            birthDate: "1996-09-22",
            gender: "female",
          },
        },
      });
      assert.equal(houseB.status, 200);
      assert.equal(phitinhHouseRuns, 1, "Tinh bàn nhà ở phải trúng Cache Redis");
      assert.equal(
        houseB.body.data.chart.userCungPhi.name,
        "Khách Xem Nhanh B",
        "chart.userCungPhi.name của User B không được dính tên của User A"
      );

      // 3. Chống IDOR vẫn chạy TRƯỚC Cache: User B cố truyền secretMemberId của User A -> 404 ngay cả khi dữ liệu đã có trong Cache!
      const idorBlocked = await kit.request("POST", "/sim/analyze", {
        token: userB.token,
        body: {
          phone: "0914913187",
          career: "invest",
          familyMemberId: secretMemberId,
        },
      });
      assert.equal(idorBlocked.status, 404);
      assert.equal(idorBlocked.body.meta.code, "FAMILY_MEMBER_NOT_FOUND");

      // 4. User A cập nhật ngày sinh mới trong /profile -> gọi useMyProfile nhận ngay Dụng Thần mới, không dính cache cũ
      await kit.request("PATCH", "/profile", {
        token: userA.token,
        body: {
          birthDate: "1990-01-20",
          birthHourKnown: true,
          birthHourKey: "ty",
          gender: "male",
        },
      });
      const beforeUpdateSim = await kit.request("POST", "/sim/analyze", {
        token: userA.token,
        body: { phone: "0914913187", useMyProfile: true },
      });
      assert.equal(beforeUpdateSim.status, 200);
      const oldBirthEcho = beforeUpdateSim.body.data.personalization.subject.birthDate;

      await kit.request("PATCH", "/profile", {
        token: userA.token,
        body: {
          birthDate: "1994-06-18",
          birthHourKnown: true,
          birthHourKey: "mao",
          gender: "male",
        },
      });
      const afterUpdateSim = await kit.request("POST", "/sim/analyze", {
        token: userA.token,
        body: { phone: "0914913187", useMyProfile: true },
      });
      assert.equal(afterUpdateSim.status, 200);
      assert.notEqual(
        afterUpdateSim.body.data.personalization.subject.birthDate,
        oldBirthEcho,
        "Sửa ngày sinh ở /profile phải phản ánh tức thì trên kết quả tra cứu SIM"
      );

      // 5. Kỳ Môn /chart & /match-phone hoạt động chuẩn với async/await và trúng cache Redis
      const km1 = await kit.request("POST", "/kymon/match-phone", {
        body: { date: "2026-03-15", hour: 10, minute: 0, phone: "0914.681.913" },
      });
      const km2 = await kit.request("POST", "/kymon/match-phone", {
        body: { date: "2026-03-15", hour: 10, minute: 0, phone: "+84 914 681 913" },
      });
      assert.equal(km1.status, 200);
      assert.equal(km2.status, 200);
      assert.equal(km2.body.data.phoneMatch.tail4, "1913");
      assert.equal(km2.body.data.phoneMatch.simAnalysis.input, "+84 914 681 913");
    } finally {
      SimEngine.analyzePhone = origAnalyzePhone;
      PhiTinhEngine.buildHouseChart = origBuildHouse;
      redisConfig.setRedisClientForTest(null);
      cacheService.clearMemoryCaches();
    }
  }
);

test(
  "R5.2-6. AI Response Cache 2 tầng (L1 Redis + L2 PostgreSQL + Backfill) & Cronjob dọn ai_response_cache hết hạn",
  { skip: SKIP_DB },
  async () => {
    const fakeRedis = createFakeRedisClient({ initialStatus: "ready" });
    redisConfig.setRedisClientForTest(fakeRedis);
    cacheService.clearMemoryCaches();
    await resetAiRateLimitStore();

    const user = await kit.createUser({ fullName: "Kiểm Thử AI L1 L2" });
    const question = `Luận giải Bát Cực kiểm thử L1 L2 ${crypto.randomUUID()}`;

    try {
      // 1. Mở phiên 1 (Miss cả L1 & L2) -> ghi cả L2 PostgreSQL lẫn L1 Redis
      const prep1 = await aiService.prepareConsultSession(
        {
          feature: "sim",
          question,
          contextInput: { phone: "0914913187", career: "tech", elementSystem: "lacthu" },
        },
        user.user.id
      );
      createdSessionIds.push(prep1.session.id);
      assert.equal(prep1.cachedHit, null);
      assert.ok(prep1.cacheInputHash);
      createdCacheHashes.push(prep1.cacheInputHash);

      await aiService.executeConsultSse(prep1, {
        emitEvent: () => {},
        signal: new AbortController().signal,
      });

      const l1Key = cacheService.buildAiCacheKey(prep1.cacheInputHash);
      assert.equal(await fakeRedis.exists(l1Key), 1, "Sau khi stream xong phải ghi ngay lên L1 Redis");

      // 2. Lượt 2: Trúng trực tiếp L1 Redis mà KHÔNG cần đọc findValidCache của L2 PostgreSQL
      let l2ReadCalled = 0;
      const origFindValid = aiSessionRepository.findValidCache;
      aiSessionRepository.findValidCache = async (...args) => {
        l2ReadCalled += 1;
        return origFindValid(...args);
      };

      try {
        const prep2 = await aiService.prepareConsultSession(
          {
            feature: "sim",
            question,
            contextInput: { phone: "+84 914 913 187", career: "tech", elementSystem: "lacthu" },
          },
          user.user.id
        );
        createdSessionIds.push(prep2.session.id);
        assert.ok(prep2.cachedHit, "Phải trúng Cache L1");
        assert.equal(prep2.cachedHit.cacheLayer, "L1");
        assert.equal(l2ReadCalled, 0, "L1 Hit không được tốn truy vấn SELECT xuống L2 PostgreSQL");

        // 3. Xóa key trên L1 Redis (mô phỏng Redis vừa evict/flush) -> Lượt 3 đọc L2 PostgreSQL & tự động Backfill ngược lên L1!
        await fakeRedis.del(l1Key);
        assert.equal(await fakeRedis.exists(l1Key), 0);

        const prep3 = await aiService.prepareConsultSession(
          {
            feature: "sim",
            question,
            contextInput: { phone: "0914.913.187", career: "tech", elementSystem: "lacthu" },
          },
          user.user.id
        );
        createdSessionIds.push(prep3.session.id);
        assert.ok(prep3.cachedHit, "Khi mất L1 phải trúng L2 PostgreSQL");
        assert.equal(prep3.cachedHit.cacheLayer, "L2");
        assert.equal(l2ReadCalled, 1);
        assert.equal(
          await fakeRedis.exists(l1Key),
          1,
          "Sau khi trúng L2 PostgreSQL phải tự động backfill lại lên L1 Redis"
        );
      } finally {
        aiSessionRepository.findValidCache = origFindValid;
      }

      // 4. Kiểm tra Cronjob runTokenCleanupJob dọn đúng bản ghi ai_response_cache đã hết hạn trên PostgreSQL 18
      const expiredHash = crypto.createHash("sha256").update(`expired-${crypto.randomUUID()}`).digest("hex");
      createdCacheHashes.push(expiredHash);
      await kit.prisma().aiResponseCache.create({
        data: {
          feature: "sim",
          inputHash: expiredHash,
          responseText: "Bản ghi cache cũ đã quá hạn 72h",
          modelName: "mock-v2",
          hitCount: 3,
          expiresAt: new Date(Date.now() - 3600 * 1000),
        },
      });

      const cleanupStats = await reminderService.runTokenCleanupJob();
      assert.ok(cleanupStats.deletedAiCacheEntries >= 1);

      const expiredAfter = await kit
        .prisma()
        .aiResponseCache.findUnique({ where: { inputHash: expiredHash } });
      const activeAfter = await kit
        .prisma()
        .aiResponseCache.findUnique({ where: { inputHash: prep1.cacheInputHash } });
      assert.equal(expiredAfter, null, "Dòng ai_response_cache hết hạn phải được dọn sạch");
      assert.notEqual(activeAfter, null, "Dòng ai_response_cache còn hạn phải được giữ nguyên");
    } finally {
      redisConfig.setRedisClientForTest(null);
      cacheService.clearMemoryCaches();
    }
  }
);

test(
  "R5.2-7. Token Blacklist xuyên worker qua Redis, Graceful Fallback khi Redis sập đột ngột & General Rate Limiters trên Route thật",
  { skip: SKIP_DB },
  async () => {
    const fakeRedis = createFakeRedisClient({ initialStatus: "ready" });
    redisConfig.setRedisClientForTest(fakeRedis);

    try {
      // 1. Health endpoint phản ánh đúng trạng thái Redis = "up"
      const hUp = await kit.request("GET", "/health");
      assert.equal(hUp.status, 200);
      assert.equal(hUp.body.data.redis.status, "up");
      assert.equal(hUp.body.data.redis.driver, "redis");

      // 2. Đăng nhập -> Logout ghi jti lên Redis -> Xóa L0 Memory (mô phỏng request rơi sang worker PM2 số 2) -> vẫn bị chặn 401 ACCESS_TOKEN_REVOKED!
      const uniqueEmail = `redis_bl_${crypto.randomUUID()}@profile-test.lichphongthuy.local`;
      const regRes = await kit.request("POST", "/auth/register", {
        body: {
          email: uniqueEmail,
          password: "Password123!",
          fullName: "Kiểm Thử Blacklist Redis",
        },
      });
      assert.equal(regRes.status, 201);
      const { accessToken, refreshToken } = regRes.body.data.tokens;
      const createdUserId = regRes.body.data.user.id;

      try {
        const logoutRes = await kit.request("POST", "/auth/logout", {
          token: accessToken,
          body: { refreshToken },
        });
        assert.equal(logoutRes.status, 200);

        // Xóa riêng L0 Memory Map nhưng giữ nguyên Redis Store
        await tokenBlacklist.clearAll({ memoryOnly: true });

        const meOnWorker2 = await kit.request("GET", "/auth/me", {
          token: accessToken,
        });
        assert.equal(meOnWorker2.status, 401);
        assert.equal(
          meOnWorker2.body.meta.code,
          "ACCESS_TOKEN_REVOKED",
          "Worker PM2 khác không có L0 Memory vẫn phải chặn được Access Token đã logout nhờ Redis Blacklist"
        );
      } finally {
        await kit.prisma().user.delete({ where: { id: createdUserId } }).catch(() => {});
      }

      // 3. Mô phỏng Redis SẬP ĐỘT NGỘT (ECONNRESET) ngay khi server đang chạy -> không route nào văng 500!
      fakeRedis.simulateCrash();

      const hFallback = await kit.request("GET", "/health");
      assert.equal(hFallback.status, 200);
      assert.equal(hFallback.body.data.status, "up");
      assert.equal(hFallback.body.data.redis.status, "fallback_memory");

      const simDuringOutage = await kit.request("POST", "/sim/analyze", {
        body: { phone: "0914681913" },
      });
      assert.equal(simDuringOutage.status, 200);

      const kymonDuringOutage = await kit.request("POST", "/kymon/chart", {
        body: { date: "2026-03-15", hour: 10, minute: 0 },
      });
      assert.equal(kymonDuringOutage.status, 200);

      // Khôi phục Redis -> tự động quay lại Redis Store
      fakeRedis.simulateReconnect();
      const hRecovered = await kit.request("GET", "/health");
      assert.equal(hRecovered.body.data.redis.status, "up");

      // 4. Bật General Rate Limiter trên ứng dụng thực: kiểm tra /auth/login, /profile/avatar, /uploads/floorplans và /sim/analyze (Guest vs User)
      await resetGeneralRateLimitStore();
      setGeneralRateLimitEnabledForTest(true);

      // 4a. /auth/login vượt ngưỡng 10 lượt/phút -> lượt 11 chặn 429 AUTH_RATE_LIMIT_EXCEEDED trước cả khi vào DB/bcrypt
      for (let i = 1; i <= env.rateLimit.authMax; i += 1) {
        const res = await kit.request("POST", "/auth/login", {
          body: { email: "nobody@example.com", password: "WrongPassword123" },
        });
        assert.equal(res.status, 401);
      }
      const blockedLogin = await kit.request("POST", "/auth/login", {
        body: { email: "nobody@example.com", password: "WrongPassword123" },
      });
      assert.equal(blockedLogin.status, 429);
      assert.equal(blockedLogin.body.meta.code, "AUTH_RATE_LIMIT_EXCEEDED");

      // 4b. /uploads/floorplans & /profile/avatar dùng chung bucket "upload" (15 lượt / 5 phút / User) và chặn trước Multer
      const uploader = await kit.createUser({ fullName: "Người Thử Upload Limit" });
      for (let i = 1; i <= env.rateLimit.uploadMax; i += 1) {
        const delRes = await kit.request("DELETE", "/profile/avatar", {
          token: uploader.token,
        });
        assert.equal(delRes.status, 200);
      }
      const blockedFloorplanUpload = await kit.request("POST", "/uploads/floorplans", {
        token: uploader.token,
        body: {},
      });
      assert.equal(blockedFloorplanUpload.status, 429);
      assert.equal(blockedFloorplanUpload.body.meta.code, "UPLOAD_RATE_LIMIT_EXCEEDED");

      // 4c. /sim/analyze: Khách vãng lai bị chặn ở ngưỡng Guest (30), nhưng User đăng nhập vẫn gọi tiếp bình thường (hạn mức 90)!
      for (let i = 1; i <= env.rateLimit.divinationGuestMax; i += 1) {
        const gRes = await kit.request("POST", "/sim/analyze", {
          body: { phone: "0914913187" },
        });
        assert.equal(gRes.status, 200);
      }
      const blockedGuestSim = await kit.request("POST", "/sim/analyze", {
        body: { phone: "0914913187" },
      });
      assert.equal(blockedGuestSim.status, 429);
      assert.equal(blockedGuestSim.body.meta.code, "DIVINATION_RATE_LIMIT_EXCEEDED");

      const authedSimStillAllowed = await kit.request("POST", "/sim/analyze", {
        token: uploader.token,
        body: { phone: "0914913187" },
      });
      assert.equal(
        authedSimStillAllowed.status,
        200,
        "User đăng nhập có bucket user:<id> riêng với hạn mức 90 lượt/phút nên không bị ảnh hưởng bởi IP Guest"
      );
    } finally {
      setGeneralRateLimitEnabledForTest(null);
      await resetGeneralRateLimitStore();
      await tokenBlacklist.clearAll();
      redisConfig.setRedisClientForTest(null);
    }
  }
);

test("R5.2-8. Real IORedis Socket (cổng không có Redis) không treo retry timer khi closeRedis() & Lua 4 tầng aiRateLimit không trừ nhầm quota khi bị chặn", async () => {
  // 1. Tạo IORedis thật 100% trỏ vào cổng đóng (127.0.0.1:63999) để chứng minh không crash và disconnect() dọn sạch timer thật
  const realManager = redisConfig.createRedisManager({
    enabled: true,
    url: "redis://127.0.0.1:63999",
    connectTimeoutMs: 250,
    commandTimeoutMs: 200,
    silent: true,
  });

  const realClient = realManager.ensureRedisClient();
  assert.ok(realClient, "Phải khởi tạo instance IORedis thật");
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(realManager.getReadyRedis(), null);
  const health = await realManager.getRedisHealth();
  assert.equal(health.status, "fallback_memory");
  await realManager.closeRedis();

  // 2. Kiểm tra tính nguyên tử 4 tầng của AI_ACQUIRE_LUA trên Redis: bị chặn ở tầng Concurrent / Burst KHÔNG được làm tăng bộ đếm Ngày hay Global
  const fakeRedis = createFakeRedisClient({ initialStatus: "ready" });
  const atomicLimiter = createAiRateLimiter({
    scope: "atomic_4tier",
    getReadyRedis: () => fakeRedis,
    globalPerDay: 5,
    userConcurrent: 1,
    userPerMin: 2,
    userPerDay: 3,
  });

  const invokeLimiter = ({ userId = "u-atomic", autoClose = true } = {}) =>
    new Promise((resolve) => {
      const listeners = {};
      const headers = {};
      const req = { user: { id: userId, role: "user" }, ip: "127.0.0.1" };
      const res = {
        setHeader(k, v) {
          headers[k.toLowerCase()] = v;
        },
        on(ev, fn) {
          listeners[ev] = listeners[ev] || [];
          listeners[ev].push(fn);
        },
        closeStream() {
          for (const fn of listeners.finish || []) fn();
          for (const fn of listeners.close || []) fn();
        },
      };
      atomicLimiter(req, res, (err) => {
        if (!err && autoClose) {
          res.closeStream();
        }
        resolve({ err: err || null, headers, closeStream: () => res.closeStream() });
      });
    });

  // Mở stream 1 (chưa đóng) -> remaining day = 2
  const s1 = await invokeLimiter({ autoClose: false });
  assert.equal(s1.err, null);
  assert.equal(s1.headers["x-ratelimit-remaining-day"], "2");

  // Đang mở s1 mà gọi chồng 3 lần -> cả 3 lần bị chặn AI_CONCURRENT_STREAM_LIMIT và KHÔNG trừ lẹm vào quota ngày!
  for (let i = 0; i < 3; i += 1) {
    const blockedConc = await invokeLimiter({ autoClose: false });
    assert.ok(blockedConc.err);
    assert.equal(blockedConc.err.code, "AI_CONCURRENT_STREAM_LIMIT");
    assert.ok(Number(blockedConc.headers["retry-after"]) >= 1);
  }

  // Đóng s1 -> gọi lượt 2 hợp lệ -> remaining day phải là 1 (chứng tỏ 3 lần chặn ở trên không làm tăng day counter!)
  s1.closeStream();
  await new Promise((r) => setImmediate(r));

  const s2 = await invokeLimiter({ autoClose: true });
  assert.equal(s2.err, null);
  assert.equal(s2.headers["x-ratelimit-remaining-day"], "1");
  assert.equal(s2.headers["x-ratelimit-remaining-minute"], "0");

  // Gọi ngay lượt 3 trong cùng phút -> chặn AI_BURST_RATE_LIMIT (userPerMin = 2)
  const blockedBurst = await invokeLimiter({ autoClose: true });
  assert.ok(blockedBurst.err);
  assert.equal(blockedBurst.err.code, "AI_BURST_RATE_LIMIT");
});
