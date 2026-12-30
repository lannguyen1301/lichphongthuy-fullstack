const ApiError = require("#utils/ApiError.js");

function extractXmlTextBlock(text, tagName) {
  if (!text) return "";
  const regex = new RegExp(`(?:^|\\n)<${tagName}>\\s*([\\s\\S]*?)\\s*</${tagName}>`, "i");
  const match = String(text).match(regex);
  return match && match[1] ? match[1].trim() : "";
}

function extractXmlJsonBlock(text, tagName) {
  const raw = extractXmlTextBlock(text, tagName);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (_err) {
    return null;
  }
}

function buildSubTopicMockText(subTopic, pageSummary = "") {
  const summaryLine = pageSummary
    ? pageSummary.split("\n")[0].trim().slice(0, 220)
    : "";
  const summaryBullet = summaryLine ? `- **Dữ liệu màn hình:** ${summaryLine}` : null;

  const templates = {
    tuvi: [
      `### Luận giải Lá số Tử Vi Đẩu Số Nam Phái`,
      ...(summaryBullet ? [summaryBullet] : []),
      `- **Trục Mệnh – Thân & Tam Phương Tứ Chính:** Các chính tinh thủ mệnh, Tứ Hóa và tương quan Cục–Mệnh phản ánh rõ xu hướng tính cách và nhịp phát triển theo từng Đại Vận.`,
      `- **Gợi ý thực dụng:** Tận dụng giai đoạn vận thuận để bồi đắp chuyên môn lõi, giữ kỷ luật tài chính và cân bằng nghỉ ngơi ở những năm Tiểu Vận nhiều biến động.`,
    ],
    xemtuoi: [
      `### Luận giải Xem Tuổi Hợp – Xung`,
      ...(summaryBullet ? [summaryBullet] : []),
      `- **Đối chiếu 4 trụ cột:** Đã tổng hợp khách quan Thiên Can, Địa Chi, Ngũ Hành Nạp Âm và Cung Phi Bát Trạch theo đúng chế độ đang xem.`,
      `- **Gợi ý dung hòa thực tế:** Điểm số hợp tuổi là cơ sở tham khảo; nền tảng bền vững vẫn đến từ phân công rõ vai trò, tôn trọng giao tiếp và thống nhất mục tiêu chung.`,
    ],
    battrach: [
      `### Luận giải Phong Thủy Bát Trạch Minh Cảnh`,
      ...(summaryBullet ? [summaryBullet] : []),
      `- **Cung Phi & 8 Du Niên 24 Sơn:** Đã đối chiếu Đông/Tây Tứ Trạch giữa Mệnh Quái gia chủ với độ số hướng nhà và các cung tọa – hướng.`,
      `- **Gợi ý bố trí thực dụng:** Áp dụng nguyên tắc tọa hung hướng cát cho Cổng, Bếp, Bàn thờ và Giường ngủ; ưu tiên thông gió, ánh sáng tự nhiên và lối đi gọn thoáng thay vì mua vật phẩm cầu kỳ.`,
    ],
    saohan: [
      `### Luận giải Cửu Diệu Sao Hạn & 5 Đại Hạn`,
      ...(summaryBullet ? [summaryBullet] : []),
      `- **Tổng hợp Sao chiếu mệnh & Đại Hạn:** Đã ghi nhận Cửu Diệu, Niên Hạn 8 năm cùng các mốc Tam Tai, Kim Lâu, Hoang Ốc, Thái Tuế của các thành viên trong năm xem.`,
      `- **Gợi ý ứng xử thực tế:** Không lo âu mê tín; với thành viên gặp sao/hạn cần lưu ý, nên ưu tiên kiểm tra sức khỏe định kỳ, quản trị rủi ro tài chính và giữ lời ăn tiếng nói ôn hòa.`,
    ],
    xongdat: [
      `### Luận giải Chọn Tuổi Xông Đất Đầu Năm`,
      ...(summaryBullet ? [summaryBullet] : []),
      `- **Tương hợp 3 chiều Gia chủ – Khách – Năm mới:** Top tuổi xông đất được xếp hạng theo Thiên Can, Địa Chi và Ngũ Hành Nạp Âm, tránh xung khắc lưu niên.`,
      `- **Gợi ý Mùng 1 Tết:** Ưu tiên người thân/bạn bè tính tình cởi mở, sức khỏe tốt trong nhóm tuổi hợp; kết hợp khung giờ Hoàng Đạo và hướng Hỷ Thần / Tài Thần để khởi đầu năm mới nhẹ nhàng, vui vẻ.`,
    ],
    dungsu: [
      `### Luận giải Trạch Nhật Dụng Sự`,
      ...(summaryBullet ? [summaryBullet] : []),
      `- **Đánh giá ngày & giờ cát:** Đã đối chiếu Kiến Trừ 12 Trực, Nhị Thập Bát Tú, Hoàng Đạo/Hắc Đạo và mức độ hợp tuổi gia chủ cho đúng mục đích đang tra cứu.`,
      `- **Gợi ý triển khai thực tế:** Ưu tiên các ngày có điểm cao, trùng khung giờ Hoàng Đạo và thuận lịch sinh hoạt của gia đình/đối tác; giữ tâm thế điềm tĩnh, chu đáo trong mọi nghi lễ.`,
    ],
  };

  return templates[subTopic] ? templates[subTopic].join("\n") : null;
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

  // 2. Nếu là luận giải Huyền học từ <DETERMINISTIC_ENGINE_JSON> và/hoặc <PAGE_SUMMARY_CONTEXT>
  const engineCtx = extractXmlJsonBlock(systemPrompt, "DETERMINISTIC_ENGINE_JSON");
  const pageSummary = extractXmlTextBlock(systemPrompt, "PAGE_SUMMARY_CONTEXT");
  const lastUserMsg =
    [...messages].reverse().find((m) => m?.role === "user")?.content || "";

  const detectedSubTopic =
    engineCtx?.subTopic ||
    (String(systemPrompt || "").match(/TRỌNG TÂM CHUYÊN MÔN \((TUVI|XEMTUOI|BATTRACH|SAOHAN|XONGDAT|DUNGSU)\)/i)?.[1]?.toLowerCase() ??
      null);

  if (detectedSubTopic) {
    const subTopicMock = buildSubTopicMockText(detectedSubTopic, pageSummary);
    if (subTopicMock) return subTopicMock;
  }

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
