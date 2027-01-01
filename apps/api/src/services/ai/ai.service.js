const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const { parseCursorRequest, buildCursorMeta } = require("#utils/cursor.js");
const aiSessionRepository = require("#repositories/aiSession.repository.js");
const cacheService = require("#services/cache.service.js");
const systemSettingService = require("#services/systemSetting.service.js");
const aiMetrics = require("#services/ai/aiMetrics.service.js");

const AI_MAINTENANCE_MESSAGE = "Tính năng Trợ lý AI đang tạm bảo trì. Vui lòng thử lại sau.";

async function assertAiFeatureEnabled() {
  const enabled = await systemSettingService.isAiEnabled();
  if (!enabled) {
    throw ApiError.serviceUnavailable(AI_MAINTENANCE_MESSAGE, {
      code: "AI_MAINTENANCE_DISABLED",
    });
  }
}
const {
  createAiProvider,
  createFallbackAiProvider,
} = require("#services/ai/providerFactory.js");
const {
  MAX_TOOL_ROUNDS,
  getAiToolDefinitions,
  getToolMeta,
  executeAiToolCall,
} = require("#services/ai/aiTools.registry.js");
const {
  computeDeterministicHash,
  serializeConsultationContext,
  serializeHistoricalDayContext,
} = require("#services/ai/contextSerializer.js");
const {
  normalizeSubTopic,
  sanitizePageSummary,
  sanitizeUserQuestion,
  buildConsultationPrompt,
  buildHistoricalTributePrompt,
} = require("#services/ai/promptBuilder.js");

let testProviderOverride = null;

function setTestProviderOverride(overrideConfig = null) {
  if (!env.isTest) {
    throw new Error("setTestProviderOverride chỉ được phép gọi trong môi trường NODE_ENV=test");
  }
  testProviderOverride = overrideConfig;
}

/**
 * Tra cứu AI Response Cache 2 tầng:
 * - L1: Redis (hoặc Bounded Memory LRU khi fallback) trả tức thì < 1ms + tăng hitCount L2 nền.
 * - L2: PostgreSQL `ai_response_cache` bọc trong Single-Flight chống stampede + backfill ngược lên L1.
 */
async function findTwoTierAiCache(inputHash) {
  if (!inputHash) return null;
  const l1Key = cacheService.buildAiCacheKey(inputHash);
  const l1Hit = await cacheService.getJson(l1Key, { namespace: "ai" });

  if (l1Hit && typeof l1Hit.responseText === "string" && l1Hit.responseText.trim()) {
    const notExpired =
      !l1Hit.expiresAt || new Date(l1Hit.expiresAt).getTime() > Date.now();
    if (notExpired) {
      if (env.db.isConfigured) {
        aiSessionRepository.incrementCacheHitCount(inputHash).catch(() => null);
      }
      return { ...l1Hit, cacheLayer: "L1" };
    }
    await cacheService.delKey(l1Key, { namespace: "ai" });
  }

  return cacheService.runSingleFlight(`ai:l2:${inputHash}`, async () => {
    const recheckL1 = await cacheService.getJson(l1Key, { namespace: "ai" });
    if (recheckL1 && typeof recheckL1.responseText === "string") {
      return { ...recheckL1, cacheLayer: "L1" };
    }

    const row = await aiSessionRepository.findValidCache(inputHash);
    if (!row) return null;

    const expiresAtMs = new Date(row.expiresAt).getTime();
    const remainingMs = expiresAtMs - Date.now();
    const l1MaxMs = env.ai.cache.l1TtlSeconds * 1000;
    const backfillTtlMs = Math.min(l1MaxMs, remainingMs);

    const payload = {
      feature: row.feature,
      inputHash: row.inputHash,
      responseText: row.responseText,
      modelName: row.modelName,
      expiresAt: new Date(row.expiresAt).toISOString(),
    };

    if (backfillTtlMs > 0) {
      await cacheService.setJson(l1Key, payload, {
        ttlMs: backfillTtlMs,
        jitter: false,
        namespace: "ai",
      });
    }

    return { ...payload, cacheLayer: "L2" };
  });
}

/**
 * Ghi đồng thời Write-Through xuống L2 PostgreSQL và L1 Redis/Memory.
 */
async function writeTwoTierAiCache({ feature, inputHash, responseText, modelName, ttlHours }) {
  if (!inputHash || !responseText || !String(responseText).trim()) return null;

  const fallbackExpiresMs = Date.now() + Math.max(1, Number(ttlHours) || 72) * 3600 * 1000;
  const row = await aiSessionRepository
    .upsertCache({
      feature,
      inputHash,
      responseText,
      modelName,
      ttlHours,
    })
    .catch(() => null);

  const expiresAtIso = row?.expiresAt
    ? new Date(row.expiresAt).toISOString()
    : new Date(fallbackExpiresMs).toISOString();
  const remainingMs = new Date(expiresAtIso).getTime() - Date.now();
  const ttlMs = Math.min(env.ai.cache.l1TtlSeconds * 1000, remainingMs);

  if (ttlMs > 0) {
    const l1Key = cacheService.buildAiCacheKey(inputHash);
    await cacheService.setJson(
      l1Key,
      {
        feature,
        inputHash,
        responseText: String(responseText),
        modelName: String(modelName || "gemini-helium").slice(0, 80),
        expiresAt: expiresAtIso,
      },
      {
        ttlMs,
        jitter: false,
        namespace: "ai",
      }
    );
  }

  return row;
}

function extractJsonCandidate(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return null;

  // 1. Thử bóc từ khối ```json ... ``` nếu LLM bọc Markdown fence
  const fenceMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch (_ignore) {
      // Thử tiếp cách 2
    }
  }

  // 2. Thử parse trực tiếp hoặc cắt từ dấu { đầu tiên đến dấu } cuối cùng
  try {
    return JSON.parse(text);
  } catch (_err) {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(text.slice(start, end + 1));
      } catch (_ignore2) {
        return null;
      }
    }
    return null;
  }
}

function normalizeStructuredTribute(rawText, dayContext) {
  const parsed = extractJsonCandidate(rawText);
  const commLabel =
    Array.isArray(dayContext.commemorations) && dayContext.commemorations.length > 0
      ? dayContext.commemorations.join(" • ")
      : `Tiết ${dayContext.solarTerm}`;

  const fallbackSummary = `Dương lịch ${dayContext.solarDisplay} — ${dayContext.lunarDisplay}, năm ${dayContext.pillars.year}, ngày ${dayContext.pillars.day} (${dayContext.napAm.day}), tiết khí ${dayContext.solarTerm}, trực ${dayContext.truc?.name || ""}.`;

  const cleanStr = (val, fallback) =>
    typeof val === "string" && val.trim().length > 0 ? val.trim() : fallback;

  if (parsed && typeof parsed === "object") {
    return {
      title: cleanStr(
        parsed.title,
        `Tri Ân & Chiêm Nghiệm Ngày ${dayContext.solarDisplay} (${commLabel})`
      ),
      lunarSolarSummary: cleanStr(parsed.lunarSolarSummary, fallbackSummary),
      historicalTribute: cleanStr(
        parsed.historicalTribute,
        `Ngày ${dayContext.solarDisplay} (${commLabel}) gợi nhắc truyền thống văn hóa và lịch sử gắn kết cộng đồng Việt Nam qua nhiều thế hệ.`
      ),
      practicalGuidance: cleanStr(
        parsed.practicalGuidance,
        `Trực ${dayContext.truc?.name || "hôm nay"} (${dayContext.truc?.short || "cân bằng"}) thích hợp sắp xếp công việc chu đáo, giữ hòa khí và ưu tiên khung giờ thuận lợi (${dayContext.goodHoursSummary || "buổi sáng"}).`
      ),
      closingReflection: cleanStr(
        parsed.closingReflection,
        "Trân trọng cội nguồn và sống chủ động mỗi ngày là nền tảng của bình an bền vững."
      ),
    };
  }

  // Fallback an toàn nếu model local trả văn bản tự do không phải JSON
  const prose = String(rawText || "").trim();
  return {
    title: `Tri Ân & Chiêm Nghiệm Ngày ${dayContext.solarDisplay} (${commLabel})`,
    lunarSolarSummary: fallbackSummary,
    historicalTribute:
      prose ||
      `Ngày ${dayContext.solarDisplay} (${commLabel}) mang ý nghĩa nhắc nhớ nếp sống văn hóa và truyền thống nhân văn của người Việt.`,
    practicalGuidance: `Theo lịch pháp, trực ${dayContext.truc?.name || ""} (${dayContext.truc?.desc || ""}) khuyên giữ nhịp sinh hoạt điều độ, hành xử điềm tĩnh và thực tế.`,
    closingReflection:
      "Trân trọng quá khứ, vững vàng hiện tại để mở lối tương lai.",
  };
}

function renderTributeMarkdown(structured, dayContext) {
  const badges = [
    `Dương lịch: ${dayContext.solarDisplay}`,
    `Âm lịch: ${dayContext.lunarDisplay}`,
    `Tiết khí: ${dayContext.solarTerm}`,
    `Trực: ${dayContext.truc?.name || ""}`,
  ].join(" • ");

  return [
    `# ${structured.title}`,
    ``,
    `> **${badges}**`,
    `> ${structured.lunarSolarSummary}`,
    ``,
    `## 1. Tri ân Lịch sử & Văn hóa Truyền thống`,
    structured.historicalTribute,
    ``,
    `## 2. Luận giải & Gợi ý Ứng xử Thực tế`,
    structured.practicalGuidance,
    ``,
    `---`,
    `*${structured.closingReflection}*`,
    ``,
  ].join("\n");
}

/**
 * Pipeline tạo nội dung Tri ân lịch sử & Luận giải ngày chuẩn cấu trúc (Mục 4.1).
 */
async function generateHistoricalTribute({
  date,
  topic = "",
  providerOptions = {},
  signal,
} = {}) {
  const dayContext = serializeHistoricalDayContext({ date, topic });
  const { systemPrompt, messages } = buildHistoricalTributePrompt({ dayContext });
  const adapter = createAiProvider(providerOptions);

  const response = await adapter.generate({
    systemPrompt,
    messages,
    signal,
  });

  const structured = normalizeStructuredTribute(response.text, dayContext);
  const markdown = renderTributeMarkdown(structured, dayContext);

  return {
    provider: adapter.name,
    model: response.model || adapter.model,
    dayContext,
    structured,
    markdown,
    usage: response.usage,
  };
}

/**
 * Luận giải Huyền học đồng bộ (Unary) qua Provider Adapter theo nguyên tắc Deterministic First.
 */
async function generateStructuredReading({
  feature,
  subTopic = null,
  pageSummary = "",
  contextInput = {},
  question,
  history = [],
  authUserId = null,
  providerOptions = {},
  signal,
} = {}) {
  await assertAiFeatureEnabled();

  const serialized = await serializeConsultationContext({
    feature,
    subTopic,
    pageSummary,
    contextInput,
    authUserId,
  });

  const prompt = buildConsultationPrompt({
    feature: serialized.feature,
    subTopic: serialized.subTopic,
    pageSummary: serialized.pageSummary,
    canonicalContext: serialized.canonicalContext,
    question,
    history,
  });

  const adapter = createAiProvider(providerOptions);
  const result = await adapter.generate({
    systemPrompt: prompt.systemPrompt,
    messages: prompt.messages,
    signal,
  });

  return {
    feature: serialized.feature,
    ...(serialized.subTopic ? { subTopic: serialized.subTopic } : {}),
    title: serialized.defaultTitle,
    provider: adapter.name,
    model: result.model || adapter.model,
    contextHash: serialized.contextHash,
    canonicalContext: serialized.canonicalContext,
    answer: result.text,
    usage: result.usage,
  };
}

/**
 * Khởi tạo luồng Stream luận giải Huyền học theo ngữ cảnh (nền tảng cho SSE Mục 4.2).
 */
async function streamStructuredReading({
  feature,
  subTopic = null,
  pageSummary = "",
  contextInput = {},
  question,
  history = [],
  authUserId = null,
  providerOptions = {},
  signal,
} = {}) {
  await assertAiFeatureEnabled();

  const serialized = await serializeConsultationContext({
    feature,
    subTopic,
    pageSummary,
    contextInput,
    authUserId,
  });

  const prompt = buildConsultationPrompt({
    feature: serialized.feature,
    subTopic: serialized.subTopic,
    pageSummary: serialized.pageSummary,
    canonicalContext: serialized.canonicalContext,
    question,
    history,
  });

  const adapter = createAiProvider(providerOptions);

  return {
    feature: serialized.feature,
    ...(serialized.subTopic ? { subTopic: serialized.subTopic } : {}),
    title: serialized.defaultTitle,
    provider: adapter.name,
    model: adapter.model,
    contextHash: serialized.contextHash,
    canonicalContext: serialized.canonicalContext,
    cleanedQuestion: prompt.cleanedQuestion,
    stream: adapter.stream({
      systemPrompt: prompt.systemPrompt,
      messages: prompt.messages,
      signal,
    }),
  };
}

function splitCachedResponseChunks(text, targetSize = 48) {
  const str = String(text || "");
  if (!str) return [];
  if (str.length <= targetSize) {
    const mid = Math.max(1, Math.floor(str.length / 2));
    return str.length > 1 ? [str.slice(0, mid), str.slice(mid)] : [str];
  }
  const chunks = [];
  for (let i = 0; i < str.length; i += targetSize) {
    chunks.push(str.slice(i, i + targetSize));
  }
  return chunks;
}

function buildCrossTurnHistoryFromDb(dbMessages = []) {
  const history = [];
  let pendingToolSummaries = [];

  for (const m of dbMessages) {
    if (!m) continue;
    if (m.role === "tool") {
      try {
        const parsed = JSON.parse(m.content);
        if (parsed?.tool) {
          pendingToolSummaries.push(`${parsed.tool}: ${JSON.stringify(parsed.outcome)}`);
        }
      } catch (_ignore) {
        // Bỏ qua bản ghi tool không phải JSON
      }
      continue;
    }

    if (m.role === "assistant") {
      const enrichedContent =
        pendingToolSummaries.length > 0
          ? `[Dữ liệu Engine đã tra cứu: ${pendingToolSummaries.join(" | ")}]\n${m.content}`
          : m.content;
      pendingToolSummaries = [];
      history.push({ role: "assistant", content: enrichedContent });
      continue;
    }

    if (m.role === "user") {
      pendingToolSummaries = [];
      history.push({ role: "user", content: m.content });
    }
  }

  return history;
}

/**
 * Pha 1 (Trước khi mở header SSE):
 * - Kiểm tra câu hỏi, xác thực quyền sở hữu phiên (chống IDOR trên cả User & Guest HMAC).
 * - Chạy `shared-engines` tính toán JSON gốc (Deterministic First).
 * - Tra cứu `ai_response_cache` và khởi tạo/cập nhật `ai_sessions` + `ai_messages` (user).
 * Mọi lỗi 400 / 401 / 404 xảy ra ở pha này đều trả JSON chuẩn qua `errorHandler`.
 */
async function prepareConsultSession(payload, authUserId = null) {
  await assertAiFeatureEnabled();

  const cleanedQuestion = sanitizeUserQuestion(payload.question);

  const providerOptions =
    env.isTest && testProviderOverride ? { ...testProviderOverride } : {};
  if (env.isTest && Number.isInteger(payload._testChunkDelayMs) && payload._testChunkDelayMs > 0) {
    providerOptions.chunkDelayMs = payload._testChunkDelayMs;
  }
  const adapter = createAiProvider(providerOptions);
  const fallbackAdapter = createFallbackAiProvider(adapter, providerOptions);

  // Trường hợp 1: Hỏi nối tiếp trên phiên hội thoại đã tồn tại
  if (payload.sessionId) {
    const existing = await aiSessionRepository.findAccessibleSession(payload.sessionId, {
      authUserId,
      guestToken: payload.guestToken || null,
    });

    if (!existing) {
      throw ApiError.notFound("Không tìm thấy phiên trò chuyện AI", {
        code: "AI_SESSION_NOT_FOUND",
      });
    }

    if (payload.feature && payload.feature !== existing.feature) {
      throw ApiError.badRequest("Phân hệ yêu cầu không khớp với phiên hội thoại hiện tại", {
        code: "AI_SESSION_FEATURE_MISMATCH",
      });
    }

    const hasFreshContext =
      payload.contextInput &&
      typeof payload.contextInput === "object" &&
      Object.keys(payload.contextInput).length > 0;

    let canonicalContext = existing.contextSnapshot;
    const resolvedSubTopic = normalizeSubTopic(
      payload.subTopic || payload.contextInput?.subTopic || canonicalContext?.subTopic
    );
    const resolvedPageSummary = sanitizePageSummary(
      payload.pageSummary || payload.contextInput?.pageSummary || canonicalContext?.pageSummary
    );

    if (hasFreshContext) {
      const reSerialized = await serializeConsultationContext({
        feature: existing.feature,
        subTopic: resolvedSubTopic,
        pageSummary: resolvedPageSummary,
        contextInput: payload.contextInput,
        authUserId,
      });
      canonicalContext = reSerialized.canonicalContext;
    }

    const history = buildCrossTurnHistoryFromDb(existing.messages || []);

    const prompt = buildConsultationPrompt({
      feature: existing.feature,
      subTopic: resolvedSubTopic,
      pageSummary: resolvedPageSummary,
      canonicalContext,
      question: cleanedQuestion,
      history,
      enableToolHint: true,
    });

    await aiSessionRepository.appendMessage({
      sessionId: existing.id,
      role: "user",
      content: cleanedQuestion,
    });

    return {
      session: existing,
      authUserId,
      guestToken: !authUserId
        ? aiSessionRepository.signGuestSessionToken(existing.id)
        : undefined,
      isFollowUp: true,
      cachedHit: null,
      cacheInputHash: null,
      adapter,
      fallbackAdapter,
      prompt,
      canonicalContext,
    };
  }

  // Trường hợp 2: Mở phiên hội thoại mới
  const serialized = await serializeConsultationContext({
    feature: payload.feature,
    subTopic: payload.subTopic,
    pageSummary: payload.pageSummary,
    contextInput: payload.contextInput || {},
    authUserId,
  });

  const normalizedQuestionKey = cleanedQuestion.toLowerCase().replace(/\s+/g, " ");
  const cacheInputHash = computeDeterministicHash({
    v: 2,
    feature: serialized.feature,
    ...(serialized.subTopic ? { subTopic: serialized.subTopic } : {}),
    model: adapter.model,
    contextHash: serialized.contextHash,
    question: normalizedQuestionKey,
  });

  const cachedHit =
    env.ai.cache.enabled && !(env.isTest && testProviderOverride)
      ? await findTwoTierAiCache(cacheInputHash)
      : null;

  const createdSession = await aiSessionRepository.createSession({
    userId: authUserId,
    feature: serialized.feature,
    title: serialized.defaultTitle,
    contextSnapshot: serialized.canonicalContext,
    provider: adapter.name,
    modelName: adapter.model,
  });

  await aiSessionRepository.appendMessage({
    sessionId: createdSession.id,
    role: "user",
    content: cleanedQuestion,
  });

  const prompt = buildConsultationPrompt({
    feature: serialized.feature,
    subTopic: serialized.subTopic,
    pageSummary: serialized.pageSummary,
    canonicalContext: serialized.canonicalContext,
    question: cleanedQuestion,
    history: [],
    enableToolHint: true,
  });

  return {
    session: createdSession,
    authUserId,
    guestToken: !authUserId
      ? aiSessionRepository.signGuestSessionToken(createdSession.id)
      : undefined,
    isFollowUp: false,
    cachedHit,
    cacheInputHash,
    adapter,
    fallbackAdapter,
    prompt,
    canonicalContext: serialized.canonicalContext,
  };
}

/**
 * Pha 2 (Sau khi đã mở header text/event-stream):
 * - Hỗ trợ vòng lặp Agent Tool Calling (`analyze_sim`, `build_kymon_chart`, `convert_lunar_date`)
 *   với trần cứng `MAX_TOOL_ROUNDS = 2`.
 * - Tự động fallback sang nhà cung cấp AI dự phòng (Gemini <-> OpenRouter) nếu provider chính
 *   lỗi, timeout hoặc trả 0 ký tự hiển thị trước khi phát nội dung tới client.
 * - Phát sự kiện SSE (`session` -> `tool_status`* -> `delta`+ -> `done` | `error`), tuyệt đối
 *   không đóng im lặng hoặc phát `done` với nội dung rỗng.
 */
async function executeConsultSse(prepared, { emitEvent, signal }) {
  const {
    session,
    authUserId,
    guestToken,
    isFollowUp,
    cachedHit,
    cacheInputHash,
    adapter,
    fallbackAdapter = null,
    prompt,
  } = prepared;

  emitEvent("session", {
    sessionId: session.id,
    feature: session.feature,
    ...(prompt?.subTopic ? { subTopic: prompt.subTopic } : {}),
    title: session.title,
    provider: adapter.name,
    model: adapter.model,
    cached: Boolean(cachedHit),
    ...(guestToken ? { guestToken } : {}),
  });

  if (cachedHit) {
    const chunks = splitCachedResponseChunks(cachedHit.responseText, 48);
    for (const piece of chunks) {
      if (signal?.aborted) return;
      emitEvent("delta", { text: piece });
    }

    const savedMsg = await aiSessionRepository.appendMessage({
      sessionId: session.id,
      role: "assistant",
      content: cachedHit.responseText,
      promptTokens: 0,
      completionTokens: 0,
    });

    emitEvent("done", {
      sessionId: session.id,
      messageId: savedMsg.id,
      cached: true,
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    });
    return;
  }

  const hardToolRoundCap = Math.min(MAX_TOOL_ROUNDS, env.ai.maxToolRounds);
  const toolDefinitions = getAiToolDefinitions();
  let accumulatedText = "";
  let totalPromptTokens = 0;
  let totalCompletionTokens = 0;
  let executedToolsCount = 0;
  let activeModelName = adapter.model;
  let hasEmittedVisibleDelta = false;

  const runAdapterLoop = async (targetAdapter) => {
    const workingMessages = [...prompt.messages];
    let previousInteractionId = null;
    let localAccumulatedText = "";
    let localPromptTokens = 0;
    let localCompletionTokens = 0;
    let localExecutedTools = 0;
    let localPendingLeadingWhitespace = "";
    let localHasVisibleOutput = false;

    let round = 0;
    while (round <= hardToolRoundCap) {
      if (signal?.aborted) {
        throw new ApiError(499, "Đã dừng tạo phản hồi AI", {
          code: "AI_STREAM_ABORTED",
        });
      }

      const canCallTools = round < hardToolRoundCap;
      const activeTools = canCallTools ? toolDefinitions : [];
      const effectiveSystemPrompt = canCallTools
        ? prompt.systemPrompt
        : `${prompt.systemPrompt}\n\n[CHỈ THỊ TỔNG HỢP CUỐI]: Đã chạm trần tối đa ${hardToolRoundCap} vòng gọi công cụ. KHÔNG gọi thêm công cụ nào nữa; hãy tổng hợp câu trả lời hoàn chỉnh, trung lập và thực dụng ngay từ dữ liệu JSON đã thu thập ở trên.`;

      const roundToolCalls = [];
      let roundInteractionId = null;

      const streamIter = targetAdapter.stream({
        systemPrompt: effectiveSystemPrompt,
        messages: workingMessages,
        tools: activeTools,
        previousInteractionId,
        signal,
      });

      for await (const chunk of streamIter) {
        if (signal?.aborted) {
          throw new ApiError(499, "Đã dừng tạo phản hồi AI", {
            code: "AI_STREAM_ABORTED",
          });
        }

        if (chunk.type === "meta" && chunk.interactionId) {
          roundInteractionId = chunk.interactionId;
          continue;
        }

        if (chunk.type === "text_delta" && typeof chunk.text === "string" && chunk.text.length > 0) {
          if (!localHasVisibleOutput) {
            const combinedLead = `${localPendingLeadingWhitespace}${chunk.text}`;
            if (combinedLead.trim().length === 0) {
              localPendingLeadingWhitespace = combinedLead;
              continue;
            }
            localHasVisibleOutput = true;
            hasEmittedVisibleDelta = true;
            localPendingLeadingWhitespace = "";
            localAccumulatedText += combinedLead;
            accumulatedText = localAccumulatedText;
            emitEvent("delta", { text: combinedLead });
          } else {
            localAccumulatedText += chunk.text;
            accumulatedText = localAccumulatedText;
            emitEvent("delta", { text: chunk.text });
          }
          continue;
        }

        if (chunk.type === "tool_call" && canCallTools && chunk.name) {
          roundToolCalls.push({
            callId: chunk.callId || `tc_r${round + 1}_${roundToolCalls.length + 1}`,
            name: chunk.name,
            arguments: chunk.arguments || {},
          });
          continue;
        }

        if (chunk.type === "usage") {
          localPromptTokens += Number(chunk.promptTokens) || 0;
          localCompletionTokens += Number(chunk.completionTokens) || 0;
        }
      }

      // Nếu model không yêu cầu gọi tool (hoặc đã ở lượt tổng hợp cuối chạm trần MAX_TOOL_ROUNDS) -> kết thúc vòng lặp
      if (roundToolCalls.length === 0 || !canCallTools) {
        break;
      }

      previousInteractionId = roundInteractionId || null;
      workingMessages.push({
        role: "assistant",
        content: "",
        toolCalls: roundToolCalls,
      });

      for (const tc of roundToolCalls) {
        if (signal?.aborted) {
          throw new ApiError(499, "Đã dừng tạo phản hồi AI", {
            code: "AI_STREAM_ABORTED",
          });
        }

        const meta = getToolMeta(tc.name);
        emitEvent("tool_status", {
          phase: "running",
          tool: tc.name,
          label: meta.runningLabel,
          round: round + 1,
        });

        const outcome = await executeAiToolCall(tc.name, tc.arguments, { authUserId });
        localExecutedTools += 1;

        const serializedOutcome = JSON.stringify(outcome);

        await aiSessionRepository.appendMessage({
          sessionId: session.id,
          role: "tool",
          content: JSON.stringify({
            callId: tc.callId,
            tool: tc.name,
            arguments: tc.arguments,
            outcome,
          }),
          promptTokens: 0,
          completionTokens: 0,
        });

        workingMessages.push({
          role: "tool",
          callId: tc.callId,
          name: tc.name,
          content: serializedOutcome,
        });

        emitEvent("tool_status", {
          phase: outcome.ok ? "completed" : "error",
          tool: tc.name,
          label: outcome.ok ? meta.completedLabel : meta.errorLabel,
          round: round + 1,
        });
      }

      round += 1;
    }

    if (!localAccumulatedText.trim() && localExecutedTools > 0) {
      const fallbackSynthesis =
        "Đã hoàn tất tra cứu dữ liệu từ hệ thống Engine. Bạn vui lòng xem các chỉ số hoặc đặt câu hỏi chi tiết hơn về khía cạnh muốn luận sâu.";
      localAccumulatedText = fallbackSynthesis;
      accumulatedText = fallbackSynthesis;
      hasEmittedVisibleDelta = true;
      emitEvent("delta", { text: fallbackSynthesis });
    }

    if (!localAccumulatedText.trim()) {
      throw ApiError.serviceUnavailable(
        "Trợ lý AI chưa nhận được nội dung phản hồi từ nhà cung cấp. Vui lòng thử lại sau vài giây.",
        { code: "AI_EMPTY_RESPONSE" }
      );
    }

    return {
      text: localAccumulatedText,
      promptTokens: localPromptTokens,
      completionTokens: localCompletionTokens,
      executedTools: localExecutedTools,
      modelName: targetAdapter.model,
    };
  };

  try {
    let outcome;
    aiMetrics.recordAttempt(adapter.name);
    try {
      outcome = await runAdapterLoop(adapter);
      aiMetrics.recordSuccess(adapter.name);
    } catch (primaryErr) {
      const isAborted = signal?.aborted || primaryErr?.code === "AI_STREAM_ABORTED";
      if (!isAborted) {
        aiMetrics.recordError(adapter.name, primaryErr?.code || "AI_STREAM_ERROR");
      }
      if (isAborted || hasEmittedVisibleDelta || !fallbackAdapter) {
        throw primaryErr;
      }

      if (!env.isTest) {
        console.warn(
          `[AI Fallback] Provider "${adapter.name}" thất bại (${primaryErr?.code || "ERROR"}), tự chuyển sang "${fallbackAdapter.name}".`
        );
      }
      aiMetrics.recordAttempt(fallbackAdapter.name);
      try {
        outcome = await runAdapterLoop(fallbackAdapter);
        aiMetrics.recordSuccess(fallbackAdapter.name);
      } catch (fallbackErr) {
        const isFallbackAborted =
          signal?.aborted || fallbackErr?.code === "AI_STREAM_ABORTED";
        if (!isFallbackAborted) {
          aiMetrics.recordError(fallbackAdapter.name, fallbackErr?.code || "AI_STREAM_ERROR");
        }
        throw fallbackErr;
      }
    }

    accumulatedText = outcome.text;
    totalPromptTokens = outcome.promptTokens;
    totalCompletionTokens = outcome.completionTokens;
    executedToolsCount = outcome.executedTools;
    activeModelName = outcome.modelName || adapter.model;

    const finalUsage = {
      promptTokens: totalPromptTokens,
      completionTokens: totalCompletionTokens,
      totalTokens: totalPromptTokens + totalCompletionTokens,
    };

    const savedMsg = await aiSessionRepository.appendMessage({
      sessionId: session.id,
      role: "assistant",
      content: accumulatedText,
      promptTokens: finalUsage.promptTokens,
      completionTokens: finalUsage.completionTokens,
    });

    if (
      !isFollowUp &&
      executedToolsCount === 0 &&
      env.ai.cache.enabled &&
      !(env.isTest && testProviderOverride) &&
      cacheInputHash &&
      accumulatedText.trim().length > 0
    ) {
      await writeTwoTierAiCache({
        feature: session.feature,
        inputHash: cacheInputHash,
        responseText: accumulatedText,
        modelName: activeModelName,
        ttlHours: env.ai.cache.ttlHours,
      }).catch(() => null);
    }

    emitEvent("done", {
      sessionId: session.id,
      messageId: savedMsg.id,
      cached: false,
      toolsExecuted: executedToolsCount,
      usage: finalUsage,
    });
  } catch (err) {
    if (signal?.aborted || err?.code === "AI_STREAM_ABORTED") {
      if (accumulatedText.trim().length > 0) {
        await aiSessionRepository
          .appendMessage({
            sessionId: session.id,
            role: "assistant",
            content: `${accumulatedText}\n\n_[Đã dừng tạo theo yêu cầu]_`,
            promptTokens: totalPromptTokens,
            completionTokens: totalCompletionTokens,
          })
          .catch(() => null);
      }
      return;
    }

    emitEvent("error", {
      code: err?.code || "AI_STREAM_ERROR",
      message:
        err?.message || "Kết nối tới Trợ lý AI tạm thời bị gián đoạn. Vui lòng thử lại sau.",
    });
  }
}

async function listUserSessions(authUserId, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 15));
  const feature = query.feature || null;

  // Cursor opt-in: `cursor` hiện diện ("" = trang đầu). Vắng mặt -> giữ nguyên offset page/limit.
  if (query.cursor !== undefined) {
    const { keys } = parseCursorRequest("aiSession", "updatedAt_desc", query.cursor);
    const { items, hasMore, nextKeys } = await aiSessionRepository.listKeysetByUser(authUserId, {
      limit,
      feature,
      cursorKeys: keys,
    });
    return {
      items,
      meta: buildCursorMeta("aiSession", "updatedAt_desc", { limit, hasMore, nextKeys }),
    };
  }

  const { items, total } = await aiSessionRepository.listByUser(authUserId, {
    page,
    limit,
    feature,
  });

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getSessionDetail(sessionId, { authUserId = null, guestToken = null } = {}) {
  const session = await aiSessionRepository.findAccessibleSession(sessionId, {
    authUserId,
    guestToken,
  });

  if (!session) {
    throw ApiError.notFound("Không tìm thấy phiên trò chuyện AI", {
      code: "AI_SESSION_NOT_FOUND",
    });
  }

  return { session };
}

async function deleteUserSession(sessionId, authUserId) {
  const deleted = await aiSessionRepository.deleteByIdAndUser(sessionId, authUserId);
  if (!deleted) {
    throw ApiError.notFound("Không tìm thấy phiên trò chuyện AI", {
      code: "AI_SESSION_NOT_FOUND",
    });
  }
  return { id: sessionId };
}

module.exports = {
  setTestProviderOverride,
  findTwoTierAiCache,
  writeTwoTierAiCache,
  normalizeStructuredTribute,
  renderTributeMarkdown,
  generateHistoricalTribute,
  generateStructuredReading,
  streamStructuredReading,
  prepareConsultSession,
  executeConsultSse,
  listUserSessions,
  getSessionDetail,
  deleteUserSession,
};
