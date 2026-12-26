const readingService = require("#services/reading.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await readingService.listReadings(req.user.id, req.query);
  return sendSuccess(res, {
    data: { items },
    message: "Lấy danh sách lịch sử tra cứu thành công",
    meta,
  });
});

const stats = asyncHandler(async (req, res) => {
  const data = await readingService.getStats(req.user.id);
  return sendSuccess(res, {
    data,
    message: "Lấy thống kê lịch sử tra cứu thành công",
  });
});

const getOne = asyncHandler(async (req, res) => {
  const data = await readingService.getReading(req.user.id, req.params.id);
  return sendSuccess(res, {
    data,
    message: "Lấy chi tiết bản ghi tra cứu thành công",
  });
});

const create = asyncHandler(async (req, res) => {
  const data = await readingService.createReading(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    data,
    message: "Lưu kết quả tra cứu thành công",
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await readingService.updateReading(req.user.id, req.params.id, req.body);
  return sendSuccess(res, {
    data,
    message: "Cập nhật bản ghi lịch sử tra cứu thành công",
  });
});

const remove = asyncHandler(async (req, res) => {
  const data = await readingService.deleteReading(req.user.id, req.params.id);
  return sendSuccess(res, {
    data,
    message: "Đã xóa bản ghi lịch sử tra cứu",
  });
});

module.exports = {
  list,
  stats,
  getOne,
  create,
  update,
  remove,
};
