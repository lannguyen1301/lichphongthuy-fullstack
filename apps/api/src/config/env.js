const path = require("path");
const dotenv = require("dotenv");

// Luôn nạp đúng file apps/api/.env bất kể lệnh chạy từ root hay apps/api
dotenv.config({ path: path.join(__dirname, "..", "..", ".env") });

const nodeEnv = process.env.NODE_ENV || "development";
const port = Number(process.env.PORT) || 4000;
const apiPrefix = process.env.API_PREFIX || "/api/v1";

const corsOrigins = (process.env.CORS_ORIGIN || "http://localhost:5173,http://localhost:3000")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);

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

const parsePositiveInt = (rawValue, fallback) => {
  const parsed = Number(rawValue);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const parseNonNegativeInt = (rawValue, fallback) => {
  const parsed = Number(rawValue);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};

const appFrontendUrl = (process.env.APP_FRONTEND_URL || "http://localhost:5173")
  .trim()
  .replace(/\/+$/, "");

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

module.exports = {
  nodeEnv,
  isDev: nodeEnv === "development",
  isProd: nodeEnv === "production",
  isTest: nodeEnv === "test",
  port,
  apiPrefix,
  corsOrigins,
  app: {
    frontendUrl: appFrontendUrl,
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
};
