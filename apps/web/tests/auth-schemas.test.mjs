import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");

let vite;
let authSchemaMod;
let profileSchemaMod;

before(async () => {
  vite = await createServer({
    root: webRoot,
    configFile: false,
    resolve: {
      alias: {
        "@": path.resolve(webRoot, "src"),
      },
    },
    server: { middlewareMode: true, hmr: false },
    appType: "custom",
    logLevel: "error",
    optimizeDeps: { noDiscovery: true, include: [] },
  });

  authSchemaMod = await vite.ssrLoadModule("/src/features/auth/schemas/auth.schema.js");
  profileSchemaMod = await vite.ssrLoadModule("/src/features/profile/schemas/profile.schema.js");
});

after(async () => {
  if (vite) {
    await vite.close();
  }
});

test("1. Lược đồ Auth (login, register, forgot, reset) khớp 100% quy tắc Zod của Backend bao gồm giới hạn 72 bytes UTF-8", async () => {
  const {
    evaluatePasswordStrength,
    forgotPasswordSchema,
    loginSchema,
    registerSchema,
    resetPasswordSchema,
    utf8ByteLength,
  } = authSchemaMod;

  const validLogin = await loginSchema.validate({
    email: "  USER@LichPhongThuy.VN  ",
    password: "anyPassword",
  });
  assert.equal(validLogin.email, "user@lichphongthuy.vn");

  const validRegister = await registerSchema.validate({
    fullName: "  Trần Bảo Ngọc  ",
    email: "ngoc@lichphongthuy.vn",
    password: "Password123",
    confirmPassword: "Password123",
    themeElement: "water",
  });
  assert.equal(validRegister.fullName, "Trần Bảo Ngọc");
  assert.equal(validRegister.themeElement, "water");

  await assert.rejects(
    () =>
      registerSchema.validate({
        fullName: "Trần Bảo Ngọc",
        email: "ngoc@lichphongthuy.vn",
        password: "OnlyLettersPassword",
        confirmPassword: "OnlyLettersPassword",
        themeElement: "earth",
      }),
    /ít nhất 1 chữ cái và 1 chữ số/
  );

  // Mật khẩu tiếng Việt có dấu dài 40 ký tự nhưng chiếm > 72 bytes UTF-8 -> từ chối chuẩn bcrypt
  const multiBytePw = `${"ă".repeat(38)}A1`; // 38 * 2 + 2 = 78 bytes (> 72 bytes, dù .length = 40)
  assert.ok(multiBytePw.length < 72 && utf8ByteLength(multiBytePw) > 72);
  await assert.rejects(
    () =>
      registerSchema.validate({
        fullName: "Trần Bảo Ngọc",
        email: "ngoc@lichphongthuy.vn",
        password: multiBytePw,
        confirmPassword: multiBytePw,
        themeElement: "earth",
      }),
    /72 bytes/
  );

  await assert.rejects(
    () =>
      registerSchema.validate({
        fullName: "<script>alert(1)</script>",
        email: "ngoc@lichphongthuy.vn",
        password: "Password123",
        confirmPassword: "Password123",
      }),
    /thẻ HTML/
  );

  await assert.rejects(
    () =>
      resetPasswordSchema.validate({
        newPassword: "NewPassword123",
        confirmPassword: "NewPassword999",
      }),
    /không khớp/
  );

  await assert.rejects(
    () => forgotPasswordSchema.validate({ email: "khong-phai-email" }),
    /Định dạng email không hợp lệ/
  );

  assert.equal(evaluatePasswordStrength("").score, 0);
  assert.equal(evaluatePasswordStrength("short1").score, 1);
  assert.equal(evaluatePasswordStrength("password123").score, 2);
  assert.equal(evaluatePasswordStrength("Password123").score, 3);
  assert.equal(evaluatePasswordStrength("Password123!@#").score, 4);
});

test("2. Kiểm tra ngày thực Dương lịch & quy tắc cặp (birthHourKnown, birthHourKey) của Hồ sơ Bản mệnh", async () => {
  const {
    birthProfileFormSchema,
    buildProfilePatchPayload,
    isRealDateOnly,
  } = profileSchemaMod;

  assert.equal(isRealDateOnly("2024-02-29"), true, "Năm nhuận 2024 có ngày 29/02");
  assert.equal(isRealDateOnly("2025-02-29"), false, "Năm thường 2025 không có ngày 29/02");
  assert.equal(isRealDateOnly("1996-04-31"), false, "Tháng 4 chỉ có 30 ngày");

  const nameOnly = await birthProfileFormSchema.validate({
    fullName: "Lê Minh Khôi",
    themeElement: "metal",
    includeBirthInfo: false,
    birthDate: "",
    gender: null,
    birthHourKnown: false,
    birthHourKey: null,
  });
  assert.equal(nameOnly.fullName, "Lê Minh Khôi");

  await assert.rejects(
    () =>
      birthProfileFormSchema.validate({
        fullName: "Lê Minh Khôi",
        themeElement: "metal",
        includeBirthInfo: true,
        birthDate: "1996-05-15",
        gender: "male",
        birthHourKnown: true,
        birthHourKey: null,
      }),
    /canh giờ sinh/
  );

  const validWithSnakeHour = await birthProfileFormSchema.validate({
    fullName: "Lê Minh Khôi",
    themeElement: "metal",
    includeBirthInfo: true,
    birthDate: "1996-05-15",
    gender: "male",
    birthHourKnown: true,
    birthHourKey: "ty_snake",
  });
  assert.equal(validWithSnakeHour.birthHourKey, "ty_snake");

  await assert.rejects(
    () =>
      birthProfileFormSchema.validate({
        fullName: "Lê Minh Khôi",
        themeElement: "metal",
        includeBirthInfo: true,
        birthDate: "1899-12-31",
        gender: "male",
        birthHourKnown: false,
        birthHourKey: null,
      }),
    /1900-01-01/
  );

  await assert.rejects(
    () =>
      birthProfileFormSchema.validate({
        fullName: "Lê Minh Khôi",
        themeElement: "metal",
        includeBirthInfo: true,
        birthDate: "2099-01-01",
        gender: "male",
        birthHourKnown: false,
        birthHourKey: null,
      }),
    /tương lai/
  );

  const originalProfile = {
    fullName: "Lê Minh Khôi",
    themeElement: "metal",
    birthDate: "1996-05-15",
    gender: "male",
    birthHourKnown: false,
    birthHourKey: null,
  };

  const emptyPatch = buildProfilePatchPayload(
    {
      ...originalProfile,
      includeBirthInfo: true,
    },
    originalProfile
  );
  assert.deepEqual(emptyPatch, {});

  const hourChangedPatch = buildProfilePatchPayload(
    {
      ...originalProfile,
      includeBirthInfo: true,
      birthHourKnown: true,
      birthHourKey: "ty_snake",
    },
    originalProfile
  );
  assert.deepEqual(hourChangedPatch, {
    birthHourKnown: true,
    birthHourKey: "ty_snake",
  });
});

test("3. Lược đồ Người thân (familyMemberSchema) & Lịch ăn chay / Thông báo (notificationSettingsSchema)", async () => {
  const {
    buildFamilyMemberPayload,
    buildNotificationSettingsPayload,
    familyMemberSchema,
    notificationSettingsSchema,
  } = profileSchemaMod;

  const validMember = await familyMemberSchema.validate({
    fullName: "Nguyễn Thị Lan",
    relation: "Vợ / Chồng",
    birthDate: "1998-08-20",
    gender: "female",
    birthHourKnown: false,
    birthHourKey: "ngo",
    note: "  Dòng 1\nDòng 2 hợp lệ  ",
  });

  const memberPayload = buildFamilyMemberPayload(validMember);
  assert.equal(memberPayload.birthHourKnown, false);
  assert.equal(memberPayload.birthHourKey, null);
  assert.equal(memberPayload.note, "Dòng 1\nDòng 2 hợp lệ");

  await assert.rejects(
    () =>
      notificationSettingsSchema.validate({
        dailyFortuneEnabled: true,
        lunarReminderEnabled: true,
        enabled: true,
        mode: null,
        days: [],
      }),
    /chế độ ăn chay/
  );

  await assert.rejects(
    () =>
      notificationSettingsSchema.validate({
        dailyFortuneEnabled: true,
        lunarReminderEnabled: true,
        enabled: true,
        mode: "custom",
        days: [],
      }),
    /ít nhất 1 ngày Âm lịch/
  );

  const presetPayload = buildNotificationSettingsPayload({
    dailyFortuneEnabled: true,
    lunarReminderEnabled: false,
    enabled: true,
    mode: "4",
    days: [1, 15],
  });
  assert.deepEqual(presetPayload, {
    dailyFortuneEnabled: true,
    lunarReminderEnabled: false,
    enabled: true,
    mode: "4",
    days: [],
  });

  const customPayload = buildNotificationSettingsPayload({
    dailyFortuneEnabled: true,
    lunarReminderEnabled: true,
    enabled: true,
    mode: "custom",
    days: [30, 1, 15, 1, 8],
  });
  assert.deepEqual(customPayload.days, [1, 8, 15, 30]);
});
