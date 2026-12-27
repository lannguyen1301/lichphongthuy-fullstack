const ApiError = require("#utils/ApiError.js");

function extractXmlJsonBlock(text, tagName) {
  if (!text) return null;
  const regex = new RegExp(`(?:^|\\n)<${tagName}>\\s*([\\s\\S]*?)\\s*</${tagName}>`, "i");
  const match = String(text).match(regex);
  if (!match || !match[1]) return null;
  try {
    return JSON.parse(match[1].trim());
  } catch (_err) {
    return null;
  }
}

function buildDeterministicMockText(systemPrompt, messages = []) {
  // 1. Nếu là pipeline Tri ân lịch sử & văn hóa truyền thống (Mục 4.1)
  const dayCtx = extractXmlJsonBlock(systemPrompt, "DAY_CONTEXT_JSON");
  if (dayCtx) {
    const commText =
      Array.isArray(dayCtx.commemorations) && dayCtx.commemorations.length > 0
        ? dayCtx.commemorations.join(", ")
        : `Tiết ${dayCtx.solarTerm}`;

    return JSON.stringify(
      {
        title: `Tri Ân & Chiêm Nghiệm Ngày ${dayCtx.solarDisplay} (${commText})`,
        lunarSolarSummary: `Dương lịch ${dayCtx.solarDisplay} ứng với ngày ${dayCtx.lunarDisplay} năm ${dayCtx.pillars?.year} (${dayCtx.napAm?.day}), tiết khí ${dayCtx.solarTerm}, trực ${dayCtx.truc?.name}.`,
        historicalTribute: `Trong dòng chảy lịch sử và văn hóa Việt Nam, mốc ${commText} nhắc nhớ truyền thống uống nước nhớ nguồn, trân trọng công lao tiền nhân và nhịp điệu thiên nhiên gắn bó với đời sống cộng đồng.`,
        practicalGuidance: `Theo tinh thần lịch pháp thực dụng, trực ${dayCtx.truc?.name} (${dayCtx.truc?.short}) phù hợp để sắp xếp công việc rõ ràng, giữ giao tiếp ôn hòa và ưu tiên các khung giờ cát (${dayCtx.goodHoursSummary || "buổi sáng"}) cho việc quan trọng.`,
        closingReflection: `Giữ tâm thế điềm tĩnh, biết ơn quá khứ và chủ động hành động đúng thời điểm chính là phong thủy bền vững nhất.`,
      },
      null,
      2
    );
  }

  // 2. Nếu là luận giải Huyền học từ <DETERMINISTIC_ENGINE_JSON>
  const engineCtx = extractXmlJsonBlock(systemPrompt, "DETERMINISTIC_ENGINE_JSON");
  const lastUserMsg =
    [...messages].reverse().find((m) => m?.role === "user")?.content || "";

  if (engineCtx) {
    if (engineCtx.digits || engineCtx.mode === "compare") {
      const label =
        engineCtx.mode === "compare"
          ? `Đối chiếu ${engineCtx.phoneA?.formatted} và ${engineCtx.phoneB?.formatted}`
          : `SIM ${engineCtx.formatted || engineCtx.digits} (${engineCtx.totalScore}/100 điểm)`;
      return [
        `### Tổng quan định lượng`,
        `Dựa trên dữ liệu chuẩn từ **SimEngine**, ${label} được đánh giá theo hệ **${engineCtx.elementSystem === "hado" ? "Hà Đồ" : "Hậu Thiên Lạc Thư"}**.`,
        ``,
        `### Điểm nhấn cấu trúc & Cân bằng thực tế`,
        `- Các chỉ số Bát Cực Linh Số, Quẻ Mai Hoa và Dụng Thần đã được đối chiếu khách quan, không suy diễn cảm tính.`,
        `- **Gợi ý ứng dụng:** Duy trì thói quen giao tiếp rõ ràng, sắp xếp lịch làm việc khoa học và sử dụng màu sắc giao diện/bàn làm việc hài hòa thay vì phụ thuộc cực đoan vào việc đổi số.`,
      ].join("\n");
    }

    if (engineCtx.juLabel) {
      return [
        `### Bố cục Kỳ Môn (${engineCtx.juLabel})`,
        `Bàn Kỳ Môn đang vận hành theo **${engineCtx.dunLabel}**, Trực Phù **${engineCtx.zhiFu || ""}**, Trực Sử **${engineCtx.zhiShi || ""}**.`,
        `- Mọi quyết định nên bám vào sự chuẩn bị thực lực, ưu tiên phương vị cát khi thuận tiện di chuyển hoặc đàm phán.`,
      ].join("\n");
    }

    if (engineCtx.period) {
      return [
        `### Tổng quan Tinh Bàn Phi Tinh (Vận ${engineCtx.period})`,
        `Tinh bàn được lập chuẩn Thẩm Thị Huyền Không, đối chiếu cân bằng ánh sáng, thông gió và trật tự không gian sống thực tế.`,
      ].join("\n");
    }

    if (engineCtx.destiny) {
      return [
        `### Bát Tự & Cân bằng Ngũ Hành`,
        `Bản mệnh có Dụng Thần gợi ý nghiêng về hành **${engineCtx.destiny.bazi?.dungThanVi || ""}** (${engineCtx.destiny.bazi?.strengthLabel || ""}), thích hợp điều tiết nhịp sinh hoạt và môi trường làm việc cân bằng.`,
      ].join("\n");
    }
  }

  return `Phản hồi luận giải mẫu trung lập, thực dụng cho câu hỏi: ${String(lastUserMsg).slice(0, 120)}`;
}

function splitIntoChunks(str, chunkSize = 36) {
  const chunks = [];
  for (let i = 0; i < str.length; i += chunkSize) {
    chunks.push(str.slice(i, i + chunkSize));
  }
  return chunks.length > 0 ? chunks : [""];
}

function createMockProvider({
  model = "mock-deterministic-v2",
  chunkDelayMs = 0,
  handler = null,
} = {}) {
  function assertNotAborted(signal) {
    if (signal?.aborted) {
      throw new ApiError(499, "Đã dừng luồng phản hồi AI (mock)", {
        code: "AI_STREAM_ABORTED",
      });
    }
  }

  async function generate(params = {}) {
    assertNotAborted(params.signal);

    if (typeof handler === "function") {
      const custom = await handler(params);
      return {
        provider: "mock",
        model,
        text: custom.text || "",
        toolCalls: custom.toolCalls || [],
        usage: custom.usage || { promptTokens: 64, completionTokens: 48, totalTokens: 112 },
      };
    }

    const text = buildDeterministicMockText(params.systemPrompt, params.messages);
    return {
      provider: "mock",
      model,
      text,
      toolCalls: [],
      usage: {
        promptTokens: Math.max(20, Math.ceil(String(params.systemPrompt || "").length / 6)),
        completionTokens: Math.max(15, Math.ceil(text.length / 5)),
        totalTokens:
          Math.max(20, Math.ceil(String(params.systemPrompt || "").length / 6)) +
          Math.max(15, Math.ceil(text.length / 5)),
      },
    };
  }

  async function* stream(params = {}) {
    assertNotAborted(params.signal);
    const result = await generate(params);

    if (Array.isArray(result.toolCalls) && result.toolCalls.length > 0) {
      for (const tc of result.toolCalls) {
        assertNotAborted(params.signal);
        yield {
          type: "tool_call",
          callId: tc.callId,
          name: tc.name,
          arguments: tc.arguments,
        };
      }
    }

    if (result.text) {
      for (const piece of splitIntoChunks(result.text)) {
        assertNotAborted(params.signal);
        if (chunkDelayMs > 0) {
          await new Promise((resolve) => setTimeout(resolve, chunkDelayMs));
          assertNotAborted(params.signal);
        }
        yield { type: "text_delta", text: piece };
      }
    }

    yield {
      type: "usage",
      ...result.usage,
    };
  }

  return {
    name: "mock",
    model,
    generate,
    stream,
  };
}

module.exports = {
  createMockProvider,
};
