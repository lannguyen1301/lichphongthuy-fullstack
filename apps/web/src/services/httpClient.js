import { appConfig } from "@/config/env.js";

export class HttpClientError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR", details = null } = {}) {
    super(message);
    this.name = "HttpClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildUrl(endpoint) {
  if (/^https?:\/\//i.test(endpoint)) {
    return endpoint;
  }
  const normalizedPath = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return `${appConfig.apiBaseUrl}${normalizedPath}`;
}

async function request(endpoint, { method = "GET", body, headers = {}, signal, timeoutMs = 10000 } = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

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

    const response = await fetch(buildUrl(endpoint), {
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
      throw new HttpClientError(
        json?.message || `Yêu cầu API thất bại (HTTP ${response.status})`,
        {
          status: response.status,
          code: json?.error?.code || json?.code || `HTTP_${response.status}`,
          details: json?.error?.details || null,
        }
      );
    }

    return json ?? { success: true, data: null };
  } catch (err) {
    if (err instanceof HttpClientError) {
      throw err;
    }
    if (err?.name === "AbortError") {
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
