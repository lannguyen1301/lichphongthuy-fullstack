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

/**
 * Thống kê số lượng thao tác quản trị theo loại hành động (action) trong khoảng [startAt, endExclusive).
 */
async function getActionCountsInRange({ startAt, endExclusive }, tx = null) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const grouped = await executor.adminAuditLog.groupBy({
    by: ["action"],
    where: {
      createdAt: {
        gte: startAt,
        lt: endExclusive,
      },
    },
    _count: { _all: true },
  });

  const byAction = grouped
    .map((row) => ({
      action: row.action,
      count: Number(row._count?._all) || 0,
    }))
    .filter((row) => row.action && row.count > 0)
    .sort((a, b) => b.count - a.count || a.action.localeCompare(b.action));

  const totalInPeriod = byAction.reduce((sum, item) => sum + item.count, 0);

  return {
    totalInPeriod,
    byAction,
  };
}

/**
 * Lấy danh sách nhật ký quản trị để xuất báo cáo CSV (lọc theo action, from, to; giới hạn tối đa 2000 dòng).
 */
async function listLogsForExport(
  { action = null, from = null, to = null, limit = 2000 } = {},
  tx = null
) {
  const executor = prismaConfig.getPrismaExecutor(tx);
  const safeLimit = Math.min(2000, Math.max(1, Number(limit) || 2000));

  const where = {};
  if (action) {
    where.action = action;
  }
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = from;
    if (to) where.createdAt.lte = to;
  }

  const records = await executor.adminAuditLog.findMany({
    where,
    include: AUDIT_LOG_INCLUDE,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: safeLimit + 1,
  });

  const truncated = records.length > safeLimit;
  const pageRecords = truncated ? records.slice(0, safeLimit) : records;

  return {
    items: pageRecords.map(toAuditLogDto),
    truncated,
  };
}

module.exports = {
  toAuditLogDto,
  createLog,
  listLogs,
  getActionCountsInRange,
  listLogsForExport,
};
