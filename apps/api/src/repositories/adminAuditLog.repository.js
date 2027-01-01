const prismaConfig = require("#config/prisma.js");

const AUDIT_LOG_INCLUDE = Object.freeze({
  admin: {
    select: {
      id: true,
      email: true,
      fullName: true,
    },
  },
});

function toAuditLogDto(record) {
  if (!record) return null;
  return {
    id: record.id,
    adminId: record.adminId || null,
    admin: record.admin
      ? {
          id: record.admin.id,
          email: record.admin.email,
          fullName: record.admin.fullName,
        }
      : null,
    action: record.action,
    targetType: record.targetType,
    targetId: record.targetId || null,
    metadata: record.metadata ?? {},
    ip: record.ip || null,
    createdAt: record.createdAt,
  };
}

/**
 * Ghi nhận một bản ghi nhật ký thao tác quản trị vào `admin_audit_logs`.
 */
async function createLog(
  { adminId = null, action, targetType, targetId = null, metadata = {}, ip = null },
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const record = await executor.adminAuditLog.create({
    data: {
      adminId: adminId || null,
      action: String(action || "UNKNOWN").slice(0, 80),
      targetType: String(targetType || "system").slice(0, 60),
      targetId: targetId !== null && targetId !== undefined ? String(targetId).slice(0, 120) : null,
      metadata: metadata && typeof metadata === "object" ? metadata : {},
      ip: ip ? String(ip).slice(0, 64) : null,
    },
    include: AUDIT_LOG_INCLUDE,
  });
  return toAuditLogDto(record);
}

/**
 * Liệt kê nhật ký quản trị mới nhất có phân trang & lọc theo `action`.
 */
async function listLogs({ page = 1, limit = 20, action = null } = {}, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
  const where = action ? { action } : {};

  const [records, total, distinctActions] = await Promise.all([
    executor.adminAuditLog.findMany({
      where,
      include: AUDIT_LOG_INCLUDE,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
    }),
    executor.adminAuditLog.count({ where }),
    executor.adminAuditLog.findMany({
      distinct: ["action"],
      select: { action: true },
      orderBy: { action: "asc" },
    }),
  ]);

  return {
    items: records.map(toAuditLogDto),
    total,
    availableActions: distinctActions.map((row) => row.action).filter(Boolean),
  };
}

module.exports = {
  toAuditLogDto,
  createLog,
  listLogs,
};
