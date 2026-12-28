const ApiError = require("#utils/ApiError.js");

function notFoundHandler(req, _res, next) {
  const safePath = `${req.baseUrl || ""}${req.path || "/"}` || "/";
  next(
    ApiError.notFound(`Không tìm thấy endpoint: ${req.method} ${safePath}`, {
      code: "ROUTE_NOT_FOUND",
    })
  );
}

module.exports = notFoundHandler;
