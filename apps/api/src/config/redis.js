const { performance } = require("node:perf_hooks");
const IORedis = require("ioredis");
const env = require("#config/env.js");

/**
 * Singleton Redis Manager cho đường truyền HTTP (Cache L1, Atomic Rate Limit, Token Blacklist).
 * - Tách biệt hoàn toàn với kết nối blocking (`maxRetriesPerRequest: null`) của BullMQ.
 * - `enableOfflineQueue: false` + `lazyConnect: true` + kích hoạt `connect().catch(() => {})` không chặn luồng:
 *   khi Redis chưa sẵn sàng hoặc đứt mạng giữa chừng, mọi lệnh đều fail-fast 0ms để caller tự động
 *   chuyển mượt về Memory Fallback mà không bao giờ treo HTTP request hay làm sập tiến trình.
 */
function createRedisManager(overrides = {}) {
  const cfg = {
    enabled: overrides.enabled ?? env.redis.enabled,
    url: overrides.url ?? env.redis.url,
    keyPrefix: overrides.keyPrefix ?? env.redis.keyPrefix,
    connectTimeoutMs: overrides.connectTimeoutMs ?? env.redis.connectTimeoutMs,
    commandTimeoutMs: overrides.commandTimeoutMs ?? env.redis.commandTimeoutMs,
    silent: overrides.silent ?? env.isTest,
    clientFactory: overrides.clientFactory || null,
  };

  let client = null;
  let injectedClient = null;
  let hasLoggedFallback = false;
  let lastErrorMessage = null;

  function redisKey(...segments) {
    const cleanSegments = segments
      .flat()
      .map((item) => (item === undefined || item === null ? "" : String(item).trim()))
      .filter(Boolean);
    return `${cfg.keyPrefix}${cleanSegments.join(":")}`;
  }

  function buildClient() {
    if (typeof cfg.clientFactory === "function") {
      return cfg.clientFactory(cfg);
    }

    return new IORedis(cfg.url, {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      connectTimeout: cfg.connectTimeoutMs,
      commandTimeout: cfg.commandTimeoutMs,
      retryStrategy(times) {
        return Math.min(times * 500, 15000);
      },
    });
  }

  const attachedClients = new WeakSet();

  function attachClientListeners(targetClient) {
    if (!targetClient || typeof targetClient.on !== "function" || attachedClients.has(targetClient)) {
      return;
    }
    attachedClients.add(targetClient);

    targetClient.on("ready", () => {
      if (hasLoggedFallback && !cfg.silent) {
        console.info("[Redis] Kết nối Redis đã phục hồi — quay lại chế độ Redis Store.");
      }
      hasLoggedFallback = false;
      lastErrorMessage = null;
    });

    targetClient.on("error", (err) => {
      const reason = err?.code || err?.message || "REDIS_CONNECTION_ERROR";
      lastErrorMessage = String(reason);
      if (!hasLoggedFallback && !cfg.silent) {
        hasLoggedFallback = true;
        console.warn(
          `[Redis] Tạm thời không kết nối được Redis (${lastErrorMessage}) — tự động dùng Memory Fallback.`
        );
      }
    });
  }

  function ensureRedisClient() {
    if (injectedClient) {
      return injectedClient;
    }

    if (!cfg.enabled || !cfg.url) {
      return null;
    }

    if (client) {
      if (typeof client.connect === "function" && client.status === "wait") {
        client.connect().catch(() => {});
      }
      return client;
    }

    client = buildClient();
    attachClientListeners(client);

    // Với lazyConnect: true, ioredis khởi đầu ở trạng thái "wait" — chủ động kích hoạt connect() nền không chặn luồng
    if (typeof client.connect === "function" && client.status === "wait") {
      client.connect().catch(() => {});
    }

    return client;
  }

  /**
   * Trả về Redis client CHỈ KHI kết nối đã ở trạng thái "ready".
   * Nếu Redis bị tắt hoặc đang reconnecting, trả `null` ngay lập tức để caller dùng Memory Fallback.
   */
  function getReadyRedis() {
    const active = ensureRedisClient();
    if (active && active.status === "ready") {
      return active;
    }
    return null;
  }

  async function getRedisHealth() {
    if (injectedClient) {
      if (injectedClient.status !== "ready") {
        return {
          status: "fallback_memory",
          driver: "memory",
          ...(lastErrorMessage ? { reason: lastErrorMessage } : {}),
        };
      }
    } else if (!cfg.enabled) {
      return {
        status: "disabled",
        driver: "memory",
      };
    }

    const active = getReadyRedis();
    if (!active) {
      return {
        status: "fallback_memory",
        driver: "memory",
        ...(lastErrorMessage ? { reason: lastErrorMessage } : {}),
      };
    }

    try {
      const started = performance.now();
      const pong = await active.ping();
      const latencyMs = Math.round((performance.now() - started) * 100) / 100;
      if (pong === "PONG") {
        return {
          status: "up",
          driver: "redis",
          latencyMs,
        };
      }
      return {
        status: "fallback_memory",
        driver: "memory",
      };
    } catch (err) {
      return {
        status: "fallback_memory",
        driver: "memory",
        reason: err?.message || err?.code || "REDIS_PING_FAILED",
      };
    }
  }

  /**
   * Cho phép bộ kiểm thử tiêm Redis client giả lập hoặc thật mà không cần đổi biến môi trường toàn cục
   */
  function setRedisClientForTest(customClient = null) {
    injectedClient = customClient;
    if (customClient) {
      attachClientListeners(customClient);
    }
  }

  /**
   * Đóng kết nối Redis an toàn khi tắt tiến trình:
   * - Nếu đang "ready" -> gửi lệnh `quit()` chuẩn.
   * - Nếu đang "wait" / "connecting" / "reconnecting" -> gọi `disconnect(false)` để hủy ngay retry timer, không treo tiến trình.
   */
  async function closeRedis() {
    injectedClient = null;
    if (!client) {
      hasLoggedFallback = false;
      lastErrorMessage = null;
      return;
    }

    const current = client;
    client = null;
    hasLoggedFallback = false;
    lastErrorMessage = null;

    if (current.status === "ready" && typeof current.quit === "function") {
      try {
        await current.quit();
      } catch (_err) {
        if (typeof current.disconnect === "function") {
          current.disconnect(false);
        }
      }
    } else if (typeof current.disconnect === "function") {
      current.disconnect(false);
    }
  }

  return {
    redisKey,
    ensureRedisClient,
    getReadyRedis,
    getRedisHealth,
    setRedisClientForTest,
    closeRedis,
  };
}

const defaultManager = createRedisManager();

// Chủ động khởi động kết nối nền khi chạy server thật (NODE_ENV != test & REDIS_ENABLED=true)
if (env.redis.enabled) {
  defaultManager.ensureRedisClient();
}

module.exports = {
  createRedisManager,
  redisKey: defaultManager.redisKey,
  ensureRedisClient: defaultManager.ensureRedisClient,
  getReadyRedis: defaultManager.getReadyRedis,
  getRedisHealth: defaultManager.getRedisHealth,
  setRedisClientForTest: defaultManager.setRedisClientForTest,
  closeRedis: defaultManager.closeRedis,
};
