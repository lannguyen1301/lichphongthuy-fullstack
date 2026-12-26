const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const { createTestKit } = require("./helpers/apiTestKit.js");

const kit = createTestKit("family");
const SKIP = !kit.env.db.isConfigured ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env" : false;
const MAX = 20;

test.before(async () => {
  if (!SKIP) await kit.start();
});

test.after(async () => {
  if (!SKIP) await kit.cleanup();
});

function validMember(overrides = {}) {
  return {
    fullName: "Nguyễn Thị Người Thân",
    relation: "Con",
    birthDate: "2015-03-20",
    birthHourKnown: true,
    birthHourKey: "ngo",
    gender: "female",
    note: "Ghi chú thử",
    ...overrides,
  };
}

function expectValidationError(res, field) {
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.equal(res.body.meta.code, "VALIDATION_ERROR");
  if (field) {
    const fields = res.body.meta.errors.map((e) => e.field);
    assert.ok(fields.includes(field), `Kỳ vọng lỗi ở field "${field}", nhận: ${fields.join(", ")}`);
  }
}

async function countInDb(userId) {
  return kit.prisma().familyMember.count({ where: { userId } });
}

test("F1. Mọi endpoint /family-members yêu cầu Access Token", { skip: SKIP }, async () => {
  const id = crypto.randomUUID();
  const endpoints = [
    ["GET", "/family-members"],
    ["GET", "/family-members/stats"],
    ["POST", "/family-members"],
    ["GET", `/family-members/${id}`],
    ["PATCH", `/family-members/${id}`],
    ["DELETE", `/family-members/${id}`],
  ];
  for (const [method, path] of endpoints) {
    const res = await kit.request(method, path, { body: method === "POST" || method === "PATCH" ? {} : undefined });
    assert.equal(res.status, 401, `${method} ${path}`);
  }
});

test("F2. CRUD đầy đủ: tạo (trim relation), đọc, sửa một phần, xóa -> 404", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser();

  const created = await kit.request("POST", "/family-members", {
    token,
    body: validMember({ relation: "  Vợ/Chồng  ", fullName: "  Lê Thị Vợ  " }),
  });
  assert.equal(created.status, 201, JSON.stringify(created.body));
  const m = created.body.data.familyMember;
  assert.match(m.id, /^[0-9a-f-]{36}$/);
  assert.equal(m.relation, "Vợ/Chồng");
  assert.equal(m.fullName, "Lê Thị Vợ");
  assert.equal(m.birthDate, "2015-03-20");
  assert.equal(m.birthHourKey, "ngo");
  assert.ok(!("userId" in m), "Không trả userId ra ngoài");

  // Lưu đúng chủ sở hữu trong DB
  const dbRow = await kit.prisma().familyMember.findUnique({ where: { id: m.id } });
  assert.equal(dbRow.userId, user.id);

  const got = await kit.request("GET", `/family-members/${m.id}`, { token });
  assert.equal(got.status, 200);
  assert.equal(got.body.data.familyMember.id, m.id);

  const patched = await kit.request("PATCH", `/family-members/${m.id}`, {
    token,
    body: { relation: "Đối tác", note: null, birthHourKnown: false },
  });
  assert.equal(patched.status, 200, JSON.stringify(patched.body));
  const p = patched.body.data.familyMember;
  assert.equal(p.relation, "Đối tác");
  assert.equal(p.note, null);
  assert.equal(p.birthHourKnown, false);
  assert.equal(p.birthHourKey, null);
  assert.equal(p.fullName, "Lê Thị Vợ", "Field không gửi phải giữ nguyên");
  assert.equal(p.birthDate, "2015-03-20");

  const del = await kit.request("DELETE", `/family-members/${m.id}`, { token });
  assert.equal(del.status, 200);
  assert.equal(del.body.data.id, m.id);

  const gone = await kit.request("GET", `/family-members/${m.id}`, { token });
  assert.equal(gone.status, 404);
  assert.equal(gone.body.meta.code, "FAMILY_MEMBER_NOT_FOUND");
  const delAgain = await kit.request("DELETE", `/family-members/${m.id}`, { token });
  assert.equal(delAgain.status, 404);
});

test("F3. Tạo mới: giờ sinh mặc định (không gửi) -> known=false/key=null; birthHourKnown=false chuẩn hóa key", { skip: SKIP }, async () => {
  const { token } = await kit.createUser();
  const res = await kit.request("POST", "/family-members", {
    token,
    body: { fullName: "Bé Không Rõ Giờ", relation: "Cháu", birthDate: "2020-12-31", gender: "male" },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  assert.equal(res.body.data.familyMember.birthHourKnown, false);
  assert.equal(res.body.data.familyMember.birthHourKey, null);
  assert.equal(res.body.data.familyMember.note, null);
  assert.equal(res.body.data.familyMember.birthDate, "2020-12-31");

  const unknownKey = await kit.request("POST", "/family-members", {
    token,
    body: validMember({ birthHourKnown: false, birthHourKey: "unknown" }),
  });
  assert.equal(unknownKey.status, 201);
  assert.equal(unknownKey.body.data.familyMember.birthHourKey, null);
});

test("F4. IDOR: user B không thể đọc / sửa / xóa / liệt kê hồ sơ người thân của user A (luôn 404, DB không đổi)", { skip: SKIP }, async () => {
  const a = await kit.createUser();
  const b = await kit.createUser();

  const created = await kit.request("POST", "/family-members", { token: a.token, body: validMember() });
  const id = created.body.data.familyMember.id;

  const read = await kit.request("GET", `/family-members/${id}`, { token: b.token });
  assert.equal(read.status, 404);
  assert.equal(read.body.meta.code, "FAMILY_MEMBER_NOT_FOUND");

  const patch = await kit.request("PATCH", `/family-members/${id}`, {
    token: b.token,
    body: { fullName: "Bị Chiếm Quyền", relation: "Hacker" },
  });
  assert.equal(patch.status, 404);

  const del = await kit.request("DELETE", `/family-members/${id}`, { token: b.token });
  assert.equal(del.status, 404);

  // B không thể "gán" bản ghi cho mình hoặc tạo hộ A qua body
  const hijack = await kit.request("POST", "/family-members", {
    token: b.token,
    body: validMember({ userId: a.user.id }),
  });
  expectValidationError(hijack);
  const moveOwner = await kit.request("PATCH", `/family-members/${id}`, {
    token: a.token,
    body: { userId: b.user.id },
  });
  expectValidationError(moveOwner);

  // Danh sách & thống kê của B không thấy dữ liệu của A
  const listB = await kit.request("GET", "/family-members", { token: b.token });
  assert.equal(listB.body.data.items.length, 0);
  assert.equal(listB.body.meta.total, 0);
  const statsB = await kit.request("GET", "/family-members/stats", { token: b.token });
  assert.equal(statsB.body.data.stats.total, 0);

  // Dữ liệu của A còn nguyên vẹn
  const row = await kit.prisma().familyMember.findUnique({ where: { id } });
  assert.equal(row.userId, a.user.id);
  assert.equal(row.fullName, "Nguyễn Thị Người Thân");
  assert.equal(row.relation, "Con");

  const readA = await kit.request("GET", `/family-members/${id}`, { token: a.token });
  assert.equal(readA.status, 200);
});

test("F5. Validate đầu vào: UUID, trường bắt buộc, độ dài, XSS, ngày sinh, cặp giờ sinh, query", { skip: SKIP }, async () => {
  const { token } = await kit.createUser();
  const post = (overrides) => kit.request("POST", "/family-members", { token, body: validMember(overrides) });

  // :id không phải UUID -> 400 (không thành lỗi 500 từ Prisma)
  for (const method of ["GET", "PATCH", "DELETE"]) {
    const res = await kit.request(method, "/family-members/khong-phai-uuid", {
      token,
      body: method === "PATCH" ? { fullName: "Abc" } : undefined,
    });
    expectValidationError(res, "id");
  }

  // Thiếu trường bắt buộc
  for (const key of ["fullName", "relation", "birthDate", "gender"]) {
    const body = validMember();
    delete body[key];
    expectValidationError(await kit.request("POST", "/family-members", { token, body }), key);
  }

  expectValidationError(await post({ relation: "   " }), "relation");
  expectValidationError(await post({ relation: "x".repeat(61) }), "relation");
  expectValidationError(await post({ relation: "<b>Con</b>" }), "relation");
  expectValidationError(await post({ fullName: "<img src=x onerror=alert(1)>" }), "fullName");
  expectValidationError(await post({ fullName: "x".repeat(121) }), "fullName");
  expectValidationError(await post({ note: "y".repeat(501) }), "note");
  expectValidationError(await post({ note: "<script>1</script>" }), "note");
  expectValidationError(await post({ birthDate: "2015-02-30" }), "birthDate");
  expectValidationError(await post({ birthDate: "2999-01-01" }), "birthDate");
  expectValidationError(await post({ gender: "x" }), "gender");
  expectValidationError(await post({ birthHourKnown: true, birthHourKey: null }), "birthHourKey");
  expectValidationError(await post({ birthHourKnown: false, birthHourKey: "ngo" }), "birthHourKey");
  expectValidationError(await post({ birthHourKnown: undefined, birthHourKey: "ngo" }), "birthHourKnown");
  expectValidationError(await post({ id: crypto.randomUUID() }));
  expectValidationError(await post({ createdAt: "2000-01-01" }));

  // PATCH rỗng
  const created = await post({});
  const id = created.body.data.familyMember.id;
  expectValidationError(await kit.request("PATCH", `/family-members/${id}`, { token, body: {} }));

  // Query
  for (const q of ["limit=0", "limit=51", "limit=abc", "page=0", "sort=password", "foo=bar", "limit=1.5"]) {
    expectValidationError(await kit.request("GET", `/family-members?${q}`, { token }));
  }

  // Không có bản ghi hỏng nào được lưu ngoài 1 bản hợp lệ ở trên
  const list = await kit.request("GET", "/family-members", { token });
  assert.equal(list.body.meta.total, 1);
});

test("F6. Giới hạn tối đa 20 người thân / user (tuần tự), xóa bớt thì tạo lại được, user khác không bị ảnh hưởng", { skip: SKIP }, async () => {
  const a = await kit.createUser();
  const other = await kit.createUser();

  const ids = [];
  for (let i = 1; i <= MAX; i += 1) {
    const res = await kit.request("POST", "/family-members", {
      token: a.token,
      body: validMember({ fullName: `Người Thân ${i}` }),
    });
    assert.equal(res.status, 201, `Lần tạo thứ ${i}: ${JSON.stringify(res.body)}`);
    ids.push(res.body.data.familyMember.id);
  }

  const over = await kit.request("POST", "/family-members", { token: a.token, body: validMember() });
  assert.equal(over.status, 409);
  assert.equal(over.body.meta.code, "FAMILY_MEMBER_LIMIT_REACHED");
  assert.equal(await countInDb(a.user.id), MAX);

  const del = await kit.request("DELETE", `/family-members/${ids[0]}`, { token: a.token });
  assert.equal(del.status, 200);
  const again = await kit.request("POST", "/family-members", { token: a.token, body: validMember() });
  assert.equal(again.status, 201);

  const otherOk = await kit.request("POST", "/family-members", { token: other.token, body: validMember() });
  assert.equal(otherOk.status, 201);
});

test("F7. Giới hạn 20 bền vững dưới tải song song (Serializable transaction): không bao giờ vượt quá 20", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser();
  const responses = await Promise.all(
    Array.from({ length: 30 }, (_, i) =>
      kit.request("POST", "/family-members", {
        token,
        body: validMember({ fullName: `Song Song ${i + 1}` }),
      })
    )
  );

  const created = responses.filter((r) => r.status === 201).length;
  const rejected = responses.filter((r) => r.status === 409).length;
  assert.equal(created + rejected, 30, `Chỉ chấp nhận 201 / 409, nhận: ${responses.map((r) => r.status).join(",")}`);
  assert.ok(created <= MAX, `Tạo vượt giới hạn: ${created}`);
  assert.equal(await countInDb(user.id), created);
  assert.equal(created, MAX, "Với đủ số lần retry, phải lấp đầy đúng 20 bản ghi");
});

test("F8. Danh sách: phân trang, lọc relation (không phân biệt hoa thường), sắp xếp & thống kê JOIN/GROUP BY", { skip: SKIP }, async () => {
  const { token } = await kit.createUser();
  const seed = [
    { fullName: "An", relation: "Con", birthDate: "2010-01-01", gender: "male", birthHourKnown: true, birthHourKey: "ty" },
    { fullName: "Bình", relation: "Con", birthDate: "2012-06-06", gender: "female" },
    { fullName: "Cường", relation: "Bố/Mẹ", birthDate: "1960-03-03", gender: "male", birthHourKnown: true, birthHourKey: "hoi" },
    { fullName: "Dung", relation: "Vợ/Chồng", birthDate: "1988-09-09", gender: "female" },
    { fullName: "Em", relation: "Con", birthDate: "2018-12-12", gender: "female" },
  ];
  for (const body of seed) {
    const res = await kit.request("POST", "/family-members", { token, body });
    assert.equal(res.status, 201, JSON.stringify(res.body));
  }

  const page1 = await kit.request("GET", "/family-members?limit=2&page=1&sort=fullName_asc", { token });
  assert.equal(page1.status, 200);
  assert.deepEqual(page1.body.data.items.map((i) => i.fullName), ["An", "Bình"]);
  assert.equal(page1.body.meta.total, 5);
  assert.equal(page1.body.meta.totalPages, 3);
  assert.equal(page1.body.meta.page, 1);
  assert.equal(page1.body.meta.limit, 2);

  const page3 = await kit.request("GET", "/family-members?limit=2&page=3&sort=fullName_asc", { token });
  assert.deepEqual(page3.body.data.items.map((i) => i.fullName), ["Em"]);

  const filtered = await kit.request("GET", `/family-members?relation=${encodeURIComponent("con")}&sort=birthDate_desc`, { token });
  assert.deepEqual(filtered.body.data.items.map((i) => i.fullName), ["Em", "Bình", "An"]);
  assert.equal(filtered.body.meta.total, 3);

  const oldest = await kit.request("GET", "/family-members?sort=birthDate_asc&limit=1", { token });
  assert.equal(oldest.body.data.items[0].fullName, "Cường");

  const stats = await kit.request("GET", "/family-members/stats", { token });
  assert.equal(stats.status, 200);
  const s = stats.body.data.stats;
  assert.equal(s.total, 5);
  assert.equal(s.withKnownBirthHour, 2);
  assert.deepEqual(
    Object.fromEntries(s.byRelation.map((r) => [r.relation, r.count])),
    { Con: 3, "Bố/Mẹ": 1, "Vợ/Chồng": 1 }
  );
  assert.deepEqual(
    Object.fromEntries(s.byGender.map((g) => [g.gender, g.count])),
    { male: 2, female: 3 }
  );
});

test("F9. Xóa user -> CASCADE xóa toàn bộ người thân; không rò dữ liệu qua trường nhạy cảm", { skip: SKIP }, async () => {
  const { user, token } = await kit.createUser();
  const created = await kit.request("POST", "/family-members", { token, body: validMember() });
  assert.equal(created.status, 201);
  assert.ok(!/userId|user_id|passwordHash/.test(JSON.stringify(created.body)));

  await kit.prisma().user.delete({ where: { id: user.id } });
  assert.equal(await countInDb(user.id), 0);
});
