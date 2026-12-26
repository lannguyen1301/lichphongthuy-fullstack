import { resolveErrorMessage } from "@/utils/errorMessages.js";

const NON_FIELD_SEGMENTS = new Set(["body", "query", "params"]);

/**
 * Gắn lỗi trả về từ Backend (meta.errors[{ field, issue }] hoặc mã lỗi nghiệp vụ)
 * trực tiếp vào các trường của react-hook-form qua `setError`.
 *
 * @param {any} error - Lỗi chuẩn hóa từ RTK Query / HttpClientError
 * @param {(name: string, error: { type: string, message: string }) => void} setError
 * @param {string[]} [knownFields=[]] - Danh sách tên field có mặt trên form hiện tại
 * @returns {{ hasFieldErrors: boolean, formMessage: string | null }}
 */
export function applyServerErrors(error, setError, knownFields = []) {
  if (!error) {
    return { hasFieldErrors: false, formMessage: null };
  }

  const allowedSet = Array.isArray(knownFields) && knownFields.length > 0 ? new Set(knownFields) : null;
  const canMapField = (field) => Boolean(field) && !NON_FIELD_SEGMENTS.has(field) && (!allowedSet || allowedSet.has(field));

  let mappedCount = 0;
  const unmappedIssues = [];

  // 1. Ánh xạ đặc thù cho mã nghiệp vụ trùng email khi đăng ký
  if (error.code === "EMAIL_ALREADY_EXISTS" && canMapField("email") && typeof setError === "function") {
    const msg = resolveErrorMessage(error);
    setError("email", { type: "server", message: msg });
    return { hasFieldErrors: true, formMessage: null };
  }

  // 2. Đọc từ fieldErrors đã chuẩn hóa hoặc mảng details [{ field, issue }]
  const rawDetails = Array.isArray(error.details) ? error.details : [];
  if (rawDetails.length > 0) {
    const seenFields = new Set();
    for (const item of rawDetails) {
      if (!item || typeof item !== "object") continue;
      const field = typeof item.field === "string" ? item.field.trim() : "";
      const issue = typeof item.issue === "string" ? item.issue.trim() : "";
      if (!issue) continue;

      if (canMapField(field) && typeof setError === "function") {
        if (!seenFields.has(field)) {
          setError(field, { type: "server", message: issue });
          seenFields.add(field);
          mappedCount += 1;
        }
      } else {
        unmappedIssues.push(issue);
      }
    }
  } else if (error.fieldErrors && typeof error.fieldErrors === "object") {
    for (const [field, issue] of Object.entries(error.fieldErrors)) {
      if (!issue) continue;
      if (canMapField(field) && typeof setError === "function") {
        setError(field, { type: "server", message: String(issue) });
        mappedCount += 1;
      } else {
        unmappedIssues.push(String(issue));
      }
    }
  }

  if (Array.isArray(error.formErrors)) {
    for (const formIssue of error.formErrors) {
      if (formIssue && !unmappedIssues.includes(formIssue)) {
        unmappedIssues.push(formIssue);
      }
    }
  }

  if (unmappedIssues.length > 0) {
    return {
      hasFieldErrors: mappedCount > 0,
      formMessage: unmappedIssues.join(". "),
    };
  }

  if (mappedCount > 0) {
    return {
      hasFieldErrors: true,
      formMessage: null,
    };
  }

  return {
    hasFieldErrors: false,
    formMessage: resolveErrorMessage(error),
  };
}

export default applyServerErrors;
