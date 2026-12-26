import { appConfig } from "@/config/env.js";
import { hydrateFromStorage, setTokens } from "@/store/slices/authSlice.js";
import {
  clearCrossTabAuthSnapshot,
  readCrossTabAuthSnapshot,
  writeCrossTabAuthSnapshot,
} from "@/store/storage.js";

export const REFRESH_WEB_LOCK_NAME = "lpt-refresh";

const UNRECOVERABLE_REFRESH_CODES = new Set([
  "REFRESH_TOKEN_INVALID",
  "REFRESH_TOKEN_REVOKED",
  "REFRESH_TOKEN_EXPIRED",
  "REFRESH_TOKEN_REUSED",
  "USER_NOT_FOUND",
  "VALIDATION_ERROR",
]);

// Map single-flight theo từng store (getState reference) để các test chạy song song không dính nhau,
// đồng thời trong cùng 1 tab trình duyệt N request 401 đồng thời chỉ tạo đúng 1 lần gọi /auth/refresh.
const inflightByStore = new WeakMap();

function resolveLocksApi(locksApi) {
  if (locksApi && typeof locksApi.request === "function") {
    return locksApi;
  }
  if (locksApi === null) {
    return null;
  }
  if (typeof navigator !== "undefined" && navigator?.locks?.request) {
    return navigator.locks;
  }
  return null;
}

function buildRefreshEndpointUrl(apiBaseUrl) {
  const base = String(apiBaseUrl || appConfig.apiBaseUrl || "/api/v1").replace(/\/+$/, "");
  return `${base}/auth/refresh`;
}

/**
 * Điều phối làm mới cặp Access/Refresh Token với 2 tầng bảo vệ:
 * 1. Single-flight trong cùng Tab (N request gặp 401 cùng lúc dùng chung 1 Promise).
 * 2. Web Locks API (`navigator.locks`) xuyên Tab: ngăn 2 tab cùng gửi 1 refreshToken cũ
 *    gây lỗi `REFRESH_TOKEN_REUSED` làm thu hồi toàn bộ phiên đăng nhập.
 */
export function coordinateTokenRefresh({
  failedAccessToken = null,
  getState,
  dispatch,
  fetchImpl,
  apiBaseUrl = appConfig.apiBaseUrl,
  storageTarget = null,
  locksApi,
}) {
  if (typeof getState !== "function") {
    return Promise.resolve({ status: "unauthorized", code: "INVALID_STORE_CONTEXT" });
  }

  const existingPromise = inflightByStore.get(getState);
  if (existingPromise) {
    return existingPromise;
  }

  const fetcher = fetchImpl || globalThis.fetch;
  const resolvedLocks = resolveLocksApi(locksApi);

  const executeLockedRefresh = async () => {
    // Bước 1: Ngay khi giữ khóa, kiểm tra xem Tab khác (hoặc request trước) đã xoay xong token mới chưa
    const crossTabSnap = readCrossTabAuthSnapshot(storageTarget);
    if (
      crossTabSnap?.accessToken &&
      crossTabSnap.user &&
      crossTabSnap.accessToken !== failedAccessToken
    ) {
      dispatch(hydrateFromStorage(crossTabSnap));
      return {
        status: "refreshed",
        accessToken: crossTabSnap.accessToken,
        fromCrossTab: true,
      };
    }

    const currentState = getState();
    const stateAccess = currentState?.auth?.accessToken || null;
    if (stateAccess && failedAccessToken && stateAccess !== failedAccessToken) {
      return {
        status: "refreshed",
        accessToken: stateAccess,
        fromState: true,
      };
    }

    const latestRefreshToken =
      crossTabSnap?.refreshToken || currentState?.auth?.refreshToken || null;

    if (!latestRefreshToken) {
      return {
        status: "unauthorized",
        code: "REFRESH_TOKEN_MISSING",
      };
    }

    // Bước 2: Gọi POST /auth/refresh trực tiếp bằng fetch gốc (không đi qua baseQueryWithReauth để cấm đệ quy)
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const response = await fetcher(buildRefreshEndpointUrl(apiBaseUrl), {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ refreshToken: latestRefreshToken }),
        signal: controller.signal,
      });

      const contentType = response.headers.get("content-type") || "";
      const json = contentType.includes("application/json")
        ? await response.json().catch(() => null)
        : null;

      if (response.ok && json?.success && json?.data?.tokens?.accessToken) {
        const nextTokens = json.data.tokens;
        const latestUser = getState()?.auth?.user || crossTabSnap?.user || null;

        // Ghi đồng bộ vào localStorage TRƯỚC KHI nhả Web Lock để Tab kế tiếp đọc thấy ngay
        if (latestUser) {
          writeCrossTabAuthSnapshot(
            {
              user: latestUser,
              accessToken: nextTokens.accessToken,
              refreshToken: nextTokens.refreshToken || latestRefreshToken,
            },
            storageTarget
          );
        }

        dispatch(setTokens(nextTokens));
        return {
          status: "refreshed",
          accessToken: nextTokens.accessToken,
          tokens: nextTokens,
        };
      }

      const errorCode = json?.meta?.code || json?.code || `HTTP_${response.status}`;

      if (
        response.status === 401 ||
        response.status === 403 ||
        UNRECOVERABLE_REFRESH_CODES.has(errorCode)
      ) {
        clearCrossTabAuthSnapshot(storageTarget);
        return {
          status: "unauthorized",
          code: errorCode,
          message: json?.message || "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.",
        };
      }

      // Lỗi 5xx hoặc sự cố tạm thời phía máy chủ: KHÔNG xóa phiên để người dùng thử lại
      return {
        status: "transient_error",
        code: errorCode,
        statusCode: response.status,
      };
    } catch (err) {
      // Mất mạng / timeout tạm thời: giữ nguyên phiên
      return {
        status: "transient_error",
        code: err?.name === "AbortError" ? "REQUEST_ABORTED" : "API_UNREACHABLE",
      };
    } finally {
      clearTimeout(timeoutId);
    }
  };

  const taskPromise = (
    resolvedLocks
      ? resolvedLocks.request(REFRESH_WEB_LOCK_NAME, executeLockedRefresh)
      : executeLockedRefresh()
  ).finally(() => {
    inflightByStore.delete(getState);
  });

  inflightByStore.set(getState, taskPromise);
  return taskPromise;
}

export default coordinateTokenRefresh;
