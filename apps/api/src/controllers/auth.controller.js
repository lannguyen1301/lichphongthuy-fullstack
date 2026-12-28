const authService = require("#services/auth.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { resolveClientIp } = require("#utils/clientIp.js");
const { sendSuccess } = require("#utils/response.js");

function extractClientMeta(req) {
  const rawUa = req.get("user-agent") || "";
  const resolvedIp = resolveClientIp(req);
  const rawIp = resolvedIp === "unknown" ? "" : resolvedIp;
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

const verifyEmail = asyncHandler(async (req, res) => {
  const result = await authService.verifyEmail(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Xác thực địa chỉ email thành công",
  });
});

const resendVerification = asyncHandler(async (req, res) => {
  await authService.resendVerificationEmail(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message:
      "Nếu email tồn tại và chưa xác thực, liên kết xác thực mới đã được gửi vào hộp thư của bạn",
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    data: null,
    message:
      "Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi vào hộp thư của bạn",
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPassword(req.body);
  return sendSuccess(res, {
    statusCode: 200,
    data: result,
    message: "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới",
  });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  logoutAll,
  getMe,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
};
