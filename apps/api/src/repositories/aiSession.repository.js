const crypto = require("node:crypto");
const env = require("#config/env.js");
const { Prisma } = require("@prisma/client");
const prismaConfig = require("#config/prisma.js");
const { TS_MICRO_SQL_FORMAT, sliceKeysetPage, reorderByIds } = require("#utils/cursor.js");

const SESSION_SUMMARY_SELECT = Object.freeze({
  id: true,
  feature: true,
  title: true,
  provider: true,
  modelName: true,
  createdAt: true,
  updatedAt: true,
});

const MESSAGE_SELECT = Object.freeze({
  id: true,
  role: true,
  content: true,
  promptTokens: true,
  completionTokens: true,
  createdAt: true,
});

/**
 * Ký mã xác thực phiên cho khách vãng lai (Guest) bằng HMAC-SHA256 để chống IDOR
 * trên các bản ghi `ai_sessions` có `user_id = NULL`.
 */
function signGuestSessionToken(sessionId) {
  if (!sessionId || typeof sessionId !== "string") {
    throw new TypeError("aiSession.repository: sessionId là bắt buộc để ký guestToken");
  }
  return crypto
    .createHmac("sha256", env.auth.accessSecret)
    .update(`lpt-ai-guest-session-v2:${sessionId}`)
    .digest("hex");
}

function verifyGuestSessionToken(sessionId, candidateToken) {
  if (
    !sessionId ||
    typeof sessionId !== "string" ||
    !candidateToken ||
    typeof candidateToken !== "string"
  ) {
    return false;
  }
  const expected = signGuestSessionToken(sessionId);
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(candidateToken.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function toSessionSummaryDto(record) {
  if (!record) return null;
  return {
    id: record.id,
    feature: record.feature,
    title: record.title,
    provider: record.provider,
    modelName: record.modelName,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toSessionDetailDto(record) {
  if (!record) return null;
  return {
    ...toSessionSummaryDto(record),
    contextSnapshot: record.contextSnapshot,
    messages: Array.isArray(record.messages)
      ? record.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          promptTokens: m.promptTokens ?? 0,
          completionTokens: m.completionTokens ?? 0,
          createdAt: m.createdAt,
        }))
      : [],
  };
}

function assertUserId(userId) {
  if (typeof userId !== "string" || !userId.trim()) {
    throw new TypeError("aiSession.repository: userId là bắt buộc");
  }
}

async function createSession(
  { userId = null, feature, title, contextSnapshot, provider, modelName },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.aiSession.create({
    data: {
      userId: userId || null,
      feature,
      title: String(title || "Phiên luận giải AI").slice(0, 200),
      contextSnapshot: contextSnapshot ?? {},
      provider: String(provider || "gemini").slice(0, 40),
      modelName: String(modelName || "gemini-helium").slice(0, 80),
    },
  });
  return record;
}

/**
 * Tải chi tiết phiên kèm tin nhắn, đồng thời kiểm tra nghiêm ngặt quyền sở hữu (Chống IDOR):
 * - Nếu phiên gắn với `userId`: bắt buộc `authUserId === record.userId`.
 * - Nếu phiên của khách (`userId === null`): bắt buộc khớp chữ ký HMAC `guestToken`.
 */
async function findAccessibleSession(
  sessionId,
  { authUserId = null, guestToken = null } = {},
  tx = null
) {
  if (!sessionId || typeof sessionId !== "string") return null;
  const executor = prismaConfig.getPrismaExecutor(tx);

  const record = await executor.aiSession.findUnique({
    where: { id: sessionId },
    include: {
      messages: {
        select: MESSAGE_SELECT,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      },
    },
  });

  if (!record) return null;

  if (record.userId !== null) {
    if (!authUserId || record.userId !== authUserId) {
      return null;
    }
    return toSessionDetailDto(record);
  }

  if (!verifyGuestSessionToken(record.id, guestToken)) {
    return null;
  }

  return toSessionDetailDto(record);
}

async function appendMessage(
  { sessionId, role, content, promptTokens = 0, completionTokens = 0 },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const [message] = await Promise.all([
    executor.aiMessage.create({
      data: {
        sessionId,
        role,
        content: String(content ?? ""),
        promptTokens: Math.max(0, Number(promptTokens) || 0),
        completionTokens: Math.max(0, Number(completionTokens) || 0),
      },
      select: MESSAGE_SELECT,
    }),
    executor.aiSession
      .update({
        where: { id: sessionId },
        data: { updatedAt: new Date() },
        select: { id: true },
      })
      .catch(() => null),
  ]);

  return message;
}

async function listByUser(
  userId,
  { page = 1, limit = 15, feature = null } = {},
  tx = null
) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const where = {
    userId,
    ...(feature ? { feature } : {}),
  };

  const [records, total] = await Promise.all([
    executor.aiSession.findMany({
      where,
      select: SESSION_SUMMARY_SELECT,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    executor.aiSession.count({ where }),
  ]);

  return {
    items: records.map(toSessionSummaryDto),
    total,
  };
}

/**
 * Keyset (cursor) pagination — Chặng 5.3. Sort cố định `updated_at DESC, id DESC`
 * (khớp 100% idx_ai_sessions_user_updated / idx_ai_sessions_user_feature_updated).
 */
async function listKeysetByUser(
  userId,
  { limit = 15, feature = null, cursorKeys = null } = {},
  tx = null
) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);

  const conds = [Prisma.sql`user_id = ${userId}::uuid`];
  if (feature) conds.push(Prisma.sql`feature = ${feature}::feature_type`);
  if (cursorKeys) {
    const [t, i] = cursorKeys;
    conds.push(
      Prisma.sql`(updated_at <= ${t}::timestamptz AND (updated_at < ${t}::timestamptz OR id < ${i}::uuid))`
    );
  }

  const keyRows = await executor.$queryRaw`
    SELECT id,
           to_char(updated_at AT TIME ZONE 'UTC', ${TS_MICRO_SQL_FORMAT}) AS "tsKey"
    FROM ai_sessions
    WHERE ${Prisma.join(conds, " AND ")}
    ORDER BY updated_at DESC, id DESC
    LIMIT ${limit + 1}
  `;

  const { pageRows, hasMore } = sliceKeysetPage(keyRows, limit);
  const ids = pageRows.map((r) => r.id);
  const records = ids.length
    ? await executor.aiSession.findMany({
        where: { userId, id: { in: ids } },
        select: SESSION_SUMMARY_SELECT,
      })
    : [];
  const last = pageRows[pageRows.length - 1];

  return {
    items: reorderByIds(records, ids).map(toSessionSummaryDto),
    hasMore,
    nextKeys: last ? [last.tsKey, last.id] : null,
  };
}

async function deleteByIdAndUser(id, userId, tx = null) {
  assertUserId(userId);
  const executor = prismaConfig.getPrismaExecutor(tx);
  const result = await executor.aiSession.deleteMany({
    where: { id, userId },
  });
  return result.count > 0;
}

async function findValidCache(inputHash, tx = null) {
  if (!inputHash || typeof inputHash !== "string") return null;
  const executor = prismaConfig.getPrismaExecutor(tx);

  const row = await executor.aiResponseCache.findUnique({
    where: { inputHash },
  });

  if (!row) return null;

  const now = new Date();
  if (row.expiresAt <= now) {
    await executor.aiResponseCache
      .delete({ where: { inputHash } })
      .catch(() => null);
    return null;
  }

  const updated = await executor.aiResponseCache
    .update({
      where: { id: row.id },
      data: { hitCount: { increment: 1 } },
    })
    .catch(() => row);

  return updated;
}

async function upsertCache(
  { feature, inputHash, responseText, modelName, ttlHours = 72 },
  tx = null
) {
  if (!inputHash || !responseText || !String(responseText).trim()) return null;
  const executor = prismaConfig.getPrismaExecutor(tx);
  const expiresAt = new Date(Date.now() + Math.max(1, Number(ttlHours) || 72) * 3600 * 1000);

  return executor.aiResponseCache.upsert({
    where: { inputHash },
    create: {
      feature,
      inputHash,
      responseText: String(responseText),
      modelName: String(modelName || "gemini-helium").slice(0, 80),
      hitCount: 1,
      expiresAt,
    },
    update: {
      responseText: String(responseText),
      modelName: String(modelName || "gemini-helium").slice(0, 80),
      expiresAt,
      hitCount: { increment: 1 },
    },
  });
}

async function incrementCacheHitCount(inputHash, tx = null) {
  if (!inputHash || typeof inputHash !== "string") return null;
  const executor = prismaConfig.getPrismaExecutor(tx);
  return executor.aiResponseCache
    .updateMany({
      where: {
        inputHash,
        expiresAt: { gt: new Date() },
      },
      data: {
        hitCount: { increment: 1 },
      },
    })
    .catch(() => null);
}

async function deleteExpiredCacheBefore(cutoffDate = new Date(), tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const cutoff = cutoffDate instanceof Date ? cutoffDate : new Date(cutoffDate);
  const result = await executor.aiResponseCache.deleteMany({
    where: {
      expiresAt: { lte: cutoff },
    },
  });
  return result.count;
}

/**
 * Thống kê lượt sử dụng Trợ lý AI trực tiếp từ các bảng hiện có (`ai_sessions`, `ai_messages`, `ai_response_cache`)
 * trong khoảng thời gian [startAt, endExclusive) và tổng tích lũy.
 */
async function getAiUsageAnalytics({ startAt, endExclusive }, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const periodWhere = {
    createdAt: {
      gte: startAt,
      lt: endExclusive,
    },
  };

  const [
    sessionsInPeriod,
    sessionsByFeatureRows,
    messagesInPeriodRows,
    totalSessions,
    totalMessages,
    cacheAggregate,
  ] = await Promise.all([
    executor.aiSession.count({ where: periodWhere }),
    executor.aiSession.groupBy({
      by: ["feature"],
      where: periodWhere,
      _count: { _all: true },
    }),
    executor.aiMessage.groupBy({
      by: ["role"],
      where: periodWhere,
      _count: { _all: true },
    }),
    executor.aiSession.count(),
    executor.aiMessage.count(),
    executor.aiResponseCache.aggregate({
      _count: { _all: true },
      _sum: { hitCount: true },
    }),
  ]);

  let userTurnsInPeriod = 0;
  let assistantRepliesInPeriod = 0;
  for (const row of messagesInPeriodRows) {
    const count = Number(row._count?._all) || 0;
    if (row.role === "user") userTurnsInPeriod += count;
    else if (row.role === "assistant") assistantRepliesInPeriod += count;
  }

  const byFeature = sessionsByFeatureRows
    .map((row) => ({
      feature: row.feature,
      sessions: Number(row._count?._all) || 0,
    }))
    .filter((row) => row.sessions > 0)
    .sort((a, b) => b.sessions - a.sessions || String(a.feature).localeCompare(String(b.feature)));

  return {
    sessionsInPeriod,
    userTurnsInPeriod,
    assistantRepliesInPeriod,
    totalSessions,
    totalMessages,
    cacheEntries: Number(cacheAggregate?._count?._all) || 0,
    cacheTotalHits: Number(cacheAggregate?._sum?.hitCount) || 0,
    byFeature,
  };
}

module.exports = {
  signGuestSessionToken,
  verifyGuestSessionToken,
  createSession,
  findAccessibleSession,
  appendMessage,
  listByUser,
  listKeysetByUser,
  deleteByIdAndUser,
  findValidCache,
  upsertCache,
  incrementCacheHitCount,
  deleteExpiredCacheBefore,
  getAiUsageAnalytics,
};
