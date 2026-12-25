const ApiError = require("#utils/ApiError.js");

function notFoundHandler(req, _res, next) {
  next(
    ApiError.notFound(`Không tìm thấy endpoint: ${req.method} ${req.originalUrl}`, {
      code: "ROUTE_NOT_FOUND",
    })
  );
}

module.exports = notFoundHandler;
