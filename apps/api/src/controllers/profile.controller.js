const profileService = require("#services/profile.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

// Luôn lấy userId từ JWT (req.user.id), không bao giờ từ body / query / params
const getProfile = asyncHandler(async (req, res) => {
  const data = await profileService.getProfile(req.user.id);
  return sendSuccess(res, { data, message: "Lấy hồ sơ bản mệnh thành công" });
});

const updateProfile = asyncHandler(async (req, res) => {
  const data = await profileService.updateProfile(req.user.id, req.body);
  return sendSuccess(res, { data, message: "Cập nhật hồ sơ bản mệnh thành công" });
});

const clearBirthInfo = asyncHandler(async (req, res) => {
  const data = await profileService.clearBirthInfo(req.user.id);
  return sendSuccess(res, { data, message: "Đã xóa thông tin bản mệnh" });
});

const getOverview = asyncHandler(async (req, res) => {
  const data = await profileService.getOverview(req.user.id);
  return sendSuccess(res, { data, message: "Lấy tổng quan hồ sơ thành công" });
});

const getNotificationSettings = asyncHandler(async (req, res) => {
  const data = await profileService.getNotificationSettings(req.user.id);
  return sendSuccess(res, { data, message: "Lấy cấu hình thông báo thành công" });
});

const replaceNotificationSettings = asyncHandler(async (req, res) => {
  const data = await profileService.replaceNotificationSettings(req.user.id, req.body);
  return sendSuccess(res, { data, message: "Cập nhật cấu hình thông báo thành công" });
});

module.exports = {
  getProfile,
  updateProfile,
  clearBirthInfo,
  getOverview,
  getNotificationSettings,
  replaceNotificationSettings,
};
