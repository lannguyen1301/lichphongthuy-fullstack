const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const { createTestKit } = require("./helpers/apiTestKit.js");
const createApp = require("../src/app.js");

const kit = createTestKit("ai_tools");
const SKIP = !kit.env.db.isConfigured
  ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env"
  : false;

let rawServer = null;
let rawBaseUrl = "";
const createdSessionIds = [];

function parseSseTranscript(rawSseText) {
  const blocks = String(rawSseText || "")
    .split("\n\n")
    .map((b) => b.trim())
    .filter(Boolean);

  const events = [];
  for (const block of blocks) {
    let eventName = "message";
    const dataLines = [];
    for (const line of block.split("\n")) {
      if (line.startsWith(":")) continue;
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }
    if (dataLines.length > 0) {
      const joined = dataLines.join("\n");
      let data = joined;
      try {
        data = JSON.parse(joined);
      } catch (_ignore) {
        // giữ nguyên text
      }
      events.push({ event: eventName, data });
    }
  }
  return events;
}

async function postSseConsult(body, { token = null } = {}) {
  const headers = {
    Accept: "text/event-stream, application/json",
    "Content-Type": "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${rawBaseUrl}${kit.env.apiPrefix}/ai/consult`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const contentType = res.headers.get("content-type") || "";
  const rawText = await res.text();
  const events = parseSseTranscript(rawText);
  const sessEv = events.find((e) => e.event === "session");
  if (sessEv?.data?.sessionId) {
    createdSessionIds.push(sessEv.data.sessionId);
  }

  return {
    status: res.status,
    contentType,
    events,
    rawText,
  };
}

test.before(async () => {
  if (SKIP) return;
  await kit.start();
  const app = createApp();
  await new Promise((resolve) => {
    rawServer = http.createServer(app);
    rawServer.listen(0, "127.0.0.1", () => {
      rawBaseUrl = `http://127.0.0.1:${rawServer.address().port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (rawServer) {
    await new Promise((resolve) => rawServer.close(resolve));
    rawServer = null;
  }
  if (!SKIP) {
    if (createdSessionIds.length > 0) {
      await kit.prisma().aiSession.deleteMany({
        where: { id: { in: createdSessionIds } },
      });
    }
    await kit.cleanup();
  }
});

test("A4.3-1. aiTools.registry: thực thi chuẩn xác cả 3 tool (analyze_sim, build_kymon_chart, convert_lunar_date) & chặn tham số lỗi từ LLM không throw exception", async () => {
  const {
    MAX_TOOL_ROUNDS,
    getAiToolDefinitions,
    executeAiToolCall,
  } = require("#services/ai/aiTools.registry.js");

  assert.equal(MAX_TOOL_ROUNDS, 2, "MAX_TOOL_ROUNDS bắt buộc khóa cứng bằng 2");
  assert.equal(kit.env.ai.maxToolRounds, 2);

  const defs = getAiToolDefinitions();
  const toolNames = defs.map((d) => d.name);
  assert.deepEqual(toolNames, ["analyze_sim", "build_kymon_chart", "convert_lunar_date"]);

  // 1. analyze_sim hợp lệ (có kèm birthDate & career)
  const simOk = await executeAiToolCall("analyze_sim", {
    phone: "0914.681.913",
    elementSystem: "lacthu",
    career: "tech",
    birthDate: "1994-06-18",
    gender: "male",
  });
  assert.equal(simOk.ok, true);
  assert.equal(simOk.tool, "analyze_sim");
  assert.equal(simOk.result.digits, "0914681913");
  assert.ok(simOk.result.totalScore > 0);
  assert.ok(simOk.result.personalization.bazi.dungThanVi);

  // 2. build_kymon_chart hợp lệ (có purposeId + phone đối chiếu)
  const kmOk = await executeAiToolCall("build_kymon_chart", {
    date: "2026-03-15",
    hour: 10,
    minute: 0,
    purposeId: "tai_loc",
    phone: "0914681913",
  });
  assert.equal(kmOk.ok, true);
  assert.equal(kmOk.result.juLabel, "Dương Độn 7 Cục");
  assert.equal(kmOk.result.purposeAnalysis.purposeId, "tai_loc");
  assert.equal(kmOk.result.phoneMatch.activePalace, 2);

  // 3. convert_lunar_date cả 2 chiều: Dương -> Âm và Âm -> Dương (10/3/2026 ÂL Giỗ Tổ Hùng Vương)
  const lunarToSolar = await executeAiToolCall("convert_lunar_date", {
    direction: "lunar_to_solar",
    lunarYear: 2026,
    lunarMonth: 3,
    lunarDay: 10,
    isLeap: false,
  });
  assert.equal(lunarToSolar.ok, true);
  assert.equal(lunarToSolar.result.lunar.day, 10);
  assert.equal(lunarToSolar.result.lunar.month, 3);
  assert.ok(lunarToSolar.result.solar.isoDate.startsWith("2026-"));

  const solarToLunar = await executeAiToolCall("convert_lunar_date", {
    direction: "solar_to_lunar",
    solarDate: lunarToSolar.result.solar.isoDate,
  });
  assert.equal(solarToLunar.ok, true);
  assert.equal(solarToLunar.result.lunar.day, 10);
  assert.equal(solarToLunar.result.lunar.month, 3);
  assert.ok(solarToLunar.result.solarTerm);

  // 4. LLM truyền tham số sai định dạng -> KHÔNG throw, trả về { ok: false, error } có cấu trúc
  const badSimArgs = await executeAiToolCall("analyze_sim", {
    phone: "script<alert>",
    elementSystem: "sai_he",
  });
  assert.equal(badSimArgs.ok, false);
  assert.equal(badSimArgs.error.code, "TOOL_INVALID_ARGUMENTS");

  const badSimDigits = await executeAiToolCall("analyze_sim", {
    phone: "1234567890",
  });
  assert.equal(badSimDigits.ok, false);
  assert.equal(badSimDigits.error.code, "INVALID_PHONE_NUMBER");

  const badKyMonDate = await executeAiToolCall("build_kymon_chart", {
    date: "2026-02-30",
    hour: 29,
  });
  assert.equal(badKyMonDate.ok, false);
  assert.equal(badKyMonDate.error.code, "TOOL_INVALID_ARGUMENTS");

  const badLunarLeap = await executeAiToolCall("convert_lunar_date", {
    direction: "lunar_to_solar",
    lunarYear: 2026,
    lunarMonth: 3,
    lunarDay: 10,
    isLeap: true, // Tháng 3 năm 2026 không nhuận
  });
  assert.equal(badLunarLeap.ok, false);
  assert.equal(badLunarLeap.error.code, "INVALID_LUNAR_DATE");

  const unknownTool = await executeAiToolCall("hack_database", { sql: "DROP TABLE users" });
  assert.equal(unknownTool.ok, false);
  assert.equal(unknownTool.error.code, "UNKNOWN_AI_TOOL");
});

test(
  "A4.3-2. SSE Agent Tool Calling thành công qua POST /api/v1/ai/consult: phát tool_status, lưu AiMessage(role=tool) và luận giải chuẩn xác",
  { skip: SKIP },
  async () => {
    const { resetAiRateLimitStore } = require("#middlewares/aiRateLimit.middleware.js");
    const aiService = require("#services/ai/ai.service.js");
    resetAiRateLimitStore();

    const user = await kit.createUser({ fullName: "Người Hỏi Tự Nhiên" });

    // Cài handler giả lập LLM gọi convert_lunar_date ở vòng 1, nhận JSON rồi tổng hợp lời giải ở vòng 2
    let providerCallIdx = 0;
    aiService.setTestProviderOverride({
      provider: "mock",
      handler: async ({ messages, tools }) => {
        providerCallIdx += 1;
        if (providerCallIdx === 1) {
          assert.ok(Array.isArray(tools) && tools.length === 3, "Vòng 1 phải truyền đủ 3 tools");
          return {
            text: "",
            toolCalls: [
              {
                callId: "call_lunar_1",
                name: "convert_lunar_date",
                arguments: {
                  direction: "lunar_to_solar",
                  lunarYear: 2026,
                  lunarMonth: 8,
                  lunarDay: 15,
                  isLeap: false,
                },
              },
            ],
            usage: { promptTokens: 90, completionTokens: 20, totalTokens: 110 },
          };
        }

        const toolMsg = messages.find((m) => m.role === "tool" && m.name === "convert_lunar_date");
        assert.ok(toolMsg, "Vòng 2 phải nhận được kết quả function_result từ LunarEngine");
        const parsedTool = JSON.parse(toolMsg.content);
        assert.equal(parsedTool.ok, true);

        return {
          text: `Rằm tháng 8 năm 2026 Âm lịch rơi vào Dương lịch **${parsedTool.result.solar.isoDate}** (Tiết **${parsedTool.result.solarTerm}**).`,
          toolCalls: [],
          usage: { promptTokens: 140, completionTokens: 35, totalTokens: 175 },
        };
      },
    });

    try {
      const res = await postSseConsult(
        {
          feature: "bazi",
          question: "Đổi giúp tôi ngày Rằm tháng 8 năm 2026 âm lịch sang dương lịch?",
          contextInput: { targetDate: "2026-12-27" },
        },
        { token: user.token }
      );

      assert.equal(res.status, 200);
      const toolStatuses = res.events.filter((e) => e.event === "tool_status");
      assert.ok(toolStatuses.length >= 2, "Phải phát sự kiện tool_status running -> completed");
      assert.equal(toolStatuses[0].data.phase, "running");
      assert.equal(toolStatuses[0].data.tool, "convert_lunar_date");
      assert.match(toolStatuses[0].data.label, /Âm - Dương|LunarEngine/i);
      assert.equal(toolStatuses[1].data.phase, "completed");

      const answer = res.events
        .filter((e) => e.event === "delta")
        .map((e) => e.data.text)
        .join("");
      assert.match(answer, /Rằm tháng 8 năm 2026/);
      assert.match(answer, /2026-/);

      const doneEv = res.events.find((e) => e.event === "done");
      assert.ok(doneEv);
      assert.equal(doneEv.data.usage.promptTokens, 230);
      assert.equal(doneEv.data.usage.completionTokens, 55);

      // Kiểm tra DB đã lưu đủ user -> tool -> assistant và vẫn chat nối tiếp Turn 2 mượt mà!
      const sessionId = res.events.find((e) => e.event === "session").data.sessionId;
      const detail = await kit.request("GET", `/ai/sessions/${sessionId}`, { token: user.token });
      assert.equal(detail.status, 200);
      const roles = detail.body.data.session.messages.map((m) => m.role);
      assert.deepEqual(roles, ["user", "tool", "assistant"]);
    } finally {
      aiService.setTestProviderOverride(null);
    }
  }
);

test(
  "A4.3-3. LLM truyền tham số lỗi vào tool -> trả JSON lỗi có cấu trúc cho LLM tự xử lý, tuyệt đối không sập luồng SSE",
  { skip: SKIP },
  async () => {
    const { resetAiRateLimitStore } = require("#middlewares/aiRateLimit.middleware.js");
    const aiService = require("#services/ai/ai.service.js");
    resetAiRateLimitStore();

    let callRound = 0;
    aiService.setTestProviderOverride({
      provider: "mock",
      handler: async ({ messages }) => {
        callRound += 1;
        if (callRound === 1) {
          return {
            text: "",
            toolCalls: [
              {
                callId: "call_bad_sim",
                name: "analyze_sim",
                arguments: { phone: "1234567890" }, // SĐT 10 số không bắt đầu bằng 0
              },
            ],
          };
        }

        const errToolMsg = messages.find((m) => m.role === "tool");
        assert.ok(errToolMsg);
        const parsed = JSON.parse(errToolMsg.content);
        assert.equal(parsed.ok, false);
        assert.equal(parsed.error.code, "INVALID_PHONE_NUMBER");

        return {
          text: "Số điện thoại `1234567890` chưa đúng đầu số di động Việt Nam (bắt đầu bằng số 0). Bạn vui lòng kiểm tra lại nhé.",
          toolCalls: [],
        };
      },
    });

    try {
      const res = await postSseConsult({
        feature: "sim",
        question: "Chấm thử giúp số 1234567890",
        contextInput: { phone: "0914913187" },
      });

      assert.equal(res.status, 200);
      const errEv = res.events.find((e) => e.event === "error");
      assert.equal(errEv, undefined, "Không được văng sự kiện error làm gãy SSE");

      const toolErrorStatus = res.events.find(
        (e) => e.event === "tool_status" && e.data.phase === "error"
      );
      assert.ok(toolErrorStatus, "Phải báo tool_status phase=error nhẹ nhàng rồi tiếp tục tổng hợp");

      const answer = res.events
        .filter((e) => e.event === "delta")
        .map((e) => e.data.text)
        .join("");
      assert.match(answer, /chưa đúng đầu số di động Việt Nam/);
      assert.ok(res.events.find((e) => e.event === "done"));
    } finally {
      aiService.setTestProviderOverride(null);
    }
  }
);

test(
  "A4.3-4. Chống vòng lặp đốt quota: chạm trần MAX_TOOL_ROUNDS = 2 bắt buộc khóa tools=[] ở lượt tổng hợp cuối",
  { skip: SKIP },
  async () => {
    const { resetAiRateLimitStore } = require("#middlewares/aiRateLimit.middleware.js");
    const aiService = require("#services/ai/ai.service.js");
    resetAiRateLimitStore();

    const recordedToolCountsPerTurn = [];
    let turnIdx = 0;

    aiService.setTestProviderOverride({
      provider: "mock",
      handler: async ({ tools }) => {
        turnIdx += 1;
        recordedToolCountsPerTurn.push(Array.isArray(tools) ? tools.length : 0);

        // Cố tình đòi gọi tool liên tục ở mọi lượt để thử phá trần MAX_TOOL_ROUNDS = 2
        if (turnIdx === 1) {
          return {
            text: "",
            toolCalls: [
              {
                callId: "loop_1",
                name: "analyze_sim",
                arguments: { phone: "0914681913" },
              },
            ],
          };
        }

        if (turnIdx === 2) {
          return {
            text: "",
            toolCalls: [
              {
                callId: "loop_2",
                name: "build_kymon_chart",
                arguments: { date: "2026-03-15", hour: 10 },
              },
            ],
          };
        }

        // Lượt thứ 3 (sau 2 vòng tool): hệ thống PHẢI truyền tools=[] để ép tổng hợp câu trả lời!
        return {
          text: "Tổng hợp cuối cùng sau 2 vòng tra cứu SIM và Kỳ Môn: bố cục cân bằng, thuận lợi giao dịch.",
          // Kể cả khi model ngoan cố trả thêm toolCalls giả, hệ thống cũng phải bỏ qua không gọi vòng 3!
          toolCalls: [
            {
              callId: "loop_3_illegal",
              name: "convert_lunar_date",
              arguments: { solarDate: "2026-03-15" },
            },
          ],
        };
      },
    });

    try {
      const res = await postSseConsult({
        feature: "kymon",
        question: "Soi liên hoàn SIM 0914681913 và bàn Kỳ Môn ngày 15/03/2026 lúc 10h",
        contextInput: { date: "2026-03-15", hour: 10, minute: 0 },
      });

      assert.equal(res.status, 200);
      // Đúng 2 vòng đầu có tools (3, 3) + 1 lượt tổng hợp cuối khóa tools=[] (0) -> tổng tối đa 3 lần gọi model!
      assert.deepEqual(recordedToolCountsPerTurn, [3, 3, 0]);

      const executedToolNames = res.events
        .filter((e) => e.event === "tool_status" && e.data.phase === "running")
        .map((e) => e.data.tool);
      assert.deepEqual(
        executedToolNames,
        ["analyze_sim", "build_kymon_chart"],
        "Tuyệt đối không được chạy tool vòng thứ 3 (convert_lunar_date)"
      );

      const finalAnswer = res.events
        .filter((e) => e.event === "delta")
        .map((e) => e.data.text)
        .join("");
      assert.match(finalAnswer, /Tổng hợp cuối cùng sau 2 vòng tra cứu/);
      assert.ok(res.events.find((e) => e.event === "done"));
    } finally {
      aiService.setTestProviderOverride(null);
    }
  }
);

test(
  "A4.3-5. Hỏi nối tiếp Turn 2 trên phiên đã gọi tool (không lỗi orphan function_result) & giữ nguyên trần bảo vệ 4.2",
  { skip: SKIP },
  async () => {
    const { resetAiRateLimitStore } = require("#middlewares/aiRateLimit.middleware.js");
    const aiService = require("#services/ai/ai.service.js");
    resetAiRateLimitStore();

    // Đảm bảo trần bảo vệ 4.2 vẫn nguyên vẹn 100%
    assert.equal(kit.env.ai.maxOutputTokens, 1200);
    assert.equal(kit.env.ai.rateLimit.globalPerDay, 2000);
    assert.equal(kit.env.ai.maxToolRounds, 2);

    const user = await kit.createUser({ fullName: "Hội Thoại Đa Lượt Có Tool" });
    let turnCall = 0;
    let secondHttpTurnMessages = null;

    aiService.setTestProviderOverride({
      provider: "mock",
      handler: async ({ messages }) => {
        turnCall += 1;
        if (turnCall === 1) {
          return {
            text: "",
            toolCalls: [
              {
                callId: "sim_t1",
                name: "analyze_sim",
                arguments: { phone: "0914913187", career: "sales" },
              },
            ],
          };
        }
        if (turnCall === 2) {
          return {
            text: "Số 0914.913.187 có Quẻ Chủ Sơn Lôi Di.",
            toolCalls: [],
          };
        }
        // Turn HTTP thứ 2 (hỏi nối tiếp trên cùng sessionId)
        secondHttpTurnMessages = messages;
        return {
          text: "Ở lượt trước đã tra cứu rõ ràng cho số 0914.913.187, bạn hoàn toàn yên tâm sử dụng.",
          toolCalls: [],
        };
      },
    });

    try {
      const firstHttp = await postSseConsult(
        {
          feature: "bazi",
          question: "Chấm thêm giúp tôi số 0914913187 cho nghề sales",
          contextInput: { targetDate: "2026-12-27" },
        },
        { token: user.token }
      );
      assert.equal(firstHttp.status, 200);
      const sessionId = firstHttp.events.find((e) => e.event === "session").data.sessionId;

      const secondHttp = await postSseConsult(
        {
          feature: "bazi",
          sessionId,
          question: "Số vừa chấm ở trên có hợp giao tiếp khách hàng không?",
        },
        { token: user.token }
      );
      assert.equal(secondHttp.status, 200);
      assert.ok(Array.isArray(secondHttpTurnMessages));
      assert.equal(
        secondHttpTurnMessages.some((m) => m.role === "tool"),
        false,
        "Lượt HTTP mới không được chứa orphan role=tool gây lỗi strict matching"
      );
      const assistantHistory = secondHttpTurnMessages.find((m) => m.role === "assistant");
      assert.match(assistantHistory.content, /analyze_sim/);
    } finally {
      aiService.setTestProviderOverride(null);
    }
  }
);

