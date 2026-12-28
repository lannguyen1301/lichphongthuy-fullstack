const test = require("node:test");
const assert = require("node:assert/strict");
const { createTestKit } = require("./helpers/apiTestKit.js");
const ApiError = require("#utils/ApiError.js");
const {
  encodeCursor,
  parseCursorRequest,
  isCursorSortSupported,
} = require("#utils/cursor.js");

/**
 * Chặng 5.3 — Cursor (keyset) pagination.
 * Chạy trên PostgreSQL thật. Dữ liệu cố ý chứa:
 *  - nhiều bản ghi nằm trong CÙNG 1 millisecond nhưng khác microsecond (cột là TIMESTAMPTZ(6), JS Date chỉ có ms),
 *  - các bản ghi TRÙNG HẲN timestamp (tie-break bằng id),
 *  - is_pinned = true lẫn false (saved_readings),
 *  để chứng minh cursor không rớt / lặp dòng và khớp thứ tự ORDER BY của SQL.
 */

const kit = createTestKit("cursor53");
const ROWS = 24;
const LIMIT = 4;

/** 6 mẫu microsecond: 3 giá trị khác nhau trong cùng ms .123 + 2 cặp trùng hẳn. */
const MICROS = [123100, 123400, 123400, 123900, 123999, 123999];
function tsOf(i) {
  const sec = String(Math.floor(i / 6)).padStart(2, "0");
  return `2026-03-01T10:00:${sec}.${String(MICROS[i % 6]).padStart(6, "0")}Z`;
}

let owner;
let other;

async function expectedIds(sql) {
  const rows = await kit.prisma().$queryRawUnsafe(sql, owner.user.id);
  return rows.map((r) => r.id);
}

async function walk(path, query = "") {
  const ids = [];
  const pages = [];
  let cursor = "";
  for (let guard = 0; guard < 50; guard += 1) {
    const res = await kit.request(
      "GET",
      `${path}?limit=${LIMIT}${query ? `&${query}` : ""}&cursor=${encodeURIComponent(cursor)}`,
      { token: owner.token }
    );
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const items = res.body.data.items;
    pages.push(items.length);
    ids.push(...items.map((i) => i.id));
    assert.equal(res.body.meta.mode, "cursor");
    assert.equal(res.body.meta.limit, LIMIT);
    assert.equal(res.body.meta.total, undefined, "chế độ cursor không được trả total");
    if (!res.body.meta.hasMore) {
      assert.equal(res.body.meta.nextCursor, null);
      return { ids, pages };
    }
    assert.ok(res.body.meta.nextCursor, "hasMore=true phải có nextCursor");
    cursor = res.body.meta.nextCursor;
  }
  throw new Error("walk vượt quá 50 trang — nghi ngờ lặp vô hạn");
}

async function assertInvalidCursor(path, query) {
  const res = await kit.request("GET", `${path}?${query}`, { token: owner.token });
  assert.equal(res.status, 400, `${path}?${query} -> ${res.status} ${JSON.stringify(res.body)}`);
  assert.equal(res.body.meta.code, "INVALID_CURSOR");
}

test.before(async () => {
  await kit.start();
  owner = await kit.createUser({ verified: true });
  other = await kit.createUser({ verified: true });
  const prisma = kit.prisma();

  for (let i = 0; i < ROWS; i += 1) {
    const ts = tsOf(i);
    const pinned = i % 3 === 0; // true lẫn false
    const feature = i % 2 === 0 ? "sim" : "kymon";
    await prisma.$executeRaw`
      INSERT INTO saved_readings (user_id, feature, title, input_payload, result_snapshot, is_pinned, created_at)
      VALUES (${owner.user.id}::uuid, ${feature}::feature_type, ${`cursor row ${i}`}, '{}'::jsonb, '{}'::jsonb,
              ${pinned}::boolean, ${ts}::timestamptz)`;
    await prisma.$executeRaw`
      INSERT INTO ai_sessions (user_id, feature, title, context_snapshot, provider, model_name, created_at, updated_at)
      VALUES (${owner.user.id}::uuid, ${feature}::feature_type, ${`cursor session ${i}`}, '{}'::jsonb, 'mock', 'mock',
              ${ts}::timestamptz, ${ts}::timestamptz)`;
    await prisma.$executeRaw`
      INSERT INTO family_members (user_id, full_name, relation, birth_date, gender, created_at)
      VALUES (${owner.user.id}::uuid, ${`cursor member ${i}`}, ${i % 2 === 0 ? "con" : "vo"},
              '1990-01-01'::date, 'male'::gender_type, ${ts}::timestamptz)`;
  }
  // dữ liệu của user khác — không được lọt vào cursor của owner
  await prisma.$executeRaw`
    INSERT INTO saved_readings (user_id, feature, title, input_payload, result_snapshot, created_at)
    VALUES (${other.user.id}::uuid, 'sim'::feature_type, 'other user row', '{}'::jsonb, '{}'::jsonb, ${tsOf(0)}::timestamptz)`;
});

test.after(async () => {
  await kit.cleanup();
});

test("DB: created_at/updated_at là TIMESTAMPTZ(6) (microsecond) — cursor phải mang khóa dạng chuỗi µs", async () => {
  const rows = await kit.prisma().$queryRaw`
    SELECT table_name, column_name, datetime_precision::int AS p
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND ((table_name = 'saved_readings' AND column_name = 'created_at')
        OR (table_name = 'family_members' AND column_name = 'created_at')
        OR (table_name = 'ai_sessions' AND column_name IN ('created_at', 'updated_at')))`;
  assert.equal(rows.length, 4);
  for (const r of rows) assert.equal(r.p, 6, `${r.table_name}.${r.column_name}`);
});

test("cursor util: encode/parse đúng, và mọi cursor lỗi => ApiError 400 INVALID_CURSOR", () => {
  const ts = "2026-03-01T10:00:00.123400Z";
  const id = "11111111-1111-4111-8111-111111111111";

  const token = encodeCursor("savedReading", "pinnedFirst", [true, ts, id]);
  assert.deepEqual(parseCursorRequest("savedReading", "pinnedFirst", token).keys, [true, ts, id]);
  assert.equal(parseCursorRequest("savedReading", "pinnedFirst", "").keys, null);

  const b64 = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
  const bad = [
    ["rác không phải base64url", "savedReading", "pinnedFirst", "@@@###"],
    ["base64 hợp lệ nhưng không phải JSON", "savedReading", "pinnedFirst", Buffer.from("xyz").toString("base64url")],
    ["quá dài", "savedReading", "pinnedFirst", "a".repeat(513)],
    ["sai version", "savedReading", "pinnedFirst", b64({ v: 2, r: "savedReading", s: "pinnedFirst", k: [true, ts, id] })],
    ["sai scope", "familyMember", "createdAt_desc", encodeCursor("aiSession", "updatedAt_desc", [ts, id])],
    ["lệch sort", "savedReading", "createdAt_desc", token],
    ["sai kiểu khóa (is_pinned là chuỗi)", "savedReading", "pinnedFirst", b64({ v: 1, r: "savedReading", s: "pinnedFirst", k: ["yes", ts, id] })],
    ["timestamp mili-giây (thiếu µs)", "savedReading", "createdAt_desc", b64({ v: 1, r: "savedReading", s: "createdAt_desc", k: ["2026-03-01T10:00:00.123Z", id] })],
    ["tháng 13", "savedReading", "createdAt_desc", b64({ v: 1, r: "savedReading", s: "createdAt_desc", k: ["2026-13-01T10:00:00.123400Z", id] })],
    ["uuid hỏng", "aiSession", "updatedAt_desc", b64({ v: 1, r: "aiSession", s: "updatedAt_desc", k: [ts, "not-a-uuid"] })],
    ["thừa phần tử", "aiSession", "updatedAt_desc", b64({ v: 1, r: "aiSession", s: "updatedAt_desc", k: [ts, id, id] })],
    ["thừa field", "aiSession", "updatedAt_desc", b64({ v: 1, r: "aiSession", s: "updatedAt_desc", k: [ts, id], x: 1 })],
    ["sort không hỗ trợ (trang đầu)", "savedReading", "title_asc", ""],
    ["sort không hỗ trợ (family createdAt_asc)", "familyMember", "createdAt_asc", ""],
  ];
  for (const [label, scope, sort, tok] of bad) {
    assert.throws(
      () => parseCursorRequest(scope, sort, tok),
      (err) => err instanceof ApiError && err.statusCode === 400 && err.code === "INVALID_CURSOR",
      label
    );
  }
  assert.equal(isCursorSortSupported("savedReading", "title_asc"), false);
  assert.equal(isCursorSortSupported("familyMember", "fullName_asc"), false);
  assert.equal(isCursorSortSupported("familyMember", "birthDate_desc"), false);
});

test("saved_readings · pinnedFirst: không rớt/lặp dòng (is_pinned true+false, µs sát nhau, timestamp trùng)", async () => {
  const { ids, pages } = await walk("/readings", "sort=pinnedFirst");
  const expected = await expectedIds(
    `SELECT id FROM saved_readings WHERE user_id = $1::uuid ORDER BY is_pinned DESC, created_at DESC, id ASC`
  );
  assert.equal(new Set(ids).size, ids.length, "có dòng bị lặp");
  assert.equal(ids.length, ROWS, "có dòng bị rớt");
  assert.deepEqual(ids, expected);
  assert.deepEqual(pages, [4, 4, 4, 4, 4, 4]);
});

test("saved_readings · createdAt_desc + lọc feature/isPinned: khớp ORDER BY và khớp kết quả offset", async () => {
  const { ids } = await walk("/readings", "sort=createdAt_desc");
  const expected = await expectedIds(
    `SELECT id FROM saved_readings WHERE user_id = $1::uuid ORDER BY created_at DESC, id ASC`
  );
  assert.deepEqual(ids, expected);

  const offsetIds = [];
  for (let page = 1; page <= 6; page += 1) {
    const res = await kit.request("GET", `/readings?sort=createdAt_desc&limit=${LIMIT}&page=${page}`, { token: owner.token });
    assert.equal(res.status, 200);
    assert.equal(res.body.meta.total, ROWS);
    offsetIds.push(...res.body.data.items.map((i) => i.id));
  }
  assert.deepEqual(ids, offsetIds, "cursor và offset phải trả cùng thứ tự");

  const filtered = await walk("/readings", "sort=createdAt_desc&feature=sim&isPinned=true");
  const expectedFiltered = await expectedIds(
    `SELECT id FROM saved_readings WHERE user_id = $1::uuid AND feature = 'sim' AND is_pinned
     ORDER BY created_at DESC, id ASC`
  );
  assert.ok(expectedFiltered.length > 0);
  assert.deepEqual(filtered.ids, expectedFiltered);

  const search = await walk("/readings", "sort=pinnedFirst&q=ROW%201");
  const expectedSearch = await expectedIds(
    `SELECT id FROM saved_readings WHERE user_id = $1::uuid AND title ILIKE '%row 1%'
     ORDER BY is_pinned DESC, created_at DESC, id ASC`
  );
  assert.deepEqual(search.ids, expectedSearch);
});

test("ai_sessions: ORDER BY updated_at DESC, id DESC — không rớt/lặp, có và không lọc feature", async () => {
  const all = await walk("/ai/sessions");
  const expected = await expectedIds(
    `SELECT id FROM ai_sessions WHERE user_id = $1::uuid ORDER BY updated_at DESC, id DESC`
  );
  assert.equal(new Set(all.ids).size, ROWS);
  assert.deepEqual(all.ids, expected);

  const offsetIds = [];
  for (let page = 1; page <= 6; page += 1) {
    const res = await kit.request("GET", `/ai/sessions?limit=${LIMIT}&page=${page}`, { token: owner.token });
    assert.equal(res.status, 200);
    offsetIds.push(...res.body.data.items.map((i) => i.id));
  }
  assert.deepEqual(all.ids, offsetIds, "offset phải dùng cùng tie-breaker (updated_at DESC, id DESC)");

  const byFeature = await walk("/ai/sessions", "feature=kymon");
  const expectedFeature = await expectedIds(
    `SELECT id FROM ai_sessions WHERE user_id = $1::uuid AND feature = 'kymon'
     ORDER BY updated_at DESC, id DESC`
  );
  assert.deepEqual(byFeature.ids, expectedFeature);
});

test("family_members: created_at DESC, id ASC — không rớt/lặp, lọc relation không phân biệt hoa thường", async () => {
  const all = await walk("/family-members", "sort=createdAt_desc");
  const expected = await expectedIds(
    `SELECT id FROM family_members WHERE user_id = $1::uuid ORDER BY created_at DESC, id ASC`
  );
  assert.equal(new Set(all.ids).size, ROWS);
  assert.deepEqual(all.ids, expected);

  const rel = await walk("/family-members", "relation=CON");
  const expectedRel = await expectedIds(
    `SELECT id FROM family_members WHERE user_id = $1::uuid AND lower(relation) = 'con'
     ORDER BY created_at DESC, id ASC`
  );
  assert.deepEqual(rel.ids, expectedRel);
});

test("cursor lỗi qua HTTP => 400 INVALID_CURSOR (không bao giờ 500)", async () => {
  // rác / hỏng
  await assertInvalidCursor("/readings", "cursor=%25%25garbage");
  await assertInvalidCursor("/readings", `cursor=${Buffer.from("{not json").toString("base64url")}`);
  await assertInvalidCursor("/family-members", "cursor=abc");
  await assertInvalidCursor("/ai/sessions", "cursor=abc");

  // lệch sort: cursor phát hành cho pinnedFirst nhưng request dùng createdAt_desc
  const first = await kit.request("GET", `/readings?limit=${LIMIT}&sort=pinnedFirst&cursor=`, { token: owner.token });
  assert.equal(first.status, 200);
  await assertInvalidCursor("/readings", `sort=createdAt_desc&cursor=${first.body.meta.nextCursor}`);

  // cursor của tài nguyên khác
  const fam = await kit.request("GET", `/family-members?limit=${LIMIT}&cursor=`, { token: owner.token });
  await assertInvalidCursor("/readings", `sort=createdAt_desc&cursor=${fam.body.meta.nextCursor}`);

  // sort không hỗ trợ cursor (kể cả trang đầu cursor=)
  await assertInvalidCursor("/readings", "sort=title_asc&cursor=");
  await assertInvalidCursor("/readings", "sort=createdAt_asc&cursor=");
  await assertInvalidCursor("/family-members", "sort=fullName_asc&cursor=");
  await assertInvalidCursor("/family-members", "sort=birthDate_asc&cursor=");
  await assertInvalidCursor("/family-members", "sort=birthDate_desc&cursor=");
  await assertInvalidCursor("/family-members", `sort=createdAt_asc&cursor=${fam.body.meta.nextCursor}`);
});

test("tương thích ngược: không gửi cursor => vẫn là offset với meta page/total/totalPages", async () => {
  const cases = [
    ["/readings?limit=5", ROWS],
    ["/family-members?limit=5", ROWS],
    ["/ai/sessions?limit=5", ROWS],
  ];
  for (const [url, total] of cases) {
    const res = await kit.request("GET", url, { token: owner.token });
    assert.equal(res.status, 200, url);
    assert.equal(res.body.meta.page, 1);
    assert.equal(res.body.meta.limit, 5);
    assert.equal(res.body.meta.total, total);
    assert.equal(res.body.meta.totalPages, Math.ceil(total / 5));
    assert.equal(res.body.meta.mode, undefined);
    assert.equal(res.body.data.items.length, 5);
  }
  // sort không hỗ trợ cursor vẫn dùng bình thường ở chế độ offset
  const t = await kit.request("GET", "/readings?sort=title_asc&limit=5", { token: owner.token });
  assert.equal(t.status, 200);
});

test("cursor không lộ dữ liệu của user khác (ràng buộc sở hữu)", async () => {
  const res = await kit.request("GET", `/readings?limit=50&cursor=`, { token: other.token });
  assert.equal(res.status, 200);
  assert.equal(res.body.data.items.length, 1);
  assert.equal(res.body.data.items[0].title, "other user row");
  assert.equal(res.body.meta.hasMore, false);
});
