import { appConfig } from "@/config/env.js";
import { HttpClientError } from "@/services/httpClient.js";
import { coordinateTokenRefresh } from "@/store/api/refreshCoordinator.js";
import { clearSession } from "@/store/slices/authSlice.js";

function buildConsultUrl(apiBaseUrl) {
  const base = String(apiBaseUrl || appConfig.apiBaseUrl || "/api/v1").replace(/\/+$/, "");
  return `${base}/ai/consult`;
}

/**
 * Bóc tách 1 khối sự kiện SSE (`event: ... \n data: ...`).
 * Bỏ qua các dòng comment heartbeat (`: ping`).
 */
export function parseSseEventBlock(rawBlock) {
  const trimmed = String(rawBlock || "").trim();
  if (!trimmed) return null;

  let eventName = "message";
  const dataLines = [];

  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith(":")) continue;

    if (line.startsWith("event:")) {
      eventName = line.slice(6).trim() || "message";
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return null;

  const joined = dataLines.join("\n");
  let parsedData = joined;
  try {
    parsedData = JSON.parse(joined);
  } catch (_ignore) {
    // Giữ nguyên chuỗi văn bản nếu không phải JSON
  }

  return {
    event: eventName,
    data: parsedData,
  };
}

/**
 * Gửi yêu cầu tư vấn AI qua `POST /api/v1/ai/consult` và đọc luồng Streaming SSE:
 * - Tự động đính kèm `Authorization: Bearer` khi người dùng đang đăng nhập.
 * - Tự động gọi `coordinateTokenRefresh` (single-flight + Web Locks) khi gặp HTTP 401 trước khi mở stream.
 * - Hỗ trợ `AbortController` để dừng luồng tạo văn bản tức thì mà không gây lỗi tràn Promise.
 */
export async function streamAiConsultation(
  payload,
  {
    signal,
    connectTimeoutMs = 45000,
    idleTimeoutMs = 45000,
    onSession,
    onDelta,
    onToolStatus,
    onToolStart,
    onToolResult,
    onDone,
    onError,
    getState,
    dispatch,
    fetchImpl,
    apiBaseUrl = appConfig.apiBaseUrl,
    storageTarget = null,
    locksApi,
  } = {}
) {
  if (signal?.aborted) {
    return { aborted: true };
  }

  const fetcher = fetchImpl || globalThis.fetch;
  const endpointUrl = buildConsultUrl(apiBaseUrl);

  const internalController = new AbortController();
  let timedOut = false;
  let activeTimer = null;

  const clearActiveTimer = () => {
    if (activeTimer !== null) {
      clearTimeout(activeTimer);
      activeTimer = null;
    }
  };

  const armTimeout = (ms) => {
    clearActiveTimer();
    if (Number.isFinite(ms) && ms > 0) {
      activeTimer = setTimeout(() => {
        timedOut = true;
        internalController.abort();
      }, ms);
    }
  };

  const onExternalAbort = () => internalController.abort();
  if (signal) {
    signal.addEventListener("abort", onExternalAbort, { once: true });
  }

  const sendStreamRequest = async (accessToken) => {
    const headers = {
      Accept: "text/event-stream, application/json",
      "Content-Type": "application/json",
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    armTimeout(connectTimeoutMs);
    return fetcher(endpointUrl, {
      method: "POST",
      headers,
      credentials: "include",
      body: JSON.stringify(payload),
      signal: internalController.signal,
    });
  };

  let reader = null;

  try {
    let currentToken =
      typeof getState === "function" ? getState()?.auth?.accessToken || null : null;

    let response = await sendStreamRequest(currentToken);

    // Tự động xoay vòng Access Token nếu gặp 401 trước khi mở luồng SSE
    if (
      response.status === 401 &&
      currentToken &&
      typeof getState === "function" &&
      typeof dispatch === "function"
    ) {
      clearActiveTimer();
      const refreshOutcome = await coordinateTokenRefresh({
        failedAccessToken: currentToken,
        getState,
        dispatch,
        fetchImpl: fetcher,
        apiBaseUrl,
        storageTarget,
        locksApi,
      });

      if (refreshOutcome.status === "refreshed" && refreshOutcome.accessToken) {
        currentToken = refreshOutcome.accessToken;
        response = await sendStreamRequest(currentToken);
      } else if (refreshOutcome.status === "unauthorized") {
        dispatch(clearSession({ expired: true }));
      }
    }

    const contentType = response.headers.get("content-type") || "";

    if (!response.ok || !contentType.includes("text/event-stream")) {
      clearActiveTimer();
      const json = contentType.includes("application/json")
        ? await response.json().catch(() => null)
        : null;
      const code = json?.meta?.code || json?.code || `HTTP_${response.status}`;
      const details = json?.meta?.errors ?? null;
      const message =
        json?.message || `Không thể khởi tạo phiên Trợ lý AI (HTTP ${response.status})`;

      throw new HttpClientError(message, {
        status: response.status,
        code,
        details,
      });
    }

    if (!response.body) {
      clearActiveTimer();
      throw new HttpClientError("Máy chủ không trả về luồng dữ liệu SSE", {
        status: 502,
        code: "EMPTY_SSE_STREAM",
      });
    }

    reader = response.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let receivedVisibleDelta = false;
    let receivedDone = false;
    let donePayload = null;

    const dispatchBlock = (rawBlock) => {
      const evt = parseSseEventBlock(rawBlock);
      if (!evt) return;

      switch (evt.event) {
        case "session":
          onSession?.(evt.data);
          break;
        case "delta":
          if (typeof evt.data?.text === "string" && evt.data.text.length > 0) {
            if (evt.data.text.trim().length > 0) {
              receivedVisibleDelta = true;
            }
            onDelta?.(evt.data.text, evt.data);
          }
          break;
        case "tool_status":
          onToolStatus?.(evt.data);
          if (evt.data?.phase === "running") {
            onToolStart?.(evt.data);
          } else {
            onToolResult?.(evt.data);
          }
          break;
        case "tool_start":
          onToolStart?.(evt.data);
          break;
        case "tool_result":
          onToolResult?.(evt.data);
          break;
        case "done":
          receivedDone = true;
          donePayload = evt.data;
          if (receivedVisibleDelta) {
            onDone?.(evt.data);
          }
          break;
        case "error": {
          const streamErr = new HttpClientError(
            evt.data?.message || "Luồng phản hồi AI gặp sự cố",
            {
              status: 503,
              code: evt.data?.code || "AI_STREAM_ERROR",
            }
          );
          onError?.(streamErr);
          throw streamErr;
        }
        default:
          break;
      }
    };

    while (true) {
      if (signal?.aborted) {
        return { aborted: true };
      }

      armTimeout(idleTimeoutMs);
      const { value, done } = await reader.read();
      clearActiveTimer();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Tách từng frame SSE ngăn cách bởi dòng trống (\n\n hoặc \r\n\r\n)
      let boundaryMatch = /\r?\n\r?\n/.exec(buffer);
      while (boundaryMatch) {
        const block = buffer.slice(0, boundaryMatch.index);
        buffer = buffer.slice(boundaryMatch.index + boundaryMatch[0].length);
        dispatchBlock(block);
        boundaryMatch = /\r?\n\r?\n/.exec(buffer);
      }
    }

    buffer += decoder.decode();
    if (buffer.trim()) {
      dispatchBlock(buffer);
    }

    if (!receivedVisibleDelta) {
      const emptyErr = new HttpClientError(
        "Trợ lý AI không trả về nội dung phản hồi (kết nối có thể vừa bị gián đoạn hoặc quá tải). Vui lòng bấm Thử lại.",
        {
          status: 502,
          code: "AI_EMPTY_RESPONSE",
        }
      );
      onError?.(emptyErr);
      throw emptyErr;
    }

    if (!receivedDone) {
      onDone?.({ ...(donePayload || {}), incomplete: true });
    }

    return { aborted: false };
  } catch (err) {
    if (timedOut) {
      throw new HttpClientError(
        "Máy chủ Trợ lý AI phản hồi quá chậm (có thể đang khởi động lại). Vui lòng thử lại sau vài giây.",
        {
          status: 408,
          code: "REQUEST_TIMEOUT",
        }
      );
    }
    if (signal?.aborted || err?.name === "AbortError") {
      return { aborted: true };
    }
    if (err instanceof HttpClientError) {
      throw err;
    }
    throw new HttpClientError(
      "Không thể kết nối tới dịch vụ Trợ lý AI. Vui lòng kiểm tra mạng hoặc thử lại sau vài giây.",
      {
        status: 0,
        code: "API_UNREACHABLE",
      }
    );
  } finally {
    clearActiveTimer();
    if (signal) {
      signal.removeEventListener("abort", onExternalAbort);
    }
    if (reader) {
      try {
        await reader.cancel();
      } catch (_ignore) {
        // Bỏ qua lỗi đóng reader khi stream đã hoàn tất
      }
    }
  }
}

export default streamAiConsultation;
