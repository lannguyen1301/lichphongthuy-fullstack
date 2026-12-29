const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");

const STORAGE_KEY_RE = /^[a-zA-Z0-9/_.-]+$/;
const EMPTY_PAYLOAD_SHA256 =
  "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";

function encodeRfc3986(value) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function sha256Hex(input) {
  return crypto.createHash("sha256").update(input).digest("hex");
}

function hmacSha256(key, data) {
  return crypto.createHmac("sha256", key).update(data, "utf8").digest();
}

function formatAmzDate(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    throw ApiError.badRequest("Thời điểm ký AWS SigV4 không hợp lệ", {
      code: "INVALID_AMZ_DATE",
    });
  }
  const amzDate = date.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return {
    amzDate,
    dateStamp: amzDate.slice(0, 8),
  };
}

/**
 * Chuẩn hóa & kiểm tra an toàn object key (chống Path Traversal / ký tự lạ).
 * @param {string} rawKey
 * @returns {string}
 */
function sanitizeStorageKey(rawKey) {
  if (typeof rawKey !== "string") {
    throw ApiError.badRequest("Object key lưu trữ không hợp lệ", {
      code: "INVALID_STORAGE_KEY",
    });
  }

  const trimmed = rawKey.trim().replace(/^\/+/, "");
  if (
    !trimmed ||
    trimmed.includes("\\") ||
    trimmed.includes("..") ||
    trimmed.includes("//") ||
    !STORAGE_KEY_RE.test(trimmed)
  ) {
    throw ApiError.badRequest("Object key lưu trữ chứa đường dẫn không an toàn", {
      code: "INVALID_STORAGE_KEY",
    });
  }

  const segments = trimmed.split("/");
  for (const seg of segments) {
    if (!seg || seg === "." || seg === "..") {
      throw ApiError.badRequest("Object key lưu trữ chứa phân đoạn không hợp lệ", {
        code: "INVALID_STORAGE_KEY",
      });
    }
  }

  return segments.join("/");
}

function resolveStorageRuntimeConfig(overrideConfig) {
  if (overrideConfig) {
    const driver = String(overrideConfig.driver || "local")
      .trim()
      .toLowerCase();
    return {
      driver,
      uploadDir: overrideConfig.uploadDir || env.upload.dir,
      publicPath: overrideConfig.publicPath || env.upload.publicPath || "/uploads",
      r2: {
        ...env.storage.r2,
        ...(overrideConfig.r2 || {}),
      },
    };
  }

  return {
    driver: env.storage.driver,
    uploadDir: env.upload.dir,
    publicPath: env.upload.publicPath || "/uploads",
    r2: env.storage.r2,
  };
}

function isR2Enabled(overrideConfig) {
  return resolveStorageRuntimeConfig(overrideConfig).driver === "r2";
}

/**
 * Tạo chữ ký AWS Signature V4 chuẩn S3-compatible cho Cloudflare R2 bằng `node:crypto` thuần.
 *
 * @param {{
 *   method?: string,
 *   key: string,
 *   body?: Buffer | Uint8Array | null,
 *   contentType?: string,
 *   r2Config?: object,
 *   now?: Date | string | number
 * }} params
 */
function signR2Request({
  method = "PUT",
  key,
  body = null,
  contentType = "",
  r2Config,
  now = new Date(),
}) {
  const cfg = r2Config || env.storage.r2;
  const accountId = String(cfg?.accountId || "").trim();
  const accessKeyId = String(cfg?.accessKeyId || "").trim();
  const secretAccessKey = String(cfg?.secretAccessKey || "").trim();
  const bucketName = String(cfg?.bucketName || "").trim();
  const region = String(cfg?.region || "auto").trim() || "auto";
  const service = "s3";

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    throw ApiError.internal("Thiếu cấu hình thông tin xác thực Cloudflare R2", {
      code: "R2_CONFIG_MISSING",
    });
  }

  const httpMethod = String(method || "PUT").toUpperCase();
  const normalizedKey = sanitizeStorageKey(key);
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const encodedBucket = encodeRfc3986(bucketName);
  const encodedKey = normalizedKey.split("/").map(encodeRfc3986).join("/");
  const canonicalUri = `/${encodedBucket}/${encodedKey}`;
  const url = `https://${host}${canonicalUri}`;

  const payloadBuffer =
    body === null || body === undefined
      ? null
      : Buffer.isBuffer(body)
        ? body
        : Buffer.from(body);
  const payloadHash = payloadBuffer ? sha256Hex(payloadBuffer) : EMPTY_PAYLOAD_SHA256;
  const { amzDate, dateStamp } = formatAmzDate(now);

  const canonicalHeaderMap = {
    host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };

  const trimmedContentType = String(contentType || "").trim();
  if (trimmedContentType) {
    canonicalHeaderMap["content-type"] = trimmedContentType;
  }

  const sortedHeaderNames = Object.keys(canonicalHeaderMap).sort();
  const canonicalHeaders = sortedHeaderNames
    .map((name) => `${name}:${String(canonicalHeaderMap[name]).trim()}\n`)
    .join("");
  const signedHeaders = sortedHeaderNames.join(";");

  const canonicalRequest = [
    httpMethod,
    canonicalUri,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const canonicalRequestHash = sha256Hex(Buffer.from(canonicalRequest, "utf8"));
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    canonicalRequestHash,
  ].join("\n");

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const headers = {
    Authorization: authorization,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
  };
  if (trimmedContentType) {
    headers["Content-Type"] = trimmedContentType;
  }

  return {
    url,
    method: httpMethod,
    host,
    key: normalizedKey,
    headers,
    signedHeaders,
    amzDate,
    dateStamp,
    payloadHash,
    canonicalRequest,
    stringToSign,
    signature,
  };
}

/**
 * Lưu đối tượng nhị phân lên đĩa cục bộ (`/uploads`) hoặc Cloudflare R2 tùy theo `STORAGE_DRIVER`.
 *
 * @param {{ key: string, buffer: Buffer | Uint8Array, contentType?: string }} input
 * @param {{ config?: object, fetchImpl?: typeof fetch, now?: Date | string | number }} [options]
 */
async function uploadObject({ key, buffer, contentType = "application/octet-stream" }, options = {}) {
  if (!buffer || (!(buffer instanceof Uint8Array) && !Buffer.isBuffer(buffer))) {
    throw ApiError.badRequest("Dữ liệu buffer tải lên không hợp lệ", {
      code: "INVALID_UPLOAD_BUFFER",
    });
  }

  const bodyBuffer = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  if (bodyBuffer.length === 0) {
    throw ApiError.badRequest("Tệp tải lên không được rỗng", {
      code: "EMPTY_UPLOAD_BUFFER",
    });
  }

  const normalizedKey = sanitizeStorageKey(key);
  const runtime = resolveStorageRuntimeConfig(options.config);
  const safeContentType = String(contentType || "application/octet-stream").trim();

  if (runtime.driver === "local") {
    const diskRelativeKey = normalizedKey.replace(/^uploads\/+/, "");
    const resolvedRoot = path.resolve(runtime.uploadDir);
    const targetPath = path.resolve(resolvedRoot, diskRelativeKey);

    if (targetPath !== resolvedRoot && !targetPath.startsWith(`${resolvedRoot}${path.sep}`)) {
      throw ApiError.badRequest("Đường dẫn lưu tệp vượt ra ngoài thư mục cho phép", {
        code: "INVALID_STORAGE_KEY",
      });
    }

    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, bodyBuffer, { mode: 0o640 });

    const cleanPublicPrefix = String(runtime.publicPath || "/uploads").replace(/\/+$/, "");
    return {
      driver: "local",
      key: diskRelativeKey,
      url: `${cleanPublicPrefix}/${diskRelativeKey}`,
      filePath: targetPath,
      size: bodyBuffer.length,
      contentType: safeContentType,
    };
  }

  if (runtime.driver !== "r2") {
    throw ApiError.internal(`Storage driver không được hỗ trợ: ${runtime.driver}`, {
      code: "UNSUPPORTED_STORAGE_DRIVER",
    });
  }

  const fetchFn = options.fetchImpl || globalThis.fetch;
  if (typeof fetchFn !== "function") {
    throw ApiError.internal("Môi trường Node.js không có sẵn fetch để gọi Cloudflare R2", {
      code: "FETCH_UNAVAILABLE",
    });
  }

  const signed = signR2Request({
    method: "PUT",
    key: normalizedKey,
    body: bodyBuffer,
    contentType: safeContentType,
    r2Config: runtime.r2,
    now: options.now,
  });

  const response = await fetchFn(signed.url, {
    method: "PUT",
    headers: signed.headers,
    body: bodyBuffer,
  });

  if (!response.ok) {
    let detail = "";
    try {
      detail = (await response.text()).slice(0, 300);
    } catch (_err) {
      detail = "";
    }
    throw ApiError.internal(
      `Tải tệp lên Cloudflare R2 thất bại (HTTP ${response.status})${detail ? `: ${detail}` : ""}`,
      { code: "R2_UPLOAD_FAILED" }
    );
  }

  const basePublicUrl = String(runtime.r2.publicUrl || "")
    .trim()
    .replace(/\/+$/, "");
  const etag =
    response.headers && typeof response.headers.get === "function"
      ? response.headers.get("etag") || ""
      : "";

  return {
    driver: "r2",
    key: normalizedKey,
    url: `${basePublicUrl}/${normalizedKey}`,
    size: bodyBuffer.length,
    contentType: safeContentType,
    etag,
  };
}

/**
 * Xóa đối tượng trên ổ cứng local hoặc Cloudflare R2 (an toàn nếu đối tượng không còn tồn tại).
 *
 * @param {string} key
 * @param {{ config?: object, fetchImpl?: typeof fetch, now?: Date | string | number }} [options]
 */
async function deleteObject(key, options = {}) {
  const normalizedKey = sanitizeStorageKey(key);
  const runtime = resolveStorageRuntimeConfig(options.config);

  if (runtime.driver === "local") {
    const diskRelativeKey = normalizedKey.replace(/^uploads\/+/, "");
    const resolvedRoot = path.resolve(runtime.uploadDir);
    const targetPath = path.resolve(resolvedRoot, diskRelativeKey);

    if (targetPath !== resolvedRoot && !targetPath.startsWith(`${resolvedRoot}${path.sep}`)) {
      throw ApiError.badRequest("Đường dẫn xóa tệp vượt ra ngoài thư mục cho phép", {
        code: "INVALID_STORAGE_KEY",
      });
    }

    try {
      await fs.unlink(targetPath);
    } catch (err) {
      if (!err || err.code !== "ENOENT") {
        throw err;
      }
    }

    return { driver: "local", key: diskRelativeKey, deleted: true };
  }

  const fetchFn = options.fetchImpl || globalThis.fetch;
  const signed = signR2Request({
    method: "DELETE",
    key: normalizedKey,
    body: null,
    r2Config: runtime.r2,
    now: options.now,
  });

  const response = await fetchFn(signed.url, {
    method: "DELETE",
    headers: signed.headers,
  });

  if (!response.ok && response.status !== 404) {
    throw ApiError.internal(`Xóa tệp trên Cloudflare R2 thất bại (HTTP ${response.status})`, {
      code: "R2_DELETE_FAILED",
    });
  }

  return { driver: "r2", key: normalizedKey, deleted: true };
}

/**
 * Tìm đường dẫn `/uploads/...` từ kết quả trả về của `upload.service.js` để đồng bộ lên R2.
 */
function extractUploadedMediaPath(payload, depth = 0) {
  if (!payload || depth > 4) return "";
  if (typeof payload === "string") {
    return payload.startsWith("/uploads/") && !payload.includes("..") ? payload : "";
  }
  if (typeof payload !== "object") return "";

  const priorityCandidates = [
    payload.avatarUrl,
    payload.url,
    payload.file?.url,
    payload.floorplan?.url,
    payload.item?.url,
    payload.user?.avatarUrl,
  ];

  for (const candidate of priorityCandidates) {
    if (typeof candidate === "string" && candidate.startsWith("/uploads/") && !candidate.includes("..")) {
      return candidate;
    }
  }

  for (const val of Object.values(payload)) {
    const found = extractUploadedMediaPath(val, depth + 1);
    if (found) return found;
  }

  return "";
}

/**
 * Đồng bộ ảnh đã qua kiểm định Magic Bytes lên Cloudflare R2 khi `STORAGE_DRIVER=r2`.
 * Khi `STORAGE_DRIVER=local` (mặc định), hàm trả nguyên `serviceResult` (không thay đổi bất kỳ hành vi nào).
 */
async function syncUploadedImageIfRemote(serviceResult, uploadedImage, options = {}) {
  if (!isR2Enabled(options.config)) {
    return serviceResult;
  }

  if (!uploadedImage || !uploadedImage.buffer) {
    return serviceResult;
  }

  const uploadedPath = extractUploadedMediaPath(serviceResult);
  if (!uploadedPath) {
    return serviceResult;
  }

  const objectKey = uploadedPath.replace(/^\/+/, "");
  await uploadObject(
    {
      key: objectKey,
      buffer: uploadedImage.buffer,
      contentType: uploadedImage.mime || "application/octet-stream",
    },
    options
  );

  return serviceResult;
}

module.exports = {
  EMPTY_PAYLOAD_SHA256,
  encodeRfc3986,
  sha256Hex,
  formatAmzDate,
  sanitizeStorageKey,
  isR2Enabled,
  signR2Request,
  uploadObject,
  deleteObject,
  extractUploadedMediaPath,
  syncUploadedImageIfRemote,
};
