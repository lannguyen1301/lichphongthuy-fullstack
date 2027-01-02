const { todayDateOnly } = require("#utils/dateOnly.js");
const { buildCsvString, formatCsvTimestamp } = require("#utils/csvExport.js");
const systemSettingService = require("#services/systemSetting.service.js");
const userRepository = require("#repositories/user.repository.js");
const cmsRepository = require("#repositories/cms.repository.js");
const adminAuditLogRepository = require("#repositories/adminAuditLog.repository.js");
const aiSessionRepository = require("#repositories/aiSession.repository.js");

const ANALYTICS_TIME_ZONE = "Asia/Ho_Chi_Minh";
const ALLOWED_ANALYTICS_DAYS = Object.freeze([7, 30, 90]);
const MAX_AUDIT_EXPORT_ROWS = 2000;

function shiftDateOnly(dateStr, deltaDays) {
  const [year, month, day] = String(dateStr).split("-").map(Number);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/**
 * Tạo khung thời gian N ngày liên tiếp kết thúc vào hôm nay theo múi giờ Việt Nam (GMT+7).
 * @param {number} days
 * @param {Date} [now]
 */
function buildDateRangeWindow(days, now = new Date()) {
  const safeDays = ALLOWED_ANALYTICS_DAYS.includes(days) ? days : 30;
  const endDate = todayDateOnly(ANALYTICS_TIME_ZONE, now);
  const startDate = shiftDateOnly(endDate, -(safeDays - 1));
  const nextDayAfterEnd = shiftDateOnly(endDate, 1);

  const dates = [];
  for (let i = 0; i < safeDays; i += 1) {
    dates.push(shiftDateOnly(startDate, i));
  }

  return {
    days: safeDays,
    from: startDate,
    to: endDate,
    timeZone: ANALYTICS_TIME_ZONE,
    startAt: new Date(`${startDate}T00:00:00.000+07:00`),
    endExclusive: new Date(`${nextDayAfterEnd}T00:00:00.000+07:00`),
    dates,
  };
}

/**
 * GET /api/v1/admin/analytics/overview?days=7|30|90
 * Tổng hợp tăng trưởng người dùng theo ngày, trạng thái ACTIVE/SUSPENDED,
 * tiến độ nội dung CMS (PUBLISHED/DRAFT), hoạt động quản trị & lượt dùng AI thực tế từ DB.
 */
async function getAnalyticsOverview({ days = 30, now = new Date() } = {}) {
  const windowInfo = buildDateRangeWindow(days, now);

  const [userCounts, rawUsersByDay, cms, auditActivity, aiUsage, settings] =
    await Promise.all([
      userRepository.getUserStatusCounts(),
      userRepository.getUserGrowthByDay({
        startAt: windowInfo.startAt,
        endExclusive: windowInfo.endExclusive,
        timeZone: windowInfo.timeZone,
      }),
      cmsRepository.getCmsStatusSummary(),
      adminAuditLogRepository.getActionCountsInRange({
        startAt: windowInfo.startAt,
        endExclusive: windowInfo.endExclusive,
      }),
      aiSessionRepository.getAiUsageAnalytics({
        startAt: windowInfo.startAt,
        endExclusive: windowInfo.endExclusive,
      }),
      systemSettingService.getSettings({ bypassCache: true }),
    ]);

  const countByDateMap = new Map();
  for (const row of rawUsersByDay || []) {
    countByDateMap.set(row.date, Number(row.count) || 0);
  }

  const usersByDay = windowInfo.dates.map((date) => ({
    date,
    count: countByDateMap.get(date) || 0,
  }));

  const newInPeriod = usersByDay.reduce((sum, item) => sum + item.count, 0);

  const aiEnabled = Boolean(settings?.aiEnabled);
  let aiNote =
    "Thống kê tổng hợp trực tiếp từ dữ liệu phiên hỏi đáp AI (ai_sessions, ai_messages) lưu trong PostgreSQL.";
  if (!aiEnabled) {
    aiNote =
      "Trợ lý AI hiện đang tạm tắt bảo trì; số liệu bên dưới phản ánh lịch sử phiên AI thực tế đã ghi nhận trong DB.";
  } else if (aiUsage.sessionsInPeriod === 0) {
    aiNote = `Chưa ghi nhận phiên hỏi đáp AI mới trong ${windowInfo.days} ngày gần nhất.`;
  }

  return {
    range: {
      days: windowInfo.days,
      from: windowInfo.from,
      to: windowInfo.to,
      timeZone: windowInfo.timeZone,
    },
    users: {
      total: userCounts.total,
      active: userCounts.active,
      suspended: userCounts.suspended,
      newInPeriod,
    },
    usersByDay,
    cms,
    auditActivity,
    ai: {
      aiEnabled,
      hasUsageLogs: true,
      sessionsInPeriod: aiUsage.sessionsInPeriod,
      userTurnsInPeriod: aiUsage.userTurnsInPeriod,
      assistantRepliesInPeriod: aiUsage.assistantRepliesInPeriod,
      totalSessions: aiUsage.totalSessions,
      totalMessages: aiUsage.totalMessages,
      cacheEntries: aiUsage.cacheEntries,
      cacheTotalHits: aiUsage.cacheTotalHits,
      byFeature: aiUsage.byFeature,
      note: aiNote,
    },
  };
}

const AUDIT_CSV_COLUMNS = Object.freeze([
  { header: "id", accessor: (row) => row.id },
  {
    header: "created_at",
    accessor: (row) => formatCsvTimestamp(row.createdAt, ANALYTICS_TIME_ZONE),
  },
  { header: "action", accessor: (row) => row.action },
  { header: "admin_email", accessor: (row) => row.admin?.email || "" },
  { header: "admin_name", accessor: (row) => row.admin?.fullName || "" },
  { header: "target_type", accessor: (row) => row.targetType || "" },
  { header: "target_id", accessor: (row) => row.targetId || "" },
  { header: "ip", accessor: (row) => row.ip || "" },
  {
    header: "metadata",
    accessor: (row) => {
      if (!row.metadata || typeof row.metadata !== "object") return "{}";
      try {
        return JSON.stringify(row.metadata);
      } catch (_err) {
        return "{}";
      }
    },
  },
]);

/**
 * GET /api/v1/admin/audit-logs/export
 * Xuất tối đa 2000 dòng AdminAuditLog sang CSV chuẩn UTF-8 BOM, chống CSV Formula Injection,
 * đồng thời ghi nhận sự kiện `AUDIT_EXPORTED` vào bảng `admin_audit_logs`.
 */
async function exportAuditLogsCsv({
  action = null,
  from = null,
  to = null,
  fromRaw = null,
  toRaw = null,
  actor = null,
  ip = null,
} = {}) {
  const { items, truncated } = await adminAuditLogRepository.listLogsForExport({
    action,
    from,
    to,
    limit: MAX_AUDIT_EXPORT_ROWS,
  });

  const csv = buildCsvString({
    columns: AUDIT_CSV_COLUMNS,
    rows: items,
  });

  const today = todayDateOnly(ANALYTICS_TIME_ZONE);
  const filename = `audit-logs-${today}.csv`;

  const auditLog = await adminAuditLogRepository.createLog({
    adminId: actor?.id || null,
    action: "AUDIT_EXPORTED",
    targetType: "admin_audit_log",
    targetId: filename,
    metadata: {
      filters: {
        action: action || null,
        from: fromRaw || null,
        to: toRaw || null,
      },
      rowCount: items.length,
      maxRows: MAX_AUDIT_EXPORT_ROWS,
      truncated,
    },
    ip,
  });

  return {
    csv,
    filename,
    rowCount: items.length,
    truncated,
    auditLogId: auditLog.id,
  };
}

module.exports = {
  ANALYTICS_TIME_ZONE,
  ALLOWED_ANALYTICS_DAYS,
  MAX_AUDIT_EXPORT_ROWS,
  buildDateRangeWindow,
  getAnalyticsOverview,
  exportAuditLogsCsv,
};
