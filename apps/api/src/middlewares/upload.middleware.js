const multer = require("multer");
const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const { assertDeclaredTypeAllowed, inspectImage } = require("#utils/fileSignature.js");

const UPLOAD_FIELD_NAME = "file";

/**
 * Tạo cặp middleware [multer(memoryStorage) , kiểm định Magic Bytes] cho upload 1 ảnh.
 * - memoryStorage: file KHÔNG chạm đĩa cho tới khi vượt qua toàn bộ kiểm định (fileSignature).
 * - limits: đúng 1 file, tối đa 4 field text, dung lượng theo từng loại (413 FILE_TOO_LARGE).
 * - Sau middleware: `req.uploadedImage = { buffer, mime, ext, width, height, size }`.
 *
 * @param {{ kind: "avatar"|"floorplan", maxBytes: number }} options
 */
function createImageUpload({ kind, maxBytes }) {
  const parser = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxBytes,
      files: 1,
      fields: 4,
      fieldSize: 1024,
      parts: 6,
    },
    fileFilter(_req, file, cb) {
      try {
        assertDeclaredTypeAllowed({ originalName: file.originalname, mimeType: file.mimetype });
        cb(null, true);
      } catch (err) {
        cb(err);
      }
    },
  }).single(UPLOAD_FIELD_NAME);

  function verifySignature(req, _res, next) {
    try {
      if (!req.file) {
        throw ApiError.badRequest(
          `Thiếu tệp ảnh, hãy gửi multipart/form-data với trường "${UPLOAD_FIELD_NAME}"`,
          { code: "FILE_REQUIRED" }
        );
      }

      const info = inspectImage(req.file.buffer, {
        kind,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
      });

      req.uploadedImage = {
        buffer: req.file.buffer,
        size: req.file.size,
        mime: info.mime,
        ext: info.ext,
        width: info.width,
        height: info.height,
      };
      // Không giữ tham chiếu originalname: tên file lưu đĩa luôn là <uuid>.<ext> theo Magic Bytes
      req.file = undefined;
      return next();
    } catch (err) {
      return next(err);
    }
  }

  return [parser, verifySignature];
}

const avatarUpload = createImageUpload({
  kind: "avatar",
  maxBytes: env.upload.avatarMaxBytes,
});

const floorplanUpload = createImageUpload({
  kind: "floorplan",
  maxBytes: env.upload.floorplanMaxBytes,
});

module.exports = {
  UPLOAD_FIELD_NAME,
  createImageUpload,
  avatarUpload,
  floorplanUpload,
};
