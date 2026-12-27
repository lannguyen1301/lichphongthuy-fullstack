const metaEnv = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : {};

export const VALID_THEMES = ["earth", "metal", "wood", "water", "fire"];
export const VALID_COLOR_MODES = ["system", "light", "dark"];

const rawDefaultTheme = String(metaEnv.VITE_DEFAULT_THEME || "earth").trim().toLowerCase();
const rawDefaultMode = String(metaEnv.VITE_DEFAULT_COLOR_MODE || "system").trim().toLowerCase();
const parsedCooldown = Number.parseInt(
  String(metaEnv.VITE_EMAIL_RESEND_COOLDOWN_SECONDS ?? "60"),
  10
);

export const appConfig = {
  appName: String(metaEnv.VITE_APP_NAME || "Lịch Phong Thủy").trim(),
  apiBaseUrl: String(metaEnv.VITE_API_BASE_URL || "/api/v1")
    .trim()
    .replace(/\/+$/, ""),
  // Gốc tải ảnh upload (avatar, mặt bằng). Để trống = cùng origin (Vite proxy `/uploads` ở dev, Nginx/CDN ở production)
  mediaBaseUrl: String(metaEnv.VITE_MEDIA_BASE_URL || "")
    .trim()
    .replace(/\/+$/, ""),
  defaultTheme: VALID_THEMES.includes(rawDefaultTheme) ? rawDefaultTheme : "earth",
  defaultColorMode: VALID_COLOR_MODES.includes(rawDefaultMode) ? rawDefaultMode : "system",
  emailResendCooldownSeconds:
    Number.isFinite(parsedCooldown) && parsedCooldown >= 0 ? parsedCooldown : 60,
  isDev: Boolean(metaEnv.DEV),
  isProd: Boolean(metaEnv.PROD),
};

/** Giới hạn upload phía client (phản chiếu cấu hình Backend; Backend vẫn là nguồn kiểm định cuối cùng) */
export const UPLOAD_LIMITS = Object.freeze({
  avatarMaxBytes: 2 * 1024 * 1024,
  floorplanMaxBytes: 5 * 1024 * 1024,
  floorplanMaxFiles: 5,
  allowedMimeTypes: Object.freeze(["image/jpeg", "image/png", "image/webp"]),
  acceptAttr: "image/jpeg,image/png,image/webp",
});

/**
 * Chuẩn hóa đường dẫn ảnh upload thành URL hiển thị được.
 * - `/uploads/...` (do Backend sinh) -> ghép `mediaBaseUrl` (rỗng = cùng origin)
 * - `blob:` (ObjectURL xem thử cục bộ của khách) -> giữ nguyên
 * - `http(s)://` tuyệt đối -> giữ nguyên
 * - Mọi giá trị khác (javascript:, data:, rỗng...) -> "" để UI rơi về fallback
 * @param {string | null | undefined} rawUrl
 * @returns {string}
 */
export function resolveMediaUrl(rawUrl) {
  if (typeof rawUrl !== "string") return "";
  const url = rawUrl.trim();
  if (!url) return "";
  if (url.startsWith("blob:")) return url;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/uploads/") && !url.includes("..")) {
    return `${appConfig.mediaBaseUrl}${url}`;
  }
  return "";
}

export default appConfig;
