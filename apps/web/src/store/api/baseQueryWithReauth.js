import { fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import { appConfig } from "@/config/env.js";
import {
  clearSession,
  selectAccessToken,
  selectIsAuthenticated,
  selectRefreshToken,
} from "@/store/slices/authSlice.js";
import { clearCrossTabAuthSnapshot } from "@/store/storage.js";
import { normalizeRtkError } from "@/store/api/normalizeError.js";
import { coordinateTokenRefresh } from "@/store/api/refreshCoordinator.js";

const REFRESHABLE_401_CODES = new Set(["ACCESS_TOKEN_EXPIRED", "AUTH_HEADER_MISSING"]);
const HARD_INVALID_401_CODES = new Set([
  "ACCESS_TOKEN_INVALID",
  "ACCESS_TOKEN_REVOKED",
  "AUTH_SCHEME_INVALID",
  "USER_NOT_FOUND",
]);

function normalizeArgsObject(args) {
  if (typeof args === "string") {
    return { url: args };
  }
  return { ...args };
}

function readExistingAuthHeader(headers) {
  if (!headers) return null;
  if (typeof Headers !== "undefined" && headers instanceof Headers) {
    return headers.get("Authorization") || headers.get("authorization");
  }
  if (typeof headers === "object") {
    return headers.Authorization || headers.authorization || null;
  }
  return null;
}

function isFormDataBody(body) {
  return typeof FormData !== "undefined" && body instanceof FormData;
}

function withBearerHeader(args, accessToken) {
  const normalized = normalizeArgsObject(args);
  const nextHeaders = {
    Accept: "application/json",
    ...(normalized.headers || {}),
  };

  // Upload multipart: để trình duyệt tự sinh `Content-Type: multipart/form-data; boundary=...`,
  // tuyệt đối không ép cứng application/json (sẽ phá boundary).
  if (isFormDataBody(normalized.body)) {
    for (const key of Object.keys(nextHeaders)) {
      if (key.toLowerCase() === "content-type") delete nextHeaders[key];
    }
  }

  if (accessToken) {
    nextHeaders.Authorization = `Bearer ${accessToken}`;
  }

  return {
    ...normalized,
    headers: nextHeaders,
  };
}

/**
 * BaseQuery bọc fetchBaseQuery với cơ chế tự động làm mới Access Token khi gặp 401
 * và thử lại request gốc tối đa đúng 1 lần.
 *
 * Hỗ trợ dependency injection qua `api.extra` (`fetchFn`, `baseUrl`, `storageTarget`, `locksApi`)
 * phục vụ kiểm thử cô lập mà không cần ghi đè `globalThis.fetch`.
 */
const DEFAULT_API_TIMEOUT_MS = 25000;

export function createBaseQueryWithReauth({ onSessionCleared } = {}) {
  const rawQueryCache = new WeakMap();

  function getRawBaseQuery(runtimeExtra) {
    const baseUrl = runtimeExtra?.baseUrl || appConfig.apiBaseUrl;
    const fetchFn = runtimeExtra?.fetchFn || undefined;
    const timeout =
      typeof runtimeExtra?.timeoutMs === "number" && runtimeExtra.timeoutMs > 0
        ? runtimeExtra.timeoutMs
        : DEFAULT_API_TIMEOUT_MS;

    if (fetchFn && typeof fetchFn === "function") {
      let cached = rawQueryCache.get(fetchFn);
      if (!cached) {
        cached = fetchBaseQuery({
          baseUrl,
          fetchFn,
          credentials: "include",
          timeout,
        });
        rawQueryCache.set(fetchFn, cached);
      }
      return cached;
    }

    return fetchBaseQuery({
      baseUrl,
      credentials: "include",
      timeout,
    });
  }

  return async function baseQueryWithReauth(args, api, extraOptions = {}) {
    const runtimeExtra = api.extra || {};
    const rawBaseQuery = getRawBaseQuery(runtimeExtra);

    const skipAuth = Boolean(extraOptions?.skipAuth);
    const skipReauth = Boolean(extraOptions?.skipReauth || skipAuth);

    const explicitHeader = readExistingAuthHeader(args?.headers);
    const usedAccessToken =
      !skipAuth && !explicitHeader ? selectAccessToken(api.getState()) : null;

    const preparedArgs = withBearerHeader(args, usedAccessToken);
    let result = await rawBaseQuery(preparedArgs, api, extraOptions);

    if (!result.error) {
      return result;
    }

    const status = result.error.status;
    const errorCode =
      result.error?.data?.meta?.code ||
      result.error?.data?.error?.code ||
      result.error?.data?.code ||
      "";

    // Tài khoản vừa bị quản trị viên khóa trên phiên đang đăng nhập -> dọn phiên ngay và trả thông báo 403 rõ ràng
    if (status === 403 && errorCode === "ACCOUNT_SUSPENDED" && !skipAuth && !skipReauth) {
      if (selectIsAuthenticated(api.getState())) {
        clearCrossTabAuthSnapshot(runtimeExtra.storageTarget);
        api.dispatch(clearSession({ expired: false }));
        onSessionCleared?.(api.dispatch);
      }
      return { error: normalizeRtkError(result.error) };
    }

    // Nếu không phải 401 hoặc endpoint công khai (login/register/verify/forgot/reset) -> trả lỗi chuẩn hóa ngay
    if (status !== 401 || skipReauth || errorCode === "INVALID_CREDENTIALS") {
      return { error: normalizeRtkError(result.error) };
    }

    // Token bị thu hồi chủ động hoặc sai chữ ký -> xóa phiên ngay, KHÔNG gọi /auth/refresh
    if (HARD_INVALID_401_CODES.has(errorCode)) {
      if (selectIsAuthenticated(api.getState())) {
        clearCrossTabAuthSnapshot(runtimeExtra.storageTarget);
        api.dispatch(clearSession({ expired: true }));
        onSessionCleared?.(api.dispatch);
      }
      return { error: normalizeRtkError(result.error) };
    }

    // Chỉ refresh khi mã lỗi thuộc ACCESS_TOKEN_EXPIRED hoặc AUTH_HEADER_MISSING và còn refreshToken
    if (!REFRESHABLE_401_CODES.has(errorCode)) {
      return { error: normalizeRtkError(result.error) };
    }

    const currentRefreshToken = selectRefreshToken(api.getState());
    if (!currentRefreshToken) {
      if (selectIsAuthenticated(api.getState())) {
        clearCrossTabAuthSnapshot(runtimeExtra.storageTarget);
        api.dispatch(clearSession({ expired: true }));
        onSessionCleared?.(api.dispatch);
      }
      return { error: normalizeRtkError(result.error) };
    }

    const refreshOutcome = await coordinateTokenRefresh({
      failedAccessToken: usedAccessToken,
      getState: api.getState,
      dispatch: api.dispatch,
      fetchImpl: runtimeExtra.fetchFn,
      apiBaseUrl: runtimeExtra.baseUrl || appConfig.apiBaseUrl,
      storageTarget: runtimeExtra.storageTarget || null,
      locksApi: runtimeExtra.locksApi,
    });

    if (refreshOutcome.status === "refreshed" && refreshOutcome.accessToken) {
      // Thử lại request gốc đúng 1 lần với Access Token mới
      const retryArgs = withBearerHeader(args, refreshOutcome.accessToken);
      const retryResult = await rawBaseQuery(retryArgs, api, extraOptions);

      if (retryResult.error) {
        if (retryResult.error.status === 401 && selectIsAuthenticated(api.getState())) {
          clearCrossTabAuthSnapshot(runtimeExtra.storageTarget);
          api.dispatch(clearSession({ expired: true }));
          onSessionCleared?.(api.dispatch);
        }
        return { error: normalizeRtkError(retryResult.error) };
      }
      return retryResult;
    }

    if (refreshOutcome.status === "unauthorized") {
      clearCrossTabAuthSnapshot(runtimeExtra.storageTarget);
      api.dispatch(clearSession({ expired: true }));
      onSessionCleared?.(api.dispatch);

      return {
        error: normalizeRtkError({
          status: 401,
          data: {
            success: false,
            message:
              refreshOutcome.message || "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.",
            meta: {
              code: refreshOutcome.code || "REFRESH_TOKEN_EXPIRED",
              errors: null,
            },
          },
        }),
      };
    }

    // Lỗi mạng/5xx khi refresh: giữ nguyên phiên, trả lỗi tạm thời để UI cho phép thử lại
    return {
      error: normalizeRtkError({
        status: refreshOutcome.statusCode || "FETCH_ERROR",
        data: {
          success: false,
          message: "Không thể làm mới phiên đăng nhập do kết nối gián đoạn. Vui lòng thử lại.",
          meta: {
            code: refreshOutcome.code || "API_UNREACHABLE",
            errors: null,
          },
        },
      }),
    };
  };
}

export default createBaseQueryWithReauth;
