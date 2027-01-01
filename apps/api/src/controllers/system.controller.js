const crypto = require("node:crypto");
const systemSettingService = require("#services/systemSetting.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

function computePublicConfigEtag(data) {
  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex")
    .slice(0, 16);
  return `W/"${hash}"`;
}

/**
 * GET /api/v1/system/public-config — Cấu hình công khai nhẹ cho toàn site
 * (công tắc AI & Banner thông báo khẩn). Tuyệt đối không lộ thông tin nhạy cảm.
 * Dùng bộ đệm RAM ngắn hạn phía server (tự xóa ngay khi Admin cập nhật) kết hợp
 * ETag + `max-age=0, must-revalidate` để trả 304 cực nhẹ nhưng vẫn cập nhật tức thì khi bật/tắt Banner.
 */
const getPublicConfig = asyncHandler(async (req, res) => {
  const data = await systemSettingService.getPublicConfig();
  const etag = computePublicConfigEtag(data);

  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.setHeader("ETag", etag);

  const incomingEtag = req.get("if-none-match");
  if (incomingEtag && incomingEtag.trim() === etag) {
    return res.status(304).end();
  }

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Lấy cấu hình hệ thống công khai thành công",
  });
});

module.exports = {
  getPublicConfig,
};
