/**
 * Tiện ích xuất CSV chuẩn UTF-8 BOM (tương thích tiếng Việt trên Excel)
 * kèm cơ chế phòng chống CSV Formula Injection (OWASP).
 */

const UTF8_BOM = "\uFEFF";

// Chặn các ký tự khởi đầu có thể bị Excel / LibreOffice / Google Sheets thực thi như công thức:
// '=', '+', '-', '@', '\t', '\r', hoặc khoảng trắng dẫn đầu theo sau bởi '=', '+', '-', '@'
const FORMULA_TRIGGER_REGEX = /^(?:[=+\-@\t\r]|\s+[=+\-@])/;

/**
 * Chuẩn hóa & thoát một ô CSV an toàn:
 * 1. Chống CSV Formula Injection bằng tiền tố nháy đơn (') khi bắt đầu bằng ký tự nguy hiểm.
 * 2. Bọc dấu ngoặc kép theo chuẩn RFC 4180 nếu chứa dấu phẩy, ngoặc kép, xuống dòng hoặc tab.
 *
 * @param {unknown} rawValue
 * @returns {string}
 */
function escapeCsvCell(rawValue) {
  if (rawValue === null || rawValue === undefined) {
    return "";
  }

  let str = typeof rawValue === "string" ? rawValue : String(rawValue);

  if (FORMULA_TRIGGER_REGEX.test(str)) {
    str = `'${str}`;
  }

  if (/[",\r\n\t]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

/**
 * Ghép một mảng giá trị thành 1 dòng CSV theo chuẩn RFC 4180.
 * @param {unknown[]} values
 * @returns {string}
 */
function serializeCsvRow(values) {
  return values.map(escapeCsvCell).join(",");
}

/**
 * Tạo chuỗi CSV hoàn chỉnh có tiền tố UTF-8 BOM (`\uFEFF`) và ngắt dòng CRLF (`\r\n`).
 *
 * @param {{ columns: Array<{ header: string, accessor: (row: any) => unknown }>, rows: any[] }} params
 * @returns {string}
 */
function buildCsvString({ columns = [], rows = [] }) {
  const headerLine = serializeCsvRow(columns.map((col) => col.header));
  const dataLines = rows.map((row) =>
    serializeCsvRow(columns.map((col) => col.accessor(row)))
  );
  return `${UTF8_BOM}${[headerLine, ...dataLines].join("\r\n")}\r\n`;
}

/**
 * Định dạng thời gian sang chuỗi `YYYY-MM-DD HH:mm:ss` theo múi giờ Việt Nam (GMT+7)
 * để hiển thị rõ ràng, không lệch múi giờ khi mở bằng Excel.
 *
 * @param {Date|string|null|undefined} value
 * @param {string} [timeZone="Asia/Ho_Chi_Minh"]
 * @returns {string}
 */
function formatCsvTimestamp(value, timeZone = "Asia/Ho_Chi_Minh") {
  if (!value) return "";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const pick = (type) => parts.find((p) => p.type === type)?.value || "00";
  return `${pick("year")}-${pick("month")}-${pick("day")} ${pick("hour")}:${pick("minute")}:${pick("second")}`;
}

module.exports = {
  UTF8_BOM,
  FORMULA_TRIGGER_REGEX,
  escapeCsvCell,
  serializeCsvRow,
  buildCsvString,
  formatCsvTimestamp,
};
