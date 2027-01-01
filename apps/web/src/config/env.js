const metaEnv = typeof import.meta !== "undefined" && import.meta.env ? import.meta.env : {};

// Truy cập tĩnh process.env.NEXT_PUBLIC_* để trình biên dịch Next.js inline chính xác xuống Client bundle
const nextAppName =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_APP_NAME : undefined;
const nextAppUrl =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_APP_URL : undefined;
const nextSiteUrl =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_SITE_URL : undefined;
const nextApiBaseUrl =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_API_BASE_URL : undefined;
const nextMediaBaseUrl =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_MEDIA_BASE_URL : undefined;
const nextDefaultTheme =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_DEFAULT_THEME : undefined;
const nextDefaultColorMode =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_DEFAULT_COLOR_MODE : undefined;
const nextResendCooldown =
  typeof process !== "undefined"
    ? process.env.NEXT_PUBLIC_EMAIL_RESEND_COOLDOWN_SECONDS
    : undefined;
const nextAdsEnabled =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_ADS_ENABLED : undefined;
const nextAdsenseClient =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID : undefined;
const nextOauthEnabled =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_OAUTH_ENABLED : undefined;
const nextOauthGoogleUrl =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_OAUTH_GOOGLE_URL : undefined;
const nextOauthFacebookUrl =
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_OAUTH_FACEBOOK_URL : undefined;
const nextOauthXUrl =
  typeof process !== "undefined"
    ? process.env.NEXT_PUBLIC_OAUTH_X_URL || process.env.NEXT_PUBLIC_OAUTH_TWITTER_URL
    : undefined;
const nodeEnv = typeof process !== "undefined" ? process.env.NODE_ENV : undefined;
const internalApiOriginRaw =
  typeof process !== "undefined"
    ? process.env.INTERNAL_API_ORIGIN || process.env.API_PROXY_TARGET
    : undefined;

export const VALID_THEMES = ["earth", "metal", "wood", "water", "fire"];
export const VALID_COLOR_MODES = ["system", "light", "dark"];

const rawDefaultTheme = String(
  nextDefaultTheme || metaEnv.VITE_DEFAULT_THEME || "earth"
)
  .trim()
  .toLowerCase();

const rawDefaultMode = String(
  nextDefaultColorMode || metaEnv.VITE_DEFAULT_COLOR_MODE || "system"
)
  .trim()
  .toLowerCase();

const parsedCooldown = Number.parseInt(
  String(nextResendCooldown ?? metaEnv.VITE_EMAIL_RESEND_COOLDOWN_SECONDS ?? "60"),
  10
);

const normalizedApiBaseUrl = String(
  nextApiBaseUrl || metaEnv.VITE_API_BASE_URL || "/api/v1"
)
  .trim()
  .replace(/\/+$/, "");

const normalizedInternalApiOrigin = String(
  internalApiOriginRaw || metaEnv.VITE_API_PROXY_TARGET || "http://localhost:4000"
)
  .trim()
  .replace(/\/+$/, "");

/**
 * Chuẩn hóa URL gốc CDN / Cloudflare R2 (loại bỏ dấu `/` dư ở cuối, chỉ nhận `http(s)://`).
 * Trả về `""` khi để trống hoặc không hợp lệ để ứng dụng tự động rơi về chế độ local.
 * @param {string | null | undefined} rawBaseUrl
 * @returns {string}
 */
export function normalizeMediaBaseUrl(rawBaseUrl) {
  const cleaned = String(rawBaseUrl ?? "")
    .trim()
    .replace(/\/+$/, "");
  if (!cleaned) return "";
  if (!/^https?:\/\//i.test(cleaned)) return "";
  return cleaned;
}

/**
 * Chuẩn hóa đường dẫn khởi tạo OAuth (Google / Facebook).
 * Chỉ chấp nhận đường dẫn tương đối nội bộ (`/api/...`) hoặc URL `http(s)://` hợp lệ; trả `""` nếu chưa cấu hình.
 * @param {string | null | undefined} rawOauthUrl
 * @returns {string}
 */
export function normalizeOAuthUrl(rawOauthUrl) {
  const cleaned = String(rawOauthUrl ?? "").trim();
  if (!cleaned) return "";
  if (cleaned.startsWith("/") && !cleaned.startsWith("//") && !cleaned.includes("\\")) {
    return cleaned;
  }
  if (/^https?:\/\//i.test(cleaned)) {
    return cleaned;
  }
  return "";
}

export const appConfig = {
  appName: String(nextAppName || metaEnv.VITE_APP_NAME || "Lịch Phong Thủy").trim(),
  appUrl: String(
    nextAppUrl || nextSiteUrl || metaEnv.VITE_APP_URL || "http://localhost:5173"
  )
    .trim()
    .replace(/\/+$/, ""),
  apiBaseUrl: normalizedApiBaseUrl,
  internalApiOrigin: normalizedInternalApiOrigin,
  serverApiBaseUrl: /^https?:\/\//i.test(normalizedApiBaseUrl)
    ? normalizedApiBaseUrl
    : `${normalizedInternalApiOrigin}${normalizedApiBaseUrl}`,
  // Gốc tải ảnh media & upload (Cloudflare R2 Custom Domain như https://media.lichphongthuy.vn; để trống = dùng local)
  mediaBaseUrl: normalizeMediaBaseUrl(nextMediaBaseUrl ?? metaEnv.VITE_MEDIA_BASE_URL ?? ""),
  defaultTheme: VALID_THEMES.includes(rawDefaultTheme) ? rawDefaultTheme : "earth",
  defaultColorMode: VALID_COLOR_MODES.includes(rawDefaultMode) ? rawDefaultMode : "system",
  emailResendCooldownSeconds:
    Number.isFinite(parsedCooldown) && parsedCooldown >= 0 ? parsedCooldown : 60,
  adsEnabled:
    String(nextAdsEnabled ?? metaEnv.VITE_ADS_ENABLED ?? "false")
      .trim()
      .toLowerCase() === "true",
  adsenseClientId: String(nextAdsenseClient ?? metaEnv.VITE_ADSENSE_CLIENT_ID ?? "").trim(),
  oauthEnabled:
    String(nextOauthEnabled ?? metaEnv.VITE_OAUTH_ENABLED ?? "false")
      .trim()
      .toLowerCase() === "true",
  oauthGoogleUrl: normalizeOAuthUrl(
    nextOauthGoogleUrl ?? metaEnv.VITE_OAUTH_GOOGLE_URL ?? ""
  ),
  oauthFacebookUrl: normalizeOAuthUrl(
    nextOauthFacebookUrl ?? metaEnv.VITE_OAUTH_FACEBOOK_URL ?? ""
  ),
  oauthXUrl: normalizeOAuthUrl(
    nextOauthXUrl ?? metaEnv.VITE_OAUTH_X_URL ?? metaEnv.VITE_OAUTH_TWITTER_URL ?? ""
  ),
  isDev: nodeEnv ? nodeEnv !== "production" : Boolean(metaEnv.DEV),
  isProd: nodeEnv ? nodeEnv === "production" : Boolean(metaEnv.PROD),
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
