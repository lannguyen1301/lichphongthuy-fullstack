const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const { createOllamaProvider } = require("#services/ai/providers/ollama.provider.js");
const { createGeminiProvider } = require("#services/ai/providers/gemini.provider.js");
const { createOpenRouterProvider } = require("#services/ai/providers/openrouter.provider.js");
const { createMockProvider } = require("#services/ai/providers/mock.provider.js");

/**
 * Factory khởi tạo AI Provider Adapter thống nhất theo cấu hình `.env` hoặc override.
 * Hỗ trợ:
 *  - "ollama"     (Mặc định môi trường Dev local 0 đồng — gemma4:26b)
 *  - "gemini"     (Production — @google/genai Interactions API — gemini-helium)
 *  - "openrouter" (Production Fallback — OpenAI-compatible SSE)
 *  - "mock"       (Môi trường NODE_ENV=test chạy offline deterministic)
 */
function createAiProvider(options = {}) {
  const providerName = String(options.provider || env.ai.provider || "gemini")
    .trim()
    .toLowerCase();

  const timeoutMs = options.timeoutMs ?? env.ai.requestTimeoutMs;
  const hardMaxCap = env.ai.maxOutputTokens;
  const requestedMax = Number(options.maxOutputTokens);
  const defaultMaxOutputTokens =
    Number.isInteger(requestedMax) && requestedMax > 0
      ? Math.min(requestedMax, hardMaxCap)
      : hardMaxCap;

  switch (providerName) {
    case "ollama":
      return createOllamaProvider({
        baseUrl: options.baseUrl ?? env.ai.ollama.baseUrl,
        model: options.model || env.ai.ollama.model,
        timeoutMs,
        defaultMaxOutputTokens,
        fetchImpl: options.fetchImpl,
      });

    case "gemini":
      return createGeminiProvider({
        apiKey: options.apiKey !== undefined ? options.apiKey : env.ai.gemini.apiKey,
        model: options.model || env.ai.gemini.model,
        timeoutMs,
        defaultMaxOutputTokens,
        store: options.store ?? true,
        genaiClient: options.genaiClient || null,
      });

    case "openrouter":
      return createOpenRouterProvider({
        apiKey: options.apiKey !== undefined ? options.apiKey : env.ai.openrouter.apiKey,
        baseUrl: options.baseUrl ?? env.ai.openrouter.baseUrl,
        model: options.model || env.ai.openrouter.model,
        appReferer: env.app.frontendUrl,
        timeoutMs,
        defaultMaxOutputTokens,
        fetchImpl: options.fetchImpl,
      });

    case "mock":
      return createMockProvider({
        model: options.model || "mock-deterministic-v2",
        chunkDelayMs: options.chunkDelayMs || 0,
        handler: options.handler || null,
      });

    default:
      throw ApiError.badRequest(
        `AI_PROVIDER "${providerName}" không được hỗ trợ (chỉ chấp nhận: ollama, gemini, openrouter, mock)`,
        { code: "AI_PROVIDER_INVALID" }
      );
  }
}

/**
 * Tự động tạo AI Provider dự phòng (Gemini <-> OpenRouter) khi nhà cung cấp chính lỗi/timeout/rỗng.
 * Trả về `null` nếu không có provider dự phòng khả dụng (chưa cấu hình API key tương ứng).
 */
function createFallbackAiProvider(primaryAdapter, options = {}) {
  if (options.fallbackProvider) {
    return createAiProvider(options.fallbackProvider);
  }

  const primaryName = String(primaryAdapter?.name || "").toLowerCase();
  const timeoutMs = options.timeoutMs ?? env.ai.requestTimeoutMs;
  const maxOutputTokens = options.maxOutputTokens;

  if (primaryName === "gemini" && env.ai.openrouter.apiKey) {
    return createAiProvider({
      provider: "openrouter",
      timeoutMs,
      maxOutputTokens,
    });
  }

  if (primaryName === "openrouter" && env.ai.gemini.apiKey) {
    return createAiProvider({
      provider: "gemini",
      timeoutMs,
      maxOutputTokens,
    });
  }

  return null;
}

module.exports = {
  createAiProvider,
  createFallbackAiProvider,
};
