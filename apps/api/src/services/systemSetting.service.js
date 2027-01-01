const env = require("#config/env.js");
const systemSettingRepository = require("#repositories/systemSetting.repository.js");

const SETTINGS_CACHE_TTL_MS = 10_000;

let cachedSettings = null;
let cachedAtMs = 0;

function invalidateCache() {
  cachedSettings = null;
  cachedAtMs = 0;
}

/**
 * Đọc cấu hình vận hành hệ thống với bộ đệm ngắn hạn (10s) để không tạo gánh nặng DB
 * cho các luồng public-config & AI consult; tự động làm mới ngay khi Admin cập nhật.
 */
async function getSettings({ bypassCache = false } = {}) {
  const now = Date.now();
  if (!bypassCache && cachedSettings && now - cachedAtMs < SETTINGS_CACHE_TTL_MS) {
    return cachedSettings;
  }

  if (!env.db.isConfigured) {
    return { ...systemSettingRepository.DEFAULT_SYSTEM_SETTING };
  }

  try {
    const fresh = await systemSettingRepository.getGlobalSetting();
    cachedSettings = fresh;
    cachedAtMs = now;
    return fresh;
  } catch (err) {
    // Trong môi trường test không kết nối DB hoặc lỗi tạm thời khi đọc public-config -> giữ fallback an toàn
    if (env.isTest) {
      return { ...systemSettingRepository.DEFAULT_SYSTEM_SETTING };
    }
    throw err;
  }
}

/**
 * Cấu hình công khai nhẹ cho `GET /api/v1/system/public-config` (tuyệt đối không lộ thông tin nhạy cảm).
 */
async function getPublicConfig({ bypassCache = false } = {}) {
  const settings = await getSettings({ bypassCache });
  const text = String(settings.announcementText || "").trim();
  return {
    aiEnabled: Boolean(settings.aiEnabled),
    announcement: {
      enabled: Boolean(settings.announcementEnabled) && text.length > 0,
      text,
      tone: settings.announcementTone || "info",
    },
  };
}

/**
 * Kiểm tra công tắc bật/tắt Trợ lý AI toàn hệ thống trước khi gọi Gemini/OpenRouter.
 */
async function isAiEnabled() {
  const settings = await getSettings();
  return Boolean(settings.aiEnabled);
}

module.exports = {
  getSettings,
  getPublicConfig,
  isAiEnabled,
  invalidateCache,
};
