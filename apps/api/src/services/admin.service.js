const env = require("#config/env.js");
const prismaConfig = require("#config/prisma.js");
const ApiError = require("#utils/ApiError.js");
const healthService = require("#services/health.service.js");
const systemSettingService = require("#services/systemSetting.service.js");
const aiMetrics = require("#services/ai/aiMetrics.service.js");
const userRepository = require("#repositories/user.repository.js");
const refreshTokenRepository = require("#repositories/refreshToken.repository.js");
const systemSettingRepository = require("#repositories/systemSetting.repository.js");
const adminAuditLogRepository = require("#repositories/adminAuditLog.repository.js");

const FEATURED_PROVIDERS = Object.freeze([
  { key: "gemini", label: "Google Gemini" },
  { key: "openrouter", label: "OpenRouter" },
]);

function roundPercent(numerator, denominator) {
  if (!denominator || denominator <= 0) return 0;
  return Number(((numerator / denominator) * 100).toFixed(2));
}

function isProviderConfigured(providerKey) {
  if (providerKey === "gemini") return Boolean(env.ai.gemini.apiKey);
  if (providerKey === "openrouter") return Boolean(env.ai.openrouter.apiKey);
  if (providerKey === "ollama") return Boolean(env.ai.ollama.baseUrl);
  if (providerKey === "mock") return true;
  return false;
}

function resolveActiveAiModel() {
  const provider = env.ai.provider;
  if (provider === "gemini") return env.ai.gemini.model;
  if (provider === "openrouter") return env.ai.openrouter.model;
  if (provider === "ollama") return env.ai.ollama.model;
  return "mock-deterministic-v2";
}

async function computeAiAndReadingStats() {
  const prisma = prismaConfig.getPrismaClient();

  const [
    totalReadings,
    readingsByFeatureRows,
    sessionsByProviderRows,
    msgCountsByProviderRows,
    cacheStats,
  ] = await Promise.all([
    prisma.savedReading.count(),
    prisma.savedReading.groupBy({
      by: ["feature"],
      _count: { _all: true },
    }),
    prisma.aiSession.groupBy({
      by: ["provider"],
      _count: { _all: true },
    }),
    prisma.$queryRaw`
      SELECT
        LOWER(s.provider) AS provider,
        COUNT(*) FILTER (WHERE m.role = 'user')::int AS "userTurns",
        COUNT(*) FILTER (WHERE m.role = 'assistant')::int AS "assistantReplies"
      FROM ai_sessions s
      LEFT JOIN ai_messages m ON m.session_id = s.id
      GROUP BY LOWER(s.provider)
    `,
    prisma.aiResponseCache.aggregate({
      _count: { _all: true },
      _sum: { hitCount: true },
    }),
  ]);

  const readingsByFeature = {};
  for (const row of readingsByFeatureRows) {
    readingsByFeature[row.feature] = row._count._all;
  }

  const dbSessionsMap = new Map();
  for (const row of sessionsByProviderRows) {
    const key = String(row.provider || "").trim().toLowerCase();
    dbSessionsMap.set(key, (dbSessionsMap.get(key) || 0) + (row._count?._all || 0));
  }

  const dbTurnsMap = new Map();
  for (const row of msgCountsByProviderRows) {
    const key = String(row.provider || "").trim().toLowerCase();
    const userTurns = Number(row.userTurns) || 0;
    const assistantReplies = Number(row.assistantReplies) || 0;
    dbTurnsMap.set(key, {
      userTurns,
      assistantReplies,
      failedTurns: Math.max(0, userTurns - assistantReplies),
    });
  }

  const runtimeMetrics = aiMetrics.getRuntimeMetrics();

  const buildProviderRow = (providerKey, label) => {
    const sessions = dbSessionsMap.get(providerKey) || 0;
    const dbTurns = dbTurnsMap.get(providerKey) || {
      userTurns: 0,
      assistantReplies: 0,
      failedTurns: 0,
    };
    const runtime = runtimeMetrics[providerKey] || {
      attempts: 0,
      successes: 0,
      errors: 0,
      lastErrorCode: null,
      lastErrorAt: null,
    };

    // Lấy giá trị lớn hơn giữa DB log lịch sử và bộ đếm runtime (tránh đếm trùng nhưng vẫn bắt lỗi trước fallback)
    const errorCalls = Math.max(dbTurns.failedTurns, runtime.errors);
    const successCalls = Math.max(dbTurns.assistantReplies, runtime.successes);
    const totalCalls = Math.max(dbTurns.userTurns, successCalls + errorCalls, runtime.attempts);

    return {
      provider: providerKey,
      label,
      configured: isProviderConfigured(providerKey),
      sessions,
      totalCalls,
      successCalls,
      errorCalls,
      errorRate: roundPercent(errorCalls, totalCalls),
      lastErrorCode: runtime.lastErrorCode,
      lastErrorAt: runtime.lastErrorAt,
    };
  };

  const featuredProviderStats = FEATURED_PROVIDERS.map(({ key, label }) =>
    buildProviderRow(key, label)
  );

  // Gom toàn bộ các provider (kể cả ollama/mock nếu có trong log) cho KPI tổng
  const allProviderKeys = new Set([
    ...FEATURED_PROVIDERS.map((p) => p.key),
    ...dbSessionsMap.keys(),
    ...dbTurnsMap.keys(),
    ...Object.keys(runtimeMetrics),
  ]);

  let totalSessions = 0;
  let totalCalls = 0;
  let totalErrors = 0;
  for (const key of allProviderKeys) {
    if (!key) continue;
    const row = buildProviderRow(key, key);
    totalSessions += row.sessions;
    totalCalls += row.totalCalls;
    totalErrors += row.errorCalls;
  }

  return {
    readings: {
      total: totalReadings,
      byFeature: readingsByFeature,
    },
    ai: {
      totalSessions,
      totalCalls,
      totalErrors,
      errorRate: roundPercent(totalErrors, totalCalls),
      cacheEntries: cacheStats?._count?._all ?? 0,
      cacheTotalHits: Number(cacheStats?._sum?.hitCount) || 0,
      providers: featuredProviderStats,
    },
  };
}

/**
 * GET /api/v1/admin/overview — Tổng quan KPI vận hành, AI theo provider & trạng thái hệ thống.
 */
async function getOverview() {
  const [users, stats, health, settings] = await Promise.all([
    userRepository.getUserOverviewStats(),
    computeAiAndReadingStats(),
    healthService.getSystemHealth({ includeDetails: true }),
    systemSettingService.getSettings({ bypassCache: true }),
  ]);

  const geminiConfigured = Boolean(env.ai.gemini.apiKey);
  const openrouterConfigured = Boolean(env.ai.openrouter.apiKey);
  const activeConfigured = isProviderConfigured(env.ai.provider);
  const aiSystemStatus = !settings.aiEnabled
    ? "disabled"
    : activeConfigured || geminiConfigured || openrouterConfigured
      ? "ready"
      : "unconfigured";

  return {
    users,
    readings: stats.readings,
    ai: {
      enabled: settings.aiEnabled,
      activeProvider: env.ai.provider,
      activeModel: resolveActiveAiModel(),
      ...stats.ai,
    },
    system: {
      status: health.status,
      uptimeSeconds: health.uptimeSeconds,
      database: health.database,
      redis: health.redis,
      ai: {
        enabled: settings.aiEnabled,
        status: aiSystemStatus,
        provider: env.ai.provider,
        configuredProvider: env.ai.configuredProvider,
        model: resolveActiveAiModel(),
        geminiConfigured,
        openrouterConfigured,
      },
    },
    settings,
  };
}

/**
 * GET /api/v1/admin/users — Danh sách người dùng có phân trang, tìm kiếm, lọc role & status.
 */
async function listUsers({ page = 1, limit = 10, search = null, role = null, status = null } = {}) {
  const { items, total } = await userRepository.listAdminUsers({
    page,
    limit,
    search,
    role,
    status,
  });

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * PATCH /api/v1/admin/users/:id/status — Khóa (SUSPENDED) / Mở khóa (ACTIVE) tài khoản.
 * - Cấm Admin tự khóa chính mình.
 * - Khi khóa: thu hồi toàn bộ Refresh Token đang hoạt động & ghi AdminAuditLog trong cùng Transaction.
 */
async function updateUserStatus({ targetUserId, status, reason = null, actor, ip = null }) {
  const normalizedStatus = String(status || "").trim().toUpperCase();
  if (normalizedStatus !== "ACTIVE" && normalizedStatus !== "SUSPENDED") {
    throw ApiError.badRequest("Trạng thái tài khoản chỉ chấp nhận ACTIVE hoặc SUSPENDED", {
      code: "VALIDATION_ERROR",
    });
  }

  if (actor?.id && targetUserId === actor.id && normalizedStatus === "SUSPENDED") {
    throw ApiError.badRequest("Bạn không thể tự khóa tài khoản quản trị của chính mình.", {
      code: "ADMIN_SELF_SUSPEND_FORBIDDEN",
    });
  }

  return prismaConfig.runInTransaction(async (tx) => {
    const existing = await userRepository.findById(targetUserId, tx);
    if (!existing) {
      throw ApiError.notFound("Không tìm thấy tài khoản người dùng", {
        code: "USER_NOT_FOUND",
      });
    }

    const previousStatus = String(existing.status || "ACTIVE").toUpperCase();
    const isSuspending = normalizedStatus === "SUSPENDED";
    const cleanReason = isSuspending ? (reason ? String(reason).trim() : null) : null;

    const updatedUser = await userRepository.updateUserStatus(
      targetUserId,
      {
        status: normalizedStatus,
        suspendedAt: isSuspending ? new Date() : null,
        suspendedReason: cleanReason,
      },
      tx
    );

    let revokedSessions = 0;
    if (isSuspending) {
      revokedSessions = await refreshTokenRepository.revokeAllActiveByUserId(targetUserId, tx);
    }

    const auditLog = await adminAuditLogRepository.createLog(
      {
        adminId: actor?.id || null,
        action: isSuspending ? "USER_SUSPENDED" : "USER_ACTIVATED",
        targetType: "user",
        targetId: targetUserId,
        metadata: {
          email: existing.email,
          fullName: existing.full_name,
          previousStatus,
          nextStatus: normalizedStatus,
          reason: cleanReason,
          revokedSessions,
        },
        ip,
      },
      tx
    );

    return {
      user: updatedUser,
      revokedSessions,
      auditLogId: auditLog.id,
    };
  });
}

/**
 * GET /api/v1/admin/settings — Lấy cấu hình vận hành hệ thống hiện tại.
 */
async function getSettings() {
  return systemSettingService.getSettings({ bypassCache: true });
}

/**
 * PATCH /api/v1/admin/settings — Cập nhật công tắc AI & Banner thông báo khẩn toàn site, ghi AdminAuditLog.
 */
async function updateSettings({ patch, actor, ip = null }) {
  const result = await prismaConfig.runInTransaction(async (tx) => {
    const before = await systemSettingRepository.getGlobalSetting(tx);

    const nextAiEnabled =
      patch.aiEnabled !== undefined ? Boolean(patch.aiEnabled) : before.aiEnabled;
    const nextAnnouncementEnabled =
      patch.announcementEnabled !== undefined
        ? Boolean(patch.announcementEnabled)
        : before.announcementEnabled;
    const nextAnnouncementText =
      patch.announcementText !== undefined
        ? String(patch.announcementText).trim()
        : before.announcementText;
    const nextAnnouncementTone =
      patch.announcementTone !== undefined
        ? patch.announcementTone
        : before.announcementTone;

    if (nextAnnouncementEnabled && !nextAnnouncementText) {
      throw ApiError.badRequest(
        "Vui lòng nhập nội dung thông báo khi bật Banner thông báo khẩn toàn site.",
        {
          code: "VALIDATION_ERROR",
          errors: [
            {
              field: "announcementText",
              issue: "Nội dung thông báo không được để trống khi đang bật Banner",
            },
          ],
        }
      );
    }

    const updated = await systemSettingRepository.upsertGlobalSetting(
      {
        aiEnabled: nextAiEnabled,
        announcementEnabled: nextAnnouncementEnabled,
        announcementText: nextAnnouncementText,
        announcementTone: nextAnnouncementTone,
        updatedById: actor?.id || null,
      },
      tx
    );

    const changedFields = [];
    if (before.aiEnabled !== updated.aiEnabled) changedFields.push("aiEnabled");
    if (before.announcementEnabled !== updated.announcementEnabled) {
      changedFields.push("announcementEnabled");
    }
    if (before.announcementText !== updated.announcementText) {
      changedFields.push("announcementText");
    }
    if (before.announcementTone !== updated.announcementTone) {
      changedFields.push("announcementTone");
    }

    const auditLog = await adminAuditLogRepository.createLog(
      {
        adminId: actor?.id || null,
        action: "SETTINGS_UPDATED",
        targetType: "system_setting",
        targetId: systemSettingRepository.GLOBAL_SETTING_KEY,
        metadata: {
          changedFields,
          before: {
            aiEnabled: before.aiEnabled,
            announcementEnabled: before.announcementEnabled,
            announcementText: before.announcementText,
            announcementTone: before.announcementTone,
          },
          after: {
            aiEnabled: updated.aiEnabled,
            announcementEnabled: updated.announcementEnabled,
            announcementText: updated.announcementText,
            announcementTone: updated.announcementTone,
          },
        },
        ip,
      },
      tx
    );

    return {
      settings: updated,
      auditLogId: auditLog.id,
    };
  });

  systemSettingService.invalidateCache();
  return result;
}

/**
 * GET /api/v1/admin/audit-logs — Danh sách nhật ký quản trị có phân trang & lọc theo action.
 */
async function listAuditLogs({ page = 1, limit = 20, action = null } = {}) {
  const { items, total, availableActions } = await adminAuditLogRepository.listLogs({
    page,
    limit,
    action,
  });

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      availableActions,
    },
  };
}

module.exports = {
  getOverview,
  listUsers,
  updateUserStatus,
  getSettings,
  updateSettings,
  listAuditLogs,
};
