const crypto = require("node:crypto");
const cmsService = require("#services/cms.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

function computeCmsEtag(data) {
  const hash = crypto
    .createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex")
    .slice(0, 16);
  return `W/"${hash}"`;
}

function sendCachedPublicCms(req, res, data, message) {
  const etag = computeCmsEtag(data);
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.setHeader("ETag", etag);

  const incomingEtag = req.get("if-none-match");
  if (incomingEtag && incomingEtag.trim() === etag) {
    return res.status(304).end();
  }

  return sendSuccess(res, {
    statusCode: 200,
    data,
    message,
  });
}

const listPublicPrayers = asyncHandler(async (req, res) => {
  const data = await cmsService.getPublicPrayers(req.query);
  return sendCachedPublicCms(req, res, data, "Lấy danh sách Văn khấn công khai thành công");
});

const getPublicPrayerBySlug = asyncHandler(async (req, res) => {
  const data = await cmsService.getPublicPrayerBySlug(req.params.slug);
  return sendCachedPublicCms(req, res, data, "Lấy chi tiết bài Văn khấn thành công");
});

const listPublicFigures = asyncHandler(async (req, res) => {
  const data = await cmsService.getPublicFigures(req.query);
  return sendCachedPublicCms(req, res, data, "Lấy danh sách Danh nhân công khai thành công");
});

const getPublicFigureBySlug = asyncHandler(async (req, res) => {
  const data = await cmsService.getPublicFigureBySlug(req.params.slug);
  return sendCachedPublicCms(req, res, data, "Lấy chi tiết Danh nhân thành công");
});

const listPublicHolidays = asyncHandler(async (req, res) => {
  const data = await cmsService.getPublicHolidays(req.query);
  return sendCachedPublicCms(req, res, data, "Lấy danh sách Ngày lễ / Sự kiện công khai thành công");
});

module.exports = {
  listPublicPrayers,
  getPublicPrayerBySlug,
  listPublicFigures,
  getPublicFigureBySlug,
  listPublicHolidays,
};
