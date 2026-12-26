/**
 * Kịch bản kiểm thử luồng Auth + Profile + Family Members + Notification Settings
 * đối chiếu trực tiếp trên máy chủ apps/api thật (khi PostgreSQL 18 đang chạy).
 *
 * Cách chạy:
 *   API_URL=http://localhost:4000/api/v1 node apps/web/scripts/live-auth-smoke.mjs
 */
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

export async function runLiveSmoke(
  baseUrl = (process.env.API_URL || "http://localhost:4000/api/v1").replace(/\/+$/, "")
) {
  async function callApi(path, { method = "GET", body, token } = {}) {
    const headers = { Accept: "application/json" };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    let payload;
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: payload,
    });
    const json = await res.json();
    return { status: res.status, json };
  }
  const health = await callApi("/health");
  assert.equal(health.status, 200, "API /health phải trả HTTP 200");

  const uniqueEmail = `smoke.33.${Date.now()}@lichphongthuy.vn`;
  const password = "SmokePassword123";

  // 1. Đăng ký
  const reg = await callApi("/auth/register", {
    method: "POST",
    body: {
      fullName: "Kiểm Thử Chặng Ba Ba",
      email: uniqueEmail,
      password,
      themeElement: "wood",
    },
  });
  assert.equal(reg.status, 201);
  let { accessToken, refreshToken } = reg.json.data.tokens;

  // 2. Lấy overview hồ sơ
  const overview1 = await callApi("/profile/overview", { token: accessToken });
  assert.equal(overview1.status, 200);
  assert.equal(overview1.json.data.profile.isBirthProfileComplete, false);

  // 3. Cập nhật Bản mệnh
  const patched = await callApi("/profile", {
    method: "PATCH",
    token: accessToken,
    body: {
      birthDate: "1996-05-15",
      gender: "male",
      birthHourKnown: true,
      birthHourKey: "ty_snake",
    },
  });
  assert.equal(patched.status, 200);
  assert.equal(patched.json.data.profile.isBirthProfileComplete, true);

  // 4. CRUD Người thân
  const createdMember = await callApi("/family-members", {
    method: "POST",
    token: accessToken,
    body: {
      fullName: "Người Thân Thử Nghiệm",
      relation: "Vợ / Chồng",
      birthDate: "1998-10-20",
      gender: "female",
      birthHourKnown: false,
      birthHourKey: null,
      note: "Smoke test 3.3",
    },
  });
  assert.equal(createdMember.status, 201);
  const memberId = createdMember.json.data.familyMember.id;

  const listMembers = await callApi("/family-members?page=1&limit=20&sort=createdAt_desc", {
    token: accessToken,
  });
  assert.equal(listMembers.status, 200);
  assert.equal(listMembers.json.data.items.length, 1);

  const deletedMember = await callApi(`/family-members/${memberId}`, {
    method: "DELETE",
    token: accessToken,
  });
  assert.equal(deletedMember.status, 200);

  // 5. Lưu cấu hình Ăn chay & Thông báo
  const savedNotif = await callApi("/profile/notification-settings", {
    method: "PUT",
    token: accessToken,
    body: {
      dailyFortuneEnabled: true,
      lunarReminderEnabled: true,
      enabled: true,
      mode: "custom",
      days: [1, 15, 30],
    },
  });
  assert.equal(savedNotif.status, 200);
  assert.deepEqual(savedNotif.json.data.notificationSettings.days, [1, 15, 30]);

  // 6. Refresh Token Rotation
  const refreshed = await callApi("/auth/refresh", {
    method: "POST",
    body: { refreshToken },
  });
  assert.equal(refreshed.status, 200);
  accessToken = refreshed.json.data.tokens.accessToken;
  refreshToken = refreshed.json.data.tokens.refreshToken;

  // 7. Đăng xuất phiên
  const loggedOut = await callApi("/auth/logout", {
    method: "POST",
    token: accessToken,
    body: { refreshToken },
  });
  assert.equal(loggedOut.status, 200);

  console.log(`[PASS] Live Auth & Profile Smoke Test hoàn tất cho ${uniqueEmail}`);
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  runLiveSmoke().catch((err) => {
    console.error("[FAIL] Live Auth Smoke Test:", err);
    process.exitCode = 1;
  });
}
