/**
 * Benchmark EXPLAIN (ANALYZE, BUFFERS) cho Chặng 5.3 — Composite/Partial Index & Cursor Pagination.
 *
 * Cách chạy:  npm run db:bench -w apps/api   (hoặc trong apps/api: npm run db:bench)
 * Tuỳ chọn (flag hoặc biến môi trường):
 *   --saved=50000      BENCH_SAVED          số dòng saved_readings
 *   --sessions=25000   BENCH_SESSIONS       số dòng ai_sessions
 *   --verifications=20000 BENCH_VERIFICATIONS số dòng email_verifications
 *   --tokens=20000     BENCH_TOKENS         số dòng refresh_tokens
 *   --family=8000      BENCH_FAMILY         số dòng family_members
 *   --users=300        BENCH_USERS          số user giả (user #1 là "user nặng" chiếm ~40% dữ liệu)
 *   --report=docs/benchmark-5.3.md          đường dẫn báo cáo (tương đối so với root monorepo)
 *   --keep                                  giữ lại dữ liệu bench (mặc định: dọn sạch)
 *
 * An toàn:
 *  - Từ chối chạy khi NODE_ENV=production.
 *  - Dữ liệu giả gắn user có email `bench_<n>@bench.invalid`; dọn bằng DELETE (không TRUNCATE) trong `finally`
 *    (cả ai_sessions vì FK user_id là SET NULL), sau đó ANALYZE.
 *  - Các kịch bản "TRƯỚC" (DROP index mới) và "SAU KHI XÓA INDEX CŨ" chạy trong transaction rồi ROLLBACK,
 *    nên không thay đổi schema thật. DROP INDEX giữ khóa ACCESS EXCLUSIVE trong vài giây — chỉ dùng trên DB dev.
 *  - Mỗi SQL bên dưới phản chiếu truy vấn của repository tương ứng (ghi chú nguồn cạnh từng truy vấn).
 */
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");
const env = require("#config/env.js");

const REPO_ROOT = path.resolve(__dirname, "..", "..", "..");
const TS_FMT = `'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'`;
/** pinnedFirst + cursor gộp 1-2 nhánh UNION ALL (mỗi nhánh đã đúng thứ tự index) rồi Sort <= 2*(limit+1) dòng: có chủ đích. */
const EXPECTED_OUTER_SORT = /^saved\.pinned\.cursor\./;
const BENCH_EMAIL_LIKE = "bench\\_%@bench.invalid";

/** Index mới của 5.3 (bị DROP trong kịch bản TRƯỚC để mô phỏng schema cũ). */
const NEW_INDEXES = [
  "idx_saved_readings_user_pinned_created",
  "idx_saved_readings_user_created",
  "idx_saved_readings_user_pinned_partial",
  "idx_ai_sessions_user_updated",
  "idx_ai_sessions_user_feature_updated",
  "idx_email_verifications_user_purpose_created",
  "idx_email_verifications_expires_at",
  "idx_users_verified_id",
  "idx_family_members_user_created",
];

/** Ứng viên bị phủ hoàn toàn / không đáng chi phí ghi — chỉ xóa nếu benchmark xác nhận không truy vấn nào hồi quy khi DROP. */
const OBSOLETE_CANDIDATES = [
  { name: "idx_ai_sessions_user_created", coveredBy: "idx_ai_sessions_user_updated" },
  { name: "idx_email_verifications_user_id", coveredBy: "idx_email_verifications_user_purpose_created" },
  { name: "idx_family_members_user_id", coveredBy: "idx_family_members_user_created" },
  // Partial index trên cột ghi nóng (used_at / is_revoked): mỗi lần dùng/thu hồi token đều làm UPDATE không-HOT
  // + ghi thêm index; user bình thường chỉ có vài token nên lợi ích đọc không đáng kể.
  { name: "idx_email_verifications_pending_partial", coveredBy: "idx_email_verifications_user_purpose_created" },
  { name: "idx_refresh_tokens_active_user", coveredBy: "idx_refresh_tokens_user_id" },
];

function parseArgs() {
  const flags = {};
  for (const arg of process.argv.slice(2)) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(arg);
    if (m) flags[m[1]] = m[2] === undefined ? true : m[2];
  }
  const num = (flag, envName, def) => {
    const raw = flags[flag] ?? process.env[envName];
    const n = raw === undefined ? def : Number(raw);
    if (!Number.isInteger(n) || n < 1) throw new Error(`Giá trị --${flag} không hợp lệ: ${raw}`);
    return n;
  };
  return {
    saved: num("saved", "BENCH_SAVED", 50000),
    sessions: num("sessions", "BENCH_SESSIONS", 25000),
    verifications: num("verifications", "BENCH_VERIFICATIONS", 20000),
    tokens: num("tokens", "BENCH_TOKENS", 20000),
    family: num("family", "BENCH_FAMILY", 8000),
    users: num("users", "BENCH_USERS", 300),
    report: String(flags.report || "docs/benchmark-5.3.md"),
    keep: Boolean(flags.keep),
  };
}

function createClient() {
  return new Client(
    env.db.connectionUrlOverride
      ? { connectionString: env.db.connectionString }
      : {
          host: env.db.host,
          port: env.db.port,
          user: env.db.user,
          password: env.db.password,
          database: env.db.database,
        }
  );
}

async function cleanup(client) {
  // ai_sessions.user_id là ON DELETE SET NULL -> phải xóa tường minh trước để không để lại rác mồ côi.
  await client.query(
    `DELETE FROM ai_sessions WHERE user_id IN (SELECT id FROM users WHERE email LIKE '${BENCH_EMAIL_LIKE}')`
  );
  // Các bảng còn lại (saved_readings, email_verifications, refresh_tokens, family_members) cascade theo user.
  await client.query(`DELETE FROM users WHERE email LIKE '${BENCH_EMAIL_LIKE}'`);
}

async function analyzeAll(client) {
  await client.query(
    "ANALYZE users, saved_readings, ai_sessions, email_verifications, refresh_tokens, family_members"
  );
}

async function seed(client, cfg) {
  const t0 = Date.now();
  await client.query(
    `INSERT INTO users (email, password_hash, full_name, is_verified)
     SELECT 'bench_' || g || '@bench.invalid', 'bench-no-login', 'bench user ' || g, (g % 2 = 0)
     FROM generate_series(1, $1::int) g`,
    [cfg.users]
  );
  await client.query(
    `CREATE TEMP TABLE bench_users AS
       SELECT id, row_number() OVER (ORDER BY id) AS rn FROM users WHERE email LIKE '${BENCH_EMAIL_LIKE}'`
  );
  // user #1 ("nặng") nhận ~40% dữ liệu để có trang sâu thực sự; phần còn lại rải đều.
  const pick = `CASE WHEN random() < 0.4 THEN 1 ELSE 1 + floor(random() * ${cfg.users})::int END`;

  await client.query(
    `INSERT INTO saved_readings (user_id, feature, title, input_payload, result_snapshot, is_pinned, created_at)
     SELECT u.id,
            (ARRAY['sim','kymon','phitinh','bazi','tuvi','iching'])[1 + floor(random() * 6)::int]::feature_type,
            'bench_ reading ' || s.g, '{}'::jsonb, '{"bench":true}'::jsonb, random() < 0.02,
            now() - random() * interval '730 days'
     FROM (SELECT g, ${pick} AS rn FROM generate_series(1, $1::int) g) s
     JOIN bench_users u ON u.rn = s.rn`,
    [cfg.saved]
  );
  await client.query(
    `INSERT INTO ai_sessions (user_id, feature, title, context_snapshot, provider, model_name, created_at, updated_at)
     SELECT u.id,
            (ARRAY['sim','kymon','phitinh','bazi'])[1 + floor(random() * 4)::int]::feature_type,
            'bench_ session ' || s.g, '{}'::jsonb, 'mock', 'mock', s.t, s.t + random() * interval '30 days'
     FROM (SELECT g, ${pick} AS rn, now() - random() * interval '730 days' AS t
           FROM generate_series(1, $1::int) g) s
     JOIN bench_users u ON u.rn = s.rn`,
    [cfg.sessions]
  );
  await client.query(
    `INSERT INTO email_verifications (user_id, token_hash, purpose, expires_at, used_at, created_at)
     SELECT u.id, md5(random()::text || s.g::text) || md5(s.g::text),
            CASE WHEN random() < 0.8 THEN 'verify_email' ELSE 'reset_password' END,
            now() + (random() * 60 - 30) * interval '1 day',
            CASE WHEN random() < 0.7 THEN s.t ELSE NULL END, s.t
     FROM (SELECT g, ${pick} AS rn, now() - random() * interval '365 days' AS t
           FROM generate_series(1, $1::int) g) s
     JOIN bench_users u ON u.rn = s.rn`,
    [cfg.verifications]
  );
  await client.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, is_revoked, expires_at, created_at)
     SELECT u.id, md5(random()::text || s.g::text) || md5(s.g::text), random() < 0.9,
            now() + (random() * 60 - 30) * interval '1 day', now() - random() * interval '60 days'
     FROM (SELECT g, ${pick} AS rn FROM generate_series(1, $1::int) g) s
     JOIN bench_users u ON u.rn = s.rn`,
    [cfg.tokens]
  );
  await client.query(
    `INSERT INTO family_members (user_id, full_name, relation, birth_date, gender, created_at)
     SELECT u.id, 'bench member ' || s.g,
            (ARRAY['cha','me','vo','chong','con'])[1 + floor(random() * 5)::int],
            date '1950-01-01' + floor(random() * 25000)::int,
            (ARRAY['male','female'])[1 + floor(random() * 2)::int]::gender_type,
            now() - random() * interval '730 days'
     FROM (SELECT g, ${pick} AS rn FROM generate_series(1, $1::int) g) s
     JOIN bench_users u ON u.rn = s.rn`,
    [cfg.family]
  );
  await analyzeAll(client);
  return Date.now() - t0;
}

async function firstRow(client, sql, params) {
  const { rows } = await client.query(sql, params);
  return rows[0];
}

/** Lấy khóa cursor của dòng ở vị trí OFFSET sâu (đúng định dạng microsecond mà repository phát hành). */
async function buildContext(client) {
  const heavy = await firstRow(
    client,
    `SELECT u.id FROM users u JOIN saved_readings s ON s.user_id = u.id
     WHERE u.email LIKE '${BENCH_EMAIL_LIKE}' GROUP BY u.id ORDER BY count(*) DESC LIMIT 1`
  );
  const userId = heavy.id;
  // user "bình thường" (không phải user nặng) cho các truy vấn ghi/token — sát thực tế hơn 1 user có hàng nghìn token.
  const typical = await firstRow(
    client,
    `SELECT id FROM users WHERE email LIKE '${BENCH_EMAIL_LIKE}' AND id <> $1 ORDER BY id OFFSET 50 LIMIT 1`,
    [userId]
  );
  const typicalUserId = typical ? typical.id : userId;
  const counts = await firstRow(
    client,
    `SELECT (SELECT count(*) FROM saved_readings WHERE user_id = $1)::int AS saved,
            (SELECT count(*) FROM ai_sessions WHERE user_id = $1)::int AS sessions,
            (SELECT count(*) FROM family_members WHERE user_id = $1)::int AS family`,
    [userId]
  );
  const deep = (n) => Math.max(0, Math.floor(n * 0.8));
  const off = { saved: deep(counts.saved), sessions: deep(counts.sessions), family: deep(counts.family) };

  const savedPinnedKey = await firstRow(
    client,
    `SELECT is_pinned AS p, to_char(created_at AT TIME ZONE 'UTC', ${TS_FMT}) AS t, id::text AS i
     FROM saved_readings WHERE user_id = $1 ORDER BY is_pinned DESC, created_at DESC, id ASC OFFSET $2 LIMIT 1`,
    [userId, off.saved]
  );
  const savedCreatedKey = await firstRow(
    client,
    `SELECT to_char(created_at AT TIME ZONE 'UTC', ${TS_FMT}) AS t, id::text AS i
     FROM saved_readings WHERE user_id = $1 ORDER BY created_at DESC, id ASC OFFSET $2 LIMIT 1`,
    [userId, off.saved]
  );
  const aiKey = await firstRow(
    client,
    `SELECT to_char(updated_at AT TIME ZONE 'UTC', ${TS_FMT}) AS t, id::text AS i
     FROM ai_sessions WHERE user_id = $1 ORDER BY updated_at DESC, id DESC OFFSET $2 LIMIT 1`,
    [userId, off.sessions]
  );
  const familyKey = await firstRow(
    client,
    `SELECT to_char(created_at AT TIME ZONE 'UTC', ${TS_FMT}) AS t, id::text AS i
     FROM family_members WHERE user_id = $1 ORDER BY created_at DESC, id ASC OFFSET $2 LIMIT 1`,
    [userId, off.family]
  );
  // Khóa cursor nằm TRONG nhóm is_pinned = true (nhánh UNION ALL 2 nhóm).
  const savedInPinnedKey = await firstRow(
    client,
    `SELECT is_pinned AS p, to_char(created_at AT TIME ZONE 'UTC', ${TS_FMT}) AS t, id::text AS i
     FROM saved_readings WHERE user_id = $1 ORDER BY is_pinned DESC, created_at DESC, id ASC OFFSET 3 LIMIT 1`,
    [userId]
  );
  return { userId, typicalUserId, counts, off, savedPinnedKey, savedInPinnedKey, savedCreatedKey, aiKey, familyKey };
}

/** Danh sách truy vấn — mỗi mục phản chiếu SQL mà repository sinh ra (Prisma findMany / $queryRaw). */
function buildQueries(ctx) {
  const u = ctx.userId;
  const tu = ctx.typicalUserId;
  const sp = ctx.savedPinnedKey;
  const si = ctx.savedInPinnedKey;
  const pinnedBranch = (withCursor, pinnedValue, p) =>
    `(SELECT id, is_pinned AS "isPinned", created_at, to_char(created_at AT TIME ZONE 'UTC', ${TS_FMT}) AS "tsKey"
       FROM saved_readings WHERE user_id = $1::uuid AND is_pinned = ${pinnedValue}
       ${withCursor ? `AND created_at <= $${p}::timestamptz AND (created_at < $${p}::timestamptz OR id > $${p + 1}::uuid)` : ""}
       ORDER BY created_at DESC, id ASC LIMIT 21)`;
  const sc = ctx.savedCreatedKey;
  return [
    {
      id: "saved.pinned.offset.p1", group: "saved_readings", write: false,
      title: "pinnedFirst · OFFSET trang 1 (savedReading.listByUser)",
      sql: `SELECT id, title FROM saved_readings WHERE user_id = $1
            ORDER BY is_pinned DESC, created_at DESC, id ASC LIMIT 20 OFFSET 0`,
      params: [u],
    },
    {
      id: "saved.pinned.offset.deep", group: "saved_readings", write: false,
      title: `pinnedFirst · OFFSET sâu (${ctx.off.saved})`,
      sql: `SELECT id, title FROM saved_readings WHERE user_id = $1
            ORDER BY is_pinned DESC, created_at DESC, id ASC LIMIT 20 OFFSET ${ctx.off.saved}`,
      params: [u],
    },
    {
      id: "saved.pinned.cursor.deep", group: "saved_readings", write: false,
      title: "pinnedFirst · CURSOR cùng vị trí sâu (listKeysetByUser)",
      sql: `SELECT * FROM (${pinnedBranch(true, "false", 2)}) AS merged
            ORDER BY "isPinned" DESC, created_at DESC, id ASC LIMIT 21`,
      params: [u, sp.t, sp.i],
    },
    {
      id: "saved.pinned.cursor.inpinned", group: "saved_readings", write: false,
      title: "pinnedFirst · CURSOR trong nhóm ghim (UNION ALL 2 nhóm)",
      sql: `SELECT * FROM (${pinnedBranch(true, "true", 2)} UNION ALL ${pinnedBranch(false, "false", 2)}) AS merged
            ORDER BY "isPinned" DESC, created_at DESC, id ASC LIMIT 21`,
      params: [u, si.t, si.i],
    },
    {
      id: "saved.created.offset.deep", group: "saved_readings", write: false,
      title: `createdAt_desc · OFFSET sâu (${ctx.off.saved})`,
      sql: `SELECT id, title FROM saved_readings WHERE user_id = $1
            ORDER BY created_at DESC, id ASC LIMIT 20 OFFSET ${ctx.off.saved}`,
      params: [u],
    },
    {
      id: "saved.created.cursor.deep", group: "saved_readings", write: false,
      title: "createdAt_desc · CURSOR cùng vị trí sâu",
      sql: `SELECT id, to_char(created_at AT TIME ZONE 'UTC', ${TS_FMT}) AS ts
            FROM saved_readings
            WHERE user_id = $1::uuid
              AND (created_at <= $2::timestamptz AND (created_at < $2::timestamptz OR id > $3::uuid))
            ORDER BY created_at DESC, id ASC LIMIT 21`,
      params: [u, sc.t, sc.i],
    },
    {
      id: "saved.pinned.feature.p1", group: "saved_readings", write: false,
      title: "pinnedFirst + lọc feature · trang 1",
      sql: `SELECT id, title FROM saved_readings WHERE user_id = $1 AND feature = 'sim'::feature_type
            ORDER BY is_pinned DESC, created_at DESC, id ASC LIMIT 20`,
      params: [u],
    },
    {
      id: "saved.count.pinned", group: "saved_readings", write: false,
      title: "COUNT bản ghi đã ghim (countPinnedByUser)",
      sql: `SELECT count(*) FROM saved_readings WHERE user_id = $1 AND is_pinned = true`,
      params: [u],
    },
    {
      id: "ai.offset.deep", group: "ai_sessions", write: false,
      title: `updated_at DESC, id DESC · OFFSET sâu (${ctx.off.sessions}) (aiSession.listByUser)`,
      sql: `SELECT id, title FROM ai_sessions WHERE user_id = $1
            ORDER BY updated_at DESC, id DESC LIMIT 15 OFFSET ${ctx.off.sessions}`,
      params: [u],
    },
    {
      id: "ai.cursor.deep", group: "ai_sessions", write: false,
      title: "updated_at DESC, id DESC · CURSOR cùng vị trí sâu",
      sql: `SELECT id, to_char(updated_at AT TIME ZONE 'UTC', ${TS_FMT}) AS ts
            FROM ai_sessions
            WHERE user_id = $1::uuid
              AND (updated_at <= $2::timestamptz AND (updated_at < $2::timestamptz OR id < $3::uuid))
            ORDER BY updated_at DESC, id DESC LIMIT 16`,
      params: [u, ctx.aiKey.t, ctx.aiKey.i],
    },
    {
      id: "ai.feature.p1", group: "ai_sessions", write: false,
      title: "lọc feature · trang 1",
      sql: `SELECT id, title FROM ai_sessions WHERE user_id = $1 AND feature = 'sim'::feature_type
            ORDER BY updated_at DESC, id DESC LIMIT 15`,
      params: [u],
    },
    {
      id: "family.offset.deep", group: "family_members", write: false,
      title: `created_at DESC, id ASC · OFFSET sâu (${ctx.off.family}) (familyMember.listByUser)`,
      sql: `SELECT * FROM family_members WHERE user_id = $1
            ORDER BY created_at DESC, id ASC LIMIT 20 OFFSET ${ctx.off.family}`,
      params: [u],
    },
    {
      id: "family.cursor.deep", group: "family_members", write: false,
      title: "created_at DESC, id ASC · CURSOR cùng vị trí sâu",
      sql: `SELECT id, to_char(created_at AT TIME ZONE 'UTC', ${TS_FMT}) AS ts
            FROM family_members
            WHERE user_id = $1::uuid
              AND (created_at <= $2::timestamptz AND (created_at < $2::timestamptz OR id > $3::uuid))
            ORDER BY created_at DESC, id ASC LIMIT 21`,
      params: [u, ctx.familyKey.t, ctx.familyKey.i],
    },
    {
      id: "email.latest", group: "email_verifications", write: false,
      title: "findLatestByUserAndPurpose",
      sql: `SELECT * FROM email_verifications WHERE user_id = $1 AND purpose = 'verify_email'
            ORDER BY created_at DESC LIMIT 1`,
      params: [tu],
    },
    {
      id: "email.invalidate", group: "email_verifications", write: true,
      title: "invalidatePendingByUserAndPurpose (UPDATE ... used_at IS NULL)",
      sql: `UPDATE email_verifications SET used_at = now()
            WHERE user_id = $1 AND purpose = 'verify_email' AND used_at IS NULL`,
      params: [tu],
    },
    {
      id: "email.delete.expired", group: "email_verifications", write: true,
      title: "deleteExpiredBefore (cron dọn)",
      sql: `DELETE FROM email_verifications WHERE expires_at < now() - interval '29 days'`,
      params: [],
    },
    {
      id: "refresh.revoke.all", group: "refresh_tokens", write: true,
      title: "revokeAllActiveByUserId",
      sql: `UPDATE refresh_tokens SET is_revoked = true, revoked_at = now()
            WHERE user_id = $1 AND is_revoked = false`,
      params: [tu],
    },
    {
      id: "users.verified.batch", group: "users", write: false,
      title: "findVerifiedUsersBatch (keyset theo id) — bảng nhỏ, planner có thể chọn Seq Scan",
      sql: `SELECT id, email FROM users WHERE is_verified = true AND id > '80000000-0000-0000-0000-000000000000'::uuid
            ORDER BY id ASC LIMIT 200`,
      params: [],
    },
  ];
}

function analyzePlan(planJson) {
  const root = planJson[0];
  const acc = { nodes: [], indexes: new Set(), seqScans: [], hasSort: false };
  (function walk(node) {
    acc.nodes.push(node["Node Type"]);
    if (node["Index Name"]) acc.indexes.add(node["Index Name"]);
    if (node["Node Type"] === "Seq Scan") acc.seqScans.push(node["Relation Name"]);
    if (node["Node Type"] === "Sort" || node["Node Type"] === "Incremental Sort") acc.hasSort = true;
    for (const child of node.Plans || []) walk(child);
  })(root.Plan);
  const hit = root.Plan["Shared Hit Blocks"] || 0;
  const read = root.Plan["Shared Read Blocks"] || 0;
  return {
    execMs: root["Execution Time"],
    planMs: root["Planning Time"],
    buffers: hit + read,
    read,
    nodes: acc.nodes,
    indexes: [...acc.indexes],
    seqScans: acc.seqScans,
    hasSort: acc.hasSort,
  };
}

async function explainOnce(client, q, format) {
  const prefix = `EXPLAIN (ANALYZE, BUFFERS, ${format === "json" ? "FORMAT JSON" : "FORMAT TEXT"}) `;
  if (q.write) await client.query("SAVEPOINT bench_sp");
  try {
    const { rows } = await client.query(prefix + q.sql, q.params);
    return format === "json" ? rows[0]["QUERY PLAN"] : rows.map((r) => r["QUERY PLAN"]).join("\n");
  } finally {
    if (q.write) await client.query("ROLLBACK TO SAVEPOINT bench_sp");
  }
}

async function measure(client, q) {
  await explainOnce(client, q, "json"); // warmup (nạp cache)
  const runs = [];
  for (let i = 0; i < 3; i += 1) runs.push(analyzePlan(await explainOnce(client, q, "json")));
  runs.sort((a, b) => a.execMs - b.execMs);
  return runs[1]; // median
}

/** Chạy toàn bộ truy vấn trong 1 transaction, luôn ROLLBACK. `setup` có thể DROP INDEX để mô phỏng. */
async function runScenario(client, queries, setup = async () => {}, withText = false) {
  const results = {};
  const texts = {};
  await client.query("BEGIN");
  try {
    await setup();
    await client.query("ANALYZE saved_readings, ai_sessions, email_verifications, refresh_tokens, family_members, users");
    for (const q of queries) {
      results[q.id] = await measure(client, q);
      if (withText) texts[q.id] = await explainOnce(client, q, "text");
    }
  } finally {
    await client.query("ROLLBACK");
  }
  return { results, texts };
}

async function existingIndexes(client, names) {
  const { rows } = await client.query("SELECT indexname FROM pg_indexes WHERE schemaname = 'public' AND indexname = ANY($1)", [names]);
  return new Set(rows.map((r) => r.indexname));
}

const fmtMs = (n) => (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2));

function renderReport({ cfg, pgVersion, ctx, queries, before, after, afterTexts, obsolete, seedMs, warnings }) {
  const lines = [];
  lines.push("# Benchmark Chặng 5.3 — PostgreSQL: Composite/Partial Index & Cursor Pagination");
  lines.push("");
  lines.push(`> Sinh tự động bởi \`apps/api/scripts/bench-explain.js\` lúc ${new Date().toISOString()} — **không sửa tay**.`);
  lines.push("");
  lines.push("## Môi trường & dữ liệu giả");
  lines.push("");
  lines.push(`- PostgreSQL: \`${pgVersion}\``);
  lines.push(
    `- Seed: ${cfg.users} user · ${cfg.saved} saved_readings · ${cfg.sessions} ai_sessions · ` +
      `${cfg.verifications} email_verifications · ${cfg.tokens} refresh_tokens · ${cfg.family} family_members (seed ${(seedMs / 1000).toFixed(1)}s)`
  );
  lines.push(
    `- User nặng (~40% dữ liệu): ${ctx.counts.saved} saved_readings, ${ctx.counts.sessions} ai_sessions, ${ctx.counts.family} family_members. ` +
      `Trang "sâu" = OFFSET ở 80% (saved ${ctx.off.saved} · ai ${ctx.off.sessions} · family ${ctx.off.family}).`
  );
  lines.push("- Mỗi truy vấn: 1 lần warm-up + 3 lần đo, lấy **trung vị** `Execution Time`. `Buffers` = shared hit + read.");
  lines.push("- **TRƯỚC** = DROP toàn bộ index mới của 5.3 trong transaction rồi ROLLBACK (mô phỏng schema cũ). **SAU** = schema hiện tại.");
  lines.push("- Cursor: khóa thời gian dạng chuỗi microsecond (`TIMESTAMPTZ(6)`), điều kiện `col <= x AND (col < x OR id ...)` để seek bằng Index Cond.");
  lines.push("");

  const groups = [...new Set(queries.map((q) => q.group))];
  for (const group of groups) {
    lines.push(`## ${group}`);
    lines.push("");
    lines.push("| Truy vấn | TRƯỚC (ms) | SAU (ms) | Tăng tốc | Buffers trước → sau | Index dùng (SAU) | Cảnh báo |");
    lines.push("|---|---:|---:|---:|---:|---|---|");
    for (const q of queries.filter((x) => x.group === group)) {
      const b = before[q.id];
      const a = after[q.id];
      const speed = b.execMs / Math.max(a.execMs, 0.001);
      const warn = [];
      if (a.seqScans.length) warn.push(`Seq Scan(${[...new Set(a.seqScans)].join(",")})`);
      if (a.hasSort && !EXPECTED_OUTER_SORT.test(q.id)) warn.push("Sort");
      lines.push(
        `| ${q.title} | ${fmtMs(b.execMs)} | ${fmtMs(a.execMs)} | ${speed.toFixed(1)}× | ${b.buffers} → ${a.buffers} | ` +
          `${a.indexes.map((i) => `\`${i}\``).join("<br>") || "—"} | ${warn.join(", ") || "—"} |`
      );
    }
    lines.push("");
  }

  const pairs = [
    ["saved.pinned.offset.deep", "saved.pinned.cursor.deep", "saved_readings · pinnedFirst"],
    ["saved.created.offset.deep", "saved.created.cursor.deep", "saved_readings · createdAt_desc"],
    ["ai.offset.deep", "ai.cursor.deep", "ai_sessions · updated_at DESC"],
    ["family.offset.deep", "family.cursor.deep", "family_members · createdAt_desc"],
  ];
  lines.push("## OFFSET sâu vs CURSOR (schema SAU)");
  lines.push("");
  lines.push("| Danh sách | OFFSET (ms) | CURSOR (ms) | Tăng tốc | Buffers OFFSET → CURSOR |");
  lines.push("|---|---:|---:|---:|---:|");
  for (const [o, c, label] of pairs) {
    lines.push(
      `| ${label} | ${fmtMs(after[o].execMs)} | ${fmtMs(after[c].execMs)} | ${(after[o].execMs / Math.max(after[c].execMs, 0.001)).toFixed(1)}× | ${after[o].buffers} → ${after[c].buffers} |`
    );
  }
  lines.push("");

  lines.push("## Index cũ bị phủ hoàn toàn — xác nhận trước khi xóa");
  lines.push("");
  lines.push("| Index ứng viên | Thay thế bởi | Có trong plan SAU? | Hồi quy khi DROP (≤ 1.5× + 0.5ms) | Kết luận |");
  lines.push("|---|---|---|---|---|");
  for (const o of obsolete) {
    lines.push(`| \`${o.name}\` | \`${o.coveredBy}\` | ${o.usedInPlans.length ? o.usedInPlans.join(", ") : "không"} | ${o.status} | **${o.verdict}** |`);
  }
  lines.push("");

  if (warnings.length) {
    lines.push("## Cảnh báo");
    lines.push("");
    for (const w of warnings) lines.push(`- ${w}`);
    lines.push("");
  }

  lines.push("## Plan chi tiết (SAU) — EXPLAIN (ANALYZE, BUFFERS)");
  lines.push("");
  for (const q of queries) {
    lines.push(`<details><summary>${q.id} — ${q.title}</summary>`);
    lines.push("");
    lines.push("```text");
    lines.push(afterTexts[q.id] || "(không có)");
    lines.push("```");
    lines.push("</details>");
    lines.push("");
  }
  return lines.join("\n");
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("bench-explain từ chối chạy khi NODE_ENV=production");
  }
  const cfg = parseArgs();
  const client = createClient();
  await client.connect();
  const warnings = [];
  let report = null;
  try {
    const pgVersion = (await firstRow(client, "SHOW server_version")).server_version;
    console.log(`[bench] PostgreSQL ${pgVersion} @ ${env.db.host}:${env.db.port}/${env.db.database}`);

    const present = await existingIndexes(client, NEW_INDEXES);
    const missing = NEW_INDEXES.filter((n) => !present.has(n));
    if (missing.length) {
      throw new Error(`Thiếu index 5.3 (${missing.join(", ")}). Chạy \`npm run db:migrate:deploy\` trước.`);
    }

    console.log("[bench] Dọn dữ liệu bench cũ (nếu có) ...");
    await cleanup(client);
    console.log("[bench] Seed dữ liệu giả ...");
    const seedMs = await seed(client, cfg);
    console.log(`[bench] Seed xong trong ${(seedMs / 1000).toFixed(1)}s`);

    const ctx = await buildContext(client);
    const queries = buildQueries(ctx);

    const dropNew = async () => {
      for (const name of NEW_INDEXES) await client.query(`DROP INDEX IF EXISTS "${name}"`);
    };

    console.log("[bench] Kịch bản TRƯỚC (không có index 5.3) ...");
    const { results: before } = await runScenario(client, queries, dropNew);
    console.log("[bench] Kịch bản SAU (schema hiện tại) ...");
    const { results: after, texts: afterTexts } = await runScenario(client, queries, async () => {}, true);

    const obsoletePresent = await existingIndexes(client, OBSOLETE_CANDIDATES.map((o) => o.name));
    // Mỗi ứng viên được DROP RIÊNG (trong transaction + ROLLBACK) để quy kết hồi quy chính xác.
    const afterDropBy = {};
    for (const o of OBSOLETE_CANDIDATES) {
      if (!obsoletePresent.has(o.name)) continue;
      console.log(`[bench] Kịch bản SAU + DROP ${o.name} ...`);
      ({ results: afterDropBy[o.name] } = await runScenario(client, queries, async () => {
        await client.query(`DROP INDEX IF EXISTS "${o.name}"`);
      }));
    }

    const obsolete = OBSOLETE_CANDIDATES.map((o) => {
      const usedInPlans = queries.filter((q) => after[q.id].indexes.includes(o.name)).map((q) => q.id);
      if (!obsoletePresent.has(o.name)) {
        return { ...o, usedInPlans, status: "—", verdict: "ĐÃ XÓA (migration 0003)" };
      }
      const regressed = queries.filter(
        (q) => afterDropBy[o.name][q.id].execMs > after[q.id].execMs * 1.5 + 0.5
      );
      const status = regressed.length ? `CÓ (${regressed.map((q) => q.id).join(", ")})` : "không";
      const verdict = regressed.length === 0 ? "AN TOÀN ĐỂ XÓA" : "GIỮ LẠI";
      return { ...o, usedInPlans, status, verdict };
    });
    for (const q of queries) {
      const a = after[q.id];
      if (q.id.includes("cursor") && (a.seqScans.length || (a.hasSort && !EXPECTED_OUTER_SORT.test(q.id)))) {
        warnings.push(`Truy vấn cursor \`${q.id}\` còn ${a.seqScans.length ? "Seq Scan" : "Sort"} — kiểm tra lại index.`);
      }
    }

    report = renderReport({ cfg, pgVersion, ctx, queries, before, after, afterTexts, obsolete, seedMs, warnings });
    const out = path.resolve(REPO_ROOT, cfg.report);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, report, "utf8");
    console.log(`[bench] Đã ghi báo cáo: ${out}`);
    for (const o of obsolete) console.log(`[bench] ${o.name}: ${o.verdict}`);
    for (const w of warnings) console.warn(`[bench] CẢNH BÁO: ${w}`);
  } finally {
    try {
      if (!parseArgs().keep) {
        console.log("[bench] Dọn dữ liệu bench (DELETE) ...");
        await cleanup(client);
        await analyzeAll(client);
      }
    } finally {
      await client.end();
    }
  }
}

main().catch((err) => {
  console.error("[bench] LỖI:", err.message);
  process.exitCode = 1;
});
