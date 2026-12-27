const { createAiProvider } = require("#services/ai/providerFactory.js");
const {
  serializeConsultationContext,
  serializeHistoricalDayContext,
} = require("#services/ai/contextSerializer.js");
const {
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

module.exports = {
  normalizeStructuredTribute,
  renderTributeMarkdown,
  generateHistoricalTribute,
  generateStructuredReading,
  streamStructuredReading,
};
