const env = require("#config/env.js");
const ApiError = require("#utils/ApiError.js");
const aiSessionRepository = require("#repositories/aiSession.repository.js");
const { createAiProvider } = require("#services/ai/providerFactory.js");
const {
  computeDeterministicHash,
  serializeConsultationContext,
  serializeHistoricalDayContext,
} = require("#services/ai/contextSerializer.js");
const {
  sanitizeUserQuestion,
  buildConsultationPrompt,
  buildHistoricalTributePrompt,
} = require("#services/ai/promptBuilder.js");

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
  contextInput = {},
  question,
  history = [],
  authUserId = null,
  providerOptions = {},
  signal,
} = {}) {
  const serialized = await serializeConsultationContext({
    feature,
    contextInput,
    authUserId,
  });

  const prompt = buildConsultationPrompt({
    feature: serialized.feature,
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
  contextInput = {},
  question,
  history = [],
  authUserId = null,
  providerOptions = {},
  signal,
} = {}) {
  const serialized = await serializeConsultationContext({
    feature,
    contextInput,
    authUserId,
  });

  const prompt = buildConsultationPrompt({
    feature: serialized.feature,
    canonicalContext: serialized.canonicalContext,
    question,
    history,
  });

  const adapter = createAiProvider(providerOptions);

  return {
    feature: serialized.feature,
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

/**
 * Pha 1 (Trước khi mở header SSE):
 * - Kiểm tra câu hỏi, xác thực quyền sở hữu phiên (chống IDOR trên cả User & Guest HMAC).
 * - Chạy `shared-engines` tính toán JSON gốc (Deterministic First).
 * - Tra cứu `ai_response_cache` và khởi tạo/cập nhật `ai_sessions` + `ai_messages` (user).
 * Mọi lỗi 400 / 401 / 404 xảy ra ở pha này đều trả JSON chuẩn qua `errorHandler`.
 */
async function prepareConsultSession(payload, authUserId = null) {
  const cleanedQuestion = sanitizeUserQuestion(payload.question);

  const providerOptions = {};
  if (env.isTest && Number.isInteger(payload._testChunkDelayMs) && payload._testChunkDelayMs > 0) {
    providerOptions.chunkDelayMs = payload._testChunkDelayMs;
  }
  const adapter = createAiProvider(providerOptions);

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
    if (hasFreshContext) {
      const reSerialized = await serializeConsultationContext({
        feature: existing.feature,
        contextInput: payload.contextInput,
        authUserId,
      });
      canonicalContext = reSerialized.canonicalContext;
    }

    const history = (existing.messages || []).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const prompt = buildConsultationPrompt({
      feature: existing.feature,
      canonicalContext,
      question: cleanedQuestion,
      history,
    });

    await aiSessionRepository.appendMessage({
      sessionId: existing.id,
      role: "user",
      content: cleanedQuestion,
    });

    return {
      session: existing,
      guestToken: !authUserId
        ? aiSessionRepository.signGuestSessionToken(existing.id)
        : undefined,
      isFollowUp: true,
      cachedHit: null,
      cacheInputHash: null,
      adapter,
      prompt,
      canonicalContext,
    };
  }

  // Trường hợp 2: Mở phiên hội thoại mới
  const serialized = await serializeConsultationContext({
    feature: payload.feature,
    contextInput: payload.contextInput || {},
    authUserId,
  });

  const normalizedQuestionKey = cleanedQuestion.toLowerCase().replace(/\s+/g, " ");
  const cacheInputHash = computeDeterministicHash({
    v: 2,
    feature: serialized.feature,
    model: adapter.model,
    contextHash: serialized.contextHash,
    question: normalizedQuestionKey,
  });

  const cachedHit = env.ai.cache.enabled
    ? await aiSessionRepository.findValidCache(cacheInputHash)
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
    canonicalContext: serialized.canonicalContext,
    question: cleanedQuestion,
    history: [],
  });

  return {
    session: createdSession,
    guestToken: !authUserId
      ? aiSessionRepository.signGuestSessionToken(createdSession.id)
      : undefined,
    isFollowUp: false,
    cachedHit,
    cacheInputHash,
    adapter,
    prompt,
    canonicalContext: serialized.canonicalContext,
  };
}

/**
 * Pha 2 (Sau khi đã mở header text/event-stream):
 * Phát sự kiện SSE (`session` -> `delta`+ -> `done` | `error`), lưu câu trả lời Assistant và ghi Cache.
 */
async function executeConsultSse(prepared, { emitEvent, signal }) {
  const {
    session,
    guestToken,
    isFollowUp,
    cachedHit,
    cacheInputHash,
    adapter,
    prompt,
  } = prepared;

  emitEvent("session", {
    sessionId: session.id,
    feature: session.feature,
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

  let accumulatedText = "";
  let finalUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

  try {
    const streamIter = adapter.stream({
      systemPrompt: prompt.systemPrompt,
      messages: prompt.messages,
      signal,
    });

    for await (const chunk of streamIter) {
      if (signal?.aborted) {
        throw new ApiError(499, "Đã dừng tạo phản hồi AI", {
          code: "AI_STREAM_ABORTED",
        });
      }

      if (chunk.type === "text_delta" && chunk.text) {
        accumulatedText += chunk.text;
        emitEvent("delta", { text: chunk.text });
      } else if (chunk.type === "usage") {
        finalUsage = {
          promptTokens: Number(chunk.promptTokens) || 0,
          completionTokens: Number(chunk.completionTokens) || 0,
          totalTokens:
            Number(chunk.totalTokens) ||
            (Number(chunk.promptTokens) || 0) + (Number(chunk.completionTokens) || 0),
        };
      }
    }

    const savedMsg = await aiSessionRepository.appendMessage({
      sessionId: session.id,
      role: "assistant",
      content: accumulatedText,
      promptTokens: finalUsage.promptTokens,
      completionTokens: finalUsage.completionTokens,
    });

    if (
      !isFollowUp &&
      env.ai.cache.enabled &&
      cacheInputHash &&
      accumulatedText.trim().length > 0
    ) {
      await aiSessionRepository
        .upsertCache({
          feature: session.feature,
          inputHash: cacheInputHash,
          responseText: accumulatedText,
          modelName: adapter.model,
          ttlHours: env.ai.cache.ttlHours,
        })
        .catch(() => null);
    }

    emitEvent("done", {
      sessionId: session.id,
      messageId: savedMsg.id,
      cached: false,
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
            promptTokens: finalUsage.promptTokens,
            completionTokens: finalUsage.completionTokens,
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
