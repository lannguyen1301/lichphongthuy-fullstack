/**
 * Tiện ích xử lý cột @db.Date (chỉ ngày, không giờ) theo chuỗi "YYYY-MM-DD"
 * để triệt tiêu hoàn toàn sai lệch múi giờ UTC / GMT+7.
 */

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Chuẩn hóa giá trị cột @db.Date (Date ở 00:00:00.000Z hoặc chuỗi) sang "YYYY-MM-DD"
 * @param {Date|string|null|undefined} value
 * @returns {string|null}
 */
function formatDateOnly(value) {
  if (value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, 10) : null;
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  return null;
}

/**
 * Kiểm tra chuỗi "YYYY-MM-DD" là ngày Dương lịch có thật (không có 31/02, 29/02 năm thường...)
 * @param {unknown} value
 */
function isRealDateOnly(value) {
  if (typeof value !== "string") return false;
  const match = value.match(DATE_ONLY_REGEX);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Chuyển "YYYY-MM-DD" hợp lệ sang Date 00:00:00.000Z để ghi vào cột @db.Date
 * @param {string} value
 * @returns {Date|null}
 */
function parseDateOnly(value) {
  if (!isRealDateOnly(value)) return null;
  return new Date(`${value}T00:00:00.000Z`);
}

/**
 * Ngày hôm nay "YYYY-MM-DD" theo múi giờ chỉ định (mặc định GMT+7)
 * @param {string} [timeZone]
 * @param {Date} [now]
 */
function todayDateOnly(timeZone = "Asia/Ho_Chi_Minh", now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const pick = (type) => parts.find((p) => p.type === type)?.value;
  return `${pick("year")}-${pick("month")}-${pick("day")}`;
}

module.exports = {
  formatDateOnly,
  isRealDateOnly,
  parseDateOnly,
  todayDateOnly,
};
