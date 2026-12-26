const familyMemberService = require("#services/familyMember.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await familyMemberService.listMembers(req.user.id, req.query);
  return sendSuccess(res, {
    data: { items },
    message: "Lấy danh sách hồ sơ người thân thành công",
    meta,
  });
});

const stats = asyncHandler(async (req, res) => {
  const data = await familyMemberService.getStats(req.user.id);
  return sendSuccess(res, { data, message: "Lấy thống kê người thân thành công" });
});

const getOne = asyncHandler(async (req, res) => {
  const data = await familyMemberService.getMember(req.user.id, req.params.id);
  return sendSuccess(res, { data, message: "Lấy hồ sơ người thân thành công" });
});

const create = asyncHandler(async (req, res) => {
  const data = await familyMemberService.createMember(req.user.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    data,
    message: "Thêm hồ sơ người thân thành công",
  });
});

const update = asyncHandler(async (req, res) => {
  const data = await familyMemberService.updateMember(req.user.id, req.params.id, req.body);
  return sendSuccess(res, { data, message: "Cập nhật hồ sơ người thân thành công" });
});

const remove = asyncHandler(async (req, res) => {
  const data = await familyMemberService.deleteMember(req.user.id, req.params.id);
  return sendSuccess(res, { data, message: "Đã xóa hồ sơ người thân" });
});

module.exports = { list, stats, getOne, create, update, remove };
