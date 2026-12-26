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
  defaultTheme: VALID_THEMES.includes(rawDefaultTheme) ? rawDefaultTheme : "earth",
  defaultColorMode: VALID_COLOR_MODES.includes(rawDefaultMode) ? rawDefaultMode : "system",
  emailResendCooldownSeconds:
    Number.isFinite(parsedCooldown) && parsedCooldown >= 0 ? parsedCooldown : 60,
  isDev: Boolean(metaEnv.DEV),
  isProd: Boolean(metaEnv.PROD),
};

export default appConfig;
