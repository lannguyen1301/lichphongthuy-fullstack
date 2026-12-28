const crypto = require("node:crypto");
const env = require("#config/env.js");
const redisConfig = require("#config/redis.js");

const AI_MEMORY_MAX_ENTRIES = 200;

/**
 * Chuẩn hóa JSON theo thứ tự khóa từ điển để sinh SHA-256 deterministic 100%
 */
function stableStringify(value) {
  if (value === null || value === undefined || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(",")}]`;
  }
  const keys = Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort();
  return `{${keys
    .map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`)
    .join(",")}}`;
}

function computeCacheHash(payload) {
  return crypto.createHash("sha256").update(stableStringify(payload)).digest("hex");
}

function applyTtlJitter(ttlMs, ratio = 0.05) {
  const base = Math.max(1, Math.round(Number(ttlMs) || 1000));
  if (base < 10_000 || ratio <= 0) {
    return base;
  }
  const factor = 1 + (Math.random() * 2 - 1) * ratio;
  return Math.max(1000, Math.round(base * factor));
}

/**
 * Kho lưu trữ LRU giới hạn số lượng phần tử trong RAM (dùng khi Redis chưa kết nối hoặc lỗi)
 */
function createBoundedMemoryCache(maxEntries = 500) {
  const limit = Math.max(10, Number(maxEntries) || 500);
  const store = new Map();

  function pruneExpired(nowMs = Date.now()) {
    for (const [key, entry] of store.entries()) {
      if (entry.expiresAtMs <= nowMs) {
        store.delete(key);
      }
    }
  }

  return {
    getRaw(key) {
      const entry = store.get(key);
      if (!entry) return null;

      if (entry.expiresAtMs <= Date.now()) {
        store.delete(key);
        return null;
      }

      // Cập nhật thứ tự LRU (đưa lên mới nhất)
      store.delete(key);
      store.set(key, entry);
      return entry.serialized;
    },
    setRaw(key, serialized, ttlMs) {
      if (ttlMs <= 0) return;
      const nowMs = Date.now();

      if (store.has(key)) {
        store.delete(key);
      } else if (store.size >= limit) {
        pruneExpired(nowMs);
        while (store.size >= limit) {
          const oldestKey = store.keys().next().value;
          if (oldestKey === undefined) break;
          store.delete(oldestKey);
        }
      }

      store.set(key, {
        serialized,
        expiresAtMs: nowMs + ttlMs,
      });
    },
    delete(key) {
      return store.delete(key);
    },
    clear() {
      store.clear();
    },
    size() {
      pruneExpired();
      return store.size;
    },
  };
}

function createCacheService(options = {}) {
  const getRedis = options.getReadyRedis || redisConfig.getReadyRedis;
  const buildKey = options.redisKey || redisConfig.redisKey;
  const divinationMaxEntries =
    options.memoryMaxEntries ?? env.cache.memoryMaxEntries ?? 500;
  const aiMaxEntries = options.aiMemoryMaxEntries ?? AI_MEMORY_MAX_ENTRIES;

  const pools = {
    divination: createBoundedMemoryCache(divinationMaxEntries),
    ai: createBoundedMemoryCache(aiMaxEntries),
  };

  const inFlightMap = new Map();

  function pickPool(namespace) {
    return namespace === "ai" ? pools.ai : pools.divination;
  }

  function buildDivinationCacheKey(scope, payloadForHash) {
    const hash = computeCacheHash(payloadForHash);
    return buildKey("cache", "div", scope, hash);
  }

  function buildAiCacheKey(inputHash) {
    return buildKey("cache", "ai", "v2", inputHash);
  }

  async function getJson(fullKey, { namespace = "divination" } = {}) {
    if (!fullKey) return null;
    const pool = pickPool(namespace);
    const redis = getRedis();

    if (redis) {
      try {
        const raw = await redis.get(fullKey);
        if (raw === null || raw === undefined) {
          return null;
        }
        return JSON.parse(raw);
      } catch (_err) {
        // Fallback mượt về Memory Pool khi lệnh Redis gặp sự cố
      }
    }

    const memRaw = pool.getRaw(fullKey);
    if (!memRaw) return null;

    try {
      return JSON.parse(memRaw);
    } catch (_err) {
      pool.delete(fullKey);
      return null;
    }
  }

  async function setJson(
    fullKey,
    value,
    { ttlMs, ttlSeconds, jitter = true, namespace = "divination" } = {}
  ) {
    if (!fullKey || value === undefined) return false;
    const baseTtlMs =
      typeof ttlMs === "number" && ttlMs > 0
        ? ttlMs
        : Math.max(1, Number(ttlSeconds) || 60) * 1000;

    if (baseTtlMs <= 0) return false;

    const effectiveTtlMs = jitter ? applyTtlJitter(baseTtlMs) : Math.max(1, Math.round(baseTtlMs));
    const serialized = JSON.stringify(value);
    const pool = pickPool(namespace);
    const redis = getRedis();

    if (redis) {
      try {
        await redis.set(fullKey, serialized, "PX", effectiveTtlMs);
        return true;
      } catch (_err) {
        // Ghi xuống Memory Pool nếu Redis tạm mất kết nối
      }
    }

    pool.setRaw(fullKey, serialized, effectiveTtlMs);
    return true;
  }

  async function delKey(fullKey, { namespace = "divination" } = {}) {
    if (!fullKey) return;
    pickPool(namespace).delete(fullKey);
    const redis = getRedis();
    if (redis) {
      await redis.del(fullKey).catch(() => 0);
    }
  }

  /**
   * Thực thi Single-Flight Coalescing chống Cache Stampede:
   * - Nhiều request đồng thời cùng khóa `flightKey` chỉ kích hoạt `workFn()` đúng 1 lần.
   * - Bắt buộc xóa `inFlightMap.delete(flightKey)` trong `finally` để không bao giờ kẹt Promise lỗi.
   */
  async function runSingleFlight(flightKey, workFn) {
    const existing = inFlightMap.get(flightKey);
    if (existing) {
      const shared = await existing;
      return shared !== null && shared !== undefined ? structuredClone(shared) : shared;
    }

    const promise = (async () => workFn())();
    inFlightMap.set(flightKey, promise);

    try {
      const result = await promise;
      return result !== null && result !== undefined ? structuredClone(result) : result;
    } finally {
      if (inFlightMap.get(flightKey) === promise) {
        inFlightMap.delete(flightKey);
      }
    }
  }

  /**
   * Đọc Cache trước; nếu Miss thì chạy `computeFn` dưới sự bảo vệ của Single-Flight rồi ghi Cache.
   */
  async function remember(
    fullKey,
    {
      ttlSeconds = env.cache.divinationTtlSeconds,
      ttlMs,
      jitter = true,
      namespace = "divination",
      enabled = env.cache.divinationEnabled,
    } = {},
    computeFn
  ) {
    if (!enabled) {
      return computeFn();
    }

    const hit = await getJson(fullKey, { namespace });
    if (hit !== null) {
      return hit;
    }

    return runSingleFlight(fullKey, async () => {
      const secondCheck = await getJson(fullKey, { namespace });
      if (secondCheck !== null) {
        return secondCheck;
      }

      const fresh = await computeFn();
      if (fresh !== null && fresh !== undefined) {
        await setJson(fullKey, fresh, {
          ttlMs,
          ttlSeconds,
          jitter,
          namespace,
        });
      }
      return fresh;
    });
  }

  function clearMemoryCaches() {
    pools.divination.clear();
    pools.ai.clear();
  }

  function getInFlightCount() {
    return inFlightMap.size;
  }

  return {
    stableStringify,
    computeCacheHash,
    applyTtlJitter,
    buildDivinationCacheKey,
    buildAiCacheKey,
    getJson,
    setJson,
    delKey,
    runSingleFlight,
    remember,
    clearMemoryCaches,
    getInFlightCount,
    _pools: pools,
  };
}

const defaultCacheService = createCacheService();

module.exports = {
  createCacheService,
  createBoundedMemoryCache,
  ...defaultCacheService,
};
