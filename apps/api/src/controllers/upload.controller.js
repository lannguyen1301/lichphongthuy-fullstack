const uploadService = require("#services/upload.service.js");
const storageService = require("#services/storage.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

// userId luôn lấy từ JWT (req.user.id); ảnh đã được middleware kiểm định nằm ở req.uploadedImage
const uploadAvatar = asyncHandler(async (req, res) => {
  const data = await uploadService.saveAvatar(req.user.id, req.uploadedImage);
  await storageService.syncUploadedImageIfRemote(data, req.uploadedImage);
  return sendSuccess(res, { data, message: "Cập nhật ảnh đại diện thành công" });
});

const deleteAvatar = asyncHandler(async (req, res) => {
  const data = await uploadService.deleteAvatar(req.user.id);
  return sendSuccess(res, { data, message: "Đã gỡ ảnh đại diện" });
});

const listFloorplans = asyncHandler(async (req, res) => {
  const data = await uploadService.listFloorplans(req.user.id);
  return sendSuccess(res, { data, message: "Lấy danh sách ảnh mặt bằng thành công" });
});

const uploadFloorplan = asyncHandler(async (req, res) => {
  const data = await uploadService.saveFloorplan(req.user.id, req.uploadedImage);
  await storageService.syncUploadedImageIfRemote(data, req.uploadedImage);
  return sendSuccess(res, {
    statusCode: 201,
    data,
    message: "Tải ảnh mặt bằng thành công",
  });
});

const deleteFloorplan = asyncHandler(async (req, res) => {
  const data = await uploadService.deleteFloorplan(req.user.id, req.params.fileName);
  if (storageService.isR2Enabled() && req.params.fileName) {
    await storageService
      .deleteObject(`uploads/floorplans/${req.user.id}/${req.params.fileName}`)
      .catch(() => null);
  }
  return sendSuccess(res, { data, message: "Đã xóa ảnh mặt bằng" });
});

module.exports = {
  uploadAvatar,
  deleteAvatar,
  listFloorplans,
  uploadFloorplan,
  deleteFloorplan,
};
