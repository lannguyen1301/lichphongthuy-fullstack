const env = require("#config/env.js");
const db = require("#config/db.js");

const GLOBAL_PRISMA_KEY = "__lptPrismaClient";
let prismaInstance = null;

/**
 * Khởi tạo lười (lazy singleton) PrismaClient kết nối PostgreSQL 18.
 * Ở môi trường development, gắn vào globalThis để không rò rỉ connection pool khi chạy node --watch.
 * @returns {import('@prisma/client').PrismaClient}
 */
function getPrismaClient() {
  if (prismaInstance) {
    return prismaInstance;
  }

  if (!env.isProd && globalThis[GLOBAL_PRISMA_KEY]) {
    prismaInstance = globalThis[GLOBAL_PRISMA_KEY];
    return prismaInstance;
  }

  // Lazy require để các unit test không dùng DB thật vẫn tải module nhanh và sạch
  const { PrismaClient } = require("@prisma/client");

  const client = new PrismaClient({
    datasources: {
      db: {
        url: env.db.connectionString,
      },
    },
    log: env.isDev ? ["warn", "error"] : ["error"],
  });

  prismaInstance = client;
  if (!env.isProd) {
    globalThis[GLOBAL_PRISMA_KEY] = client;
  }

  return prismaInstance;
}

/**
 * Trả về executor Prisma hợp lệ: ưu tiên TransactionClient (tx) nếu có, ngược lại dùng singleton PrismaClient
 * @param {any} [tx=null]
 * @returns {import('@prisma/client').PrismaClient}
 */
function getPrismaExecutor(tx = null) {
  if (tx && typeof tx.$queryRaw === "function") {
    return tx;
  }
  return getPrismaClient();
}

/**
 * Đóng gói lỗi cần ném ra SAU KHI giao dịch đã COMMIT thành công
 * (ví dụ: thu hồi toàn bộ phiên khi phát hiện Refresh Token Reuse rồi mới trả 401).
 * @param {Error} error
 */
function commitAndThrow(error) {
  return {
    __throwAfterCommit: error,
  };
}

/**
 * Thực thi Interactive Transaction nguyên tử qua Prisma ($transaction).
 * Tự động tương thích ngược với cơ chế monkey-patch db.getClient() của bộ unit test in-memory Chặng 1.
 *
 * @template T
 * @param {(tx: any) => Promise<T>} callback
 * @param {{ maxWait?: number, timeout?: number, isolationLevel?: string }} [options]
 * @returns {Promise<T>}
 */
async function runInTransaction(callback, options = {}) {
  if (typeof db.isGetClientMocked === "function" && db.isGetClientMocked()) {
    const mockClient = await db.getClient();
    let inTx = false;
    try {
      await mockClient.query("BEGIN");
      inTx = true;
      const mockResult = await callback(mockClient);
      await mockClient.query("COMMIT");
      inTx = false;

      if (mockResult && typeof mockResult === "object" && mockResult.__throwAfterCommit) {
        throw mockResult.__throwAfterCommit;
      }
      return mockResult;
    } catch (err) {
      if (inTx) {
        await mockClient.query("ROLLBACK").catch(() => {});
      }
      throw err;
    } finally {
      if (mockClient && typeof mockClient.release === "function") {
        mockClient.release();
      }
    }
  }

  const prisma = getPrismaClient();
  const txOptions = {
    maxWait: options.maxWait ?? 5000,
    timeout: options.timeout ?? 10000,
    ...(options.isolationLevel ? { isolationLevel: options.isolationLevel } : {}),
  };

  const result = await prisma.$transaction(async (tx) => callback(tx), txOptions);

  if (result && typeof result === "object" && result.__throwAfterCommit) {
    throw result.__throwAfterCommit;
  }

  return result;
}

/**
 * Đóng kết nối PrismaClient an toàn khi tắt tiến trình hoặc kết thúc Integration Test
 */
async function disconnectPrisma() {
  const active = prismaInstance || globalThis[GLOBAL_PRISMA_KEY] || null;
  prismaInstance = null;
  if (globalThis[GLOBAL_PRISMA_KEY]) {
    delete globalThis[GLOBAL_PRISMA_KEY];
  }
  if (active && typeof active.$disconnect === "function") {
    await active.$disconnect();
  }
}

function isUniqueConstraintError(err) {
  return Boolean(err && (err.code === "P2002" || err.code === "23505"));
}

function isForeignKeyConstraintError(err) {
  return Boolean(err && (err.code === "P2003" || err.code === "23503"));
}

function isInvalidIdentifierError(err) {
  return Boolean(err && (err.code === "P2023" || err.code === "22P02"));
}

function isRecordNotFoundError(err) {
  return Boolean(err && err.code === "P2025");
}

// Đăng ký hook dọn kết nối Prisma chung với db.closePool() để tương thích ngược toàn bộ test/scripts
if (typeof db.registerCloseHook === "function") {
  db.registerCloseHook(disconnectPrisma);
}

module.exports = {
  getPrismaClient,
  getPrismaExecutor,
  commitAndThrow,
  runInTransaction,
  disconnectPrisma,
  isUniqueConstraintError,
  isForeignKeyConstraintError,
  isInvalidIdentifierError,
  isRecordNotFoundError,
};
