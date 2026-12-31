import { resolveErrorMessage } from "@/utils/errorMessages.js";

const NON_FIELD_SEGMENTS = new Set(["body", "query", "params"]);

/**
 * Chuẩn hóa mọi dạng lỗi từ fetchBaseQuery (FETCH_ERROR, TIMEOUT_ERROR, PARSING_ERROR, HTTP 4xx/5xx)
 * về cấu trúc phẳng thống nhất khớp envelope `{ success: false, message, meta: { code, errors } }` của apps/api.
 */
export function normalizeRtkError(rawError) {
  if (!rawError) {
    return {
      isNormalized: true,
      status: 0,
      code: "UNKNOWN_ERROR",
      message: "Đã xảy ra lỗi không xác định.",
      details: null,
      fieldErrors: {},
      formErrors: [],
    };
  }

  if (rawError.isNormalized) {
    return rawError;
  }

  if (rawError.status === "FETCH_ERROR") {
    return {
      isNormalized: true,
      status: 0,
      code: "API_UNREACHABLE",
      message: resolveErrorMessage({ code: "API_UNREACHABLE" }),
      details: null,
      fieldErrors: {},
      formErrors: [],
    };
  }

  if (rawError.status === "TIMEOUT_ERROR") {
    return {
      isNormalized: true,
      status: 408,
      code: "REQUEST_TIMEOUT",
      message: resolveErrorMessage({ code: "REQUEST_TIMEOUT" }),
      details: null,
      fieldErrors: {},
      formErrors: [],
    };
  }

  if (rawError.status === "ABORT_ERROR") {
    return {
      isNormalized: true,
      status: 408,
      code: "REQUEST_ABORTED",
      message: resolveErrorMessage({ code: "REQUEST_ABORTED" }),
      details: null,
      fieldErrors: {},
      formErrors: [],
    };
  }

  if (rawError.status === "PARSING_ERROR") {
    const httpStatus = Number(rawError.originalStatus) || 500;
    return {
      isNormalized: true,
      status: httpStatus,
      code: `HTTP_${httpStatus}`,
      message: "Phản hồi từ máy chủ không đúng định dạng JSON.",
      details: null,
      fieldErrors: {},
      formErrors: [],
    };
  }

  const numericStatus = typeof rawError.status === "number" ? rawError.status : 500;
  const body = rawError.data && typeof rawError.data === "object" ? rawError.data : {};
  const code =
    body?.meta?.code || body?.error?.code || body?.code || `HTTP_${numericStatus}`;
  const details = Array.isArray(body?.meta?.errors)
    ? body.meta.errors
    : Array.isArray(body?.error?.details)
      ? body.error.details
      : null;

  const fieldErrors = {};
  const formErrors = [];

  if (Array.isArray(details)) {
    for (const entry of details) {
      if (!entry || typeof entry !== "object") continue;
      const field = typeof entry.field === "string" ? entry.field.trim() : "";
      const issue = typeof entry.issue === "string" ? entry.issue.trim() : "";
      if (!issue) continue;

      if (!field || NON_FIELD_SEGMENTS.has(field)) {
        formErrors.push(issue);
      } else if (!fieldErrors[field]) {
        fieldErrors[field] = issue;
      }
    }
  }

  const rawMessage = typeof body?.message === "string" ? body.message.trim() : "";
  const message =
    code === "VALIDATION_ERROR" && formErrors.length > 0
      ? formErrors.join(". ")
      : resolveErrorMessage({
          code,
          message: rawMessage,
          formErrors,
        });

  return {
    isNormalized: true,
    status: numericStatus,
    code,
    message,
    details,
    fieldErrors,
    formErrors,
  };
}

/**
 * Chuyển lỗi chuẩn hóa từ RTK Query thành đối tượng `Error` thực thụ
 * để tương thích hoàn toàn với các nơi gọi `await useAuth().login(...)` bằng try/catch.
 */
export function toClientError(errInput) {
  if (errInput instanceof Error) {
    return errInput;
  }
  const normalized = normalizeRtkError(errInput);
  const err = new Error(normalized.message);
  err.name = "ApiClientError";
  err.status = normalized.status;
  err.code = normalized.code;
  err.details = normalized.details;
  err.fieldErrors = normalized.fieldErrors;
  err.formErrors = normalized.formErrors;
  return err;
}

export default normalizeRtkError;
