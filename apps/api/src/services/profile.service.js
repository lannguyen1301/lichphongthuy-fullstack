const ApiError = require("#utils/ApiError.js");
const userRepository = require("#repositories/user.repository.js");

const VEGAN_MODES = ["2", "4", "6", "10", "custom"];

const DEFAULT_NOTIFICATION_SETTINGS = Object.freeze({
  dailyFortuneEnabled: true,
  lunarReminderEnabled: true,
  enabled: false,
  mode: null,
  days: Object.freeze([]),
});

function userNotFound() {
  return ApiError.unauthorized("Không tìm thấy tài khoản người dùng", {
    code: "USER_NOT_FOUND",
  });
}

/**
 * Hồ sơ bản mệnh hoàn chỉnh khi có ngày sinh + giới tính
 * (giờ sinh là tùy chọn — các engine hỗ trợ trường hợp không rõ giờ)
 */
function isBirthProfileComplete(profile) {
  return Boolean(profile.birthDate && profile.gender);
}

/**
 * Đọc JSONB users.vegan_schedule về dạng chuẩn, tương thích với parseVeganSchedule của reminder.service
 */
function normalizeNotificationSettings(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      settings: { ...DEFAULT_NOTIFICATION_SETTINGS, days: [] },
      isDefault: true,
    };
  }

  const modeStr =
    raw.mode !== undefined && raw.mode !== null ? String(raw.mode).trim().toLowerCase() : null;
  const days = Array.isArray(raw.days)
    ? Array.from(
        new Set(
          raw.days.map(Number).filter((d) => Number.isInteger(d) && d >= 1 && d <= 30)
        )
      ).sort((a, b) => a - b)
    : [];

  return {
    settings: {
      dailyFortuneEnabled: raw.dailyFortuneEnabled !== false,
      lunarReminderEnabled: raw.lunarReminderEnabled !== false,
      enabled: raw.enabled === true,
      mode: VEGAN_MODES.includes(modeStr) ? modeStr : null,
      days,
    },
    isDefault: false,
  };
}

function buildProfileResponse(profile) {
  const { familyMemberCount, veganSchedule, ...rest } = profile;
  return {
    ...rest,
    isBirthProfileComplete: isBirthProfileComplete(profile),
  };
}

function buildNotificationResponse(profile) {
  const { settings, isDefault } = normalizeNotificationSettings(profile.veganSchedule);
  return {
    ...settings,
    isDefault,
    // Cronjob chỉ gửi email cho tài khoản đã xác thực
    isVerified: profile.isVerified,
    willReceiveEmails: profile.isVerified,
  };
}

async function getProfile(userId) {
  const profile = await userRepository.findProfileById(userId);
  if (!profile) throw userNotFound();
  return { profile: buildProfileResponse(profile) };
}

async function updateProfile(userId, patch) {
  const updated = await userRepository.updateProfile(userId, patch);
  if (!updated) throw userNotFound();
  return {
    profile: {
      ...updated,
      veganSchedule: undefined,
      isBirthProfileComplete: isBirthProfileComplete(updated),
    },
  };
}

async function clearBirthInfo(userId) {
  const updated = await userRepository.clearBirthInfo(userId);
  if (!updated) throw userNotFound();
  return {
    profile: {
      ...updated,
      veganSchedule: undefined,
      isBirthProfileComplete: isBirthProfileComplete(updated),
    },
  };
}

async function getOverview(userId) {
  const profile = await userRepository.findProfileById(userId);
  if (!profile) throw userNotFound();
  return {
    profile: buildProfileResponse(profile),
    familyMemberCount: profile.familyMemberCount,
    notificationSettings: buildNotificationResponse(profile),
  };
}

async function getNotificationSettings(userId) {
  const profile = await userRepository.findProfileById(userId);
  if (!profile) throw userNotFound();
  return { notificationSettings: buildNotificationResponse(profile) };
}

async function replaceNotificationSettings(userId, schedule) {
  const updated = await userRepository.updateVeganSchedule(userId, schedule);
  if (!updated) throw userNotFound();
  return { notificationSettings: buildNotificationResponse(updated) };
}

module.exports = {
  normalizeNotificationSettings,
  getProfile,
  updateProfile,
  clearBirthInfo,
  getOverview,
  getNotificationSettings,
  replaceNotificationSettings,
};
