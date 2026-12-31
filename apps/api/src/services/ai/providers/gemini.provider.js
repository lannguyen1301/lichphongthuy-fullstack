const { GoogleGenAI } = require("@google/genai");
const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const { redactSensitiveTokens } = require("#utils/sanitize.js");

const DEPRECATED_GEMINI_MODEL_PATTERN = /^gemini-(1\.0|1\.5|2\.0|2\.5|4-argon)/i;

/**
 * Chuẩn hóa tên model Gemini: tự động nâng cấp các model cũ đã ngừng khuyến nghị
 * (gemini-1.5-*, gemini-2.0-*, gemini-2.5-*, gemini-4-argon) lên `gemini-helium`.
 */
function normalizeGeminiModelName(rawModel) {
  const cleaned = String(rawModel || "").trim();
  if (!cleaned) return "gemini-helium";
  if (DEPRECATED_GEMINI_MODEL_PATTERN.test(cleaned)) {
    return "gemini-helium";
  }
  return cleaned;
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

function mapToolsToInteractions(tools = []) {
  if (!Array.isArray(tools) || tools.length === 0) return undefined;
  return tools.map((tool) => ({
    type: "function",
    name: tool.name,
    description: tool.description || "",
    parameters: tool.parameters || { type: "object", properties: {} },
  }));
}

function mapMessagesToInteractionsInput(messages = [], previousInteractionId = null) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return "";
  }

  // Trường hợp tiếp nối vòng Tool Calling trên cùng previous_interaction_id:
  // chỉ gửi danh sách function_result mới nhất ở cuối mảng messages.
  if (previousInteractionId) {
    const trailingToolResults = [];
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].role === "tool") {
        trailingToolResults.unshift(messages[i]);
      } else {
        break;
      }
    }

    if (trailingToolResults.length > 0) {
      return trailingToolResults.map((msg) => ({
        type: "function_result",
        call_id: msg.callId,
        name: msg.name,
        result: {
          content: [
            {
              type: "text",
              text:
                typeof msg.content === "string"
                  ? msg.content
                  : JSON.stringify(msg.content ?? {}),
            },
          ],
        },
      }));
    }
  }

  // Lượt hỏi đơn lẻ chỉ có 1 user message -> truyền chuỗi gọn
  if (messages.length === 1 && messages[0].role === "user") {
    return String(messages[0].content ?? "");
  }

  // Đa lượt hội thoại -> chuyển sang mảng Step chuẩn của Interactions API
  const steps = [];
  for (const msg of messages) {
    if (!msg) continue;

    if (msg.role === "user") {
      steps.push({
        type: "user_input",
        content: [{ type: "text", text: String(msg.content ?? "") }],
      });
      continue;
    }

    if (msg.role === "assistant") {
      if (Array.isArray(msg.toolCalls) && msg.toolCalls.length > 0) {
        for (const tc of msg.toolCalls) {
          steps.push({
            type: "function_call",
            id: tc.callId,
            name: tc.name,
            arguments: safeParseJsonObject(tc.arguments),
          });
        }
      }
      if (msg.content && String(msg.content).trim()) {
        steps.push({
          type: "model_output",
          content: [{ type: "text", text: String(msg.content) }],
        });
      }
      continue;
    }

    if (msg.role === "tool") {
      steps.push({
        type: "function_result",
        call_id: msg.callId,
        name: msg.name,
        result: {
          content: [
            {
              type: "text",
              text:
                typeof msg.content === "string"
                  ? msg.content
                  : JSON.stringify(msg.content ?? {}),
            },
          ],
        },
      });
    }
  }

  return steps;
}

function extractUsage(usageObj) {
  const promptTokens =
    Number(usageObj?.input_tokens ?? usageObj?.prompt_tokens) || 0;
  const completionTokens =
    Number(usageObj?.output_tokens ?? usageObj?.completion_tokens) || 0;
  const totalTokens =
    Number(usageObj?.total_tokens) || promptTokens + completionTokens;

  return {
    promptTokens,
    completionTokens,
    totalTokens,
  };
}

function extractTextFromInteraction(interaction) {
  if (typeof interaction?.output_text === "string" && interaction.output_text.length > 0) {
    return interaction.output_text;
  }
  const texts = [];
  for (const step of interaction?.steps || []) {
    if (step?.type !== "model_output") continue;
    for (const part of step.content || []) {
      if (part?.type === "text" && typeof part.text === "string") {
        texts.push(part.text);
      }
    }
  }
  return texts.join("");
}

function extractToolCallsFromInteraction(interaction) {
  const calls = [];
  for (const step of interaction?.steps || []) {
    if (step?.type === "function_call" && step.name) {
      calls.push({
        callId: step.id,
        name: step.name,
        arguments: safeParseJsonObject(step.arguments),
      });
    }
  }
  return calls;
}

function normalizeGeminiError(err, signal) {
  if (err instanceof ApiError) return err;
  if (signal?.aborted || err?.name === "APIUserAbortError" || err?.name === "AbortError") {
    return new ApiError(499, "Đã dừng luồng phản hồi Gemini theo yêu cầu", {
      code: "AI_STREAM_ABORTED",
    });
  }
  const status = Number(err?.status || err?.statusCode);
  if (status === 429) {
    return ApiError.tooManyRequests("Hạn mức Gemini API tạm thời chạm ngưỡng, vui lòng thử lại sau", {
      code: "AI_UPSTREAM_RATE_LIMIT",
    });
  }
  const safeDetail = redactSensitiveTokens(err?.message || "Unknown error");
  if (!env.isTest && env.isProd) {
    console.error(`[Gemini Provider Error] ${safeDetail}`);
  }
  return ApiError.serviceUnavailable(
    env.isProd
      ? "Dịch vụ Trợ lý AI tạm thời gián đoạn, vui lòng thử lại sau ít phút."
      : `Gemini API gặp sự cố khi xử lý yêu cầu: ${safeDetail}`,
    { code: "AI_PROVIDER_ERROR" }
  );
}

function createGeminiProvider({
  apiKey,
  model = "gemini-helium",
  timeoutMs = 60000,
  defaultMaxOutputTokens = 1200,
  store = true,
  genaiClient = null,
} = {}) {
  const resolvedModel = normalizeGeminiModelName(model);

  if (!genaiClient && (!apiKey || !String(apiKey).trim())) {
    throw new ApiError(
      503,
      "Chưa cấu hình GEMINI_API_KEY cho Gemini Provider Adapter",
      { code: "AI_PROVIDER_MISCONFIGURED" }
    );
  }

  const client = genaiClient || new GoogleGenAI({ apiKey: String(apiKey).trim() });

  function buildInteractionParams({
    systemPrompt,
    messages,
    tools,
    maxOutputTokens,
    previousInteractionId,
    stream,
  }) {
    const mappedTools = mapToolsToInteractions(tools);
    const requested = Number(maxOutputTokens);
    const maxTokens =
      Number.isInteger(requested) && requested > 0
        ? Math.min(requested, defaultMaxOutputTokens)
        : defaultMaxOutputTokens;

    return {
      model: resolvedModel,
      input: mapMessagesToInteractionsInput(messages, previousInteractionId),
      ...(systemPrompt && String(systemPrompt).trim()
        ? { system_instruction: String(systemPrompt).trim() }
        : {}),
      ...(mappedTools ? { tools: mappedTools } : {}),
      ...(previousInteractionId
        ? { previous_interaction_id: previousInteractionId }
        : {}),
      ...(maxTokens
        ? { generation_config: { max_output_tokens: maxTokens } }
        : {}),
      store: Boolean(store),
      ...(stream ? { stream: true } : {}),
    };
  }

  async function generate({
    systemPrompt,
    messages = [],
    tools = [],
    maxOutputTokens,
    previousInteractionId = null,
    signal,
  } = {}) {
    if (signal?.aborted) {
      throw normalizeGeminiError(null, signal);
    }

    try {
      const params = buildInteractionParams({
        systemPrompt,
        messages,
        tools,
        maxOutputTokens,
        previousInteractionId,
        stream: false,
      });

      const interaction = await client.interactions.create(params, {
        signal,
        timeout_ms: timeoutMs,
      });

      return {
        provider: "gemini",
        model: resolvedModel,
        interactionId: interaction?.id || null,
        text: extractTextFromInteraction(interaction),
        toolCalls: extractToolCallsFromInteraction(interaction),
        usage: extractUsage(interaction?.usage),
      };
    } catch (err) {
      throw normalizeGeminiError(err, signal);
    }
  }

  async function* stream({
    systemPrompt,
    messages = [],
    tools = [],
    maxOutputTokens,
    previousInteractionId = null,
    signal,
  } = {}) {
    if (signal?.aborted) {
      throw normalizeGeminiError(null, signal);
    }

    try {
      const params = buildInteractionParams({
        systemPrompt,
        messages,
        tools,
        maxOutputTokens,
        previousInteractionId,
        stream: true,
      });

      const eventStream = await client.interactions.create(params, {
        signal,
        timeout_ms: timeoutMs,
      });

      // Lưu các step function_call đang gom arguments_delta theo step index
      const pendingCallsByStepIdx = new Map();
      let latestActiveCallIdx = null;
      let yieldedTextDelta = false;

      for await (const event of eventStream) {
        if (signal?.aborted) {
          throw normalizeGeminiError(null, signal);
        }

        const eventType = event?.event_type;

        if (eventType === "error") {
          const errPayload = event.error || event;
          const errObj = new Error(
            errPayload?.message || "Gemini API trả về lỗi trong luồng SSE"
          );
          if (errPayload?.status) errObj.status = errPayload.status;
          if (errPayload?.code === 429 || errPayload?.code === "RESOURCE_EXHAUSTED") {
            errObj.status = 429;
          }
          throw normalizeGeminiError(errObj, signal);
        }

        if (eventType === "interaction.status_update") {
          const st = String(event.status || event.interaction?.status || "").toLowerCase();
          if (st === "failed" || st === "cancelled" || st === "budget_exceeded") {
            throw normalizeGeminiError(
              new Error(`Gemini interaction kết thúc với trạng thái: ${st}`),
              signal
            );
          }
          continue;
        }

        if (eventType === "interaction.created") {
          if (event.interaction?.id) {
            yield { type: "meta", interactionId: event.interaction.id };
          }
          continue;
        }

        if (eventType === "step.start") {
          const step = event.step;
          if (step?.type === "function_call" && step.name) {
            const idxKey = event.index ?? pendingCallsByStepIdx.size;
            pendingCallsByStepIdx.set(idxKey, {
              callId: step.id,
              name: step.name,
              rawArgs: "",
              initialArgs: step.arguments,
            });
            latestActiveCallIdx = idxKey;
          }
          continue;
        }

        if (eventType === "step.delta" || eventType === "content.delta") {
          const delta = event.delta;
          if (delta?.type === "text" && typeof delta.text === "string" && delta.text.length > 0) {
            yieldedTextDelta = true;
            yield { type: "text_delta", text: delta.text };
          } else if (delta?.type === "arguments_delta") {
            const idxKey =
              event.index !== undefined && pendingCallsByStepIdx.has(event.index)
                ? event.index
                : latestActiveCallIdx;
            if (idxKey !== null && pendingCallsByStepIdx.has(idxKey)) {
              pendingCallsByStepIdx.get(idxKey).rawArgs += String(delta.arguments || "");
            }
          }
          continue;
        }

        if (eventType === "step.stop") {
          const idxKey = event.index;
          if (idxKey !== undefined && pendingCallsByStepIdx.has(idxKey)) {
            const callEntry = pendingCallsByStepIdx.get(idxKey);
            pendingCallsByStepIdx.delete(idxKey);
            const parsedArgs = callEntry.rawArgs.trim()
              ? safeParseJsonObject(callEntry.rawArgs)
              : safeParseJsonObject(callEntry.initialArgs);
            yield {
              type: "tool_call",
              callId: callEntry.callId,
              name: callEntry.name,
              arguments: parsedArgs,
            };
          }
          continue;
        }

        if (eventType === "interaction.completed") {
          const finalStatus = String(event.interaction?.status || "").toLowerCase();
          if (
            finalStatus === "failed" ||
            finalStatus === "cancelled" ||
            finalStatus === "budget_exceeded"
          ) {
            throw normalizeGeminiError(
              new Error(`Gemini interaction thất bại (${finalStatus})`),
              signal
            );
          }

          // Phòng trường hợp stream không phát step.stop riêng cho function_call
          for (const [, callEntry] of pendingCallsByStepIdx.entries()) {
            const parsedArgs = callEntry.rawArgs.trim()
              ? safeParseJsonObject(callEntry.rawArgs)
              : safeParseJsonObject(callEntry.initialArgs);
            yield {
              type: "tool_call",
              callId: callEntry.callId,
              name: callEntry.name,
              arguments: parsedArgs,
            };
          }
          pendingCallsByStepIdx.clear();

          // Fallback nếu interaction.completed mang output_text/steps nhưng chưa từng phát step.delta text
          if (!yieldedTextDelta && event.interaction) {
            const fallbackText = extractTextFromInteraction(event.interaction);
            if (fallbackText && fallbackText.trim().length > 0) {
              yieldedTextDelta = true;
              yield { type: "text_delta", text: fallbackText };
            }
          }

          yield {
            type: "usage",
            ...extractUsage(event.interaction?.usage),
          };
        }
      }
    } catch (err) {
      throw normalizeGeminiError(err, signal);
    }
  }

  return {
    name: "gemini",
    model: resolvedModel,
    generate,
    stream,
  };
}

module.exports = {
  normalizeGeminiModelName,
  createGeminiProvider,
};
