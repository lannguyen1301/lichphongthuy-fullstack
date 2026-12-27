/**
 * Mẫu đường dẫn upload dùng chung cho Service / Validation / Static guard.
 * Chỉ gồm regex thuần (không phụ thuộc DB hay env) để import ở mọi tầng mà không gây vòng lặp.
 */
const UUID_PATTERN = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const IMAGE_EXT_PATTERN = "(?:jpg|png|webp)";

const UUID_REGEX = new RegExp(`^${UUID_PATTERN}$`);

/** Tên file chuẩn do hệ thống sinh: <uuid>.(jpg|png|webp) */
const STORED_FILE_NAME_REGEX = new RegExp(`^${UUID_PATTERN}\\.${IMAGE_EXT_PATTERN}$`);

/** /uploads/avatars/<uuid>.<ext> (capture 1 = tên file) */
const AVATAR_URL_REGEX = new RegExp(`^/uploads/avatars/(${UUID_PATTERN}\\.${IMAGE_EXT_PATTERN})$`);

/** /uploads/floorplans/<userId>/<uuid>.<ext> — chỉ kiểm tra hình dạng, chưa kiểm tra chủ sở hữu */
const FLOORPLAN_URL_SHAPE_REGEX = new RegExp(
  `^/uploads/floorplans/${UUID_PATTERN}/${UUID_PATTERN}\\.${IMAGE_EXT_PATTERN}$`
);

/** Đường dẫn tương đối bên trong thư mục gốc upload mà static server được phép phục vụ */
const SERVABLE_UPLOAD_PATH_REGEX = new RegExp(
  `^/(?:avatars/${UUID_PATTERN}|floorplans/${UUID_PATTERN}/${UUID_PATTERN})\\.${IMAGE_EXT_PATTERN}$`
);

module.exports = {
  UUID_PATTERN,
  IMAGE_EXT_PATTERN,
  UUID_REGEX,
  STORED_FILE_NAME_REGEX,
  AVATAR_URL_REGEX,
  FLOORPLAN_URL_SHAPE_REGEX,
  SERVABLE_UPLOAD_PATH_REGEX,
};
