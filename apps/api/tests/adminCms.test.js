const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const crypto = require("node:crypto");

process.env.NODE_ENV = "test";

const env = require("#config/env.js");
const db = require("#config/db.js");
const prismaConfig = require("#config/prisma.js");
const createApp = require("../src/app.js");
const cmsService = require("#services/cms.service.js");
const { triggerWebRevalidate } = require("#utils/webRevalidate.js");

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

async function registerUser(baseUrl, { email, password = "CmsAdminPassword123!", fullName }) {
  const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, fullName }),
  });
  const body = await res.json();
  return { status: res.status, body };
}

test("Đợt 7 — triggerWebRevalidate bỏ qua êm khi chưa cấu hình, gửi header bí mật khi cấu hình và không chặn lỗi mạng", async () => {
  const skippedRes = await triggerWebRevalidate(["/van-khan"], { url: "", secret: "" });
  assert.equal(skippedRes.ok, false);
  assert.equal(skippedRes.skipped, true);
  assert.equal(skippedRes.reason, "not_configured");

  let captured = null;
  const okRes = await triggerWebRevalidate(["/van-khan", "/van-khan/test-slug", "/van-khan"], {
    url: "http://127.0.0.1:59999/api/revalidate",
    secret: "unit-test-secret-key",
    fetchFn: async (url, init) => {
      captured = { url, headers: init.headers, body: JSON.parse(init.body) };
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    },
  });
  assert.equal(okRes.ok, true);
  assert.equal(captured.headers["x-revalidate-secret"], "unit-test-secret-key");
  assert.deepEqual(captured.body.paths, ["/van-khan", "/van-khan/test-slug"]);

  const errRes = await triggerWebRevalidate(["/van-khan"], {
    url: "http://127.0.0.1:59999/api/revalidate",
    secret: "unit-test-secret-key",
    fetchFn: async () => {
      throw new Error("ECONNREFUSED");
    },
  });
  assert.equal(errRes.ok, false);
  assert.equal(errRes.skipped, false);
  assert.equal(errRes.reason, "network_error");
});

test(
  "Đợt 7 — Content CMS API: RBAC 401/403, CRUD 3 loại nội dung, validate slug/XSS, DRAFT không lộ public, import-defaults idempotent & AuditLog",
  { skip: !env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false },
  async () => {
    const prisma = prismaConfig.getPrismaClient();
    const originalAdminEmailsEnv = process.env.ADMIN_EMAILS;
    const originalRevalidateUrl = process.env.WEB_REVALIDATE_URL;
    const originalRevalidateSecret = process.env.REVALIDATE_SECRET;

    const suffix = crypto.randomUUID().slice(0, 8);
    const adminEmail = `cms_adm_${suffix}@test.lichphongthuy.local`;
    const memberEmail = `cms_usr_${suffix}@test.lichphongthuy.local`;

    const createdUserIds = [];
    const createdAuditIds = [];
    const createdPrayerIds = [];
    const createdFigureIds = [];
    const createdHolidayIds = [];

    // Ghi nhận danh sách slug đã có sẵn trước test để dọn sạch các bản ghi mới do import-defaults tạo ra
    const preExistingPrayerSlugs = new Set(
      (await prisma.cmsPrayer.findMany({ select: { slug: true } })).map((r) => r.slug)
    );
    const preExistingFigureSlugs = new Set(
      (await prisma.cmsFigure.findMany({ select: { slug: true } })).map((r) => r.slug)
    );
    const preExistingHolidaySlugs = new Set(
      (await prisma.cmsHoliday.findMany({ select: { slug: true } })).map((r) => r.slug)
    );

    // Tạo mock webhook receiver để kiểm chứng triggerWebRevalidate chạy thật
    const webhookHits = [];
    const webhookServer = http.createServer((req, res) => {
      let rawBody = "";
      req.on("data", (chunk) => {
        rawBody += chunk;
      });
      req.on("end", () => {
        webhookHits.push({
          method: req.method,
          secret: req.headers["x-revalidate-secret"],
          body: rawBody ? JSON.parse(rawBody) : null,
        });
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ success: true }));
      });
    });

    await new Promise((resolve) => webhookServer.listen(0, "127.0.0.1", resolve));
    const webhookPort = webhookServer.address().port;
    process.env.WEB_REVALIDATE_URL = `http://127.0.0.1:${webhookPort}/api/revalidate`;
    process.env.REVALIDATE_SECRET = `cms-test-secret-${suffix}`;

    const app = createApp();
    const { server, baseUrl } = await startTestServer(app);

    try {
      process.env.ADMIN_EMAILS = adminEmail;
      const regAdmin = await registerUser(baseUrl, {
        email: adminEmail,
        fullName: "Admin CMS Test",
      });
      assert.equal(regAdmin.status, 201);
      assert.equal(regAdmin.body.data.user.role, "admin");
      const adminToken = regAdmin.body.data.tokens.accessToken;
      createdUserIds.push(regAdmin.body.data.user.id);

      const regMember = await registerUser(baseUrl, {
        email: memberEmail,
        fullName: "Member CMS Test",
      });
      assert.equal(regMember.status, 201);
      assert.equal(regMember.body.data.user.role, "user");
      const memberToken = regMember.body.data.tokens.accessToken;
      createdUserIds.push(regMember.body.data.user.id);

      // 1. RBAC 401 (khách) & 403 (user thường) trên toàn bộ cụm /api/v1/admin/cms/*
      const protectedCalls = [
        ["GET", "/api/v1/admin/cms/prayers"],
        ["POST", "/api/v1/admin/cms/prayers"],
        ["GET", "/api/v1/admin/cms/figures"],
        ["POST", "/api/v1/admin/cms/figures"],
        ["GET", "/api/v1/admin/cms/holidays"],
        ["POST", "/api/v1/admin/cms/holidays"],
        ["POST", "/api/v1/admin/cms/import-defaults"],
      ];

      for (const [method, urlPath] of protectedCalls) {
        const guestRes = await fetch(`${baseUrl}${urlPath}`, {
          method,
          headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
          body: method === "POST" ? JSON.stringify({}) : undefined,
        });
        assert.equal(guestRes.status, 401, `${method} ${urlPath} phải trả 401 cho khách`);

        const userRes = await fetch(`${baseUrl}${urlPath}`, {
          method,
          headers: {
            Authorization: `Bearer ${memberToken}`,
            ...(method === "POST" ? { "Content-Type": "application/json" } : {}),
          },
          body: method === "POST" ? JSON.stringify({}) : undefined,
        });
        assert.equal(userRes.status, 403, `${method} ${urlPath} phải trả 403 cho user thường`);
        const userBody = await userRes.json();
        assert.equal(userBody.meta.code, "INSUFFICIENT_PERMISSIONS");
      }

      // 2. Validate chặt slug & XSS
      const badSlugRes = await fetch(`${baseUrl}/api/v1/admin/cms/prayers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          slug: "INVALID Slug Với Dấu!",
          title: "Bài khấn hợp lệ",
          category: "dinh-ky",
          content: "Nam mô A Di Đà Phật! Nội dung kiểm thử hợp lệ.",
        }),
      });
      assert.equal(badSlugRes.status, 400);

      const xssPrayerRes = await fetch(`${baseUrl}/api/v1/admin/cms/prayers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          slug: `xss-prayer-${suffix}`,
          title: "<script>alert(1)</script> Tiêu đề xấu",
          category: "dinh-ky",
          content: "Nội dung chứa <img src=x onerror=alert(1)> độc hại",
        }),
      });
      assert.equal(xssPrayerRes.status, 400);

      const badHolidayDateRes = await fetch(`${baseUrl}/api/v1/admin/cms/holidays`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          slug: `bad-lunar-${suffix}`,
          title: "Ngày âm lịch sai",
          calendarType: "LUNAR",
          day: 31,
          month: 5,
          category: "TRADITIONAL",
        }),
      });
      assert.equal(badHolidayDateRes.status, 400);

      // 3. CRUD Văn khấn: tạo DRAFT -> kiểm tra public không lộ -> xuất bản -> public hiện + ETag/304 -> sửa -> xóa
      const prayerSlug = `van-khan-test-${suffix}`;
      const createPrayerRes = await fetch(`${baseUrl}/api/v1/admin/cms/prayers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          slug: prayerSlug,
          title: `Văn Khấn Kiểm Thử ${suffix}`,
          category: "dinh-ky",
          occasion: "Mùng 1 & Rằm kiểm thử",
          summary: "Mô tả ngắn kiểm thử CMS Đợt 7",
          content: "Nam mô A Di Đà Phật! (3 lần)\nCon kính lạy chư vị Tôn Thần kiểm thử CMS.",
          offerings: ["Hương thơm", "Hoa cúc vàng"],
          status: "DRAFT",
          sortOrder: 0,
        }),
      });
      const createPrayerBody = await createPrayerRes.json();
      assert.equal(createPrayerRes.status, 201);
      assert.equal(createPrayerRes.headers.get("cache-control"), "no-store");
      assert.equal(createPrayerBody.data.prayer.status, "DRAFT");
      assert.ok(createPrayerBody.data.auditLogId);
      const prayerId = createPrayerBody.data.prayer.id;
      createdPrayerIds.push(prayerId);
      createdAuditIds.push(createPrayerBody.data.auditLogId);

      // Trùng slug -> 409 CMS_SLUG_EXISTS
      const dupPrayerRes = await fetch(`${baseUrl}/api/v1/admin/cms/prayers`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          slug: prayerSlug,
          title: "Trùng slug",
          category: "dinh-ky",
          content: "Nam mô A Di Đà Phật! Kiểm thử trùng slug.",
        }),
      });
      const dupPrayerBody = await dupPrayerRes.json();
      assert.equal(dupPrayerRes.status, 409);
      assert.equal(dupPrayerBody.meta.code, "CMS_SLUG_EXISTS");

      // Bản DRAFT tuyệt đối KHÔNG lộ trên Public API (list & detail)
      const pubDraftListRes = await fetch(`${baseUrl}/api/v1/cms/public/prayers`);
      const pubDraftListBody = await pubDraftListRes.json();
      assert.equal(pubDraftListRes.status, 200);
      assert.equal(JSON.stringify(pubDraftListBody).includes(prayerSlug), false);

      const pubDraftDetailRes = await fetch(`${baseUrl}/api/v1/cms/public/prayers/${prayerSlug}`);
      assert.equal(pubDraftDetailRes.status, 404);

      // Chuyển DRAFT -> PUBLISHED + sửa tiêu đề
      const updatedPrayerTitle = `Văn Khấn Đã Xuất Bản ${suffix}`;
      const publishPrayerRes = await fetch(`${baseUrl}/api/v1/admin/cms/prayers/${prayerId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          status: "PUBLISHED",
          title: updatedPrayerTitle,
        }),
      });
      const publishPrayerBody = await publishPrayerRes.json();
      assert.equal(publishPrayerRes.status, 200);
      assert.equal(publishPrayerBody.data.prayer.status, "PUBLISHED");
      assert.equal(publishPrayerBody.data.prayer.title, updatedPrayerTitle);
      createdAuditIds.push(publishPrayerBody.data.auditLogId);

      // Public API lập tức trả bản PUBLISHED kèm ETag + hỗ trợ 304 Not Modified
      const pubListRes = await fetch(`${baseUrl}/api/v1/cms/public/prayers`);
      const pubListBody = await pubListRes.json();
      assert.equal(pubListRes.status, 200);
      const prayerEtag = pubListRes.headers.get("etag");
      assert.ok(prayerEtag, "Public CMS phải trả ETag");
      const foundPublicPrayer = pubListBody.data.items.find((p) => p.slug === prayerSlug);
      assert.ok(foundPublicPrayer);
      assert.equal(foundPublicPrayer.title, updatedPrayerTitle);
      assert.equal(foundPublicPrayer.updatedBy, undefined, "Public API không được lộ thông tin Admin");

      const cached304Res = await fetch(`${baseUrl}/api/v1/cms/public/prayers`, {
        headers: { "If-None-Match": prayerEtag },
      });
      assert.equal(cached304Res.status, 304);

      const pubDetailRes = await fetch(`${baseUrl}/api/v1/cms/public/prayers/${prayerSlug}`);
      const pubDetailBody = await pubDetailRes.json();
      assert.equal(pubDetailRes.status, 200);
      assert.equal(pubDetailBody.data.prayer.title, updatedPrayerTitle);

      // 4. CRUD Danh nhân (DRAFT -> PUBLISHED -> Filter birthMonth -> Delete)
      const figureSlug = `danh-nhan-test-${suffix}`;
      const createFigureRes = await fetch(`${baseUrl}/api/v1/admin/cms/figures`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          slug: figureSlug,
          name: `Danh Nhân Kiểm Thử ${suffix}`,
          otherNames: ["Hiệu Kiểm Thử"],
          birthDate: "15/08",
          birthYear: 1850,
          deathYear: 1920,
          birthMonth: 8,
          hometown: "Hà Nội",
          field: "Học giả & Văn hóa",
          categoryId: "culture",
          summary: "Tiểu sử tóm tắt danh nhân kiểm thử.",
          biography: ["Đoạn tiểu sử thứ nhất.", "Đoạn tiểu sử thứ hai."],
          quote: "Học đi đôi với hành.",
          coverImage: "figures/nguyen-du.webp",
          sourceNote: "Tư liệu kiểm thử CMS",
          status: "DRAFT",
        }),
      });
      const createFigureBody = await createFigureRes.json();
      assert.equal(createFigureRes.status, 201);
      const figureId = createFigureBody.data.figure.id;
      createdFigureIds.push(figureId);
      createdAuditIds.push(createFigureBody.data.auditLogId);

      // Draft không lộ ở public
      assert.equal((await fetch(`${baseUrl}/api/v1/cms/public/figures/${figureSlug}`)).status, 404);

      const pubFigPatch = await fetch(`${baseUrl}/api/v1/admin/cms/figures/${figureId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: "PUBLISHED" }),
      });
      const pubFigPatchBody = await pubFigPatch.json();
      assert.equal(pubFigPatch.status, 200);
      createdAuditIds.push(pubFigPatchBody.data.auditLogId);

      const adminFigListRes = await fetch(
        `${baseUrl}/api/v1/admin/cms/figures?birthMonth=8&search=${encodeURIComponent(suffix)}`,
        { headers: { Authorization: `Bearer ${adminToken}` } }
      );
      const adminFigListBody = await adminFigListRes.json();
      assert.equal(adminFigListRes.status, 200);
      assert.equal(adminFigListBody.data.items.some((f) => f.slug === figureSlug), true);

      const pubFigDetailRes = await fetch(`${baseUrl}/api/v1/cms/public/figures/${figureSlug}`);
      const pubFigDetailBody = await pubFigDetailRes.json();
      assert.equal(pubFigDetailRes.status, 200);
      assert.equal(pubFigDetailBody.data.figure.birthMonth, 8);

      // 5. CRUD Ngày lễ (DRAFT -> PUBLISHED -> Filter calendarType & month -> Delete)
      const holidaySlug = `ngay-le-test-${suffix}`;
      const createHolidayRes = await fetch(`${baseUrl}/api/v1/admin/cms/holidays`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          slug: holidaySlug,
          title: `Ngày Lễ Kiểm Thử ${suffix}`,
          calendarType: "LUNAR",
          day: 12,
          month: 4,
          category: "TRADITIONAL",
          isPublicHoliday: false,
          description: "Mô tả ngày lễ kiểm thử.",
          ritualGuide: "Thắp hương gia tiên và sum họp.",
          status: "DRAFT",
        }),
      });
      const createHolidayBody = await createHolidayRes.json();
      assert.equal(createHolidayRes.status, 201);
      const holidayId = createHolidayBody.data.holiday.id;
      createdHolidayIds.push(holidayId);
      createdAuditIds.push(createHolidayBody.data.auditLogId);

      const pubHolDraftRes = await fetch(`${baseUrl}/api/v1/cms/public/holidays?calendarType=LUNAR&month=4`);
      const pubHolDraftBody = await pubHolDraftRes.json();
      assert.equal(JSON.stringify(pubHolDraftBody).includes(holidaySlug), false);

      const pubHolPatch = await fetch(`${baseUrl}/api/v1/admin/cms/holidays/${holidayId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: "PUBLISHED", isPublicHoliday: true }),
      });
      const pubHolPatchBody = await pubHolPatch.json();
      assert.equal(pubHolPatch.status, 200);
      assert.equal(pubHolPatchBody.data.holiday.isPublicHoliday, true);
      createdAuditIds.push(pubHolPatchBody.data.auditLogId);

      const pubHolListRes = await fetch(`${baseUrl}/api/v1/cms/public/holidays?calendarType=LUNAR&month=4`);
      const pubHolListBody = await pubHolListRes.json();
      assert.equal(pubHolListRes.status, 200);
      assert.equal(pubHolListBody.data.items.some((h) => h.slug === holidaySlug), true);

      // 6. Kiểm chứng import-defaults Idempotent (KHÔNG ghi đè bài Admin đã sửa)
      const import1Res = await fetch(`${baseUrl}/api/v1/admin/cms/import-defaults`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ types: ["prayers"] }),
      });
      const import1Body = await import1Res.json();
      assert.equal(import1Res.status, 200);
      assert.equal(typeof import1Body.data.created, "number");
      assert.equal(typeof import1Body.data.skipped, "number");
      assert.ok(import1Body.data.prayers.created + import1Body.data.prayers.skipped >= 10);
      createdAuditIds.push(import1Body.data.auditLogId);

      // Sửa tiêu đề bài mặc định đầu tiên rồi chạy import-defaults lần 2 -> không bị ghi đè!
      const defaultSample = await prisma.cmsPrayer.findUnique({
        where: { slug: "mung-1-ram-gia-tien" },
      });
      assert.ok(defaultSample, "import-defaults phải có slug mung-1-ram-gia-tien");
      const originalDefaultTitle = defaultSample.title;
      const customEditedTitle = `Đã Chỉnh Sửa Bởi Admin ${suffix}`;
      await prisma.cmsPrayer.update({
        where: { id: defaultSample.id },
        data: { title: customEditedTitle },
      });

      try {
        const import2Res = await fetch(`${baseUrl}/api/v1/admin/cms/import-defaults`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ types: ["prayers"] }),
        });
        const import2Body = await import2Res.json();
        assert.equal(import2Res.status, 200);
        assert.equal(import2Body.data.prayers.created, 0);
        assert.ok(import2Body.data.prayers.skipped >= 10);
        createdAuditIds.push(import2Body.data.auditLogId);

        const afterImport2 = await prisma.cmsPrayer.findUnique({
          where: { slug: "mung-1-ram-gia-tien" },
        });
        assert.equal(
          afterImport2.title,
          customEditedTitle,
          "import-defaults TUYỆT ĐỐI không được ghi đè bản ghi Admin đã sửa"
        );
      } finally {
        await prisma.cmsPrayer.update({
          where: { id: defaultSample.id },
          data: { title: originalDefaultTitle },
        });
      }

      // 7. Xóa sạch 3 bản ghi test qua Admin API + kiểm tra xóa khỏi public & ghi CMS_DELETED
      const delPrayerRes = await fetch(`${baseUrl}/api/v1/admin/cms/prayers/${prayerId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const delPrayerBody = await delPrayerRes.json();
      assert.equal(delPrayerRes.status, 200);
      createdAuditIds.push(delPrayerBody.data.auditLogId);
      assert.equal((await fetch(`${baseUrl}/api/v1/cms/public/prayers/${prayerSlug}`)).status, 404);

      const delFigureRes = await fetch(`${baseUrl}/api/v1/admin/cms/figures/${figureId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const delFigureBody = await delFigureRes.json();
      assert.equal(delFigureRes.status, 200);
      createdAuditIds.push(delFigureBody.data.auditLogId);

      const delHolidayRes = await fetch(`${baseUrl}/api/v1/admin/cms/holidays/${holidayId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const delHolidayBody = await delHolidayRes.json();
      assert.equal(delHolidayRes.status, 200);
      createdAuditIds.push(delHolidayBody.data.auditLogId);

      // 8. Kiểm tra webhook revalidate đã được gọi với đúng secret
      assert.ok(webhookHits.length >= 3, "Webhook revalidate phải được gọi sau các thao tác ghi CMS");
      assert.ok(
        webhookHits.every((hit) => hit.secret === `cms-test-secret-${suffix}`),
        "Mọi lời gọi revalidate phải đính kèm đúng x-revalidate-secret"
      );

      // 9. Kiểm tra AdminAuditLog ghi đủ cả 4 loại hành động CMS
      const auditRes = await fetch(`${baseUrl}/api/v1/admin/audit-logs?limit=50`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const auditBody = await auditRes.json();
      assert.equal(auditRes.status, 200);
      const loggedActions = new Set(
        auditBody.data.items
          .filter((item) => createdAuditIds.includes(item.id))
          .map((item) => item.action)
      );
      for (const expectedAction of ["CMS_CREATED", "CMS_UPDATED", "CMS_DELETED", "CMS_IMPORTED"]) {
        assert.equal(
          loggedActions.has(expectedAction),
          true,
          `AdminAuditLog phải ghi nhận hành động ${expectedAction}`
        );
      }
    } finally {
      if (originalAdminEmailsEnv === undefined) delete process.env.ADMIN_EMAILS;
      else process.env.ADMIN_EMAILS = originalAdminEmailsEnv;

      if (originalRevalidateUrl === undefined) delete process.env.WEB_REVALIDATE_URL;
      else process.env.WEB_REVALIDATE_URL = originalRevalidateUrl;

      if (originalRevalidateSecret === undefined) delete process.env.REVALIDATE_SECRET;
      else process.env.REVALIDATE_SECRET = originalRevalidateSecret;

      // Dọn sạch các bản ghi CMS tạo mới trong quá trình chạy test (giữ nguyên dữ liệu có trước)
      if (createdPrayerIds.length > 0) {
        await prisma.cmsPrayer.deleteMany({ where: { id: { in: createdPrayerIds } } }).catch(() => {});
      }
      if (createdFigureIds.length > 0) {
        await prisma.cmsFigure.deleteMany({ where: { id: { in: createdFigureIds } } }).catch(() => {});
      }
      if (createdHolidayIds.length > 0) {
        await prisma.cmsHoliday.deleteMany({ where: { id: { in: createdHolidayIds } } }).catch(() => {});
      }

      // Xóa các bản ghi import-defaults mới thêm trong lúc test (nếu trước đó DB chưa có)
      const currentPrayers = await prisma.cmsPrayer.findMany({ select: { id: true, slug: true } });
      const newImportedPrayerIds = currentPrayers
        .filter((r) => !preExistingPrayerSlugs.has(r.slug))
        .map((r) => r.id);
      if (newImportedPrayerIds.length > 0) {
        await prisma.cmsPrayer.deleteMany({ where: { id: { in: newImportedPrayerIds } } }).catch(() => {});
      }

      const currentFigures = await prisma.cmsFigure.findMany({ select: { id: true, slug: true } });
      const newImportedFigureIds = currentFigures
        .filter((r) => !preExistingFigureSlugs.has(r.slug))
        .map((r) => r.id);
      if (newImportedFigureIds.length > 0) {
        await prisma.cmsFigure.deleteMany({ where: { id: { in: newImportedFigureIds } } }).catch(() => {});
      }

      const currentHolidays = await prisma.cmsHoliday.findMany({ select: { id: true, slug: true } });
      const newImportedHolidayIds = currentHolidays
        .filter((r) => !preExistingHolidaySlugs.has(r.slug))
        .map((r) => r.id);
      if (newImportedHolidayIds.length > 0) {
        await prisma.cmsHoliday.deleteMany({ where: { id: { in: newImportedHolidayIds } } }).catch(() => {});
      }

      if (createdAuditIds.length > 0) {
        await prisma.adminAuditLog
          .deleteMany({ where: { id: { in: createdAuditIds } } })
          .catch(() => {});
      }
      if (createdUserIds.length > 0) {
        await prisma.adminAuditLog
          .deleteMany({ where: { adminId: { in: createdUserIds } } })
          .catch(() => {});
        await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => {});
      }

      cmsService.invalidatePublicCmsCache();
      await closeTestServer(webhookServer);
      await closeTestServer(server);
      await db.closePool();
    }
  }
);
