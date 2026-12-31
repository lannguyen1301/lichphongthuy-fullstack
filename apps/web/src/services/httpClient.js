import { appConfig } from "@/config/env.js";

const NON_FIELD_SEGMENTS = new Set(["body", "query", "params"]);

function extractFieldErrors(details) {
  const fieldErrors = {};
  const formErrors = [];

  if (!Array.isArray(details)) {
    return { fieldErrors, formErrors };
  }

  for (const item of details) {
    if (!item || typeof item !== "object") continue;
    const field = typeof item.field === "string" ? item.field.trim() : "";
    const issue = typeof item.issue === "string" ? item.issue.trim() : "";
    if (!issue) continue;

    if (!field || NON_FIELD_SEGMENTS.has(field)) {
      formErrors.push(issue);
    } else if (!fieldErrors[field]) {
      fieldErrors[field] = issue;
    }
  }

  return { fieldErrors, formErrors };
}

export class HttpClientError extends Error {
  constructor(
    message,
    { status = 0, code = "NETWORK_ERROR", details = null, fieldErrors = null, formErrors = null } = {}
  ) {
    super(message);
    this.name = "HttpClientError";
    this.status = status;
    this.code = code;
    this.details = details;
    const parsed = extractFieldErrors(details);
    this.fieldErrors = fieldErrors || parsed.fieldErrors;
    this.formErrors = formErrors || parsed.formErrors;
  }
}

function buildUrl(endpoint) {
  if (/^https?:\/\//i.test(endpoint)) {
    return endpoint;
  }
  const normalizedPath = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${appConfig.apiBaseUrl}${normalizedPath}`;
}

async function request(
  endpoint,
  { method = "GET", body, headers = {}, signal, timeoutMs = 20000, fetchImpl } = {}
) {
  const fetcher = fetchImpl || globalThis.fetch;
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  try {
    const finalHeaders = {
      Accept: "application/json",
      ...headers,
    };

    let payloadBody;
    if (body !== undefined && body !== null) {
      finalHeaders["Content-Type"] = "application/json";
      payloadBody = JSON.stringify(body);
    }

    const response = await fetcher(buildUrl(endpoint), {
      method,
      headers: finalHeaders,
      body: payloadBody,
      credentials: "include",
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") || "";
    const json = contentType.includes("application/json")
      ? await response.json().catch(() => null)
      : null;

    if (!response.ok || (json && json.success === false)) {
      const code =
        json?.meta?.code || json?.error?.code || json?.code || `HTTP_${response.status}`;
      const details = json?.meta?.errors ?? json?.error?.details ?? null;
      const { fieldErrors, formErrors } = extractFieldErrors(details);
      const message =
        code === "VALIDATION_ERROR" && formErrors.length > 0
          ? formErrors.join(". ")
          : json?.message || `Yêu cầu API thất bại (HTTP ${response.status})`;

      throw new HttpClientError(message, {
        status: response.status,
        code,
        details,
        fieldErrors,
        formErrors,
      });
    }

    return json ?? { success: true, data: null };
  } catch (err) {
    if (err instanceof HttpClientError) {
      throw err;
    }
    if (err?.name === "AbortError") {
      if (timedOut) {
        throw new HttpClientError(
          "Máy chủ phản hồi quá lâu (có thể đang khởi động lại hoặc mạng yếu). Vui lòng thử lại sau vài giây.",
          {
            status: 408,
            code: "REQUEST_TIMEOUT",
          }
        );
      }
      throw new HttpClientError("Yêu cầu quá thời gian phản hồi hoặc đã bị hủy", {
        status: 408,
        code: "REQUEST_ABORTED",
      });
    }
    throw new HttpClientError("Không thể kết nối tới máy chủ API", {
      status: 0,
      code: "API_UNREACHABLE",
    });
  } finally {
    clearTimeout(timeoutId);
    if (signal) {
      signal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export const httpClient = {
  get: (endpoint, options) => request(endpoint, { ...options, method: "GET" }),
  post: (endpoint, body, options) => request(endpoint, { ...options, method: "POST", body }),
  put: (endpoint, body, options) => request(endpoint, { ...options, method: "PUT", body }),
  patch: (endpoint, body, options) => request(endpoint, { ...options, method: "PATCH", body }),
  delete: (endpoint, options) => request(endpoint, { ...options, method: "DELETE" }),
};

export async function checkApiHealth(signal) {
  return httpClient.get("/health", { signal, timeoutMs: 4000 });
}

export default httpClient;
