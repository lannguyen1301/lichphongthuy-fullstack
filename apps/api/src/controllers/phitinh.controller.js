const phitinhService = require("#services/phitinh.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

const timeChart = asyncHandler(async (req, res) => {
  const authUserId = req.user?.id ?? null;
  const data = await phitinhService.buildTimeChart(req.body, authUserId);
  return sendSuccess(res, {
    data,
    message: "Lập bảng Thời Không Phi Tinh thành công",
  });
});

const houseChart = asyncHandler(async (req, res) => {
  const authUserId = req.user?.id ?? null;
  const data = await phitinhService.buildHouseChart(req.body, authUserId);
  return sendSuccess(res, {
    data,
    message: "Lập Tinh Bàn Nhà Ở Huyền Không thành công",
  });
});

module.exports = {
  timeChart,
  houseChart,
};
