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

module.exports = {
  nodeEnv,
  isDev: nodeEnv === "development",
  isProd: nodeEnv === "production",
  port,
  apiPrefix,
  corsOrigins,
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
};
