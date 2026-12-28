const kymonService = require("#services/kymon.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

const chart = asyncHandler(async (req, res) => {
  const data = await kymonService.buildKyMonChart(req.body);
  return sendSuccess(res, {
    data,
    message: "Lập bàn Thời Gia Kỳ Môn Độn Giáp thành công",
  });
});

const purpose = asyncHandler(async (req, res) => {
  const data = await kymonService.analyzeKyMonPurpose(req.body);
  return sendSuccess(res, {
    data,
    message: "Phân tích Dụng Thần sự việc Kỳ Môn thành công",
  });
});

const matchPhone = asyncHandler(async (req, res) => {
  const data = await kymonService.matchKyMonPhone(req.body);
  return sendSuccess(res, {
    data,
    message: "Đối chiếu số điện thoại trên bàn Kỳ Môn thành công",
  });
});

module.exports = {
  chart,
  purpose,
  matchPhone,
};
