const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");

process.env.NODE_ENV = "test";

const env = require("#config/env.js");
const db = require("#config/db.js");
const prismaConfig = require("#config/prisma.js");
const createApp = require("../src/app.js");
const systemSettingService = require("#services/systemSetting.service.js");
const aiMetrics = require("#services/ai/aiMetrics.service.js");
const { promoteUserToAdmin } = require("../scripts/promote-admin.js");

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

async function registerUser(baseUrl, { email, password = "AdminOpsPassword123!", fullName }) {
  const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, fullName }),
  });
  const body = await res.json();
  return { status: res.status, body };
}

async function loginUser(baseUrl, { email, password = "AdminOpsPassword123!" }) {
  const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const body = await res.json();
  return { status: res.status, body };
}

test(
  "Đợt 6 — Admin Ops Dashboard: RBAC 401/403, ADMIN_EMAILS & promote:admin, chặn tự khóa, chặn SUSPENDED, công tắc AI=false & Audit Logs",
  { skip: !env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false },
  async () => {
    const prisma = prismaConfig.getPrismaClient();
    const originalAdminEmailsEnv = process.env.ADMIN_EMAILS;
    const originalSetting = await prisma.systemSetting.findUnique({ where: { key: "global" } });

    const suffix = crypto.randomUUID().slice(0, 8);
    const adminByEnvEmail = `adm_env_${suffix}@test.lichphongthuy.local`;
    const adminByCliEmail = `adm_cli_${suffix}@test.lichphongthuy.local`;
    const memberEmail = `member_${suffix}@test.lichphongthuy.local`;
    const createdUserIds = [];
    const createdAuditIds = [];

    const app = createApp();
    const { server, baseUrl } = await startTestServer(app);

    try {
      // 1. Tự động cấp quyền ADMIN qua biến môi trường ADMIN_EMAILS khi đăng ký
      process.env.ADMIN_EMAILS = `${adminByEnvEmail}, other@example.com`;
      const regAdmin = await registerUser(baseUrl, {
        email: adminByEnvEmail,
        fullName: "Quản Trị Tự Động Env",
      });
      assert.equal(regAdmin.status, 201);
      assert.equal(regAdmin.body.data.user.role, "admin");
      assert.equal(regAdmin.body.data.user.status, "ACTIVE");
      const adminUserId = regAdmin.body.data.user.id;
      const adminToken = regAdmin.body.data.tokens.accessToken;
      createdUserIds.push(adminUserId);

      // 2. Đăng ký user thường (không nằm trong ADMIN_EMAILS) -> role = 'user'
      const regMember = await registerUser(baseUrl, {
        email: memberEmail,
        fullName: "Thành Viên Kiểm Thử",
      });
      assert.equal(regMember.status, 201);
      assert.equal(regMember.body.data.user.role, "user");
      const memberId = regMember.body.data.user.id;
      let memberAccessToken = regMember.body.data.tokens.accessToken;
      let memberRefreshToken = regMember.body.data.tokens.refreshToken;
      createdUserIds.push(memberId);

      // 3. Đăng ký user thường thứ 2 rồi nâng quyền qua CLI helper promoteUserToAdmin
      const regCliTarget = await registerUser(baseUrl, {
        email: adminByCliEmail,
        fullName: "Quản Trị CLI",
      });
      assert.equal(regCliTarget.status, 201);
      assert.equal(regCliTarget.body.data.user.role, "user");
      const cliTargetId = regCliTarget.body.data.user.id;
      createdUserIds.push(cliTargetId);

      const cliRes1 = await promoteUserToAdmin(adminByCliEmail, { prisma });
      assert.equal(cliRes1.alreadyAdmin, false);
      assert.equal(cliRes1.user.role, "admin");

      const cliRes2 = await promoteUserToAdmin(adminByCliEmail, { prisma });
      assert.equal(cliRes2.alreadyAdmin, true);

      // 4. RBAC 401/403 trên tất cả endpoint /api/v1/admin/*
      const protectedEndpoints = [
        ["GET", "/api/v1/admin/overview"],
        ["GET", "/api/v1/admin/users"],
        ["GET", "/api/v1/admin/settings"],
        ["GET", "/api/v1/admin/audit-logs"],
      ];

      for (const [method, urlPath] of protectedEndpoints) {
        const guestRes = await fetch(`${baseUrl}${urlPath}`, { method });
        assert.equal(guestRes.status, 401, `${method} ${urlPath} phải trả 401 cho khách`);

        const userRes = await fetch(`${baseUrl}${urlPath}`, {
          method,
          headers: { Authorization: `Bearer ${memberAccessToken}` },
        });
        assert.equal(userRes.status, 403, `${method} ${urlPath} phải trả 403 cho user thường`);
        const userBody = await userRes.json();
        assert.equal(userBody.meta.code, "INSUFFICIENT_PERMISSIONS");
      }

      // 5. GET /api/v1/admin/users: tìm kiếm, lọc và KHÔNG BAO GIỜ trả passwordHash
      const listUsersRes = await fetch(
        `${baseUrl}/api/v1/admin/users?search=${encodeURIComponent(suffix)}&limit=10`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      const listUsersBody = await listUsersRes.json();
      assert.equal(listUsersRes.status, 200);
      assert.equal(listUsersRes.headers.get("cache-control"), "no-store");
      assert.equal(listUsersBody.data.items.length >= 3, true);
      const serializedUsers = JSON.stringify(listUsersBody.data.items);
      assert.equal(serializedUsers.includes("passwordHash"), false);
      assert.equal(serializedUsers.includes("password_hash"), false);

      // 6. Cấm Admin tự khóa chính mình
      const selfSuspendRes = await fetch(
        `${baseUrl}/api/v1/admin/users/${adminUserId}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ status: "SUSPENDED", reason: "Thử tự khóa" }),
        }
      );
      const selfSuspendBody = await selfSuspendRes.json();
      assert.equal(selfSuspendRes.status, 400);
      assert.equal(selfSuspendBody.meta.code, "ADMIN_SELF_SUSPEND_FORBIDDEN");

      // 7. Admin khóa tài khoản thành viên -> ghi AdminAuditLog + thu hồi refresh token
      const suspendRes = await fetch(`${baseUrl}/api/v1/admin/users/${memberId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          status: "SUSPENDED",
          reason: "Kiểm thử khóa tài khoản Đợt 6",
        }),
      });
      const suspendBody = await suspendRes.json();
      assert.equal(suspendRes.status, 200);
      assert.equal(suspendBody.data.user.status, "SUSPENDED");
      assert.equal(suspendBody.data.user.suspendedReason, "Kiểm thử khóa tài khoản Đợt 6");
      assert.ok(suspendBody.data.auditLogId);
      createdAuditIds.push(suspendBody.data.auditLogId);

      // 8. Tài khoản SUSPENDED bị chặn đăng nhập (403), chặn private endpoint (403) và chặn refresh
      const blockedLogin = await loginUser(baseUrl, { email: memberEmail });
      assert.equal(blockedLogin.status, 403);
      assert.equal(blockedLogin.body.meta.code, "ACCOUNT_SUSPENDED");
      assert.match(blockedLogin.body.message, /tạm khóa/i);

      const blockedPrivate = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${memberAccessToken}` },
      });
      const blockedPrivateBody = await blockedPrivate.json();
      assert.equal(blockedPrivate.status, 403);
      assert.equal(blockedPrivateBody.meta.code, "ACCOUNT_SUSPENDED");

      const blockedRefresh = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: memberRefreshToken }),
      });
      assert.equal(
        blockedRefresh.status === 401 || blockedRefresh.status === 403,
        true,
        "Refresh token của tài khoản bị khóa phải bị từ chối"
      );

      // 9. Admin mở khóa lại tài khoản -> ghi AdminAuditLog & user đăng nhập lại thành công
      const activateRes = await fetch(`${baseUrl}/api/v1/admin/users/${memberId}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: "ACTIVE" }),
      });
      const activateBody = await activateRes.json();
      assert.equal(activateRes.status, 200);
      assert.equal(activateBody.data.user.status, "ACTIVE");
      createdAuditIds.push(activateBody.data.auditLogId);

      const reloginRes = await loginUser(baseUrl, { email: memberEmail });
      assert.equal(reloginRes.status, 200);
      memberAccessToken = reloginRes.body.data.tokens.accessToken;
      memberRefreshToken = reloginRes.body.data.tokens.refreshToken;

      // 10. Validate & cập nhật SystemSetting (tắt AI + bật Banner) + ghi AdminAuditLog
      const badBannerRes = await fetch(`${baseUrl}/api/v1/admin/settings`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          announcementEnabled: true,
          announcementText: "   ",
        }),
      });
      assert.equal(badBannerRes.status, 400);

      const xssBannerRes = await fetch(`${baseUrl}/api/v1/admin/settings`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          announcementEnabled: true,
          announcementText: "<script>alert(1)</script>",
        }),
      });
      assert.equal(xssBannerRes.status, 400);

      const updateSettingRes = await fetch(`${baseUrl}/api/v1/admin/settings`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          aiEnabled: false,
          announcementEnabled: true,
          announcementTone: "warning",
          announcementText: "Hệ thống đang bảo trì Trợ lý AI trong 15 phút.",
        }),
      });
      const updateSettingBody = await updateSettingRes.json();
      assert.equal(updateSettingRes.status, 200);
      assert.equal(updateSettingBody.data.settings.aiEnabled, false);
      assert.equal(updateSettingBody.data.settings.announcementEnabled, true);
      assert.equal(updateSettingBody.data.settings.announcementTone, "warning");
      assert.ok(updateSettingBody.data.auditLogId);
      createdAuditIds.push(updateSettingBody.data.auditLogId);

      // 11. GET /api/v1/system/public-config trả đúng cấu hình công khai (không cần auth, hỗ trợ ETag/304)
      const publicCfgRes = await fetch(`${baseUrl}/api/v1/system/public-config`);
      const publicCfgBody = await publicCfgRes.json();
      assert.equal(publicCfgRes.status, 200);
      assert.match(publicCfgRes.headers.get("cache-control") || "", /must-revalidate/);
      const pubEtag = publicCfgRes.headers.get("etag");
      assert.ok(pubEtag, "public-config phải trả ETag để tái xác thực nhẹ");
      assert.deepEqual(publicCfgBody.data, {
        aiEnabled: false,
        announcement: {
          enabled: true,
          text: "Hệ thống đang bảo trì Trợ lý AI trong 15 phút.",
          tone: "warning",
        },
      });
      const cached304Res = await fetch(`${baseUrl}/api/v1/system/public-config`, {
        headers: { "If-None-Match": pubEtag },
      });
      assert.equal(cached304Res.status, 304);

      // 12. Công tắc aiEnabled=false chặn POST /api/v1/ai/consult với 503 & thông báo tiếng Việt rõ ràng
      const aiMaintRes = await fetch(`${baseUrl}/api/v1/ai/consult`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          feature: "sim",
          question: "Số điện thoại này có hợp mệnh Mộc không?",
          contextInput: { phone: "0912345678" },
        }),
      });
      const aiMaintBody = await aiMaintRes.json();
      assert.equal(aiMaintRes.status, 503);
      assert.equal(aiMaintBody.meta.code, "AI_MAINTENANCE_DISABLED");
      assert.match(aiMaintBody.message, /Trợ lý AI đang tạm bảo trì/i);

      // 13. GET /api/v1/admin/overview trả đầy đủ KPI (Users, SavedReading, Gemini/OpenRouter, DB/AI)
      aiMetrics.recordAttempt("gemini");
      aiMetrics.recordError("gemini", "AI_UPSTREAM_RATE_LIMIT");
      const overviewRes = await fetch(`${baseUrl}/api/v1/admin/overview`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const overviewBody = await overviewRes.json();
      assert.equal(overviewRes.status, 200);
      assert.equal(typeof overviewBody.data.users.total, "number");
      assert.equal(typeof overviewBody.data.users.newLast7Days, "number");
      assert.equal(typeof overviewBody.data.users.newLast30Days, "number");
      assert.equal(typeof overviewBody.data.users.suspended, "number");
      assert.equal(typeof overviewBody.data.readings.total, "number");
      assert.equal(overviewBody.data.ai.enabled, false);
      const geminiStat = overviewBody.data.ai.providers.find((p) => p.provider === "gemini");
      const openrouterStat = overviewBody.data.ai.providers.find(
        (p) => p.provider === "openrouter"
      );
      assert.ok(geminiStat, "Overview phải có thống kê provider gemini");
      assert.ok(openrouterStat, "Overview phải có thống kê provider openrouter");
      assert.equal(geminiStat.errorCalls >= 1, true);
      assert.equal(overviewBody.data.system.database.status, "up");
      assert.equal(overviewBody.data.system.ai.status, "disabled");

      // 14. GET /api/v1/admin/audit-logs lọc theo action trả đúng nhật ký vừa ghi
      const auditRes = await fetch(
        `${baseUrl}/api/v1/admin/audit-logs?action=SETTINGS_UPDATED&limit=10`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      const auditBody = await auditRes.json();
      assert.equal(auditRes.status, 200);
      const foundSettingLog = auditBody.data.items.find(
        (log) => log.id === updateSettingBody.data.auditLogId
      );
      assert.ok(foundSettingLog, "Phải tìm thấy bản ghi SETTINGS_UPDATED trong audit-logs");
      assert.equal(foundSettingLog.admin.email, adminByEnvEmail);
      assert.equal(foundSettingLog.metadata.after.aiEnabled, false);
    } finally {
      aiMetrics.resetRuntimeMetrics();

      if (originalAdminEmailsEnv === undefined) {
        delete process.env.ADMIN_EMAILS;
      } else {
        process.env.ADMIN_EMAILS = originalAdminEmailsEnv;
      }

      // Khôi phục SystemSetting về trạng thái trước test
      if (originalSetting) {
        await prisma.systemSetting
          .upsert({
            where: { key: "global" },
            create: {
              key: "global",
              aiEnabled: originalSetting.aiEnabled,
              announcementEnabled: originalSetting.announcementEnabled,
              announcementText: originalSetting.announcementText,
              announcementTone: originalSetting.announcementTone,
              updatedById: originalSetting.updatedById,
            },
            update: {
              aiEnabled: originalSetting.aiEnabled,
              announcementEnabled: originalSetting.announcementEnabled,
              announcementText: originalSetting.announcementText,
              announcementTone: originalSetting.announcementTone,
              updatedById: originalSetting.updatedById,
            },
          })
          .catch(() => {});
      } else {
        await prisma.systemSetting
          .upsert({
            where: { key: "global" },
            create: {
              key: "global",
              aiEnabled: true,
              announcementEnabled: false,
              announcementText: "",
              announcementTone: "info",
            },
            update: {
              aiEnabled: true,
              announcementEnabled: false,
              announcementText: "",
              announcementTone: "info",
              updatedById: null,
            },
          })
          .catch(() => {});
      }
      systemSettingService.invalidateCache();

      // Dọn sạch các bản ghi audit & tài khoản kiểm thử tạm
      if (createdAuditIds.length > 0) {
        await prisma.adminAuditLog
          .deleteMany({ where: { id: { in: createdAuditIds } } })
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
