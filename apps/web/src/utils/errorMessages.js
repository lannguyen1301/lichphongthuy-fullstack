/**
 * Bảng ánh xạ mã lỗi chuẩn từ Backend (meta.code) sang thông điệp tiếng Việt thân thiện.
 */
export const ERROR_CODE_MESSAGES = Object.freeze({
  INVALID_CREDENTIALS: "Email hoặc mật khẩu không chính xác.",
  EMAIL_ALREADY_EXISTS: "Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.",
  VALIDATION_ERROR: "Vui lòng kiểm tra lại các trường thông tin chưa hợp lệ.",
  AUTH_HEADER_MISSING: "Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại.",
  AUTH_SCHEME_INVALID: "Định dạng xác thực không hợp lệ, vui lòng đăng nhập lại.",
  AUTH_REQUIRED: "Vui lòng đăng nhập để tiếp tục sử dụng tính năng này.",
  INSUFFICIENT_PERMISSIONS: "Bạn không có quyền truy cập tài nguyên này.",
  ACCOUNT_SUSPENDED:
    "Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên để được hỗ trợ.",
  ADMIN_SELF_SUSPEND_FORBIDDEN: "Bạn không thể tự khóa tài khoản quản trị của chính mình.",
  ACCESS_TOKEN_EXPIRED: "Phiên truy cập đã hết hạn, hệ thống đang làm mới phiên...",
  ACCESS_TOKEN_INVALID: "Phiên đăng nhập không còn hợp lệ, vui lòng đăng nhập lại.",
  ACCESS_TOKEN_REVOKED: "Phiên đăng nhập đã được đăng xuất trước đó.",
  REFRESH_TOKEN_INVALID: "Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại.",
  REFRESH_TOKEN_REVOKED: "Phiên đăng nhập đã bị thu hồi, vui lòng đăng nhập lại.",
  REFRESH_TOKEN_EXPIRED: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.",
  REFRESH_TOKEN_REUSED:
    "Phát hiện xung đột phiên đăng nhập bất thường. Toàn bộ phiên đã được thu hồi để bảo vệ tài khoản.",
  USER_NOT_FOUND: "Không tìm thấy tài khoản người dùng hoặc tài khoản không còn hiệu lực.",
  VERIFICATION_TOKEN_INVALID: "Liên kết xác thực email không hợp lệ hoặc không tồn tại.",
  VERIFICATION_TOKEN_USED: "Liên kết xác thực email này đã được sử dụng hoặc đã được thay thế.",
  VERIFICATION_TOKEN_EXPIRED: "Liên kết xác thực email đã hết hạn. Vui lòng yêu cầu gửi lại email mới.",
  RESET_TOKEN_INVALID: "Liên kết đặt lại mật khẩu không hợp lệ hoặc không tồn tại.",
  RESET_TOKEN_USED: "Liên kết đặt lại mật khẩu này đã được sử dụng hoặc đã bị thay thế.",
  RESET_TOKEN_EXPIRED: "Liên kết đặt lại mật khẩu đã hết hạn. Vui lòng gửi yêu cầu mới.",
  FAMILY_MEMBER_NOT_FOUND: "Không tìm thấy hồ sơ người thân này (có thể đã bị xóa).",
  FAMILY_MEMBER_LIMIT_REACHED: "Mỗi tài khoản chỉ được lưu tối đa 20 hồ sơ người thân.",
  INVALID_PHONE_NUMBER:
    "Số điện thoại không hợp lệ. Vui lòng nhập đủ 10 số di động Việt Nam (hoặc +84) hay 4–6 số đuôi.",
  DUPLICATE_COMPARE_PHONES: "Hai số điện thoại đối chiếu không được trùng nhau.",
  PROFILE_BIRTHDATE_MISSING:
    "Hồ sơ bản mệnh của bạn chưa có ngày sinh. Vui lòng cập nhật tại Hồ sơ Bản mệnh hoặc chọn Nhập nhanh ngày sinh.",
  READING_NOT_FOUND: "Không tìm thấy bản ghi lịch sử tra cứu này (có thể đã bị xóa).",
  READING_LIMIT_REACHED:
    "Mỗi tài khoản chỉ được lưu tối đa 100 bản ghi lịch sử tra cứu. Vui lòng xóa bớt bản ghi cũ.",
  PINNED_READING_LIMIT_REACHED:
    "Mỗi tài khoản chỉ được ghim tối đa 20 bản ghi yêu thích.",
  UNSUPPORTED_READING_FEATURE: "Công cụ này hiện chưa hỗ trợ lưu kết quả tự động.",
  TRANSACTION_CONFLICT: "Hệ thống đang xử lý đồng thời, vui lòng thử lại sau giây lát.",
  FILE_TOO_LARGE: "Tệp ảnh vượt quá dung lượng tối đa cho phép.",
  UNSUPPORTED_MEDIA_TYPE: "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP hợp lệ.",
  BLOCKED_FILE_EXTENSION: "Đuôi tệp này bị chặn vì lý do bảo mật. Hãy dùng ảnh JPEG, PNG hoặc WebP.",
  ACTIVE_CONTENT_DETECTED: "Tệp ảnh chứa nội dung không an toàn nên đã bị từ chối.",
  IMAGE_TOO_SMALL: "Ảnh quá nhỏ (tối thiểu 32×32 px).",
  IMAGE_DIMENSIONS_TOO_LARGE: "Ảnh có kích thước pixel quá lớn.",
  IMAGE_CORRUPT: "Tệp ảnh bị lỗi hoặc không đọc được.",
  EMPTY_FILE: "Tệp tải lên rỗng (0 byte).",
  FILE_REQUIRED: "Vui lòng chọn một tệp ảnh để tải lên.",
  FLOORPLAN_LIMIT_REACHED:
    "Bạn đã tải lên tối đa 5 ảnh mặt bằng. Vui lòng xóa bớt một ảnh cũ trước khi tải ảnh mới.",
  FLOORPLAN_NOT_FOUND: "Không tìm thấy ảnh mặt bằng này (có thể đã bị xóa).",
  FLOORPLAN_URL_INVALID: "Ảnh mặt bằng đính kèm không hợp lệ hoặc không thuộc tài khoản của bạn.",
  DB_UNIQUE_VIOLATION: "Dữ liệu này đã tồn tại trong hệ thống.",
  API_UNREACHABLE:
    "Không thể kết nối tới máy chủ (mạng yếu hoặc máy chủ đang khởi động lại). Vui lòng thử lại sau vài giây.",
  NETWORK_ERROR: "Kết nối mạng gián đoạn. Vui lòng kiểm tra đường truyền và thử lại.",
  REQUEST_TIMEOUT:
    "Máy chủ phản hồi quá lâu (có thể đang khởi động lại hoặc mạng yếu). Vui lòng thử lại sau vài giây.",
  REQUEST_ABORTED: "Yêu cầu quá thời gian phản hồi hoặc đã bị hủy.",
  AUTH_RATE_LIMIT_EXCEEDED:
    "Bạn thao tác xác thực quá nhanh. Vui lòng chờ ít phút rồi thử lại.",
  AI_BURST_RATE_LIMIT: "Bạn gửi câu hỏi AI quá nhanh. Vui lòng chờ ít giây rồi thử lại.",
  AI_CONCURRENT_STREAM_LIMIT:
    "Bạn đang có một phiên AI đang trả lời. Vui lòng đợi hoàn tất hoặc bấm 'Dừng tạo'.",
  AI_DAILY_QUOTA_EXCEEDED:
    "Bạn đã dùng hết hạn mức hỏi AI trong ngày hôm nay. Vui lòng quay lại vào ngày mai.",
  AI_UPSTREAM_RATE_LIMIT:
    "Trợ lý AI đang quá tải tạm thời. Vui lòng chờ ít giây rồi thử lại.",
  AI_PROVIDER_ERROR:
    "Dịch vụ Trợ lý AI tạm thời gián đoạn. Vui lòng thử lại sau ít phút.",
  AI_MAINTENANCE_DISABLED:
    "Tính năng Trợ lý AI đang tạm bảo trì. Vui lòng thử lại sau.",
  INTERNAL_SERVER_ERROR: "Máy chủ đang gặp sự cố tạm thời, vui lòng thử lại sau.",
});

const GENERIC_SERVER_MESSAGES = new Set([
  "Dữ liệu đầu vào không hợp lệ",
  "OK",
  "Error",
  "Failed to fetch",
]);

/**
 * Rút thông điệp tiếng Việt rõ ràng từ lỗi RTK Query hoặc HttpClientError.
 * @param {any} error
 * @param {string} [fallback]
 * @returns {string}
 */
export function resolveErrorMessage(error, fallback = "Đã xảy ra lỗi, vui lòng thử lại.") {
  if (!error) return fallback;

  if (typeof error === "string" && error.trim()) {
    return error.trim();
  }

  const code = error?.code || error?.meta?.code || "";
  const rawMessage = typeof error?.message === "string" ? error.message.trim() : "";

  if (Array.isArray(error?.formErrors) && error.formErrors.length > 0) {
    return error.formErrors.join(". ");
  }

  if (
    rawMessage &&
    !GENERIC_SERVER_MESSAGES.has(rawMessage) &&
    !/^Yêu cầu API thất bại/i.test(rawMessage)
  ) {
    return rawMessage;
  }

  if (code && ERROR_CODE_MESSAGES[code]) {
    return ERROR_CODE_MESSAGES[code];
  }

  return rawMessage || fallback;
}

export default resolveErrorMessage;
