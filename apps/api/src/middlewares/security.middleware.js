const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);
const SIMPLE_FORM_CONTENT_TYPES = [
  "application/x-www-form-urlencoded",
  "text/plain",
];

/**
 * Trích xuất canonical origin (`http(s)://host[:port]`) từ giá trị header `Origin` hoặc URL `Referer`.
 * Trả `null` nếu là `"null"`, chuỗi rỗng hoặc URL không hợp lệ.
 * @param {string | undefined | null} rawHeaderValue
 * @returns {string | null}
 */
function extractOrigin(rawHeaderValue) {
  if (rawHeaderValue === undefined || rawHeaderValue === null) {
    return null;
  }
  const trimmed = String(rawHeaderValue).trim();
  if (!trimmed || trimmed.toLowerCase() === "null") {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin;
  } catch (_err) {
    return null;
  }
}

function buildTrustedOriginsSet(customOrigins) {
  const list = Array.isArray(customOrigins) ? customOrigins : env.corsOrigins;
  const trusted = new Set();

  for (const item of list || []) {
    const normalized = extractOrigin(item);
    if (normalized) {
      trusted.add(normalized);
    }
  }

  const feOrigin = extractOrigin(env.app?.frontendUrl);
  if (feOrigin) {
    trusted.add(feOrigin);
  }

  return trusted;
}

/**
 * Middleware phòng vệ chiều sâu chống CSRF / Cross-Origin Mutation cho các method thay đổi trạng thái
 * (`POST`, `PUT`, `PATCH`, `DELETE`):
 * 1. Bỏ qua các safe methods (`GET`, `HEAD`, `OPTIONS`) để không cản trở preflight hay đọc dữ liệu.
 * 2. Chặn ngay các request trình duyệt có `Sec-Fetch-Site: cross-site` gửi qua HTML `<form>` (`urlencoded` / `text/plain`),
 *    hoặc `Sec-Fetch-Site: cross-site` cố tình ẩn cả `Origin` lẫn `Referer`.
 * 3. Nếu request có gửi `Origin`, bắt buộc phải khớp danh sách `trustedOrigins` (chặn cả `Origin: null`).
 * 4. Nếu thiếu `Origin` nhưng có `Referer`, bắt buộc origin của `Referer` phải khớp `trustedOrigins`.
 * 5. Nếu KHÔNG có cả `Origin` lẫn `Referer` (server-to-server, Next.js SSR, curl, node:test) -> cho phép đi tiếp.
 *    `multipart/form-data` cùng Origin (kể cả qua Next.js rewrite `/api/v1/*`) hoàn toàn không bị chặn nhầm.
 *
 * @param {{ allowedOrigins?: string[] }} [options]
 */
function createCsrfOriginGuard(options = {}) {
  return function csrfOriginGuard(req, _res, next) {
    const method = String(req.method || "GET").toUpperCase();
    if (SAFE_METHODS.has(method)) {
      return next();
    }

    const trustedOrigins = buildTrustedOriginsSet(options.allowedOrigins);
    const secFetchSite = String(req.get("sec-fetch-site") || "")
      .trim()
      .toLowerCase();
    const contentType = String(req.get("content-type") || "")
      .trim()
      .toLowerCase();

    // Chặn HTML <form> cross-site (application/x-www-form-urlencoded hoặc text/plain)
    if (
      secFetchSite === "cross-site" &&
      SIMPLE_FORM_CONTENT_TYPES.some((ct) => contentType.startsWith(ct))
    ) {
      return next(
        ApiError.forbidden(
          "Từ chối biểu mẫu cross-site gửi tới endpoint thay đổi dữ liệu",
          { code: "CSRF_ORIGIN_FORBIDDEN" }
        )
      );
    }

    const rawOrigin = req.get("origin");
    if (rawOrigin !== undefined && String(rawOrigin).trim() !== "") {
      const origin = extractOrigin(rawOrigin);
      if (!origin || !trustedOrigins.has(origin)) {
        return next(
          ApiError.forbidden(
            "Yêu cầu thay đổi dữ liệu bị từ chối do Origin không hợp lệ",
            { code: "CSRF_ORIGIN_FORBIDDEN" }
          )
        );
      }
      return next();
    }

    const rawReferer = req.get("referer");
    if (rawReferer !== undefined && String(rawReferer).trim() !== "") {
      const refererOrigin = extractOrigin(rawReferer);
      if (!refererOrigin || !trustedOrigins.has(refererOrigin)) {
        return next(
          ApiError.forbidden(
            "Yêu cầu thay đổi dữ liệu bị từ chối do Referer không hợp lệ",
            { code: "CSRF_ORIGIN_FORBIDDEN" }
          )
        );
      }
      return next();
    }

    // Trình duyệt gửi cross-site nhưng ẩn Referer (Referrer-Policy: no-referrer) và không có Origin
    if (secFetchSite === "cross-site") {
      return next(
        ApiError.forbidden(
          "Yêu cầu cross-site thiếu nguồn xác thực Origin/Referer bị từ chối",
          { code: "CSRF_ORIGIN_FORBIDDEN" }
        )
      );
    }

    return next();
  };
}

const csrfOriginGuard = createCsrfOriginGuard();

module.exports = {
  extractOrigin,
  createCsrfOriginGuard,
  csrfOriginGuard,
};
