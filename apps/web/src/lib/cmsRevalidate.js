import crypto from "node:crypto";

const EXACT_ALLOWED_PATHS = new Set([
  "/",
  "/van-khan",
  "/danh-nhan",
  "/ngay-le",
  "/lich-thang",
  "/sitemap.xml",
]);

const DYNAMIC_ALLOWED_PATTERNS = [
  /^\/van-khan\/[a-z0-9]+(?:-[a-z0-9]+)*$/,
  /^\/danh-nhan\/[a-z0-9]+(?:-[a-z0-9]+)*$/,
  /^\/lich-thang\/(?:19\d{2}|20\d{2}|2100)\/(?:0[1-9]|1[0-2])$/,
  /^\/lich-ngay\/(?:19\d{2}|20\d{2}|2100)-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/,
];

/**
 * Kiểm tra đường dẫn có nằm trong danh sách trắng cho phép On-Demand ISR hay không.
 * Chặn mọi đường dẫn chứa `..`, query string, hash, backslash hoặc ngoài các tuyến công khai.
 *
 * @param {string} rawPath
 * @returns {boolean}
 */
export function isAllowedRevalidatePath(rawPath) {
  if (typeof rawPath !== "string") return false;
  const trimmed = rawPath.trim();
  if (
    !trimmed ||
    !trimmed.startsWith("/") ||
    trimmed.includes("..") ||
    trimmed.includes("\\") ||
    trimmed.includes("?") ||
    trimmed.includes("#")
  ) {
    return false;
  }

  if (EXACT_ALLOWED_PATHS.has(trimmed)) {
    return true;
  }

  return DYNAMIC_ALLOWED_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Lọc danh sách đường dẫn đầu vào thành 2 nhóm `allowed` (tối đa 50, không trùng) và `rejected`.
 * @param {unknown} rawPaths
 */
export function filterAllowedRevalidatePaths(rawPaths) {
  if (!Array.isArray(rawPaths)) {
    return { allowed: [], rejected: [] };
  }

  const seen = new Set();
  const allowed = [];
  const rejected = [];

  for (const item of rawPaths.slice(0, 50)) {
    const str = typeof item === "string" ? item.trim() : "";
    if (!str) {
      rejected.push(String(item ?? ""));
      continue;
    }
    if (isAllowedRevalidatePath(str)) {
      if (!seen.has(str)) {
        seen.add(str);
        allowed.push(str);
      }
    } else {
      rejected.push(str);
    }
  }

  return { allowed, rejected };
}

/**
 * So sánh hằng thời gian `x-revalidate-secret` với `REVALIDATE_SECRET` chống timing attack.
 * Nếu biến môi trường chưa được cấu hình (rỗng), luôn từ chối (`false`) để bảo mật mặc định.
 *
 * @param {string | null | undefined} providedSecret
 * @param {string | null | undefined} expectedSecret
 */
export function verifyRevalidateSecret(providedSecret, expectedSecret) {
  const provided = String(providedSecret ?? "").trim();
  const expected = String(expectedSecret ?? "").trim();
  if (!provided || !expected) return false;

  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Bộ xử lý độc lập cho `POST /api/revalidate` (dễ dàng kiểm thử unit test không cần runtime Next.js đầy đủ).
 *
 * @param {{ headers: { get: (name: string) => string | null }, json: () => Promise<any> }} request
 * @param {{ revalidatePathFn: (path: string, type?: "page" | "layout") => void, expectedSecret?: string }} options
 */
export async function executeRevalidateRequest(request, { revalidatePathFn, expectedSecret } = {}) {
  const secretToMatch =
    expectedSecret !== undefined
      ? expectedSecret
      : typeof process !== "undefined"
        ? process.env.REVALIDATE_SECRET
        : "";

  const headerSecret = request?.headers?.get?.("x-revalidate-secret") ?? "";

  if (!verifyRevalidateSecret(headerSecret, secretToMatch)) {
    return {
      status: 401,
      body: {
        success: false,
        message: "Thiếu hoặc sai mã xác thực x-revalidate-secret.",
      },
    };
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return {
      status: 400,
      body: {
        success: false,
        message: "Payload JSON không hợp lệ.",
      },
    };
  }

  const rawPaths = Array.isArray(payload?.paths)
    ? payload.paths
    : typeof payload?.path === "string"
      ? [payload.path]
      : [];

  const { allowed, rejected } = filterAllowedRevalidatePaths(rawPaths);

  if (allowed.length === 0) {
    return {
      status: 400,
      body: {
        success: false,
        message: "Không có đường dẫn hợp lệ nào trong danh sách cho phép làm mới cache.",
        data: { revalidated: [], rejected },
      },
    };
  }

  const revalidated = [];
  const failed = [];

  for (const targetPath of allowed) {
    try {
      if (typeof revalidatePathFn === "function") {
        revalidatePathFn(targetPath);
        if (targetPath === "/lich-thang") {
          revalidatePathFn("/lich-thang/[year]/[month]", "page");
        }
      }
      revalidated.push(targetPath);
    } catch (err) {
      failed.push({ path: targetPath, error: err?.message || "revalidate_failed" });
    }
  }

  return {
    status: 200,
    body: {
      success: true,
      message: `Đã làm mới cache cho ${revalidated.length} đường dẫn công khai.`,
      data: {
        revalidated,
        rejected,
        failed,
        timestamp: new Date().toISOString(),
      },
    },
  };
}
