const os = require("os");
const path = require("path");
const dotenv = require("dotenv");

// Luôn nạp đúng file apps/api/.env bất kể lệnh chạy từ root hay apps/api
dotenv.config({ path: path.join(__dirname, "..", "..", ".env") });

const nodeEnv = process.env.NODE_ENV || "development";
const host = (process.env.HOST || "").trim();
const port = Number(process.env.PORT) || 4000;
const apiPrefix = process.env.API_PREFIX || "/api/v1";

const DEFAULT_DEV_CORS_ORIGIN = "http://localhost:5173,http://localhost:3000";

/**
 * Phân tích & kiểm định danh sách CORS_ORIGIN nghiêm ngặt.
 * - Môi trường production: bắt buộc khai báo tường minh (không fallback localhost).
 * - Mọi môi trường: cấm wildcard `*`, chỉ chấp nhận `http://` hoặc `https://` đúng chuẩn origin (không kèm path/query/hash),
 *   tự động chuẩn hóa chữ thường và loại bỏ dấu `/` thừa ở cuối.
 *
 * @param {string | undefined | null} rawCorsOrigin
 * @param {string} [targetNodeEnv="development"]
 * @returns {string[]}
 */
function parseCorsOrigins(rawCorsOrigin, targetNodeEnv = "development") {
  const isProdEnv = targetNodeEnv === "production";
  const trimmedRaw = rawCorsOrigin === undefined || rawCorsOrigin === null ? "" : String(rawCorsOrigin).trim();

  if (isProdEnv && !trimmedRaw) {
    throw new Error(
      "[Config Error] Môi trường production bắt buộc cấu hình danh sách CORS_ORIGIN tường minh."
    );
  }

  const effectiveRaw = trimmedRaw || DEFAULT_DEV_CORS_ORIGIN;
  const rawItems = effectiveRaw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (rawItems.length === 0) {
    throw new Error(
      "[Config Error] CORS_ORIGIN phải chứa ít nhất 1 origin hợp lệ (http:// hoặc https://)."
    );
  }

  const normalizedOrigins = [];

  for (const item of rawItems) {
    if (item === "*" || item.includes("*")) {
      throw new Error(
        `[Config Error] CORS_ORIGIN không được phép sử dụng wildcard (*): "${item}".`
      );
    }

    const cleaned = item.replace(/\/+$/, "");
    let parsedUrl;
    try {
      parsedUrl = new URL(cleaned);
    } catch (_err) {
      throw new Error(
        `[Config Error] Giá trị CORS_ORIGIN không phải URL hợp lệ: "${item}".`
      );
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      throw new Error(
        `[Config Error] CORS_ORIGIN chỉ chấp nhận giao thức http:// hoặc https://: "${item}".`
      );
    }

    if (
      parsedUrl.username ||
      parsedUrl.password ||
      (parsedUrl.pathname && parsedUrl.pathname !== "/") ||
      parsedUrl.search ||
      parsedUrl.hash
    ) {
      throw new Error(
        `[Config Error] CORS_ORIGIN chỉ được chứa origin thuần (scheme://host[:port]), không chứa đường dẫn hay tham số: "${item}".`
      );
    }

    if (!normalizedOrigins.includes(parsedUrl.origin)) {
      normalizedOrigins.push(parsedUrl.origin);
    }
  }

  return normalizedOrigins;
}

const corsOrigins = parseCorsOrigins(process.env.CORS_ORIGIN, nodeEnv);

const dbHost = process.env.DB_HOST || "localhost";
const dbPort = Number(process.env.DB_PORT) || 5432;
const dbUser = process.env.DB_USER || "postgres";
const dbPassword = process.env.DB_PASSWORD || "";
const dbName = process.env.DB_NAME || "lichphongthuy_dev";
const dbPoolMax = Number(process.env.DB_POOL_MAX) || 10;

const connectionUrlOverride = process.env.DATABASE_URL ? process.env.DATABASE_URL.trim() : "";
const encodedUser = encodeURIComponent(dbUser);
const encodedPass = encodeURIComponent(dbPassword);
const connectionString =
  connectionUrlOverride ||
  `postgresql://${encodedUser}:${encodedPass}@${dbHost}:${dbPort}/${dbName}?schema=public`;

const isDbConfigured =
  Boolean(connectionUrlOverride) ||
  (Boolean(dbPassword) && dbPassword !== "YOUR_POSTGRES_PASSWORD");

// Tự động đồng bộ DATABASE_URL cho Prisma Client & Prisma CLI khi người dùng chỉ cấu hình DB_*
if (!connectionUrlOverride && isDbConfigured) {
  process.env.DATABASE_URL = connectionString;
}

const DEV_DEFAULT_ACCESS_SECRET = "lpt_v2_dev_access_secret_only_for_local_32chars";
const DEV_DEFAULT_REFRESH_SECRET = "lpt_v2_dev_refresh_secret_only_for_local_32chars";

const rawAccessSecret = (process.env.JWT_ACCESS_SECRET || "").trim();
const rawRefreshSecret = (process.env.JWT_REFRESH_SECRET || "").trim();

const isPlaceholderSecret = (val) =>
  !val || val.startsWith("CHANGE_ME_") || val.length < 32;

if (nodeEnv === "production") {
  if (isPlaceholderSecret(rawAccessSecret) || isPlaceholderSecret(rawRefreshSecret)) {
    throw new Error(
      "[Config Error] Môi trường production bắt buộc cấu hình JWT_ACCESS_SECRET và JWT_REFRESH_SECRET tối thiểu 32 ký tự."
    );
  }
  if (rawAccessSecret === rawRefreshSecret) {
    throw new Error(
      "[Config Error] JWT_ACCESS_SECRET và JWT_REFRESH_SECRET không được trùng nhau."
    );
  }
}

const jwtAccessSecret = !isPlaceholderSecret(rawAccessSecret)
  ? rawAccessSecret
  : DEV_DEFAULT_ACCESS_SECRET;

const jwtRefreshSecret = !isPlaceholderSecret(rawRefreshSecret)
  ? rawRefreshSecret
  : DEV_DEFAULT_REFRESH_SECRET;

const jwtAccessExpiresIn = (process.env.JWT_ACCESS_EXPIRES_IN || "15m").trim();
const jwtRefreshExpiresIn = (process.env.JWT_REFRESH_EXPIRES_IN || "7d").trim();
const parsedSaltRounds = Number(process.env.BCRYPT_SALT_ROUNDS);
const bcryptSaltRounds =
  Number.isInteger(parsedSaltRounds) && parsedSaltRounds >= 4 && parsedSaltRounds <= 15
    ? parsedSaltRounds
    : nodeEnv === "test"
      ? 4
      : 12;

function parseAdminEmails(rawValue) {
  if (!rawValue || typeof rawValue !== "string") return [];
  const seen = new Set();
  const list = [];
  for (const part of rawValue.split(",")) {
    const email = part.trim().toLowerCase();
    if (!email || !email.includes("@") || seen.has(email)) continue;
    seen.add(email);
    list.push(email);
  }
  return list;
}

const adminEmails = parseAdminEmails(process.env.ADMIN_EMAILS);

function isAdminEmail(email) {
  if (!email || typeof email !== "string") return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  // Đọc động process.env.ADMIN_EMAILS nếu được gán ở runtime (hữu ích cho test/CLI)
  const effectiveList =
    process.env.ADMIN_EMAILS !== undefined
      ? parseAdminEmails(process.env.ADMIN_EMAILS)
      : adminEmails;
  return effectiveList.includes(normalized);
}

const parsePositiveInt = (rawValue, fallback) => {
  const parsed = Number(rawValue);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const parseNonNegativeInt = (rawValue, fallback) => {
  const parsed = Number(rawValue);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};

const parseBoolean = (rawValue, fallback) => {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === "") {
    return fallback;
  }
  const normalized = String(rawValue).trim().toLowerCase();
  if (["true", "1", "yes", "on"].includes(normalized)) return true;
  if (["false", "0", "no", "off"].includes(normalized)) return false;
  return fallback;
};

const parseTrustProxy = (rawValue, fallback) => {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === "") {
    return fallback;
  }
  const trimmed = String(rawValue).trim();
  const lowered = trimmed.toLowerCase();
  if (["false", "0", "no", "off"].includes(lowered)) return false;
  if (["true", "yes", "on"].includes(lowered)) return true;
  if (/^\d+$/.test(trimmed)) {
    const hops = Number(trimmed);
    return hops > 0 ? hops : false;
  }
  return trimmed;
};

const trustProxy = parseTrustProxy(
  process.env.TRUST_PROXY,
  nodeEnv === "production" ? 1 : false
);

const appFrontendUrl = (process.env.APP_FRONTEND_URL || "http://localhost:5173")
  .trim()
  .replace(/\/+$/, "");

const webRevalidateUrl = (process.env.WEB_REVALIDATE_URL || "").trim();
const revalidateSecret = (process.env.REVALIDATE_SECRET || "").trim();
const webRevalidateTimeoutMs = parsePositiveInt(
  process.env.WEB_REVALIDATE_TIMEOUT_MS,
  3000
);

const emailVerifyExpiresHours = parsePositiveInt(process.env.EMAIL_VERIFY_EXPIRES_HOURS, 24);
const passwordResetExpiresMinutes = parsePositiveInt(
  process.env.PASSWORD_RESET_EXPIRES_MINUTES,
  15
);
const emailResendCooldownSeconds = parseNonNegativeInt(
  process.env.EMAIL_RESEND_COOLDOWN_SECONDS,
  60
);

const rawQueueDriver = (process.env.QUEUE_DRIVER || "memory").trim().toLowerCase();
const queueDriver =
  nodeEnv === "test" ? "memory" : rawQueueDriver === "bullmq" ? "bullmq" : "memory";
const queueInProcess =
  String(process.env.QUEUE_IN_PROCESS ?? "true")
    .trim()
    .toLowerCase() !== "false";
const queueMaxAttempts = parsePositiveInt(process.env.QUEUE_MAX_ATTEMPTS, 3);
const queueBackoffDelayMs = parseNonNegativeInt(
  process.env.QUEUE_BACKOFF_DELAY_MS,
  nodeEnv === "test" ? 20 : 5000
);
const redisUrl = (process.env.REDIS_URL || "redis://localhost:6379").trim();

// --- Cấu hình Singleton Redis, Cache & General Rate Limit (Chặng 5.2) ---
const redisEnabled =
  nodeEnv === "test" ? false : parseBoolean(process.env.REDIS_ENABLED, true);
const rawRedisKeyPrefix = (process.env.REDIS_KEY_PREFIX || "lpt:v2:").trim();
const redisKeyPrefix = rawRedisKeyPrefix
  ? rawRedisKeyPrefix.endsWith(":")
    ? rawRedisKeyPrefix
    : `${rawRedisKeyPrefix}:`
  : "lpt:v2:";
const redisConnectTimeoutMs = parsePositiveInt(process.env.REDIS_CONNECT_TIMEOUT_MS, 1500);
const redisCommandTimeoutMs = parsePositiveInt(process.env.REDIS_COMMAND_TIMEOUT_MS, 800);

const divinationCacheEnabled = parseBoolean(process.env.DIVINATION_CACHE_ENABLED, true);
const divinationCacheTtlSeconds = parsePositiveInt(
  process.env.DIVINATION_CACHE_TTL_SECONDS,
  86400
);
const timeChartCacheTtlSeconds = parsePositiveInt(
  process.env.TIME_CHART_CACHE_TTL_SECONDS,
  3600
);
const cacheMemoryMaxEntries = parsePositiveInt(process.env.CACHE_MEMORY_MAX_ENTRIES, 500);

const generalRateLimit = {
  enabled: nodeEnv === "test" ? false : parseBoolean(process.env.RATE_LIMIT_ENABLED, true),
  authWindowMs: parsePositiveInt(process.env.RATE_LIMIT_AUTH_WINDOW_MS, 60 * 1000),
  authMax: parsePositiveInt(process.env.RATE_LIMIT_AUTH_MAX, 10),
  authRefreshMax: parsePositiveInt(process.env.RATE_LIMIT_AUTH_REFRESH_MAX, 30),
  uploadWindowMs: parsePositiveInt(process.env.RATE_LIMIT_UPLOAD_WINDOW_MS, 5 * 60 * 1000),
  uploadMax: parsePositiveInt(process.env.RATE_LIMIT_UPLOAD_MAX, 15),
  divinationWindowMs: parsePositiveInt(process.env.RATE_LIMIT_DIVINATION_WINDOW_MS, 60 * 1000),
  divinationGuestMax: parsePositiveInt(process.env.RATE_LIMIT_DIVINATION_GUEST_MAX, 30),
  divinationUserMax: parsePositiveInt(process.env.RATE_LIMIT_DIVINATION_USER_MAX, 90),
};

const rawMailDriver = (process.env.MAIL_DRIVER || "console").trim().toLowerCase();
const smtpHost = (process.env.SMTP_HOST || "").trim();
const smtpPort = parsePositiveInt(process.env.SMTP_PORT, 587);
const smtpSecure =
  String(process.env.SMTP_SECURE || "false")
    .trim()
    .toLowerCase() === "true";
const smtpUser = (process.env.SMTP_USER || "").trim();
const smtpPass = process.env.SMTP_PASS || "";

if (nodeEnv === "production" && rawMailDriver === "smtp" && !smtpHost) {
  throw new Error(
    "[Config Error] Khi MAIL_DRIVER=smtp ở môi trường production, bắt buộc cấu hình SMTP_HOST."
  );
}

const mailDriver =
  nodeEnv === "test"
    ? "memory"
    : rawMailDriver === "smtp" && Boolean(smtpHost)
      ? "smtp"
      : "console";

const mailFromName = (process.env.MAIL_FROM_NAME || "Lịch Phong Thủy").trim();
const mailFromAddress = (process.env.MAIL_FROM_ADDRESS || "no-reply@lichphongthuy.vn").trim();

// --- Cấu hình Scheduler / Cronjobs (Chặng 1.6) ---
const schedulerEnabled =
  nodeEnv === "test" ? false : parseBoolean(process.env.SCHEDULER_ENABLED, true);
const schedulerInProcess = parseBoolean(process.env.SCHEDULER_IN_PROCESS, true);
const schedulerTimezone = (process.env.SCHEDULER_TIMEZONE || "Asia/Ho_Chi_Minh").trim();
const schedulerBatchSize = parsePositiveInt(process.env.SCHEDULER_BATCH_SIZE, 200);
const lunarReminderOffsetDays = parseNonNegativeInt(
  process.env.LUNAR_REMINDER_OFFSET_DAYS,
  1
);
const tokenCleanupGraceHours = parseNonNegativeInt(
  process.env.TOKEN_CLEANUP_GRACE_HOURS,
  24
);

const cronDailyFortune = (process.env.CRON_DAILY_FORTUNE || "0 6 * * *").trim();
const cronLunarReminder = (process.env.CRON_LUNAR_REMINDER || "0 20 * * *").trim();
const cronTokenCleanup = (process.env.CRON_TOKEN_CLEANUP || "0 3 * * *").trim();
const cronDbBackup = (process.env.CRON_DB_BACKUP || "0 2 * * *").trim();

// --- Cấu hình Sao lưu PostgreSQL pg_dump (Chặng 1.6) ---
const apiRootDir = path.resolve(__dirname, "..", "..");
const rawBackupDir = (process.env.BACKUP_DIR || "./backups").trim();
const backupDir = path.isAbsolute(rawBackupDir)
  ? rawBackupDir
  : path.resolve(apiRootDir, rawBackupDir);
const backupCronEnabled = parseBoolean(process.env.BACKUP_CRON_ENABLED, true);
const backupRetentionDays = parsePositiveInt(process.env.BACKUP_RETENTION_DAYS, 7);
const pgDumpPath = (process.env.PG_DUMP_PATH || "").trim();

// --- Cấu hình Upload file an toàn (Chặng 5.1) ---
// Khi NODE_ENV=test dùng thư mục tạm trong os.tmpdir() (cô lập theo PID, test tự dọn ở test.after()).
const rawUploadDir = (process.env.UPLOAD_DIR || "./uploads").trim();
const uploadDir =
  nodeEnv === "test"
    ? path.join(os.tmpdir(), `lpt-uploads-test-${process.pid}`)
    : path.isAbsolute(rawUploadDir)
      ? path.resolve(rawUploadDir)
      : path.resolve(apiRootDir, rawUploadDir);
const uploadAvatarMaxBytes = parsePositiveInt(process.env.UPLOAD_AVATAR_MAX_BYTES, 2 * 1024 * 1024);
const uploadFloorplanMaxBytes = parsePositiveInt(
  process.env.UPLOAD_FLOORPLAN_MAX_BYTES,
  5 * 1024 * 1024
);
const uploadFloorplanMaxFilesPerUser = parsePositiveInt(
  process.env.UPLOAD_FLOORPLAN_MAX_FILES_PER_USER,
  5
);

// --- Cấu hình Storage Driver (Local Disk | Cloudflare R2 S3-compatible) ---
const VALID_STORAGE_DRIVERS = new Set(["local", "r2"]);

/**
 * Kiểm định cấu hình lưu trữ đối tượng (`STORAGE_DRIVER` = `local` | `r2`).
 * Chỉ bắt buộc kiểm tra các biến `R2_*` khi `STORAGE_DRIVER=r2`; giữ nguyên mặc định `local` không cần R2.
 *
 * @param {Record<string, string | undefined>} [rawEnv=process.env]
 */
function parseStorageConfig(rawEnv = process.env) {
  const rawDriver = String(rawEnv.STORAGE_DRIVER || "local")
    .trim()
    .toLowerCase();

  if (!VALID_STORAGE_DRIVERS.has(rawDriver)) {
    throw new Error(
      `[Config Error] STORAGE_DRIVER không hợp lệ ("${rawDriver}"). Chỉ chấp nhận "local" hoặc "r2".`
    );
  }

  const accountId = String(rawEnv.R2_ACCOUNT_ID || "").trim();
  const accessKeyId = String(rawEnv.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(rawEnv.R2_SECRET_ACCESS_KEY || "").trim();
  const bucketName = String(rawEnv.R2_BUCKET_NAME || "").trim();
  const rawPublicUrl = String(rawEnv.R2_PUBLIC_URL || "")
    .trim()
    .replace(/\/+$/, "");

  if (rawDriver === "r2") {
    const missing = [];
    if (!accountId) missing.push("R2_ACCOUNT_ID");
    if (!accessKeyId) missing.push("R2_ACCESS_KEY_ID");
    if (!secretAccessKey) missing.push("R2_SECRET_ACCESS_KEY");
    if (!bucketName) missing.push("R2_BUCKET_NAME");
    if (!rawPublicUrl) missing.push("R2_PUBLIC_URL");

    if (missing.length > 0) {
      throw new Error(
        `[Config Error] Khi STORAGE_DRIVER=r2, bắt buộc cấu hình đầy đủ: ${missing.join(", ")}.`
      );
    }

    let parsedPublicUrl;
    try {
      parsedPublicUrl = new URL(rawPublicUrl);
    } catch (_err) {
      throw new Error(
        `[Config Error] Giá trị R2_PUBLIC_URL không phải URL hợp lệ: "${rawPublicUrl}".`
      );
    }

    if (parsedPublicUrl.protocol !== "http:" && parsedPublicUrl.protocol !== "https:") {
      throw new Error(
        `[Config Error] R2_PUBLIC_URL chỉ chấp nhận giao thức http:// hoặc https://: "${rawPublicUrl}".`
      );
    }
  }

  return {
    driver: rawDriver,
    r2: {
      accountId,
      accessKeyId,
      secretAccessKey,
      bucketName,
      publicUrl: rawPublicUrl,
      region: "auto",
      endpoint: accountId ? `https://${accountId}.r2.cloudflarestorage.com` : "",
    },
  };
}

const storageConfig = parseStorageConfig(process.env);

// --- Cấu hình AI Provider Adapter, Quota & Cache (Chặng 4) ---
const VALID_AI_PROVIDERS = new Set(["ollama", "gemini", "openrouter", "mock"]);
const rawAiProvider = (process.env.AI_PROVIDER || "gemini").trim().toLowerCase();
const configuredAiProvider = VALID_AI_PROVIDERS.has(rawAiProvider) ? rawAiProvider : "gemini";
const aiProvider = nodeEnv === "test" ? "mock" : configuredAiProvider;

const aiRequestTimeoutMs = parsePositiveInt(process.env.AI_REQUEST_TIMEOUT_MS, 60000);
const aiMaxOutputTokens = parsePositiveInt(process.env.AI_MAX_OUTPUT_TOKENS, 1200);
const aiMaxHistoryMessages = parsePositiveInt(process.env.AI_MAX_HISTORY_MESSAGES, 10);
const aiMaxToolRounds = Math.min(2, parsePositiveInt(process.env.AI_MAX_TOOL_ROUNDS, 2));

const ollamaBaseUrl = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434")
  .trim()
  .replace(/\/+$/, "");
const ollamaModel = (process.env.OLLAMA_MODEL || "gemma4:26b").trim();

const geminiApiKey = (
  process.env.GEMINI_API_KEY ||
  process.env.GOOGLE_API_KEY ||
  ""
).trim();
const geminiModel = (process.env.GEMINI_MODEL || "gemini-helium").trim();

const openrouterApiKey = (process.env.OPENROUTER_API_KEY || "").trim();
const openrouterBaseUrl = (
  process.env.OPENROUTER_BASE_URL || "https://openrouter.ai/api/v1"
)
  .trim()
  .replace(/\/+$/, "");
const openrouterModel = (
  process.env.OPENROUTER_MODEL || "google/gemma-3-27b-it:free"
).trim();

if (nodeEnv === "production" && aiProvider === "gemini" && !geminiApiKey) {
  throw new Error(
    "[Config Error] Khi AI_PROVIDER=gemini ở môi trường production, bắt buộc cấu hình GEMINI_API_KEY."
  );
}

if (nodeEnv === "production" && aiProvider === "openrouter" && !openrouterApiKey) {
  throw new Error(
    "[Config Error] Khi AI_PROVIDER=openrouter ở môi trường production, bắt buộc cấu hình OPENROUTER_API_KEY."
  );
}

const aiCacheEnabled = parseBoolean(process.env.AI_CACHE_ENABLED, true);
const aiCacheTtlHours = parsePositiveInt(process.env.AI_CACHE_TTL_HOURS, 72);
const aiL1CacheTtlSeconds = parsePositiveInt(process.env.AI_L1_CACHE_TTL_SECONDS, 86400);

const aiRateLimit = {
  globalPerDay: parsePositiveInt(process.env.AI_GLOBAL_DAILY_LIMIT, 2000),
  guestPerMin: parsePositiveInt(process.env.AI_RATE_LIMIT_GUEST_PER_MIN, 5),
  guestPerDay: parsePositiveInt(process.env.AI_RATE_LIMIT_GUEST_PER_DAY, 10),
  guestConcurrent: parsePositiveInt(process.env.AI_RATE_LIMIT_GUEST_CONCURRENT, 2),
  userPerMin: parsePositiveInt(process.env.AI_RATE_LIMIT_USER_PER_MIN, 12),
  userPerDay: parsePositiveInt(process.env.AI_RATE_LIMIT_USER_PER_DAY, 50),
  userConcurrent: parsePositiveInt(process.env.AI_RATE_LIMIT_USER_CONCURRENT, 1),
};

module.exports = {
  nodeEnv,
  isDev: nodeEnv === "development",
  isProd: nodeEnv === "production",
  isTest: nodeEnv === "test",
  host,
  port,
  apiPrefix,
  corsOrigins,
  parseCorsOrigins,
  http: {
    trustProxy,
    parseTrustProxy,
  },
  app: {
    frontendUrl: appFrontendUrl,
  },
  webRevalidate: {
    url: webRevalidateUrl,
    secret: revalidateSecret,
    timeoutMs: webRevalidateTimeoutMs,
  },
  db: {
    host: dbHost,
    port: dbPort,
    user: dbUser,
    password: dbPassword,
    database: dbName,
    max: dbPoolMax,
    connectionUrlOverride,
    connectionString,
    isConfigured: isDbConfigured,
  },
  auth: {
    accessSecret: jwtAccessSecret,
    refreshSecret: jwtRefreshSecret,
    accessExpiresIn: jwtAccessExpiresIn,
    refreshExpiresIn: jwtRefreshExpiresIn,
    bcryptSaltRounds,
    adminEmails,
    parseAdminEmails,
    isAdminEmail,
  },
  emailToken: {
    verifyExpiresHours: emailVerifyExpiresHours,
    resetExpiresMinutes: passwordResetExpiresMinutes,
    resendCooldownSeconds: emailResendCooldownSeconds,
  },
  queue: {
    driver: queueDriver,
    inProcess: queueInProcess,
    maxAttempts: queueMaxAttempts,
    backoffDelayMs: queueBackoffDelayMs,
    redisUrl,
  },
  redis: {
    enabled: redisEnabled,
    url: redisUrl,
    keyPrefix: redisKeyPrefix,
    connectTimeoutMs: redisConnectTimeoutMs,
    commandTimeoutMs: redisCommandTimeoutMs,
  },
  cache: {
    divinationEnabled: divinationCacheEnabled,
    divinationTtlSeconds: divinationCacheTtlSeconds,
    timeChartTtlSeconds: timeChartCacheTtlSeconds,
    memoryMaxEntries: cacheMemoryMaxEntries,
  },
  rateLimit: generalRateLimit,
  mail: {
    driver: mailDriver,
    fromName: mailFromName,
    fromAddress: mailFromAddress,
    smtp: {
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      user: smtpUser,
      pass: smtpPass,
    },
  },
  scheduler: {
    enabled: schedulerEnabled,
    inProcess: schedulerInProcess,
    timezone: schedulerTimezone,
    batchSize: schedulerBatchSize,
    lunarReminderOffsetDays,
    tokenCleanupGraceHours,
    cron: {
      dailyFortune: cronDailyFortune,
      lunarReminder: cronLunarReminder,
      tokenCleanup: cronTokenCleanup,
      dbBackup: cronDbBackup,
    },
  },
  backup: {
    cronEnabled: backupCronEnabled,
    dir: backupDir,
    retentionDays: backupRetentionDays,
    pgDumpPath,
  },
  upload: {
    dir: uploadDir,
    publicPath: "/uploads",
    avatarMaxBytes: uploadAvatarMaxBytes,
    floorplanMaxBytes: uploadFloorplanMaxBytes,
    floorplanMaxFilesPerUser: uploadFloorplanMaxFilesPerUser,
  },
  storage: {
    driver: storageConfig.driver,
    r2: storageConfig.r2,
    parseStorageConfig,
  },
  ai: {
    provider: aiProvider,
    configuredProvider: configuredAiProvider,
    requestTimeoutMs: aiRequestTimeoutMs,
    maxOutputTokens: aiMaxOutputTokens,
    maxHistoryMessages: aiMaxHistoryMessages,
    maxToolRounds: aiMaxToolRounds,
    ollama: {
      baseUrl: ollamaBaseUrl,
      model: ollamaModel,
    },
    gemini: {
      apiKey: geminiApiKey,
      model: geminiModel,
    },
    openrouter: {
      apiKey: openrouterApiKey,
      baseUrl: openrouterBaseUrl,
      model: openrouterModel,
    },
    cache: {
      enabled: aiCacheEnabled,
      ttlHours: aiCacheTtlHours,
      l1TtlSeconds: aiL1CacheTtlSeconds,
    },
    rateLimit: aiRateLimit,
  },
};
