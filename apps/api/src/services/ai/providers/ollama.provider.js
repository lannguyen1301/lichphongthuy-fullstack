const crypto = require("node:crypto");
const ApiError = require("#utils/ApiError.js");

function createAbortError(message = "Đã dừng tạo phản hồi AI theo yêu cầu người dùng") {
  return new ApiError(499, message, { code: "AI_STREAM_ABORTED" });
}

function createLinkedAbortController(externalSignal, timeoutMs = 60000) {
  if (externalSignal?.aborted) {
    throw createAbortError();
  }

  const controller = new AbortController();
  let timedOut = false;

  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, timeoutMs)
      : null;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  return {
    signal: controller.signal,
    isTimedOut: () => timedOut,
    isExternallyAborted: () => Boolean(externalSignal?.aborted),
    cleanup() {
      if (timer) clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener("abort", onExternalAbort);
      }
    },
  };
}

function mapMessagesToOllama(systemPrompt, messages = []) {
  const mapped = [];
  if (systemPrompt && String(systemPrompt).trim()) {
    mapped.push({ role: "system", content: String(systemPrompt).trim() });
  }

  for (const msg of messages) {
    if (!msg) continue;
    if (msg.role === "tool") {
      mapped.push({
        role: "tool",
        tool_name: msg.name || undefined,
        content:
          typeof msg.content === "string" ? msg.content : JSON.stringify(msg.content ?? {}),
      });
      continue;
    }

    if (msg.role === "assistant" && Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) {
      mapped.push({
        role: "assistant",
        content: msg.content || "",
        tool_calls: msg.toolCalls.map((tc) => ({
          id: tc.callId,
          type: "function",
          function: {
            name: tc.name,
            arguments:
              tc.arguments && typeof tc.arguments === "object"
                ? tc.arguments
                : safeParseJsonObject(tc.arguments),
          },
        })),
      });
      continue;
    }

    mapped.push({
      role: msg.role === "assistant" ? "assistant" : "user",
      content: String(msg.content ?? ""),
    });
  }

  return mapped;
}

function mapToolsToOllama(tools = []) {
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

function extractToolCallsFromOllamaMessage(message) {
  if (!Array.isArray(message?.tool_calls) || message.tool_calls.length === 0) {
    return [];
  }
  return message.tool_calls
    .filter((tc) => tc?.function?.name)
    .map((tc) => ({
      callId: tc.id || `ollama_tc_${crypto.randomUUID()}`,
      name: tc.function.name,
      arguments: safeParseJsonObject(tc.function.arguments),
    }));
}

function createOllamaProvider({
  baseUrl = "http://127.0.0.1:11434",
  model = "gemma4:26b",
  timeoutMs = 60000,
  defaultMaxOutputTokens = 1200,
  fetchImpl,
} = {}) {
  const fetcher = fetchImpl || globalThis.fetch;
  const cleanBaseUrl = String(baseUrl).replace(/\/+$/, "");

  function buildRequestBody({ systemPrompt, messages, tools, maxOutputTokens, temperature, stream }) {
    const requested = Number(maxOutputTokens);
    const cappedMaxTokens =
      Number.isInteger(requested) && requested > 0
        ? Math.min(requested, defaultMaxOutputTokens)
        : defaultMaxOutputTokens;
    const options = {
      num_predict: cappedMaxTokens,
    };
    if (typeof temperature === "number") {
      options.temperature = temperature;
    }

    const mappedTools = mapToolsToOllama(tools);

    return {
      model,
      messages: mapMessagesToOllama(systemPrompt, messages),
      stream: Boolean(stream),
      ...(mappedTools ? { tools: mappedTools } : {}),
      options,
    };
  }

  function normalizeTransportError(err, abortCtx) {
    if (err instanceof ApiError) return err;
    if (abortCtx.isExternallyAborted()) {
      return createAbortError();
    }
    if (abortCtx.isTimedOut() || err?.name === "AbortError") {
      return new ApiError(504, "Ollama local phản hồi quá thời gian quy định", {
        code: "AI_PROVIDER_TIMEOUT",
      });
    }
    return ApiError.serviceUnavailable(
      `Không thể kết nối tới Ollama local (${cleanBaseUrl}): ${err?.message || "Unknown error"}`,
      { code: "AI_PROVIDER_UNAVAILABLE" }
    );
  }

  async function generate({
    systemPrompt,
    messages = [],
    tools = [],
    maxOutputTokens,
    temperature,
    signal,
  } = {}) {
    const abortCtx = createLinkedAbortController(signal, timeoutMs);
    try {
      const response = await fetcher(`${cleanBaseUrl}/api/chat`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          buildRequestBody({
            systemPrompt,
            messages,
            tools,
            maxOutputTokens,
            temperature,
            stream: false,
          })
        ),
        signal: abortCtx.signal,
      });

      if (!response.ok) {
        const errText = typeof response.text === "function" ? await response.text().catch(() => "") : "";
        throw ApiError.serviceUnavailable(
          `Ollama trả về lỗi HTTP ${response.status}${errText ? `: ${errText.slice(0, 180)}` : ""}`,
          { code: "AI_PROVIDER_ERROR" }
        );
      }

      const data = await response.json();
      const promptTokens = Number(data?.prompt_eval_count) || 0;
      const completionTokens = Number(data?.eval_count) || 0;

      return {
        provider: "ollama",
        model: data?.model || model,
        text: String(data?.message?.content || ""),
        toolCalls: extractToolCallsFromOllamaMessage(data?.message),
        usage: {
          promptTokens,
          completionTokens,
          totalTokens: promptTokens + completionTokens,
        },
      };
    } catch (err) {
      throw normalizeTransportError(err, abortCtx);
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
    const abortCtx = createLinkedAbortController(signal, timeoutMs);
    let reader = null;

    try {
      const response = await fetcher(`${cleanBaseUrl}/api/chat`, {
        method: "POST",
        headers: {
          Accept: "application/x-ndjson, application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          buildRequestBody({
            systemPrompt,
            messages,
            tools,
            maxOutputTokens,
            temperature,
            stream: true,
          })
        ),
        signal: abortCtx.signal,
      });

      if (!response.ok || !response.body) {
        const errText = typeof response.text === "function" ? await response.text().catch(() => "") : "";
        throw ApiError.serviceUnavailable(
          `Ollama stream lỗi HTTP ${response.status}${errText ? `: ${errText.slice(0, 180)}` : ""}`,
          { code: "AI_PROVIDER_ERROR" }
        );
      }

      reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";

      const processLine = function* (rawLine) {
        const line = rawLine.trim();
        if (!line) return;
        const parsed = JSON.parse(line);

        if (parsed?.error) {
          throw ApiError.serviceUnavailable(`Ollama báo lỗi: ${parsed.error}`, {
            code: "AI_PROVIDER_ERROR",
          });
        }

        const contentDelta = parsed?.message?.content;
        if (typeof contentDelta === "string" && contentDelta.length > 0) {
          yield { type: "text_delta", text: contentDelta };
        }

        const toolCalls = extractToolCallsFromOllamaMessage(parsed?.message);
        for (const tc of toolCalls) {
          yield {
            type: "tool_call",
            callId: tc.callId,
            name: tc.name,
            arguments: tc.arguments,
          };
        }

        if (parsed?.done) {
          const promptTokens = Number(parsed.prompt_eval_count) || 0;
          const completionTokens = Number(parsed.eval_count) || 0;
          yield {
            type: "usage",
            promptTokens,
            completionTokens,
            totalTokens: promptTokens + completionTokens,
          };
        }
      };

      while (true) {
        if (abortCtx.isExternallyAborted()) {
          throw createAbortError();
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
        yield* processLine(buffer);
      }
    } catch (err) {
      throw normalizeTransportError(err, abortCtx);
    } finally {
      if (reader) {
        try {
          await reader.cancel();
        } catch (_ignore) {
          // Bỏ qua lỗi đóng stream khi đã kết thúc
        }
      }
      abortCtx.cleanup();
    }
  }

  return {
    name: "ollama",
    model,
    generate,
    stream,
  };
}

module.exports = {
  createOllamaProvider,
};
