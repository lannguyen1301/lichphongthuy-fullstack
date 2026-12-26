const ApiError = require("#utils/ApiError.js");

/**
 * Middleware chuẩn hóa Validate & Sanitize đầu vào (body, query, params) bằng Zod.
 * - Tự động loại bỏ field lạ (strip) chống Mass Assignment.
 * - Gán lại dữ liệu đã chuẩn hóa (trim, lowercase, default) vào req[segment].
 * - Gom toàn bộ lỗi về chuẩn 400 VALIDATION_ERROR với meta.errors = [{ field, issue }].
 *
 * @param {{ body?: import('zod').ZodTypeAny, query?: import('zod').ZodTypeAny, params?: import('zod').ZodTypeAny }} schemas
 */
function validate(schemas = {}) {
  const segments = ["params", "query", "body"];

  return function validationMiddleware(req, _res, next) {
    const errors = [];

    for (const segment of segments) {
      const schema = schemas[segment];
      if (!schema) continue;

      const parsed = schema.safeParse(req[segment] ?? {});
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const pathStr = issue.path.length > 0 ? issue.path.join(".") : segment;
          errors.push({
            field: pathStr,
            issue: issue.message,
          });
        }
      } else {
        req[segment] = parsed.data;
      }
    }

    if (errors.length > 0) {
      return next(
        ApiError.badRequest("Dữ liệu đầu vào không hợp lệ", {
          code: "VALIDATION_ERROR",
          errors,
        })
      );
    }

    return next();
  };
}

module.exports = validate;
