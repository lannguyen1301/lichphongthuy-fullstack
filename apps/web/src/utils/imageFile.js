import { UPLOAD_LIMITS } from "@/config/env.js";

const MB = 1024 * 1024;

/**
 * Kiểm tra nhanh tệp ảnh phía client (UX): loại MIME khai báo + dung lượng.
 * Đây chỉ là lớp tiện lợi — Backend mới là nơi kiểm định Magic Bytes & kích thước pixel thật.
 * @param {File | null | undefined} file
 * @param {number} maxBytes
 * @returns {string} thông báo lỗi tiếng Việt, rỗng nếu hợp lệ
 */
export function validateImageFile(file, maxBytes) {
  if (!file) return "Vui lòng chọn một tệp ảnh.";
  if (!file.size) return "Tệp ảnh rỗng (0 byte).";
  if (!UPLOAD_LIMITS.allowedMimeTypes.includes(file.type)) {
    return "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP (không hỗ trợ SVG, GIF, HTML...).";
  }
  if (file.size > maxBytes) {
    return `Ảnh vượt quá ${Math.round((maxBytes / MB) * 10) / 10}MB cho phép (ảnh của bạn ${
      Math.round((file.size / MB) * 10) / 10
    }MB).`;
  }
  return "";
}

export default validateImageFile;
