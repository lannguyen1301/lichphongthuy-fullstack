const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const { createTestKit } = require("./helpers/apiTestKit.js");
const { parseVeganSchedule, resolveEffectiveVeganDays } = require("#services/reminder.service.js");

const kit = createTestKit("profile");
const SKIP = !kit.env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false;

test.before(async () => {
  if (!SKIP) await kit.start();
});

test.after(async () => {
  if (!SKIP) await kit.cleanup();
});

function expectValidationError(res, field) {
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.equal(res.body.success, false);
  assert.equal(res.body.meta.code, "VALIDATION_ERROR");
  if (field) {
    const fields = res.body.meta.errors.map((e) => e.field);
    assert.ok(fields.includes(field), `Kỳ vọng lỗi ở field "${field}", nhận: ${fields.join(", ")}`);
  }
}

test("P1. Mọi endpoint /profile yêu cầu Access Token (401 khi thiếu / sai)", { skip: SKIP }, async () => {
  const endpoints = [
    ["GET", "/profile"],
    ["PATCH", "/profile"],
    ["GET", "/profile/overview"],
    ["DELETE", "/profile/birth-info"],
    ["GET", "/profile/notification-settings"],
    ["PUT", "/profile/notification-settings"],
  ];
  for (const [method, path] of endpoints) {
    const res = await kit.request(method, path, { body: method === "PATCH" || method === "PUT" ? {} : undefined });
    assert.equal(res.status, 401, `${method} ${path}`);
    const bad = await kit.request(method, path, { token: "token.sai.hoan.toan" });
    assert.equal(bad.status, 401, `${method} ${path} (token sai)`);
  }
});

test("P2. GET /profile: trả hồ sơ của chính user, không rò passwordHash, chưa hoàn chỉnh bản mệnh", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser({ fullName: "Nguyễn Văn Test" });
  const res = await kit.request("GET", "/profile", { token });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  const { profile } = res.body.data;
  assert.equal(profile.id, user.id);
  assert.equal(profile.email, user.email);
  assert.equal(profile.fullName, "Nguyễn Văn Test");
  assert.equal(profile.birthDate, null);
  assert.equal(profile.isBirthProfileComplete, false);
  assert.equal(profile.role, "user");

  const serialized = JSON.stringify(res.body);
  assert.ok(!/passwordHash|password_hash|\$2b\$/.test(serialized), "Không được lộ password hash");
  assert.ok(!("veganSchedule" in profile), "Cấu hình thông báo tách riêng endpoint notification-settings");
});

test("P3. PATCH /profile: lưu ngày sinh đúng GMT+7 (không lệch ngày), giữ nguyên field không gửi", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser();

  const res = await kit.request("PATCH", "/profile", {
    token,
    body: {
      fullName: "  Trần Thị Bản Mệnh  ",
      themeElement: "fire",
      birthDate: "1990-02-28",
      birthHourKnown: true,
      birthHourKey: "ty_snake",
      gender: "female",
    },
  });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  const { profile } = res.body.data;
  assert.equal(profile.fullName, "Trần Thị Bản Mệnh");
  assert.equal(profile.themeElement, "fire");
  assert.equal(profile.birthDate, "1990-02-28");
  assert.equal(profile.birthHourKnown, true);
  assert.equal(profile.birthHourKey, "ty_snake");
  assert.equal(profile.gender, "female");
  assert.equal(profile.isBirthProfileComplete, true);

  // Kiểm tra DB thật: cột @db.Date = 1990-02-28
  const row = await kit.prisma().$queryRaw`SELECT birth_date::text AS d FROM users WHERE id = ${user.id}::uuid`;
  assert.equal(row[0].d, "1990-02-28");

  // PATCH một phần khác: không làm mất thông tin bản mệnh
  const res2 = await kit.request("PATCH", "/profile", { token, body: { themeElement: "water" } });
  assert.equal(res2.status, 200);
  assert.equal(res2.body.data.profile.themeElement, "water");
  assert.equal(res2.body.data.profile.birthDate, "1990-02-28");
  assert.equal(res2.body.data.profile.birthHourKey, "ty_snake");

  // known=false -> birthHourKey bị ép về null (cột nullable)
  const res3 = await kit.request("PATCH", "/profile", {
    token,
    body: { birthHourKnown: false, birthHourKey: "unknown" },
  });
  assert.equal(res3.status, 200);
  assert.equal(res3.body.data.profile.birthHourKnown, false);
  assert.equal(res3.body.data.profile.birthHourKey, null);

  const res4 = await kit.request("PATCH", "/profile", { token, body: { birthHourKnown: false } });
  assert.equal(res4.status, 200);
  assert.equal(res4.body.data.profile.birthHourKey, null);
});

test("P4. PATCH /profile: validate đầu vào (ngày sinh, cặp giờ sinh, giới tính, XSS, body rỗng)", { skip: SKIP }, async () => {
  const { token } = await kit.createUser();
  const patch = (body) => kit.request("PATCH", "/profile", { token, body });

  expectValidationError(await patch({}));
  expectValidationError(await patch({ birthDate: "1990-02-31" }), "birthDate");
  expectValidationError(await patch({ birthDate: "1990-13-01" }), "birthDate");
  expectValidationError(await patch({ birthDate: "31/12/1990" }), "birthDate");
  expectValidationError(await patch({ birthDate: "1899-12-31" }), "birthDate");
  expectValidationError(await patch({ birthDate: "2999-01-01" }), "birthDate");
  expectValidationError(await patch({ birthDate: 19900101 }), "birthDate");
  expectValidationError(await patch({ gender: "other" }), "gender");
  expectValidationError(await patch({ themeElement: "gold" }), "themeElement");
  expectValidationError(await patch({ fullName: "<script>alert(1)</script>" }), "fullName");
  expectValidationError(await patch({ fullName: "A" }), "fullName");

  // Cặp (birthHourKnown, birthHourKey) phải đi cùng nhau và nhất quán
  expectValidationError(await patch({ birthHourKnown: true }), "birthHourKey");
  expectValidationError(await patch({ birthHourKnown: true, birthHourKey: null }), "birthHourKey");
  expectValidationError(await patch({ birthHourKey: "ngo" }), "birthHourKnown");
  expectValidationError(await patch({ birthHourKnown: false, birthHourKey: "ngo" }), "birthHourKey");
  expectValidationError(await patch({ birthHourKnown: true, birthHourKey: "12" }), "birthHourKey");
  expectValidationError(await patch({ birthHourKnown: true, birthHourKey: "unknown" }), "birthHourKey");
  expectValidationError(await patch({ birthHourKnown: "yes", birthHourKey: "ngo" }), "birthHourKnown");

  const badJson = await kit.request("PATCH", "/profile", { token, rawBody: "{not json" });
  assert.equal(badJson.status, 400);
});

test("P5. PATCH /profile: chống Mass Assignment (role, email, isVerified, passwordHash, id, avatarUrl bị từ chối & DB không đổi)", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser();

  for (const forbidden of [
    { role: "admin" },
    { email: "hacker@evil.com" },
    { isVerified: true },
    { passwordHash: "x" },
    { id: crypto.randomUUID() },
    { userId: crypto.randomUUID() },
    { avatarUrl: "http://evil.example/a.png" },
    { veganSchedule: { enabled: true } },
    { fullName: "Tên Hợp Lệ", role: "admin" },
  ]) {
    const res = await kit.request("PATCH", "/profile", { token, body: forbidden });
    expectValidationError(res);
  }

  const me = await kit.request("GET", "/profile", { token });
  assert.equal(me.body.data.profile.role, "user");
  assert.equal(me.body.data.profile.email, user.email);
  assert.equal(me.body.data.profile.isVerified, false);
  assert.equal(me.body.data.profile.avatarUrl, null);
});

test("P6. DELETE /profile/birth-info: xóa bản mệnh nhưng giữ tài khoản; GET /profile/overview gộp thống kê", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser({ fullName: "Người Dùng Overview" });
  await kit.request("PATCH", "/profile", {
    token,
    body: { birthDate: "1985-07-15", birthHourKnown: true, birthHourKey: "mao", gender: "male" },
  });
  await kit.prisma().familyMember.createMany({
    data: [
      { userId: user.id, fullName: "Con Một", relation: "Con", birthDate: new Date("2015-01-01T00:00:00Z"), gender: "male" },
      { userId: user.id, fullName: "Con Hai", relation: "Con", birthDate: new Date("2017-01-01T00:00:00Z"), gender: "female" },
    ],
  });

  const overview = await kit.request("GET", "/profile/overview", { token });
  assert.equal(overview.status, 200);
  assert.equal(overview.body.data.familyMemberCount, 2);
  assert.equal(overview.body.data.profile.isBirthProfileComplete, true);
  assert.equal(overview.body.data.notificationSettings.isDefault, true);

  const cleared = await kit.request("DELETE", "/profile/birth-info", { token });
  assert.equal(cleared.status, 200);
  const p = cleared.body.data.profile;
  assert.equal(p.birthDate, null);
  assert.equal(p.birthHourKnown, false);
  assert.equal(p.birthHourKey, null);
  assert.equal(p.gender, null);
  assert.equal(p.isBirthProfileComplete, false);
  assert.equal(p.fullName, "Người Dùng Overview");

  const after = await kit.request("GET", "/profile/overview", { token });
  assert.equal(after.body.data.familyMemberCount, 2, "Xóa bản mệnh không được xóa người thân");
});

test("P7. Notification settings: mặc định, ghi đè bằng PUT, chuẩn hóa days & tương thích reminder.service", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser({ verified: true });

  const def = await kit.request("GET", "/profile/notification-settings", { token });
  assert.equal(def.status, 200);
  const d = def.body.data.notificationSettings;
  assert.equal(d.isDefault, true);
  assert.equal(d.dailyFortuneEnabled, true);
  assert.equal(d.lunarReminderEnabled, true);
  assert.equal(d.enabled, false);
  assert.equal(d.mode, null);
  assert.deepEqual(d.days, []);
  assert.equal(d.willReceiveEmails, true);

  // Preset Tứ trai: days bị bỏ qua
  const preset = await kit.request("PUT", "/profile/notification-settings", {
    token,
    body: { enabled: true, mode: "4", days: [3, 5], dailyFortuneEnabled: false },
  });
  assert.equal(preset.status, 200, JSON.stringify(preset.body));
  const s1 = preset.body.data.notificationSettings;
  assert.equal(s1.isDefault, false);
  assert.equal(s1.enabled, true);
  assert.equal(s1.mode, "4");
  assert.deepEqual(s1.days, []);
  assert.equal(s1.dailyFortuneEnabled, false);
  assert.equal(s1.lunarReminderEnabled, true);

  // Cron đọc được đúng
  const stored1 = (await kit.prisma().user.findUnique({ where: { id: user.id } })).veganSchedule;
  const parsed1 = parseVeganSchedule(stored1);
  assert.equal(parsed1.veganEnabled, true);
  assert.equal(parsed1.mode, "4");
  assert.equal(parsed1.dailyFortuneEnabled, false);
  assert.deepEqual(resolveEffectiveVeganDays({ mode: parsed1.mode, isFullMonth: true }).days, [1, 14, 15, 30]);

  // Custom: sắp xếp + loại trùng; PUT ghi đè hoàn toàn (không merge): field không gửi quay về mặc định
  const custom = await kit.request("PUT", "/profile/notification-settings", {
    token,
    body: { enabled: true, mode: "custom", days: [23, 8, 8, 30, 1] },
  });
  assert.equal(custom.status, 200, JSON.stringify(custom.body));
  const s2 = custom.body.data.notificationSettings;
  assert.deepEqual(s2.days, [1, 8, 23, 30]);
  assert.equal(s2.dailyFortuneEnabled, true, "PUT là ghi đè toàn bộ — field vắng mặt dùng mặc định");

  const stored2 = (await kit.prisma().user.findUnique({ where: { id: user.id } })).veganSchedule;
  const parsed2 = parseVeganSchedule(stored2);
  assert.equal(parsed2.veganEnabled, true);
  assert.deepEqual(parsed2.customDays, [1, 8, 23, 30]);

  // Tắt ăn chay
  const off = await kit.request("PUT", "/profile/notification-settings", {
    token,
    body: { enabled: false, lunarReminderEnabled: false },
  });
  assert.equal(off.status, 200);
  const parsed3 = parseVeganSchedule(
    (await kit.prisma().user.findUnique({ where: { id: user.id } })).veganSchedule
  );
  assert.equal(parsed3.veganEnabled, false);
  assert.equal(parsed3.lunarReminderEnabled, false);

  // GET phản ánh đúng
  const got = await kit.request("GET", "/profile/notification-settings", { token });
  assert.equal(got.body.data.notificationSettings.lunarReminderEnabled, false);
  assert.equal(got.body.data.notificationSettings.isDefault, false);
});

test("P8. Notification settings: validate (mode, days, enabled thiếu mode, field lạ, kiểu dữ liệu)", { skip: SKIP }, async () => {
  const { token } = await kit.createUser();
  const put = (body) => kit.request("PUT", "/profile/notification-settings", { token, body });

  expectValidationError(await put({ enabled: true }), "mode");
  expectValidationError(await put({ enabled: true, mode: "3" }), "mode");
  expectValidationError(await put({ enabled: true, mode: 4 }), "mode");
  expectValidationError(await put({ enabled: true, mode: "custom" }), "days");
  expectValidationError(await put({ enabled: true, mode: "custom", days: [] }), "days");
  expectValidationError(await put({ enabled: true, mode: "custom", days: [0] }), "days.0");
  expectValidationError(await put({ enabled: true, mode: "custom", days: [31] }), "days.0");
  expectValidationError(await put({ enabled: true, mode: "custom", days: [1.5] }), "days.0");
  expectValidationError(await put({ enabled: true, mode: "custom", days: ["1"] }), "days.0");
  expectValidationError(await put({ enabled: true, mode: "custom", days: "1,2" }), "days");
  expectValidationError(await put({ enabled: "true", mode: "2" }), "enabled");
  expectValidationError(await put({ dailyFortuneEnabled: 1 }), "dailyFortuneEnabled");
  expectValidationError(await put({ enabled: false, role: "admin" }));
  expectValidationError(await put({ enabled: false, __proto__x: 1, unknownKey: true }));

  // Không có request lỗi nào được phép ghi xuống DB
  const got = await kit.request("GET", "/profile/notification-settings", { token });
  assert.equal(got.body.data.notificationSettings.isDefault, true);
});

test("P9. Cô lập dữ liệu: cấu hình / hồ sơ của user A không ảnh hưởng user B; cảnh báo chưa xác thực email", { skip: SKIP }, async () => {
  const a = await kit.createUser({ verified: true });
  const b = await kit.createUser({ verified: false });

  await kit.request("PUT", "/profile/notification-settings", {
    token: a.token,
    body: { enabled: true, mode: "10" },
  });
  await kit.request("PATCH", "/profile", { token: a.token, body: { birthDate: "1975-05-05", gender: "male" } });

  const bSettings = await kit.request("GET", "/profile/notification-settings", { token: b.token });
  assert.equal(bSettings.body.data.notificationSettings.isDefault, true);
  assert.equal(bSettings.body.data.notificationSettings.willReceiveEmails, false);
  assert.equal(bSettings.body.data.notificationSettings.isVerified, false);

  const bProfile = await kit.request("GET", "/profile", { token: b.token });
  assert.equal(bProfile.body.data.profile.id, b.user.id);
  assert.equal(bProfile.body.data.profile.birthDate, null);
});
