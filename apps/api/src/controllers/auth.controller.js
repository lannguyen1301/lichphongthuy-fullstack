const authService = require("#services/auth.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

function extractClientMeta(req) {
  const rawUa = req.get("user-agent") || "";
  const rawIp = req.ip || req.socket?.remoteAddress || "";
  return {
    userAgent: rawUa ? rawUa.slice(0, 500) : null,
    ipAddress: rawIp ? rawIp.slice(0, 64) : null,
  };
}

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body, extractClientMeta(req));
  return sendSuccess(res, {
    statusCode: 201,
    data: result,
    message: "Đăng ký tài khoản thành công",
  });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, extractClientMeta(req));
  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Đăng nhập thành công",
  });
});

const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refresh(req.body, extractClientMeta(req));
  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Làm mới phiên đăng nhập thành công",
  });
});

const logout = asyncHandler(async (req, res) => {
  await authService.logout({
    refreshToken: req.body.refreshToken,
    authorizationHeader: req.get("authorization") || null,
  });
  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message: "Đăng xuất thành công",
  });
});

const logoutAll = asyncHandler(async (req, res) => {
  const result = await authService.logoutAll({
    userId: req.user.id,
    currentJti: req.user.jti,
    currentExp: req.user.exp,
  });
  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Đã đăng xuất khỏi tất cả thiết bị",
  });
});

const getMe = asyncHandler(async (req, res) => {
  const result = await authService.getMe(req.user.id);
  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Lấy thông tin tài khoản thành công",
  });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  logoutAll,
  getMe,
};
