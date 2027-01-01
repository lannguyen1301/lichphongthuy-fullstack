const cmsService = require("#services/cms.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { resolveClientIp } = require("#utils/clientIp.js");
const { sendSuccess } = require("#utils/response.js");

function setAdminNoStore(res) {
  res.setHeader("Cache-Control", "no-store");
}

// ============================= PRAYERS =============================

const listPrayers = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const { items, meta } = await cmsService.listAdminPrayers(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    data: { items },
    message: "Lấy danh sách Văn khấn CMS thành công",
    meta,
  });
});

const createPrayer = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.createAdminPrayer({
    payload: req.body,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 201,
    data,
    message: "Đã lưu & làm mới trang công khai",
  });
});

const updatePrayer = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.updateAdminPrayer({
    id: req.params.id,
    patch: req.body,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Đã lưu & làm mới trang công khai",
  });
});

const deletePrayer = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.deleteAdminPrayer({
    id: req.params.id,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Đã xóa bài văn khấn & làm mới trang công khai",
  });
});

// ============================= FIGURES =============================

const listFigures = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const { items, meta } = await cmsService.listAdminFigures(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    data: { items },
    message: "Lấy danh sách Danh nhân CMS thành công",
    meta,
  });
});

const createFigure = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.createAdminFigure({
    payload: req.body,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 201,
    data,
    message: "Đã lưu & làm mới trang công khai",
  });
});

const updateFigure = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.updateAdminFigure({
    id: req.params.id,
    patch: req.body,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Đã lưu & làm mới trang công khai",
  });
});

const deleteFigure = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.deleteAdminFigure({
    id: req.params.id,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Đã xóa hồ sơ danh nhân & làm mới trang công khai",
  });
});

// ============================= HOLIDAYS =============================

const listHolidays = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const { items, meta } = await cmsService.listAdminHolidays(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    data: { items },
    message: "Lấy danh sách Ngày lễ / Sự kiện CMS thành công",
    meta,
  });
});

const createHoliday = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.createAdminHoliday({
    payload: req.body,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 201,
    data,
    message: "Đã lưu & làm mới trang công khai",
  });
});

const updateHoliday = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.updateAdminHoliday({
    id: req.params.id,
    patch: req.body,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Đã lưu & làm mới trang công khai",
  });
});

const deleteHoliday = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.deleteAdminHoliday({
    id: req.params.id,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: "Đã xóa ngày lễ / sự kiện & làm mới trang công khai",
  });
});

// ============================= IMPORT DEFAULTS =============================

const importDefaults = asyncHandler(async (req, res) => {
  setAdminNoStore(res);
  const data = await cmsService.importDefaults({
    types: req.body?.types,
    actor: req.user,
    ip: resolveClientIp(req),
  });
  return sendSuccess(res, {
    statusCode: 200,
    data,
    message: `Đồng bộ dữ liệu gốc hoàn tất: thêm mới ${data.created}, bỏ qua ${data.skipped} mục đã có.`,
  });
});

module.exports = {
  listPrayers,
  createPrayer,
  updatePrayer,
  deletePrayer,
  listFigures,
  createFigure,
  updateFigure,
  deleteFigure,
  listHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  importDefaults,
};
