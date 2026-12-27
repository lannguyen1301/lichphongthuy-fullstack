const ApiError = require("#utils/ApiError.js");

/**
 * Parser ảnh thuần Node.js (Buffer) — KHÔNG phụ thuộc `sharp`/native addon.
 * Kiểm định Magic Bytes thật + đọc kích thước pixel thật từ header của JPEG / PNG / WebP.
 * Không tin `originalname` hay `Content-Type` do client khai báo.
 */

const MIN_DIMENSION = 32;

const IMAGE_KIND_LIMITS = Object.freeze({
  avatar: Object.freeze({ maxSide: 4096, maxPixels: 4096 * 4096, label: "Ảnh đại diện" }),
  floorplan: Object.freeze({ maxSide: 8192, maxPixels: 25_000_000, label: "Ảnh mặt bằng" }),
});

const MIME_BY_EXT = Object.freeze({
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
});

const ALLOWED_EXTENSIONS = Object.freeze(Object.keys(MIME_BY_EXT));

/** Đuôi file / MIME bị chặn tuyệt đối ngay cả khi nội dung giả mạo Magic Bytes hợp lệ */
const BLOCKED_NAME_EXTENSIONS = new Set([
  "svg",
  "svgz",
  "html",
  "htm",
  "xhtml",
  "xml",
  "exe",
  "dll",
  "msi",
  "bat",
  "cmd",
  "scr",
  "sh",
  "js",
  "mjs",
  "php",
  "phtml",
  "jsp",
  "asp",
  "aspx",
  "pdf",
  "swf",
]);

const BLOCKED_MIME_PATTERN = /(svg|html|xml|javascript|ecmascript|x-msdownload|x-msdos-program|x-sh|php|pdf)/i;

/** Dấu hiệu nội dung chủ động (polyglot) nhúng trong thân file ảnh */
const ACTIVE_CONTENT_PATTERN = /<\s*(script|svg|html|iframe|object|embed|foreignobject)\b|<\?php|<!doctype\s+html/i;

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function corrupt(message = "Tệp ảnh bị lỗi hoặc không đọc được kích thước") {
  return ApiError.badRequest(message, { code: "IMAGE_CORRUPT" });
}

function unsupported() {
  return ApiError.unsupportedMediaType(
    "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP hợp lệ (nội dung tệp không khớp định dạng ảnh được hỗ trợ)",
    { code: "UNSUPPORTED_MEDIA_TYPE" }
  );
}

// ---------------------------------------------------------------------------
// JPEG: FF D8 FF + duyệt segment tới SOF0..SOF15 (trừ DHT C4, JPG C8, DAC CC)
// ---------------------------------------------------------------------------
function isJpegSofMarker(marker) {
  return marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
}

function parseJpeg(buffer) {
  const len = buffer.length;
  let pos = 2; // sau SOI

  while (pos < len) {
    if (buffer[pos] !== 0xff) throw corrupt("Cấu trúc JPEG không hợp lệ");
    // Bỏ qua các byte đệm 0xFF
    while (pos < len && buffer[pos] === 0xff) pos += 1;
    if (pos >= len) break;

    const marker = buffer[pos];
    pos += 1;

    // Marker độc lập không có độ dài
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
    // EOI hoặc SOS trước khi gặp SOF => không có khung ảnh
    if (marker === 0xd9 || marker === 0xda) throw corrupt("JPEG thiếu khối mô tả khung ảnh (SOF)");
    if (marker === 0x00) throw corrupt("Cấu trúc JPEG không hợp lệ");

    if (pos + 2 > len) throw corrupt("JPEG bị cắt cụt");
    const segLen = buffer.readUInt16BE(pos);
    if (segLen < 2 || pos + segLen > len) throw corrupt("JPEG bị cắt cụt");

    if (isJpegSofMarker(marker)) {
      if (segLen < 8) throw corrupt("Khối SOF của JPEG không hợp lệ");
      const height = buffer.readUInt16BE(pos + 3);
      const width = buffer.readUInt16BE(pos + 5);
      return { mime: "image/jpeg", ext: "jpg", width, height };
    }

    pos += segLen;
  }

  throw corrupt("JPEG thiếu khối mô tả khung ảnh (SOF)");
}

// ---------------------------------------------------------------------------
// PNG: 89 50 4E 47 0D 0A 1A 0A + chunk đầu tiên bắt buộc là IHDR (13 byte)
// ---------------------------------------------------------------------------
function parsePng(buffer) {
  if (buffer.length < 33) throw corrupt("PNG bị cắt cụt");
  const ihdrLen = buffer.readUInt32BE(8);
  const chunkType = buffer.toString("latin1", 12, 16);
  if (ihdrLen !== 13 || chunkType !== "IHDR") {
    throw corrupt("PNG thiếu khối IHDR hợp lệ");
  }
  const width = buffer.readUInt32BE(16);
  const height = buffer.readUInt32BE(20);
  return { mime: "image/png", ext: "png", width, height };
}

// ---------------------------------------------------------------------------
// WebP: "RIFF" <size> "WEBP" + chunk VP8 / VP8L / VP8X
// ---------------------------------------------------------------------------
function parseWebp(buffer) {
  if (buffer.length < 30) throw corrupt("WebP bị cắt cụt");
  const riffSize = buffer.readUInt32LE(4);
  if (riffSize + 8 !== buffer.length) {
    throw corrupt("Kích thước khối RIFF của WebP không khớp dung lượng tệp");
  }

  const fourCC = buffer.toString("latin1", 12, 16);

  if (fourCC === "VP8 ") {
    // Lossy: frame tag 3 byte (bit0 = 0: keyframe) + start code 9D 01 2A
    const isKeyFrame = (buffer[20] & 0x01) === 0;
    if (!isKeyFrame || buffer[23] !== 0x9d || buffer[24] !== 0x01 || buffer[25] !== 0x2a) {
      throw corrupt("Khung VP8 của WebP không hợp lệ");
    }
    const width = buffer.readUInt16LE(26) & 0x3fff;
    const height = buffer.readUInt16LE(28) & 0x3fff;
    return { mime: "image/webp", ext: "webp", width, height };
  }

  if (fourCC === "VP8L") {
    if (buffer[20] !== 0x2f) throw corrupt("Chữ ký VP8L của WebP không hợp lệ");
    const bits = buffer.readUInt32LE(21);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >>> 14) & 0x3fff) + 1;
    return { mime: "image/webp", ext: "webp", width, height };
  }

  if (fourCC === "VP8X") {
    const width = buffer.readUIntLE(24, 3) + 1;
    const height = buffer.readUIntLE(27, 3) + 1;
    return { mime: "image/webp", ext: "webp", width, height };
  }

  throw corrupt("Khối dữ liệu WebP không được hỗ trợ");
}

/**
 * Nhận diện định dạng bằng Magic Bytes và đọc kích thước pixel từ header.
 * @param {Buffer} buffer
 * @returns {{ mime: string, ext: "jpg"|"png"|"webp", width: number, height: number }}
 * @throws {ApiError} 400 (rỗng / hỏng) | 415 (không phải JPEG/PNG/WebP)
 */
function detectImage(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw ApiError.badRequest("Tệp tải lên rỗng (0 byte)", { code: "EMPTY_FILE" });
  }

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return parseJpeg(buffer);
  }

  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    return parsePng(buffer);
  }

  if (
    buffer.length >= 12 &&
    buffer.toString("latin1", 0, 4) === "RIFF" &&
    buffer.toString("latin1", 8, 12) === "WEBP"
  ) {
    return parseWebp(buffer);
  }

  throw unsupported();
}

function getExtensionFromName(fileName) {
  const base = String(fileName || "")
    .replace(/\\/g, "/")
    .split("/")
    .pop();
  const idx = base.lastIndexOf(".");
  if (idx <= 0 || idx === base.length - 1) return "";
  return base.slice(idx + 1).toLowerCase();
}

/**
 * Chặn sớm theo tên/MIME khai báo (lớp phòng thủ bổ sung, KHÔNG thay thế Magic Bytes).
 * Tên file gốc chỉ dùng để chặn, không bao giờ dùng để đặt tên file lưu trên đĩa.
 */
function assertDeclaredTypeAllowed({ originalName, mimeType } = {}) {
  // Duyệt mọi phần của tên để bắt cả kiểu "evil.svg.png" lẫn "evil.png.html"
  const parts = String(originalName || "")
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    .toLowerCase()
    .split(".")
    .slice(1);
  if (parts.some((part) => BLOCKED_NAME_EXTENSIONS.has(part.trim()))) {
    throw ApiError.unsupportedMediaType("Tệp có đuôi bị chặn vì lý do bảo mật (SVG/HTML/EXE/...)", {
      code: "BLOCKED_FILE_EXTENSION",
    });
  }
  if (mimeType && BLOCKED_MIME_PATTERN.test(String(mimeType))) {
    throw ApiError.unsupportedMediaType("Loại nội dung khai báo bị chặn vì lý do bảo mật", {
      code: "BLOCKED_MIME_TYPE",
    });
  }
}

/**
 * Kiểm định đầy đủ một ảnh người dùng tải lên.
 * @param {Buffer} buffer
 * @param {{ kind: "avatar"|"floorplan", originalName?: string, mimeType?: string }} options
 * @returns {{ mime: string, ext: "jpg"|"png"|"webp", width: number, height: number }}
 */
function inspectImage(buffer, { kind, originalName = "", mimeType = "" } = {}) {
  const limits = IMAGE_KIND_LIMITS[kind];
  if (!limits) {
    throw new TypeError(`fileSignature.inspectImage: kind không hợp lệ "${kind}"`);
  }

  assertDeclaredTypeAllowed({ originalName, mimeType });

  const info = detectImage(buffer);

  if (!Number.isInteger(info.width) || !Number.isInteger(info.height) || info.width <= 0 || info.height <= 0) {
    throw corrupt();
  }

  if (info.width < MIN_DIMENSION || info.height < MIN_DIMENSION) {
    throw ApiError.badRequest(
      `${limits.label} quá nhỏ (${info.width}x${info.height}px), tối thiểu ${MIN_DIMENSION}x${MIN_DIMENSION}px`,
      { code: "IMAGE_TOO_SMALL" }
    );
  }

  if (
    info.width > limits.maxSide ||
    info.height > limits.maxSide ||
    info.width * info.height > limits.maxPixels
  ) {
    throw ApiError.badRequest(
      `${limits.label} có kích thước pixel quá lớn (${info.width}x${info.height}px), tối đa ${limits.maxSide}x${limits.maxSide}px và ${Math.round(limits.maxPixels / 1_000_000)}MP`,
      { code: "IMAGE_DIMENSIONS_TOO_LARGE" }
    );
  }

  // Quét thân file tìm nội dung chủ động nhúng (polyglot ảnh + HTML/SVG/PHP)
  if (ACTIVE_CONTENT_PATTERN.test(buffer.toString("latin1"))) {
    throw ApiError.unsupportedMediaType("Phát hiện nội dung script/markup nhúng trong tệp ảnh", {
      code: "ACTIVE_CONTENT_DETECTED",
    });
  }

  return info;
}

module.exports = {
  MIN_DIMENSION,
  IMAGE_KIND_LIMITS,
  MIME_BY_EXT,
  ALLOWED_EXTENSIONS,
  BLOCKED_NAME_EXTENSIONS,
  getExtensionFromName,
  assertDeclaredTypeAllowed,
  detectImage,
  inspectImage,
};
