const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");

process.env.NODE_ENV = "test";

const env = require("#config/env.js");
const db = require("#config/db.js");
const prismaConfig = require("#config/prisma.js");
const createApp = require("../src/app.js");
const {
  UTF8_BOM,
  escapeCsvCell,
  buildCsvString,
} = require("#utils/csvExport.js");
const {
  MAX_AUDIT_EXPORT_ROWS,
  buildDateRangeWindow,
} = require("#services/adminAnalytics.service.js");
const { todayDateOnly } = require("#utils/dateOnly.js");

function startTestServer(app) {
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${port}`,
      });
    });
  });
}

function closeTestServer(server) {
  return new Promise((resolve) => server.close(resolve));
}

async function registerUser(baseUrl, { email, password = "AnalyticsPass123!", fullName }) {
  const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, fullName }),
  });
  const body = await res.json();
  return { status: res.status, body };
}

test("Đợt 9 (Unit) — csvExport: UTF-8 BOM, RFC 4180 & chống CSV Formula Injection (=, +, -, @, \\t, \\r)", () => {
  assert.equal(MAX_AUDIT_EXPORT_ROWS, 2000);

  // Kiểm thử toàn bộ 6 ký tự kích hoạt Formula Injection bắt buộc
  assert.equal(escapeCsvCell("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
  assert.equal(escapeCsvCell("+SUM(1,2)"), "\"'+SUM(1,2)\"");
  assert.equal(escapeCsvCell("-2+3"), "'-2+3");
  assert.equal(escapeCsvCell("@SUM(A1:A5)"), "'@SUM(A1:A5)");
  assert.equal(escapeCsvCell("\t=1+1"), "\"'\t=1+1\"");
  assert.equal(escapeCsvCell("\r=1+1"), "\"'\r=1+1\"");
  assert.equal(escapeCsvCell("  =HYPERLINK(\"http://evil\")"), "\"'  =HYPERLINK(\"\"http://evil\"\")\"");

  // Tiếng Việt có dấu & chuỗi bình thường không bị biến dạng
  assert.equal(escapeCsvCell("Nguyễn Văn Hùng — Quản trị"), "Nguyễn Văn Hùng — Quản trị");
  assert.equal(escapeCsvCell("Có dấu phẩy, và \"ngoặc kép\""), "\"Có dấu phẩy, và \"\"ngoặc kép\"\"\"");
  assert.equal(escapeCsvCell(null), "");
  assert.equal(escapeCsvCell(undefined), "");

  // Kiểm thử buildCsvString có UTF-8 BOM đầu file
  const csv = buildCsvString({
    columns: [
      { header: "name", accessor: (r) => r.name },
      { header: "payload", accessor: (r) => r.payload },
    ],
    rows: [
      { name: "Trần Thị Minh", payload: "=1+1" },
      { name: "Lê Hoàng", payload: "\t@SUM(1)" },
    ],
  });
  assert.equal(csv.startsWith(UTF8_BOM), true);
  const rawBytes = Buffer.from(csv, "utf8");
  assert.equal(rawBytes[0], 0xef);
  assert.equal(rawBytes[1], 0xbb);
  assert.equal(rawBytes[2], 0xbf);
  assert.ok(csv.includes("Trần Thị Minh,'=1+1"));
  assert.ok(csv.includes("Lê Hoàng,\"'\t@SUM(1)\""));

  // Khung ngày GMT+7 trả đúng số lượng ngày liên tiếp
  const w7 = buildDateRangeWindow(7, new Date("2027-01-01T10:00:00Z"));
  assert.equal(w7.dates.length, 7);
  assert.equal(w7.from, "2026-12-26");
  assert.equal(w7.to, "2027-01-01");
  const w90 = buildDateRangeWindow(90, new Date("2027-01-01T10:00:00Z"));
  assert.equal(w90.dates.length, 90);
});

test(
  "Đợt 9 (API) — Analytics Overview & Audit Logs CSV Export: RBAC 401/403, validate days, số liệu tổng hợp & CSV BOM + chống Formula Injection",
  { skip: !env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false },
  async () => {
    const prisma = prismaConfig.getPrismaClient();
    const originalAdminEmailsEnv = process.env.ADMIN_EMAILS;

    const suffix = crypto.randomUUID().slice(0, 8);
    const adminEmail = `adm_ana_${suffix}@test.lichphongthuy.local`;
    const memberEmail = `usr_ana_${suffix}@test.lichphongthuy.local`;
    const suspendedEmail = `sus_ana_${suffix}@test.lichphongthuy.local`;

    const createdUserIds = [];
    const createdPrayerIds = [];
    const createdFigureIds = [];
    const createdHolidayIds = [];
    const createdAiSessionIds = [];
    const createdAuditIds = [];

    const app = createApp();
    const { server, baseUrl } = await startTestServer(app);

    try {
      // 1. Tạo Admin (qua ADMIN_EMAILS) + 1 user thường
      process.env.ADMIN_EMAILS = adminEmail;
      const regAdmin = await registerUser(baseUrl, {
        email: adminEmail,
        fullName: "Quản Trị Phân Tích Đợt 9",
      });
      assert.equal(regAdmin.status, 201);
      const adminId = regAdmin.body.data.user.id;
      const adminToken = regAdmin.body.data.tokens.accessToken;
      createdUserIds.push(adminId);

      const regMember = await registerUser(baseUrl, {
        email: memberEmail,
        fullName: "Người Dùng Thường",
      });
      assert.equal(regMember.status, 201);
      const memberId = regMember.body.data.user.id;
      const memberToken = regMember.body.data.tokens.accessToken;
      createdUserIds.push(memberId);

      // 2. RBAC 401/403 cho cả 2 endpoint mới
      const protectedPaths = [
        "/api/v1/admin/analytics/overview",
        "/api/v1/admin/analytics/overview?days=7",
        "/api/v1/admin/audit-logs/export",
      ];

      for (const pathUrl of protectedPaths) {
        const guestRes = await fetch(`${baseUrl}${pathUrl}`);
        assert.equal(guestRes.status, 401, `${pathUrl} phải trả 401 cho khách`);

        const userRes = await fetch(`${baseUrl}${pathUrl}`, {
          headers: { Authorization: `Bearer ${memberToken}` },
        });
        assert.equal(userRes.status, 403, `${pathUrl} phải trả 403 cho user thường`);
        const userBody = await userRes.json();
        assert.equal(userBody.meta.code, "INSUFFICIENT_PERMISSIONS");
      }

      // 3. Validate allowlist days=7|30|90 (mặc định 30)
      const invalidDaysValues = ["0", "-7", "14", "60", "365", "abc", "7.5", "7;DROP"];
      for (const badDays of invalidDaysValues) {
        const badRes = await fetch(
          `${baseUrl}/api/v1/admin/analytics/overview?days=${encodeURIComponent(badDays)}`,
          { headers: { Authorization: `Bearer ${adminToken}` } }
        );
        assert.equal(badRes.status, 400, `days=${badDays} phải bị chặn với 400`);
        const badBody = await badRes.json();
        assert.equal(badBody.meta.code, "VALIDATION_ERROR");
      }

      // 4. Lấy snapshot baseline trước khi chèn dữ liệu đo đếm chính xác
      const baselineRes = await fetch(`${baseUrl}/api/v1/admin/analytics/overview`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(baselineRes.status, 200);
      assert.equal(baselineRes.headers.get("cache-control"), "no-store");
      const baseline = (await baselineRes.json()).data;

      // Mặc định không truyền days -> 30 ngày
      assert.equal(baseline.range.days, 30);
      assert.equal(baseline.usersByDay.length, 30);
      assert.equal(typeof baseline.users.active, "number");
      assert.equal(typeof baseline.users.suspended, "number");

      // 5. Chèn thêm dữ liệu kiểm chứng chính xác trên DB thật:
      //    - Đặt createdAt vào các mốc quá khứ (2 ngày trước & 45 ngày trước theo GMT+7)
      //      để vừa chứng minh gom nhóm đúng khung 7 / 30 / 90 ngày vừa không bị nhiễu bởi test song song tạo user hôm nay.
      const todayVn = todayDateOnly("Asia/Ho_Chi_Minh");
      const shiftVnDate = (baseDate, deltaDays) => {
        const [y, m, d] = baseDate.split("-").map(Number);
        return new Date(Date.UTC(y, m - 1, d + deltaDays)).toISOString().slice(0, 10);
      };
      const twoDaysAgoVn = shiftVnDate(todayVn, -2);
      const fortyFiveDaysAgoVn = shiftVnDate(todayVn, -45);

      const regSuspended = await registerUser(baseUrl, {
        email: suspendedEmail,
        fullName: "Tài Khoản Tạm Khóa",
      });
      assert.equal(regSuspended.status, 201);
      const suspendedId = regSuspended.body.data.user.id;
      createdUserIds.push(suspendedId);
      await prisma.user.update({
        where: { id: suspendedId },
        data: {
          status: "SUSPENDED",
          suspendedAt: new Date(),
          suspendedReason: "Test Đợt 9",
          createdAt: new Date(`${twoDaysAgoVn}T12:00:00.000+07:00`),
        },
      });

      const oldUserEmail = `old_ana_${suffix}@test.lichphongthuy.local`;
      const regOld = await registerUser(baseUrl, {
        email: oldUserEmail,
        fullName: "Người Dùng 45 Ngày Trước",
      });
      assert.equal(regOld.status, 201);
      const oldUserId = regOld.body.data.user.id;
      createdUserIds.push(oldUserId);
      await prisma.user.update({
        where: { id: oldUserId },
        data: {
          createdAt: new Date(`${fortyFiveDaysAgoVn}T12:00:00.000+07:00`),
        },
      });

      //    - CMS: 1 Prayer PUBLISHED + 1 Prayer DRAFT, 1 Figure DRAFT, 1 Holiday PUBLISHED
      const prayerPub = await prisma.cmsPrayer.create({
        data: {
          slug: `test-ana-prayer-pub-${suffix}`,
          title: "Văn khấn kiểm thử xuất bản",
          category: "dinh-ky",
          content: "Nam mô A Di Đà Phật! Nội dung kiểm thử Đợt 9.",
          status: "PUBLISHED",
          updatedById: adminId,
        },
      });
      createdPrayerIds.push(prayerPub.id);

      const prayerDraft = await prisma.cmsPrayer.create({
        data: {
          slug: `test-ana-prayer-draft-${suffix}`,
          title: "Văn khấn kiểm thử bản nháp",
          category: "dinh-ky",
          content: "Nội dung bản nháp Đợt 9.",
          status: "DRAFT",
          updatedById: adminId,
        },
      });
      createdPrayerIds.push(prayerDraft.id);

      const figureDraft = await prisma.cmsFigure.create({
        data: {
          slug: `test-ana-figure-draft-${suffix}`,
          name: "Danh nhân kiểm thử Đợt 9",
          status: "DRAFT",
          updatedById: adminId,
        },
      });
      createdFigureIds.push(figureDraft.id);

      const holidayPub = await prisma.cmsHoliday.create({
        data: {
          slug: `test-ana-holiday-pub-${suffix}`,
          title: "Ngày lễ kiểm thử Đợt 9",
          calendarType: "SOLAR",
          day: 15,
          month: 8,
          category: "TRADITIONAL",
          status: "PUBLISHED",
          updatedById: adminId,
        },
      });
      createdHolidayIds.push(holidayPub.id);

      //    - AI Session + 2 Messages (user + assistant)
      const aiSession = await prisma.aiSession.create({
        data: {
          userId: memberId,
          feature: "sim",
          title: `Phiên AI kiểm thử ${suffix}`,
          contextSnapshot: { phone: "0912345678" },
          provider: "gemini",
          modelName: "gemini-2.5-flash",
          messages: {
            create: [
              { role: "user", content: "Luận giải giúp tôi số SIM này." },
              { role: "assistant", content: "Kết quả luận giải kiểm thử Đợt 9." },
            ],
          },
        },
      });
      createdAiSessionIds.push(aiSession.id);

      //    - AdminAuditLog chứa payload Formula Injection + tiếng Việt có dấu để test cả Analytics lẫn CSV Export
      const customAction = `TEST_INJ_${suffix.toUpperCase()}`;
      const injectionPayloads = [
        "=CMD|' /C calc'!A0",
        "+SUM(1,2)",
        "-2+3",
        "@SUM(A1:A5)",
        "\t=1+1",
        "\r=1+1",
      ];
      for (const payload of injectionPayloads) {
        const logRow = await prisma.adminAuditLog.create({
          data: {
            adminId,
            action: customAction,
            targetType: "formula_test",
            targetId: payload,
            metadata: { note: `Kiểm thử tiếng Việt: ${payload}` },
            ip: "127.0.0.1",
          },
        });
        createdAuditIds.push(logRow.id);
      }

      // 6. Kiểm tra lại GET /api/v1/admin/analytics/overview với days=7 và days=90
      const after7Res = await fetch(`${baseUrl}/api/v1/admin/analytics/overview?days=7`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(after7Res.status, 200);
      assert.equal(after7Res.headers.get("cache-control"), "no-store");
      const after7 = (await after7Res.json()).data;

      assert.equal(after7.range.days, 7);
      assert.equal(after7.usersByDay.length, 7);

      // Kiểm chứng chính xác bucket 2 ngày trước tăng đúng +1 (miễn nhiễm test song song tạo user hôm nay)
      const twoDaysAgoBefore = baseline.usersByDay.find((d) => d.date === twoDaysAgoVn)?.count ?? 0;
      const twoDaysAgoAfter = after7.usersByDay.find((d) => d.date === twoDaysAgoVn)?.count ?? 0;
      assert.equal(
        twoDaysAgoAfter - twoDaysAgoBefore,
        1,
        "Ngày 2 hôm trước phải tăng chính xác +1 người dùng mới"
      );

      // Kiểm chứng bất biến toán học trên users & CMS
      const sumUsersByDay = after7.usersByDay.reduce((acc, d) => acc + d.count, 0);
      assert.equal(after7.users.newInPeriod, sumUsersByDay);
      assert.equal(after7.users.total, after7.users.active + after7.users.suspended);
      assert.equal(after7.users.suspended >= 1, true);

      assert.equal(after7.cms.prayers.published >= 1, true);
      assert.equal(after7.cms.prayers.draft >= 1, true);
      assert.equal(after7.cms.figures.draft >= 1, true);
      assert.equal(after7.cms.holidays.published >= 1, true);
      assert.equal(
        after7.cms.totals.published,
        after7.cms.prayers.published + after7.cms.figures.published + after7.cms.holidays.published
      );
      assert.equal(
        after7.cms.totals.draft,
        after7.cms.prayers.draft + after7.cms.figures.draft + after7.cms.holidays.draft
      );
      assert.equal(
        after7.cms.totals.total,
        after7.cms.totals.published + after7.cms.totals.draft
      );

      // Audit Activity đếm chính xác 6 log vừa tạo
      const customAuditEntry = after7.auditActivity.byAction.find((a) => a.action === customAction);
      assert.ok(customAuditEntry, "auditActivity phải chứa action kiểm thử");
      assert.equal(customAuditEntry.count, 6);

      // AI Analytics phản ánh đúng dữ liệu thật từ DB (không bịa số)
      assert.equal(typeof after7.ai.aiEnabled, "boolean");
      assert.equal(after7.ai.hasUsageLogs, true);
      assert.equal(after7.ai.sessionsInPeriod >= 1, true);
      assert.equal(after7.ai.userTurnsInPeriod >= 1, true);
      assert.equal(after7.ai.assistantRepliesInPeriod >= 1, true);

      // Kiểm tra days=90: user 45 ngày trước KHÔNG nằm trong 7 ngày nhưng CÓ trong 90 ngày
      assert.equal(
        after7.usersByDay.some((d) => d.date === fortyFiveDaysAgoVn),
        false
      );
      const after90Res = await fetch(`${baseUrl}/api/v1/admin/analytics/overview?days=90`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(after90Res.status, 200);
      const after90 = (await after90Res.json()).data;
      assert.equal(after90.range.days, 90);
      assert.equal(after90.usersByDay.length, 90);
      const fortyFiveBucket = after90.usersByDay.find((d) => d.date === fortyFiveDaysAgoVn);
      assert.ok(fortyFiveBucket, "Chuỗi 90 ngày phải chứa mốc 45 ngày trước");
      assert.equal(fortyFiveBucket.count >= 1, true);

      // 7. Validate query xuất CSV (ngày sai định dạng & from > to -> 400)
      const invalidDateRes = await fetch(
        `${baseUrl}/api/v1/admin/audit-logs/export?from=2026-02-31`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      assert.equal(invalidDateRes.status, 400);

      const invertedRangeRes = await fetch(
        `${baseUrl}/api/v1/admin/audit-logs/export?from=2027-01-10&to=2027-01-01`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      assert.equal(invertedRangeRes.status, 400);

      // 8. Xuất CSV với lọc action + from + to -> kiểm tra UTF-8 BOM, headers, tiếng Việt, chống Formula Injection & AUDIT_EXPORTED
      const exportUrl = `${baseUrl}/api/v1/admin/audit-logs/export?action=${encodeURIComponent(customAction)}&from=${todayVn}&to=${todayVn}`;
      const exportRes = await fetch(exportUrl, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(exportRes.status, 200);
      assert.equal(exportRes.headers.get("cache-control"), "no-store");
      assert.match(exportRes.headers.get("content-type") || "", /text\/csv/i);
      assert.match(exportRes.headers.get("content-type") || "", /charset=utf-8/i);
      assert.match(
        exportRes.headers.get("content-disposition") || "",
        /attachment;\s*filename="audit-logs-\d{4}-\d{2}-\d{2}\.csv"/i
      );
      assert.equal(exportRes.headers.get("x-export-row-count"), "6");

      const rawBuf = Buffer.from(await exportRes.arrayBuffer());
      // Kiểm tra chính xác 3 byte đầu UTF-8 BOM (EF BB BF)
      assert.equal(rawBuf[0], 0xef, "Byte 0 phải là 0xEF (UTF-8 BOM)");
      assert.equal(rawBuf[1], 0xbb, "Byte 1 phải là 0xBB (UTF-8 BOM)");
      assert.equal(rawBuf[2], 0xbf, "Byte 2 phải là 0xBF (UTF-8 BOM)");

      const csvText = rawBuf.toString("utf8");
      assert.equal(csvText.startsWith(UTF8_BOM), true);
      assert.ok(csvText.includes("Quản Trị Phân Tích Đợt 9"), "Phải giữ nguyên tiếng Việt UTF-8");
      assert.ok(csvText.includes("Kiểm thử tiếng Việt"), "Phải giữ nguyên metadata tiếng Việt");

      // Kiểm tra mọi payload nguy hiểm đều đã được escape bằng nháy đơn (') ở cột target_id
      assert.ok(csvText.includes(",'=CMD|' /C calc'!A0,"), "Phải escape ô bắt đầu bằng '='");
      assert.ok(csvText.includes(",\"'+SUM(1,2)\","), "Phải escape ô bắt đầu bằng '+'");
      assert.ok(csvText.includes(",'-2+3,"), "Phải escape ô bắt đầu bằng '-'");
      assert.ok(csvText.includes(",'@SUM(A1:A5),"), "Phải escape ô bắt đầu bằng '@'");
      assert.ok(csvText.includes(",\"'\t=1+1\","), "Phải escape ô bắt đầu bằng '\\t'");
      assert.ok(csvText.includes(",\"'\r=1+1\","), "Phải escape ô bắt đầu bằng '\\r'");

      // 9. Xác minh sự kiện AUDIT_EXPORTED đã được ghi vào AdminAuditLog
      const exportedAuditRow = await prisma.adminAuditLog.findFirst({
        where: {
          adminId,
          action: "AUDIT_EXPORTED",
        },
        orderBy: { createdAt: "desc" },
      });
      assert.ok(exportedAuditRow, "Phải ghi nhận sự kiện AUDIT_EXPORTED vào AdminAuditLog");
      createdAuditIds.push(exportedAuditRow.id);
      assert.equal(exportedAuditRow.metadata.rowCount, 6);
      assert.equal(exportedAuditRow.metadata.filters.action, customAction);
      assert.equal(exportedAuditRow.metadata.filters.from, todayVn);
      assert.equal(exportedAuditRow.metadata.filters.to, todayVn);
    } finally {
      if (originalAdminEmailsEnv === undefined) {
        delete process.env.ADMIN_EMAILS;
      } else {
        process.env.ADMIN_EMAILS = originalAdminEmailsEnv;
      }

      if (createdAuditIds.length > 0) {
        await prisma.adminAuditLog
          .deleteMany({ where: { id: { in: createdAuditIds } } })
          .catch(() => {});
      }
      if (createdAiSessionIds.length > 0) {
        await prisma.aiSession
          .deleteMany({ where: { id: { in: createdAiSessionIds } } })
          .catch(() => {});
      }
      if (createdPrayerIds.length > 0) {
        await prisma.cmsPrayer
          .deleteMany({ where: { id: { in: createdPrayerIds } } })
          .catch(() => {});
      }
      if (createdFigureIds.length > 0) {
        await prisma.cmsFigure
          .deleteMany({ where: { id: { in: createdFigureIds } } })
          .catch(() => {});
      }
      if (createdHolidayIds.length > 0) {
        await prisma.cmsHoliday
          .deleteMany({ where: { id: { in: createdHolidayIds } } })
          .catch(() => {});
      }
      if (createdUserIds.length > 0) {
        await prisma.adminAuditLog
          .deleteMany({ where: { adminId: { in: createdUserIds } } })
          .catch(() => {});
        await prisma.user
          .deleteMany({ where: { id: { in: createdUserIds } } })
          .catch(() => {});
      }

      await closeTestServer(server);
      await db.closePool();
    }
  }
);
