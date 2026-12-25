/**
 * Bọc hàm async controller/middleware để tự động chuyển Promise rejection sang errorHandler
 */
function asyncHandler(fn) {
  return function wrappedAsyncHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
