const crypto = require("node:crypto");
const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const { redactSensitiveTokens } = require("#utils/sanitize.js");

function safeParseJsonObject(raw) {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    return raw;
  }
  if (typeof raw !== "string" || !raw.trim()) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (_err) {
    return {};
  }
}

function mapMessagesToOpenAi(systemPrompt, messages = []) {
  const out = [];
  if (systemPrompt && String(systemPrompt).trim()) {
    out.push({ role: "system", content: String(systemPrompt).trim() });
  }

  for (const msg of messages) {
    if (!msg) continue;

    if (msg.role === "tool") {
      out.push({
        role: "tool",
        tool_call_id: msg.callId,
        name: msg.name,
        content:
          typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content ?? {}),
      });
      continue;
    }

    if (msg.role === "assistant" && Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) {
      out.push({
        role: "assistant",
        content: msg.content || null,
        tool_calls: msg.toolCalls.map((tc) => ({
          id: tc.callId,
          type: "function",
          function: {
            name: tc.name,
            arguments:
              typeof tc.arguments === "string"
                ? tc.arguments
                : JSON.stringify(tc.arguments ?? {}),
          },
        })),
      });
      continue;
    }

    out.push({
      role: msg.role === "assistant" ? "assistant" : "user",
      content: String(msg.content ?? ""),
    });
  }

  return out;
}

function mapToolsToOpenAi(tools = []) {
  if (!Array.isArray(tools) || tools.length === 0) return undefined;
  return tools.map((tool) => ({
    type: "function",
    function: {
      name: tool.name,
      description: tool.description || "",
      parameters: tool.parameters || { type: "object", properties: {} },
    },
  }));
}

function createOpenRouterProvider({
  apiKey,
  baseUrl = "https://openrouter.ai/api/v1",
  model = "google/gemma-3-27b-it:free",
  appReferer = "https://lichphongthuy.vn",
  appTitle = "Lich Phong Thuy v2",
  timeoutMs = 60000,
  defaultMaxOutputTokens = 1200,
  fetchImpl,
} = {}) {
  if (!apiKey || !String(apiKey).trim()) {
    throw new ApiError(
      503,
      "Chưa cấu hình OPENROUTER_API_KEY cho OpenRouter Provider Adapter",
      { code: "AI_PROVIDER_MISCONFIGURED" }
    );
  }

  const fetcher = fetchImpl || globalThis.fetch;
  const cleanBaseUrl = String(baseUrl).replace(/\/+$/, "");
  const cleanKey = String(apiKey).trim();

  function buildHeaders(acceptHeader) {
    return {
      Accept: acceptHeader,
      "Content-Type": "application/json",
      Authorization: `Bearer ${cleanKey}`,
      "HTTP-Referer": appReferer,
      "X-Title": appTitle,
    };
  }

  function createLinkedAbort(signal) {
    if (signal?.aborted) {
      throw new ApiError(499, "Đã dừng luồng phản hồi OpenRouter theo yêu cầu", {
        code: "AI_STREAM_ABORTED",
      });
    }
    const ctrl = new AbortController();
    let timedOut = false;
    const timer =
      timeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            ctrl.abort();
          }, timeoutMs)
        : null;
    const onAbort = () => ctrl.abort();
    if (signal) signal.addEventListener("abort", onAbort, { once: true });

    return {
      signal: ctrl.signal,
      isTimedOut: () => timedOut,
      isAborted: () => Boolean(signal?.aborted),
      cleanup() {
        if (timer) clearTimeout(timer);
        if (signal) signal.removeEventListener("abort", onAbort);
      },
    };
  }

  function normalizeError(err, abortCtx) {
    if (err instanceof ApiError) return err;
    if (abortCtx.isAborted()) {
      return new ApiError(499, "Đã dừng luồng phản hồi OpenRouter theo yêu cầu", {
        code: "AI_STREAM_ABORTED",
      });
    }
    if (abortCtx.isTimedOut() || err?.name === "AbortError") {
      return new ApiError(504, "OpenRouter phản hồi quá thời gian quy định", {
        code: "AI_PROVIDER_TIMEOUT",
      });
    }
    const safeDetail = redactSensitiveTokens(err?.message || "Unknown error");
    if (!env.isTest && env.isProd) {
      console.error(`[OpenRouter Provider Error] ${safeDetail}`);
    }
    return ApiError.serviceUnavailable(
      env.isProd
        ? "Dịch vụ Trợ lý AI tạm thời gián đoạn, vui lòng thử lại sau ít phút."
        : `Không thể kết nối tới OpenRouter: ${safeDetail}`,
      { code: "AI_PROVIDER_UNAVAILABLE" }
    );
  }

  function resolveCappedTokens(maxOutputTokens) {
    const requested = Number(maxOutputTokens);
    return Number.isInteger(requested) && requested > 0
      ? Math.min(requested, defaultMaxOutputTokens)
      : defaultMaxOutputTokens;
  }

  async function generate({
    systemPrompt,
    messages = [],
    tools = [],
    maxOutputTokens,
    temperature,
    signal,
  } = {}) {
    const abortCtx = createLinkedAbort(signal);
    try {
      const mappedTools = mapToolsToOpenAi(tools);
      const response = await fetcher(`${cleanBaseUrl}/chat/completions`, {
        method: "POST",
        headers: buildHeaders("application/json"),
        body: JSON.stringify({
          model,
          messages: mapMessagesToOpenAi(systemPrompt, messages),
          max_tokens: resolveCappedTokens(maxOutputTokens),
          ...(typeof temperature === "number" ? { temperature } : {}),
          ...(mappedTools ? { tools: mappedTools } : {}),
          stream: false,
        }),
        signal: abortCtx.signal,
      });

      if (!response.ok) {
        if (response.status === 429) {
          throw ApiError.tooManyRequests("Hạn mức OpenRouter tạm thời chạm ngưỡng", {
            code: "AI_UPSTREAM_RATE_LIMIT",
          });
        }
        throw ApiError.serviceUnavailable(`OpenRouter trả lỗi HTTP ${response.status}`, {
          code: "AI_PROVIDER_ERROR",
        });
      }

      const data = await response.json();
      const choiceMsg = data?.choices?.[0]?.message || {};
      const toolCalls = Array.isArray(choiceMsg.tool_calls)
        ? choiceMsg.tool_calls
            .filter((tc) => tc?.function?.name)
            .map((tc) => ({
              callId: tc.id || `or_tc_${crypto.randomUUID()}`,
              name: tc.function.name,
              arguments: safeParseJsonObject(tc.function.arguments),
            }))
        : [];

      const promptTokens = Number(data?.usage?.prompt_tokens) || 0;
      const completionTokens = Number(data?.usage?.completion_tokens) || 0;

      return {
        provider: "openrouter",
        model: data?.model || model,
        text: String(choiceMsg.content || ""),
        toolCalls,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: Number(data?.usage?.total_tokens) || promptTokens + completionTokens,
        },
      };
    } catch (err) {
      throw normalizeError(err, abortCtx);
    } finally {
      abortCtx.cleanup();
    }
  }

  async function* stream({
    systemPrompt,
    messages = [],
    tools = [],
    maxOutputTokens,
    temperature,
    signal,
  } = {}) {
    const abortCtx = createLinkedAbort(signal);
    let reader = null;

    try {
      const mappedTools = mapToolsToOpenAi(tools);
      const response = await fetcher(`${cleanBaseUrl}/chat/completions`, {
        method: "POST",
        headers: buildHeaders("text/event-stream"),
        body: JSON.stringify({
          model,
          messages: mapMessagesToOpenAi(systemPrompt, messages),
          max_tokens: resolveCappedTokens(maxOutputTokens),
          ...(typeof temperature === "number" ? { temperature } : {}),
          ...(mappedTools ? { tools: mappedTools } : {}),
          stream: true,
          stream_options: { include_usage: true },
        }),
        signal: abortCtx.signal,
      });

      if (!response.ok || !response.body) {
        if (response.status === 429) {
          throw ApiError.tooManyRequests("Hạn mức OpenRouter tạm thời chạm ngưỡng", {
            code: "AI_UPSTREAM_RATE_LIMIT",
          });
        }
        throw ApiError.serviceUnavailable(`OpenRouter stream lỗi HTTP ${response.status}`, {
          code: "AI_PROVIDER_ERROR",
        });
      }

      reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      const toolCallsByIdx = new Map();
      let finalUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

      const processLine = function* (rawLine) {
        const line = rawLine.trim();
        if (!line || line.startsWith(":")) return;
        if (!line.startsWith("data:")) return;

        const payloadStr = line.slice(5).trim();
        if (!payloadStr || payloadStr === "[DONE]") return;

        let parsed;
        try {
          parsed = JSON.parse(payloadStr);
        } catch (_parseErr) {
          return;
        }

        if (parsed?.error) {
          const errCode = Number(parsed.error?.code || parsed.error?.status);
          const errMsg = redactSensitiveTokens(
            parsed.error?.message || "OpenRouter trả về lỗi trong luồng SSE"
          );
          if (errCode === 429) {
            throw ApiError.tooManyRequests("Hạn mức OpenRouter tạm thời chạm ngưỡng", {
              code: "AI_UPSTREAM_RATE_LIMIT",
            });
          }
          throw ApiError.serviceUnavailable(
            env.isProd
              ? "Dịch vụ Trợ lý AI tạm thời gián đoạn, vui lòng thử lại sau ít phút."
              : `OpenRouter stream báo lỗi: ${errMsg}`,
            { code: "AI_PROVIDER_ERROR" }
          );
        }

        const delta = parsed?.choices?.[0]?.delta;

        if (typeof delta?.content === "string" && delta.content.length > 0) {
          yield { type: "text_delta", text: delta.content };
        }

        if (Array.isArray(delta?.tool_calls)) {
          for (const tcDelta of delta.tool_calls) {
            const idx = tcDelta.index ?? 0;
            if (!toolCallsByIdx.has(idx)) {
              toolCallsByIdx.set(idx, {
                callId: tcDelta.id || `or_tc_${crypto.randomUUID()}`,
                name: tcDelta.function?.name || "",
                rawArgs: "",
              });
            }
            const entry = toolCallsByIdx.get(idx);
            if (tcDelta.id) entry.callId = tcDelta.id;
            if (tcDelta.function?.name) entry.name = tcDelta.function.name;
            if (typeof tcDelta.function?.arguments === "string") {
              entry.rawArgs += tcDelta.function.arguments;
            }
          }
        }

        if (parsed?.usage) {
          const promptTokens = Number(parsed.usage.prompt_tokens) || 0;
          const completionTokens = Number(parsed.usage.completion_tokens) || 0;
          finalUsage = {
            promptTokens,
            completionTokens,
            totalTokens: Number(parsed.usage.total_tokens) || promptTokens + completionTokens,
          };
        }
      };

      while (true) {
        if (abortCtx.isAborted()) {
          throw new ApiError(499, "Đã dừng luồng phản hồi OpenRouter theo yêu cầu", {
            code: "AI_STREAM_ABORTED",
          });
        }
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        let newlineIdx = buffer.indexOf("\n");
        while (newlineIdx !== -1) {
          const line = buffer.slice(0, newlineIdx);
          buffer = buffer.slice(newlineIdx + 1);
          yield* processLine(line);
          newlineIdx = buffer.indexOf("\n");
        }
      }

      buffer += decoder.decode();
      if (buffer.trim()) {
        for (const trailing of buffer.split("\n")) {
          yield* processLine(trailing);
        }
      }

      for (const [, entry] of toolCallsByIdx.entries()) {
        if (entry.name) {
          yield {
            type: "tool_call",
            callId: entry.callId,
            name: entry.name,
            arguments: safeParseJsonObject(entry.rawArgs),
          };
        }
      }

      yield {
        type: "usage",
        ...finalUsage,
      };
    } catch (err) {
      throw normalizeError(err, abortCtx);
    } finally {
      if (reader) {
        try {
          await reader.cancel();
        } catch (_ignore) {
          // Bỏ qua lỗi khi stream đã đóng
        }
      }
      abortCtx.cleanup();
    }
  }

  return {
    name: "openrouter",
    model,
    generate,
    stream,
  };
}

module.exports = {
  createOpenRouterProvider,
};
