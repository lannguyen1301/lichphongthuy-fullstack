const simService = require("#services/sim.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

const analyze = asyncHandler(async (req, res) => {
  const authUserId = req.user?.id ?? null;
  const data = await simService.analyzeSim(req.body, authUserId);
  return sendSuccess(res, {
    data,
    message: "Phân tích phong thủy số điện thoại thành công",
  });
});

const compare = asyncHandler(async (req, res) => {
  const authUserId = req.user?.id ?? null;
  const data = await simService.compareSim(req.body, authUserId);
  return sendSuccess(res, {
    data,
    message: "Đối chiếu hai số điện thoại thành công",
  });
});

module.exports = {
  analyze,
  compare,
};
