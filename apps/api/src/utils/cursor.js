const { z } = require("zod");
const ApiError = require("#utils/ApiError.js");

/**
 * Cursor (keyset) pagination — Chặng 5.3.
 *
 * Payload (base64url JSON): { v: 1, r: <scope>, s: <sort>, k: [<key>...] }
 *  - r (scope) : tài nguyên phát hành cursor (savedReading | familyMember | aiSession)
 *  - s (sort)  : chế độ sort lúc phát hành — phải khớp 100% với sort của request hiện tại
 *  - k (keys)  : bộ khóa của dòng cuối trang, theo đúng thứ tự ORDER BY
 *
 * ĐỘ CHÍNH XÁC THỜI GIAN: các cột created_at/updated_at là TIMESTAMPTZ(6) (microsecond) trong khi
 * JS Date chỉ có millisecond. Vì vậy khóa thời gian trong cursor là CHUỖI microsecond do chính
 * PostgreSQL xuất ra (to_char ... .US) và được đưa ngược vào SQL qua `::timestamptz`, tuyệt đối
 * không đi qua `Date` để tránh rớt/lặp dòng khi nhiều bản ghi sát nhau dưới 1ms.
 *
 * Mọi lỗi cursor (hỏng, sai kiểu, lệch sort/tài nguyên, sort không hỗ trợ) -> 400 INVALID_CURSOR.
 */

const CURSOR_VERSION = 1;
const MAX_CURSOR_LENGTH = 512;
const BASE64URL_REGEX = /^[A-Za-z0-9_-]+$/;
const TS_MICRO_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/;

/** Định dạng to_char dùng chung cho mọi truy vấn keyset (khớp TS_MICRO_REGEX). */
const TS_MICRO_SQL_FORMAT = 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"';

const tsKey = z
  .string()
  .regex(TS_MICRO_REGEX)
  .refine((v) => !Number.isNaN(Date.parse(`${v.slice(0, 23)}Z`)), "timestamp không hợp lệ");
const uuidKey = z.string().uuid();

/** Mỗi scope -> { sort -> schema tuple của mảng khóa }. Sort không có trong map = KHÔNG hỗ trợ cursor. */
const CURSOR_SCOPES = Object.freeze({
  savedReading: Object.freeze({
    pinnedFirst: z.tuple([z.boolean(), tsKey, uuidKey]),
    createdAt_desc: z.tuple([tsKey, uuidKey]),
  }),
  familyMember: Object.freeze({
    createdAt_desc: z.tuple([tsKey, uuidKey]),
  }),
  aiSession: Object.freeze({
    updatedAt_desc: z.tuple([tsKey, uuidKey]),
  }),
});

const envelopeSchema = z
  .object({
    v: z.literal(CURSOR_VERSION),
    r: z.string(),
    s: z.string(),
    k: z.array(z.unknown()).min(2).max(4),
  })
  .strict();

function invalidCursor(reason) {
  return ApiError.badRequest(reason, { code: "INVALID_CURSOR" });
}

function getScopeSorts(scope) {
  const sorts = CURSOR_SCOPES[scope];
  if (!sorts) throw new TypeError(`cursor: scope không hợp lệ "${scope}"`);
  return sorts;
}

function isCursorSortSupported(scope, sort) {
  return Object.prototype.hasOwnProperty.call(getScopeSorts(scope), sort);
}

function assertSortSupported(scope, sort) {
  if (!isCursorSortSupported(scope, sort)) {
    const supported = Object.keys(getScopeSorts(scope)).join(", ");
    throw invalidCursor(
      `sort "${sort}" không hỗ trợ cursor pagination (chỉ hỗ trợ: ${supported}); dùng page/limit`
    );
  }
}

function encodeCursor(scope, sort, keys) {
  assertSortSupported(scope, sort);
  const parsedKeys = getScopeSorts(scope)[sort].parse(keys);
  const json = JSON.stringify({ v: CURSOR_VERSION, r: scope, s: sort, k: parsedKeys });
  return Buffer.from(json, "utf8").toString("base64url");
}

/**
 * Phân tích tham số `cursor` của request.
 *  - token === ""        -> trang đầu của chế độ cursor => { keys: null }
 *  - token hợp lệ        -> { keys: [...] } (đã validate kiểu từng khóa bằng Zod)
 *  - mọi trường hợp khác -> throw ApiError 400 INVALID_CURSOR
 */
function parseCursorRequest(scope, sort, token) {
  assertSortSupported(scope, sort);
  if (token === "") return { keys: null };

  if (typeof token !== "string" || token.length > MAX_CURSOR_LENGTH || !BASE64URL_REGEX.test(token)) {
    throw invalidCursor("Cursor không hợp lệ");
  }

  let raw;
  try {
    raw = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
  } catch {
    throw invalidCursor("Cursor không hợp lệ");
  }

  const envelope = envelopeSchema.safeParse(raw);
  if (!envelope.success) throw invalidCursor("Cursor không hợp lệ");
  if (envelope.data.r !== scope) throw invalidCursor("Cursor không thuộc danh sách này");
  if (envelope.data.s !== sort) {
    throw invalidCursor("Cursor được phát hành cho chế độ sort khác, vui lòng tải lại từ trang đầu");
  }

  const keys = getScopeSorts(scope)[sort].safeParse(envelope.data.k);
  if (!keys.success) throw invalidCursor("Cursor không hợp lệ");
  return { keys: keys.data };
}

/**
 * Tách trang từ kết quả truy vấn `LIMIT limit + 1`.
 * @returns {{ pageRows: any[], hasMore: boolean }}
 */
function sliceKeysetPage(rows, limit) {
  const hasMore = rows.length > limit;
  return { pageRows: hasMore ? rows.slice(0, limit) : rows, hasMore };
}

/** Sắp lại danh sách bản ghi Prisma theo thứ tự `ids` do truy vấn keyset trả về. */
function reorderByIds(records, ids) {
  const byId = new Map(records.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

/** Meta chuẩn cho response chế độ cursor (không có total/totalPages để tránh COUNT(*) nặng). */
function buildCursorMeta(scope, sort, { limit, hasMore, nextKeys }) {
  return {
    mode: "cursor",
    limit,
    hasMore,
    nextCursor: hasMore && nextKeys ? encodeCursor(scope, sort, nextKeys) : null,
  };
}

module.exports = {
  CURSOR_VERSION,
  TS_MICRO_SQL_FORMAT,
  isCursorSortSupported,
  encodeCursor,
  parseCursorRequest,
  sliceKeysetPage,
  reorderByIds,
  buildCursorMeta,
};
