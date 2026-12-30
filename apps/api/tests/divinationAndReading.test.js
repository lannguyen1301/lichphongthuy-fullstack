const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const { createTestKit } = require("./helpers/apiTestKit.js");

const kit = createTestKit("divination");
const SKIP = !kit.env.db.isConfigured
  ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env"
  : false;

test.before(async () => {
  if (!SKIP) await kit.start();
});

test.after(async () => {
  if (!SKIP) await kit.cleanup();
});

function expectValidationError(res, expectedField) {
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.equal(res.body.meta.code, "VALIDATION_ERROR");
  if (expectedField) {
    const fields = (res.body.meta.errors || []).map((e) => e.field);
    assert.ok(
      fields.includes(expectedField),
      `Kỳ vọng lỗi ở field "${expectedField}", thực tế nhận: ${fields.join(", ")}`
    );
  }
}

test(
  "D1. SIM Analyze & Compare: khách vãng lai (Lạc Thư / Hà Đồ / birthInfo) và bắt lỗi đầu vào",
  { skip: SKIP },
  async () => {
    // 1. Mặc định Hậu Thiên Lạc Thư không cần đăng nhập -> chuẩn hóa thang 90 về 100
    const guestRes = await kit.request("POST", "/sim/analyze", {
      body: { phone: "0914.913.187" },
    });
    assert.equal(guestRes.status, 200, JSON.stringify(guestRes.body));
    const { analysis, personalization } = guestRes.body.data;
    assert.equal(analysis.digits, "0914913187");
    assert.equal(analysis.rawMax, 90);
    assert.equal(analysis.layers.nguHanh.system, "lacthu");
    assert.equal(analysis.layers.iching.primaryHex.num, 27);
    assert.equal(analysis.layers.iching.nuclearHex.num, 2);
    assert.equal(analysis.layers.iching.transformedHex.num, 23);
    assert.equal(personalization.source, "none");

    // 2. Chuyển sang Hà Đồ ("ha_do" alias) + truyền birthInfo trực tiếp -> rawMax = 100
    const hadoRes = await kit.request("POST", "/sim/analyze", {
      body: {
        phone: "+84 914 913 187",
        elementSystem: "ha_do",
        career: "tech",
        birthInfo: {
          fullName: "Khách Xem Nhanh",
          birthDate: "1994-06-18",
          birthHourKnown: true,
          birthHourKey: "mao",
          gender: "male",
        },
      },
    });
    assert.equal(hadoRes.status, 200, JSON.stringify(hadoRes.body));
    assert.equal(hadoRes.body.data.analysis.rawMax, 100);
    assert.equal(hadoRes.body.data.analysis.layers.nguHanh.system, "hado");
    assert.equal(hadoRes.body.data.analysis.practicalGuide.career.key, "tech");
    assert.equal(hadoRes.body.data.personalization.source, "birth_info");
    assert.ok(hadoRes.body.data.personalization.bazi.dungThan);

    // 3. Đối chiếu 2 SIM khác nhau vs trùng nhau
    const cmpRes = await kit.request("POST", "/sim/compare", {
      body: { phoneA: "0914681913", phoneB: "0912181710" },
    });
    assert.equal(cmpRes.status, 200, JSON.stringify(cmpRes.body));
    assert.equal(cmpRes.body.data.comparison.winner, "A");

    const dupCmp = await kit.request("POST", "/sim/compare", {
      body: { phoneA: "0914.681.913", phoneB: "+84 914 681 913" },
    });
    assert.equal(dupCmp.status, 400);
    assert.equal(dupCmp.body.meta.code, "DUPLICATE_COMPARE_PHONES");

    // 4. Bắt lỗi SĐT 10 số không bắt đầu bằng 0 và gửi chồng chéo nguồn bản mệnh
    const badPhone = await kit.request("POST", "/sim/analyze", {
      body: { phone: "1234567890" },
    });
    assert.equal(badPhone.status, 400);
    assert.equal(badPhone.body.meta.code, "INVALID_PHONE_NUMBER");

    const conflictSources = await kit.request("POST", "/sim/analyze", {
      body: {
        phone: "0914681913",
        useMyProfile: true,
        userProfile: { dungThan: "Mộc" },
      },
    });
    expectValidationError(conflictSources, "useMyProfile");
  }
);

test(
  "D2. SIM Cá nhân hóa & Chống IDOR trên useMyProfile / familyMemberId",
  { skip: SKIP },
  async () => {
    const userA = await kit.createUser({ fullName: "Chủ Tài Khoản A" });
    const userB = await kit.createUser({ fullName: "Chủ Tài Khoản B" });

    // Khách không token gọi useMyProfile hoặc familyMemberId -> 401
    const unauthSelf = await kit.request("POST", "/sim/analyze", {
      body: { phone: "0914681913", useMyProfile: true },
    });
    assert.equal(unauthSelf.status, 401);

    const unauthMember = await kit.request("POST", "/sim/analyze", {
      body: { phone: "0914681913", familyMemberId: crypto.randomUUID() },
    });
    assert.equal(unauthMember.status, 401);

    // User A chưa cập nhật birthDate mà bật useMyProfile -> 400 PROFILE_BIRTHDATE_MISSING
    const missingBirth = await kit.request("POST", "/sim/analyze", {
      token: userA.token,
      body: { phone: "0914681913", useMyProfile: true },
    });
    assert.equal(missingBirth.status, 400);
    assert.equal(missingBirth.body.meta.code, "PROFILE_BIRTHDATE_MISSING");

    // Cập nhật ngày sinh cho User A -> gọi lại useMyProfile thành công (rawMax = 100)
    await kit.request("PATCH", "/profile", {
      token: userA.token,
      body: {
        birthDate: "1994-06-18",
        birthHourKnown: true,
        birthHourKey: "mao",
        gender: "male",
      },
    });

    const selfOk = await kit.request("POST", "/sim/analyze", {
      token: userA.token,
      body: { phone: "0914681913", useMyProfile: true },
    });
    assert.equal(selfOk.status, 200, JSON.stringify(selfOk.body));
    assert.equal(selfOk.body.data.personalization.source, "self");
    assert.equal(selfOk.body.data.analysis.rawMax, 100);

    // Tạo người thân cho User A -> User A dùng được, User B cố tình truyền ID sang -> 404 chống IDOR
    const memberRes = await kit.request("POST", "/family-members", {
      token: userA.token,
      body: {
        fullName: "Người Thân Của A",
        relation: "Vợ/Chồng",
        birthDate: "1996-09-22",
        birthHourKnown: true,
        birthHourKey: "ty_snake",
        gender: "female",
      },
    });
    assert.equal(memberRes.status, 201);
    const memberIdA = memberRes.body.data.familyMember.id;

    const ownerMemberOk = await kit.request("POST", "/sim/analyze", {
      token: userA.token,
      body: { phone: "0914681913", familyMemberId: memberIdA },
    });
    assert.equal(ownerMemberOk.status, 200);
    assert.equal(ownerMemberOk.body.data.personalization.source, "family_member");
    assert.equal(ownerMemberOk.body.data.personalization.subject.id, memberIdA);

    const idorAttempt = await kit.request("POST", "/sim/analyze", {
      token: userB.token,
      body: { phone: "0914681913", familyMemberId: memberIdA },
    });
    assert.equal(idorAttempt.status, 404);
    assert.equal(idorAttempt.body.meta.code, "FAMILY_MEMBER_NOT_FOUND");
  }
);

test(
  "D3. Kỳ Môn Độn Giáp: /chart, /purpose, /match-phone và validate ngày thực",
  { skip: SKIP },
  async () => {
    const chartRes = await kit.request("POST", "/kymon/chart", {
      body: { date: "2026-03-15", hour: 10, minute: 0 },
    });
    assert.equal(chartRes.status, 200, JSON.stringify(chartRes.body));
    assert.equal(chartRes.body.data.chart.isYangDun, true);
    assert.equal(chartRes.body.data.chart.cells.length, 9);

    // Body rỗng {} -> tự lấy giờ GMT+7 hiện tại
    const nowChart = await kit.request("POST", "/kymon/chart", { body: {} });
    assert.equal(nowChart.status, 200);
    assert.equal(nowChart.body.data.chart.cells.length, 9);

    // Phân tích Dụng Thần sự việc hợp lệ vs sai mã
    const purposeRes = await kit.request("POST", "/kymon/purpose", {
      body: { year: 2026, month: 3, day: 15, hour: 10, minute: 0, purposeId: "tai_loc" },
    });
    assert.equal(purposeRes.status, 200, JSON.stringify(purposeRes.body));
    assert.equal(purposeRes.body.data.purposeAnalysis.purpose.id, "tai_loc");

    const badPurpose = await kit.request("POST", "/kymon/purpose", {
      body: { date: "2026-03-15", purposeId: "khong_ton_tai" },
    });
    expectValidationError(badPurpose, "purposeId");

    // Đối chiếu SĐT 0914681913 (1913 % 9 = 5 -> ký Khôn 2)
    const matchRes = await kit.request("POST", "/kymon/match-phone", {
      body: { date: "2026-03-15", hour: 10, minute: 0, phone: "0914.681.913" },
    });
    assert.equal(matchRes.status, 200, JSON.stringify(matchRes.body));
    assert.equal(matchRes.body.data.phoneMatch.rawPalace, 5);
    assert.equal(matchRes.body.data.phoneMatch.activePalace, 2);
    assert.equal(matchRes.body.data.phoneMatch.mappedToKhon2, true);
    assert.equal(matchRes.body.data.phoneMatch.simAnalysis.valid, true);

    // Ngày Dương lịch không tồn tại (30/02) hoặc gửi cả date lẫn year
    const invalidDate = await kit.request("POST", "/kymon/chart", {
      body: { date: "2026-02-30" },
    });
    expectValidationError(invalidDate, "date");

    const mixedDate = await kit.request("POST", "/kymon/chart", {
      body: { date: "2026-03-15", year: 2026, month: 3, day: 15 },
    });
    expectValidationError(mixedDate, "year");
  }
);

test(
  "D4. Huyền Không Phi Tinh: /time-chart & /house-chart (Hạ Quái, Thế Quái, Cung Phi)",
  { skip: SKIP },
  async () => {
    const timeRes = await kit.request("POST", "/phitinh/time-chart", {
      body: {
        date: "2026-12-26",
        hour: 9,
        minute: 30,
        birthInfo: { birthDate: "1994-06-18", gender: "male", fullName: "Minh An" },
      },
    });
    assert.equal(timeRes.status, 200, JSON.stringify(timeRes.body));
    assert.equal(timeRes.body.data.chart.centers.year, 1);
    assert.equal(timeRes.body.data.chart.userCungPhi.quai, "Càn");

    // Chặn tắt toàn bộ 4 lớp Phi Tinh
    const emptyLayers = await kit.request("POST", "/phitinh/time-chart", {
      body: {
        date: "2026-12-26",
        activeLayers: { year: false, month: false, day: false, hour: false },
      },
    });
    expectValidationError(emptyLayers, "activeLayers");

    // Tinh bàn nhà ở: Hạ Quái (180°) vs Thế Quái tự động từ buildYear (185.5°)
    const houseHaQuai = await kit.request("POST", "/phitinh/house-chart", {
      body: { degree: 180, period: 9, annualYear: 2026 },
    });
    assert.equal(houseHaQuai.status, 200, JSON.stringify(houseHaQuai.body));
    assert.equal(houseHaQuai.body.data.chart.isSubstitute, false);
    assert.equal(houseHaQuai.body.data.chart.resolved.facing.name, "Ngọ");

    const houseTheQuai = await kit.request("POST", "/phitinh/house-chart", {
      body: { degree: 185.5, buildYear: 2025, useSubstitute: "auto" },
    });
    assert.equal(houseTheQuai.status, 200, JSON.stringify(houseTheQuai.body));
    assert.equal(houseTheQuai.body.data.chart.period, 9);
    assert.equal(houseTheQuai.body.data.chart.isSubstitute, true);

    const conflictPeriod = await kit.request("POST", "/phitinh/house-chart", {
      body: { degree: 180, period: 9, buildYear: 2025 },
    });
    expectValidationError(conflictPeriod, "buildYear");
  }
);

test(
  "D5. Lịch sử tra cứu /readings: Auth, Deterministic First, Filter/Sort/Stats & CRUD",
  { skip: SKIP },
  async () => {
    const id = crypto.randomUUID();
    for (const [method, path] of [
      ["GET", "/readings"],
      ["GET", "/readings/stats"],
      ["POST", "/readings"],
      ["GET", `/readings/${id}`],
      ["PATCH", `/readings/${id}`],
      ["DELETE", `/readings/${id}`],
    ]) {
      const res = await kit.request(method, path, {
        body: method === "POST" || method === "PATCH" ? {} : undefined,
      });
      assert.equal(res.status, 401, `${method} ${path} phải yêu cầu Bearer token`);
    }

    const { user, token } = await kit.createUser({ fullName: "Người Lưu Lịch Sử" });

    // Chặn client tự gửi resultSnapshot giả mạo lên POST /readings (.strict())
    const forgedAttempt = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "sim",
        inputPayload: { phone: "0914681913" },
        resultSnapshot: { fakeScore: 100 },
      },
    });
    expectValidationError(forgedAttempt);

    // 1. Lưu SIM (không gửi title -> tự sinh title chuẩn deterministic, không ghim)
    const simSaved = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "sim",
        inputPayload: { phone: "0914.913.187" },
      },
    });
    assert.equal(simSaved.status, 201, JSON.stringify(simSaved.body));
    const rSim = simSaved.body.data.reading;
    assert.ok(!("userId" in rSim), "DTO không được lộ userId");
    assert.match(rSim.title, /^SIM 0914\.913\.187/);
    assert.equal(rSim.isPinned, false);
    assert.equal(rSim.resultSnapshot.analysis.digits, "0914913187");

    // Đối chiếu DB lưu đúng userId
    const dbSim = await kit.prisma().savedReading.findUnique({ where: { id: rSim.id } });
    assert.equal(dbSim.userId, user.id);

    // 2. Lưu Kỳ Môn (mode purpose)
    const kymonSaved = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "kymon",
        inputPayload: { date: "2026-03-15", hour: 10, minute: 0, purposeId: "tai_loc" },
      },
    });
    assert.equal(kymonSaved.status, 201, JSON.stringify(kymonSaved.body));
    const rKymon = kymonSaved.body.data.reading;
    assert.equal(rKymon.inputPayload.mode, "purpose");
    assert.equal(rKymon.resultSnapshot.purposeAnalysis.purpose.id, "tai_loc");

    // 3. Lưu Phi Tinh Nhà Ở (có title riêng + isPinned = true)
    const phitinhSaved = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "phitinh",
        title: "  Nhà Chính Ngọ Vận 9  ",
        isPinned: true,
        inputPayload: { degree: 180, period: 9 },
      },
    });
    assert.equal(phitinhSaved.status, 201, JSON.stringify(phitinhSaved.body));
    const rPhitinh = phitinhSaved.body.data.reading;
    assert.equal(rPhitinh.title, "Nhà Chính Ngọ Vận 9");
    assert.equal(rPhitinh.isPinned, true);
    assert.equal(rPhitinh.inputPayload.mode, "house");

    // 4. Danh sách mặc định: không kéo resultSnapshot nặng & bản ghi ghim đứng đầu
    const listDefault = await kit.request("GET", "/readings", { token });
    assert.equal(listDefault.status, 200);
    assert.equal(listDefault.body.meta.total, 3);
    assert.equal(listDefault.body.data.items[0].id, rPhitinh.id, "Bản ghi ghim phải lên đầu");
    assert.ok(
      !("resultSnapshot" in listDefault.body.data.items[0]),
      "Mặc định danh sách không trả resultSnapshot nặng"
    );

    // Lọc isPinned=false (kiểm tra chuỗi 'false' không bị ép nhầm sang true) & includeSnapshot=true
    const listUnpinned = await kit.request(
      "GET",
      "/readings?isPinned=false&feature=sim&includeSnapshot=true",
      { token }
    );
    assert.equal(listUnpinned.status, 200);
    assert.equal(listUnpinned.body.data.items.length, 1);
    assert.equal(listUnpinned.body.data.items[0].id, rSim.id);
    assert.ok("resultSnapshot" in listUnpinned.body.data.items[0]);

    // 5. Thống kê /readings/stats
    const statsRes = await kit.request("GET", "/readings/stats", { token });
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.data.stats.total, 3);
    assert.equal(statsRes.body.data.stats.pinnedCount, 1);
    assert.equal(statsRes.body.data.stats.byFeature.length, 3);

    // 6. Xem chi tiết, PATCH ghim/đổi tên, DELETE -> 404
    const detailRes = await kit.request("GET", `/readings/${rSim.id}`, { token });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.reading.resultSnapshot.analysis.digits, "0914913187");

    const emptyPatch = await kit.request("PATCH", `/readings/${rSim.id}`, {
      token,
      body: {},
    });
    expectValidationError(emptyPatch);

    const patchedRes = await kit.request("PATCH", `/readings/${rSim.id}`, {
      token,
      body: { title: "SIM Chính Kinh Doanh", isPinned: true },
    });
    assert.equal(patchedRes.status, 200);
    assert.equal(patchedRes.body.data.reading.title, "SIM Chính Kinh Doanh");
    assert.equal(patchedRes.body.data.reading.isPinned, true);

    const delRes = await kit.request("DELETE", `/readings/${rSim.id}`, { token });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.data.id, rSim.id);

    const afterDel = await kit.request("GET", `/readings/${rSim.id}`, { token });
    assert.equal(afterDel.status, 404);
    assert.equal(afterDel.body.meta.code, "READING_NOT_FOUND");
  }
);

test(
  "D6. Chống IDOR chéo giữa 2 tài khoản & Kiểm soát Quota (20 ghim / 100 tổng)",
  { skip: SKIP },
  async () => {
    const owner = await kit.createUser({ fullName: "Chủ Sở Hữu" });
    const intruder = await kit.createUser({ fullName: "Người Lạ" });

    // Owner tạo 1 reading và 1 familyMember
    const created = await kit.request("POST", "/readings", {
      token: owner.token,
      body: { feature: "sim", inputPayload: { phone: "0914681913" } },
    });
    assert.equal(created.status, 201);
    const readingId = created.body.data.reading.id;

    const ownerMember = await kit.request("POST", "/family-members", {
      token: owner.token,
      body: {
        fullName: "Con Chủ Nhà",
        relation: "Con",
        birthDate: "2018-05-10",
        gender: "male",
      },
    });
    const ownerMemberId = ownerMember.body.data.familyMember.id;

    // 1. Intruder đọc / sửa / xóa reading của Owner -> tất cả trả 404 READING_NOT_FOUND
    const getIdor = await kit.request("GET", `/readings/${readingId}`, { token: intruder.token });
    assert.equal(getIdor.status, 404);
    assert.equal(getIdor.body.meta.code, "READING_NOT_FOUND");

    const patchIdor = await kit.request("PATCH", `/readings/${readingId}`, {
      token: intruder.token,
      body: { title: "Chiếm Quyền", isPinned: true },
    });
    assert.equal(patchIdor.status, 404);

    const delIdor = await kit.request("DELETE", `/readings/${readingId}`, {
      token: intruder.token,
    });
    assert.equal(delIdor.status, 404);

    // Intruder cố lưu reading dùng familyMemberId của Owner -> 404 FAMILY_MEMBER_NOT_FOUND
    const saveMemberIdor = await kit.request("POST", "/readings", {
      token: intruder.token,
      body: {
        feature: "sim",
        inputPayload: { phone: "0914681913", familyMemberId: ownerMemberId },
      },
    });
    assert.equal(saveMemberIdor.status, 404);
    assert.equal(saveMemberIdor.body.meta.code, "FAMILY_MEMBER_NOT_FOUND");

    // Bản ghi của Owner vẫn nguyên vẹn
    const stillIntact = await kit.request("GET", `/readings/${readingId}`, {
      token: owner.token,
    });
    assert.equal(stillIntact.status, 200);
    assert.equal(stillIntact.body.data.reading.isPinned, false);

    // 2. Kiểm tra Quota 20 ghim & 100 bản ghi tổng trên tài khoản riêng
    const quotaUser = await kit.createUser({ fullName: "Kiểm Thử Giới Hạn" });
    const seedRows = Array.from({ length: 20 }, (_, i) => ({
      userId: quotaUser.user.id,
      feature: "sim",
      title: `SIM Ghim #${i + 1}`,
      inputPayload: { mode: "analyze", phone: "0914681913" },
      resultSnapshot: { seeded: true },
      isPinned: true,
    }));
    await kit.prisma().savedReading.createMany({ data: seedRows });

    // Đã đủ 20 ghim -> tạo thêm ghim thứ 21 phải báo 409 PINNED_READING_LIMIT_REACHED
    const pin21 = await kit.request("POST", "/readings", {
      token: quotaUser.token,
      body: { feature: "sim", isPinned: true, inputPayload: { phone: "0914913187" } },
    });
    assert.equal(pin21.status, 409);
    assert.equal(pin21.body.meta.code, "PINNED_READING_LIMIT_REACHED");

    // Tạo bản ghi không ghim vẫn thành công, nhưng cố PATCH sang isPinned=true cũng bị chặn 409
    const unpinnedOk = await kit.request("POST", "/readings", {
      token: quotaUser.token,
      body: { feature: "sim", isPinned: false, inputPayload: { phone: "0914913187" } },
    });
    assert.equal(unpinnedOk.status, 201);

    const bypassPinAttempt = await kit.request(
      "PATCH",
      `/readings/${unpinnedOk.body.data.reading.id}`,
      {
        token: quotaUser.token,
        body: { isPinned: true },
      }
    );
    assert.equal(bypassPinAttempt.status, 409);
    assert.equal(bypassPinAttempt.body.meta.code, "PINNED_READING_LIMIT_REACHED");

    // Bơm tiếp 79 bản ghi không ghim để chạm trần 100 bản ghi -> bản ghi 101 bị chặn 409 READING_LIMIT_REACHED
    const fillerRows = Array.from({ length: 79 }, (_, i) => ({
      userId: quotaUser.user.id,
      feature: "kymon",
      title: `Bàn Kỳ Môn #${i + 1}`,
      inputPayload: { mode: "chart", date: "2026-03-15" },
      resultSnapshot: { seeded: true },
      isPinned: false,
    }));
    await kit.prisma().savedReading.createMany({ data: fillerRows });

    const over100 = await kit.request("POST", "/readings", {
      token: quotaUser.token,
      body: { feature: "kymon", inputPayload: { date: "2026-12-26" } },
    });
    assert.equal(over100.status, 409);
    assert.equal(over100.body.meta.code, "READING_LIMIT_REACHED");

    const finalCount = await kit
      .prisma()
      .savedReading.count({ where: { userId: quotaUser.user.id } });
    assert.equal(finalCount, 100);
  }
);

test(
  "D7. Mở khóa 6/6 Saved Readings (bazi, tuvi, iching): Deterministic Engine, Filter, Validation & Chặn floorplanUrl",
  { skip: SKIP },
  async () => {
    const { user, token } = await kit.createUser({ fullName: "Hội Viên 6 Phân Hệ" });

    // 1. Lưu Bát Tự (Dương lịch + giờ sinh) -> kiểm chứng snapshot Tứ Trụ & Dụng Thần
    const baziRes = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "bazi",
        isPinned: true,
        inputPayload: {
          year: 1994,
          month: 6,
          day: 18,
          hourKey: "mao",
          gender: "male",
          calendarType: "solar",
          longitude: 106.6,
          fullName: "Nguyễn Minh An",
        },
      },
    });
    assert.equal(baziRes.status, 201, JSON.stringify(baziRes.body));
    const rBazi = baziRes.body.data.reading;
    assert.equal(rBazi.feature, "bazi");
    assert.equal(rBazi.isPinned, true);
    assert.match(rBazi.title, /^Bát Tự Nguyễn Minh An/);
    assert.equal(rBazi.inputPayload.hourKey, "mao");
    assert.ok(rBazi.resultSnapshot.pillars.year.label);
    assert.ok(rBazi.resultSnapshot.pillars.day.label);
    assert.ok(rBazi.resultSnapshot.yongShen.dungThanVi);
    assert.ok(rBazi.resultSnapshot.yongShen.hyThanVi);
    assert.ok(rBazi.resultSnapshot.yongShen.kyThanVi);
    assert.ok(rBazi.resultSnapshot.napAm);

    // 2. Lưu Tử Vi (Âm lịch + viewYear + summaryPreview sạch)
    const tuviRes = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "tuvi",
        inputPayload: {
          year: 1987,
          month: 1,
          day: 13,
          hourChiIdx: 9,
          gender: "male",
          calendarType: "solar",
          viewYear: 2026,
          fullName: "Trần Quốc Bảo",
          summaryPreview: {
            menh: "Mệnh tại Tỵ",
            than: "Thân cư Quan Lộc",
            cuc: "Hỏa Lục Cục",
            mainStars: "Tử Vi – Thất Sát",
          },
        },
      },
    });
    assert.equal(tuviRes.status, 201, JSON.stringify(tuviRes.body));
    const rTuVi = tuviRes.body.data.reading;
    assert.equal(rTuVi.feature, "tuvi");
    assert.equal(rTuVi.inputPayload.viewYear, 2026);
    assert.equal(rTuVi.inputPayload.hourChiIdx, 9);
    assert.ok(rTuVi.resultSnapshot.yearCanChi);
    assert.ok(rTuVi.resultSnapshot.yinYangGender);
    assert.ok(rTuVi.resultSnapshot.napAm);
    assert.equal(rTuVi.resultSnapshot.summaryPreview.cuc, "Hỏa Lục Cục");

    // 3. Lưu Kinh Dịch (6 hào có hào động 9 & 6 -> Quẻ Chính + Hào Động + Quẻ Biến)
    // lines = [9, 7, 7, 7, 7, 7] => primary 111111 (#1 Thuần Càn), động H1 -> transformed 011111 (#44 Thiên Phong Cấu)
    const ichingRes = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "iching",
        inputPayload: {
          lines: [9, 7, 7, 7, 7, 7],
          castMode: "quick",
          question: "Hỏi hướng mở rộng dự án năm 2026",
          castAt: "2026-12-30T07:00:00.000Z",
        },
      },
    });
    assert.equal(ichingRes.status, 201, JSON.stringify(ichingRes.body));
    const rIching = ichingRes.body.data.reading;
    assert.equal(rIching.feature, "iching");
    assert.deepEqual(rIching.inputPayload.lines, [9, 7, 7, 7, 7, 7]);
    assert.equal(rIching.resultSnapshot.primaryNumber, 1);
    assert.equal(rIching.resultSnapshot.primarySlug, "01-can");
    assert.deepEqual(rIching.resultSnapshot.changingLines, [1]);
    assert.equal(rIching.resultSnapshot.transformedNumber, 44);
    assert.ok(rIching.resultSnapshot.transformedName);
    assert.ok(rIching.resultSnapshot.transformedSlug);

    // 4. Lọc theo từng feature mới & đọc lại chi tiết + thống kê
    for (const [feat, expectedId] of [
      ["bazi", rBazi.id],
      ["tuvi", rTuVi.id],
      ["iching", rIching.id],
    ]) {
      const listRes = await kit.request("GET", `/readings?feature=${feat}`, { token });
      assert.equal(listRes.status, 200);
      assert.equal(listRes.body.data.items.length, 1);
      assert.equal(listRes.body.data.items[0].id, expectedId);

      const getRes = await kit.request("GET", `/readings/${expectedId}`, { token });
      assert.equal(getRes.status, 200);
      assert.equal(getRes.body.data.reading.feature, feat);
    }

    const statsRes = await kit.request("GET", "/readings/stats", { token });
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.data.stats.total, 3);
    assert.equal(statsRes.body.data.stats.byFeature.length, 3);

    // 5. Validation chặt: chống XSS, ngày không tồn tại, 6 hào sai miền giá trị
    const baziXss = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "bazi",
        inputPayload: {
          year: 1994,
          month: 6,
          day: 18,
          fullName: "<script>alert(1)</script>",
        },
      },
    });
    expectValidationError(baziXss, "inputPayload.fullName");

    const baziBadDate = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "bazi",
        inputPayload: { year: 2026, month: 2, day: 30, calendarType: "solar" },
      },
    });
    expectValidationError(baziBadDate, "inputPayload.day");

    const ichingBadLines = await kit.request("POST", "/readings", {
      token,
      body: {
        feature: "iching",
        inputPayload: { lines: [5, 7, 8, 9, 7, 8] },
      },
    });
    expectValidationError(ichingBadLines, "inputPayload.lines.0");

    // 6. Bảo toàn bảo mật R1/F1-F4: floorplanUrl PHẢI tiếp tục bị từ chối cho bazi, tuvi, iching
    const fakeOwnedFloorplan = `/uploads/floorplans/${user.id}/${crypto.randomUUID()}.jpg`;
    for (const [feat, payload] of [
      ["bazi", { year: 1994, month: 6, day: 18, floorplanUrl: fakeOwnedFloorplan }],
      ["tuvi", { year: 1987, month: 1, day: 13, viewYear: 2026, floorplanUrl: fakeOwnedFloorplan }],
      ["iching", { lines: [7, 7, 7, 7, 7, 7], floorplanUrl: fakeOwnedFloorplan }],
    ]) {
      const blocked = await kit.request("POST", "/readings", {
        token,
        body: { feature: feat, inputPayload: payload },
      });
      expectValidationError(blocked, "inputPayload.floorplanUrl");
    }
  }
);
