/**
 * Bộ tiện ích chuẩn hóa & kiểm định chuỗi chống XSS, Control Characters và rò rỉ Token trên log.
 * - Dùng chung cho toàn bộ Zod Validators (auth, profile, familyMember, reading, sim, ai) và dịch vụ log/mail.
 */

// Ký tự điều khiển nguy hiểm (cho phép \t \n \r cho văn bản nhiều dòng như ghi chú / câu hỏi AI)
const MULTILINE_CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

// Ký tự điều khiển cho chuỗi 1 dòng (họ tên, tiêu đề, quan hệ, từ khóa tìm kiếm)
const SINGLE_LINE_CONTROL_CHARS_REGEX = /[\u0000-\u001F\u007F]/;

// Chặn inline event handler có word boundary (\bon...) để tuyệt đối không báo giả từ tiếng Việt
// (như "chọn", "trọn", "con", "ngon", "sơn", "ổn định") cũng như từ tiếng Anh thông dụng ("online", "only", "once").
const INLINE_EVENT_HANDLER_REGEX = /\bon(?!line\b|ly\b|ce\b)[a-z]{2,}\s*=/i;

// Chặn URI thực thi mã độc
const DANGEROUS_PROTOCOL_REGEX = /\b(?:javascript|vbscript)\s*:|\bdata\s*:\s*text\/html\b/i;

// Nhận diện thẻ HTML / comment HTML (dùng cho trường câu hỏi AI nơi người dùng vẫn được phép gõ toán tử "< 5" hoặc "> 7")
const HTML_TAG_LIKE_REGEX = /<\/?[a-z!][a-z0-9:-]*(?:[\s/][^>]*)?>|<!--/i;

// Redact các tham số nhạy cảm trên URL/chuỗi log khi chạy production
const SENSITIVE_QUERY_TOKEN_REGEX =
  /([?&](?:token|access_token|refresh_token|api_key|key|password|secret)=)[^&\s"']+/gi;

/**
 * Kiểm tra chuỗi có chứa ký tự điều khiển bị cấm hay không.
 * @param {string} value
 * @param {{ multiline?: boolean }} [options]
 */
function hasDisallowedControlChars(value, { multiline = false } = {}) {
  const str = String(value ?? "");
  return multiline
    ? MULTILINE_CONTROL_CHARS_REGEX.test(str)
    : SINGLE_LINE_CONTROL_CHARS_REGEX.test(str);
}

/**
 * Kiểm tra chuỗi có chứa vector XSS (thẻ HTML, inline event handler `on*=`, `javascript:`, `data:text/html`) hay không.
 * - Mặc định (`allowComparisonOperators = false`): cấm tuyệt đối cả `<` và `>`.
 * - Khi `allowComparisonOperators = true` (ví dụ câu hỏi AI): cho phép `<` `>` rời rạc kiểu "điểm > 7",
 *   nhưng vẫn chặn mọi thẻ HTML (`<script>`, `<img...>`, `<svg/onload=...>`, `<!--`) và inline handler/protocol.
 *
 * @param {string} value
 * @param {{ allowComparisonOperators?: boolean }} [options]
 */
function hasXssVector(value, { allowComparisonOperators = false } = {}) {
  const str = String(value ?? "");
  if (!allowComparisonOperators && /[<>]/.test(str)) {
    return true;
  }
  if (allowComparisonOperators && HTML_TAG_LIKE_REGEX.test(str)) {
    return true;
  }
  if (INLINE_EVENT_HANDLER_REGEX.test(str)) {
    return true;
  }
  if (DANGEROUS_PROTOCOL_REGEX.test(str)) {
    return true;
  }
  return false;
}

/**
 * Kiểm tra tổng hợp một chuỗi văn bản người dùng có an toàn (không chứa control chars bị cấm và không chứa XSS vector).
 * @param {string} value
 * @param {{ multiline?: boolean, allowComparisonOperators?: boolean }} [options]
 */
function isSafePlainText(
  value,
  { multiline = false, allowComparisonOperators = false } = {}
) {
  if (typeof value !== "string") {
    return false;
  }
  if (hasDisallowedControlChars(value, { multiline })) {
    return false;
  }
  if (hasXssVector(value, { allowComparisonOperators })) {
    return false;
  }
  return true;
}

/**
 * Làm sạch ký tự điều khiển ẩn và chuẩn hóa xuống dòng `\r\n` -> `\n`.
 * @param {string} value
 * @param {{ multiline?: boolean }} [options]
 */
function stripControlChars(value, { multiline = true } = {}) {
  const str = String(value ?? "");
  if (multiline) {
    return str
      .replace(/\r\n?/g, "\n")
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  }
  return str.replace(/[\u0000-\u001F\u007F]/g, "");
}

/**
 * Che dấu giá trị token/secret trên query URL hoặc thông điệp log ở môi trường production.
 * @param {string} rawText
 */
function redactSensitiveTokens(rawText) {
  return String(rawText ?? "").replace(SENSITIVE_QUERY_TOKEN_REGEX, "$1[REDACTED_TOKEN]");
}

module.exports = {
  MULTILINE_CONTROL_CHARS_REGEX,
  SINGLE_LINE_CONTROL_CHARS_REGEX,
  INLINE_EVENT_HANDLER_REGEX,
  DANGEROUS_PROTOCOL_REGEX,
  HTML_TAG_LIKE_REGEX,
  hasDisallowedControlChars,
  hasXssVector,
  isSafePlainText,
  stripControlChars,
  redactSensitiveTokens,
};
