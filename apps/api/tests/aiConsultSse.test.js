const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

const { createTestKit } = require("./helpers/apiTestKit.js");
const createApp = require("../src/app.js");

const kit = createTestKit("ai_sse");
const SKIP = !kit.env.db.isConfigured
  ? "Bỏ qua vì chưa cấu hình kết nối PostgreSQL trong .env"
  : false;

let rawServer = null;
let rawBaseUrl = "";
const createdSessionIds = [];
const createdCacheHashes = [];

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
        // giữ chuỗi nguyên bản
      }
      events.push({ event: eventName, data });
    }
  }
  return events;
}

async function postSseConsult(body, { token = null, headers = {}, signal } = {}) {
  const reqHeaders = {
    Accept: "text/event-stream, application/json",
    "Content-Type": "application/json",
    ...headers,
  };
  if (token) {
    reqHeaders.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${rawBaseUrl}${kit.env.apiPrefix}/ai/consult`, {
    method: "POST",
    headers: reqHeaders,
    body: JSON.stringify(body),
    signal,
  });

  const contentType = res.headers.get("content-type") || "";
  const rawText = await res.text();

  if (contentType.includes("text/event-stream")) {
    const events = parseSseTranscript(rawText);
    const sessionEv = events.find((e) => e.event === "session");
    if (sessionEv?.data?.sessionId) {
      createdSessionIds.push(sessionEv.data.sessionId);
    }
    return {
      status: res.status,
      contentType,
      headers: res.headers,
      events,
      rawText,
    };
  }

  let json = null;
  try {
    json = JSON.parse(rawText);
  } catch (_err) {
    json = { raw: rawText };
  }
  return {
    status: res.status,
    contentType,
    headers: res.headers,
    body: json,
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
    const prisma = kit.prisma();
    if (createdSessionIds.length > 0) {
      await prisma.aiSession.deleteMany({
        where: { id: { in: createdSessionIds } },
      });
    }
    if (createdCacheHashes.length > 0) {
      await prisma.aiResponseCache.deleteMany({
        where: { inputHash: { in: createdCacheHashes } },
      });
    }
    await kit.cleanup();
  }
});

test("A4.2-1. Rate-Limit Middleware 4 tầng: Burst, Quota ngày Guest/User, Concurrent Stream và Cầu dao tổng AI_GLOBAL_DAILY_LIMIT (2000)", async () => {
  const { createAiRateLimiter } = require("#middlewares/aiRateLimit.middleware.js");

  // 1. Kiểm thử Cầu dao tổng toàn hệ thống (globalPerDay = 3) chống bot đổi IP liên tục
  const globalBreakerLimiter = createAiRateLimiter({
    globalPerDay: 3,
    guestPerMin: 10,
    guestPerDay: 10,
    guestConcurrent: 5,
  });

  const runFakeReq = (limiter, { ip = "10.0.0.1", user = null, autoClose = true } = {}) =>
    new Promise((resolve) => {
      const listeners = {};
      const resHeaders = {};
      const req = {
        ip,
        user,
        headers: {},
        get: () => undefined,
      };
      const res = {
        setHeader(k, v) {
          resHeaders[k.toLowerCase()] = v;
        },
        on(ev, fn) {
          listeners[ev] = listeners[ev] || [];
          listeners[ev].push(fn);
        },
        triggerClose() {
          for (const fn of listeners.close || []) fn();
        },
      };
      limiter(req, res, (err) => {
        if (!err && autoClose) {
          res.triggerClose();
        }
        resolve({ err: err || null, headers: resHeaders, close: () => res.triggerClose() });
      });
    });

  // 3 IP hoàn toàn khác nhau gọi 3 lượt -> hợp lệ; lượt thứ 4 từ IP mới thứ 4 bị Cầu dao tổng ngắt 429!
  const g1 = await runFakeReq(globalBreakerLimiter, { ip: "1.1.1.1" });
  const g2 = await runFakeReq(globalBreakerLimiter, { ip: "2.2.2.2" });
  const g3 = await runFakeReq(globalBreakerLimiter, { ip: "3.3.3.3" });
  assert.equal(g1.err, null);
  assert.equal(g2.err, null);
  assert.equal(g3.err, null);

  const g4 = await runFakeReq(globalBreakerLimiter, { ip: "4.4.4.4" });
  assert.ok(g4.err, "Lượt thứ 4 phải bị Cầu dao tổng chặn dù đổi IP mới");
  assert.equal(g4.err.statusCode, 429);
  assert.equal(g4.err.code, "AI_GLOBAL_DAILY_LIMIT_EXCEEDED");

  // 2. Kiểm thử Concurrent Stream (userConcurrent = 1)
  const concurrentLimiter = createAiRateLimiter({
    globalPerDay: 100,
    userPerMin: 10,
    userPerDay: 50,
    userConcurrent: 1,
  });

  const active1 = await runFakeReq(concurrentLimiter, {
    user: { id: "user-c1", role: "user" },
    autoClose: false,
  });
  assert.equal(active1.err, null);

  const blockedParallel = await runFakeReq(concurrentLimiter, {
    user: { id: "user-c1", role: "user" },
    autoClose: false,
  });
  assert.ok(blockedParallel.err);
  assert.equal(blockedParallel.err.code, "AI_CONCURRENT_STREAM_LIMIT");

  // Khi stream 1 đóng -> user gọi lại được bình thường
  active1.close();
  const afterClose = await runFakeReq(concurrentLimiter, {
    user: { id: "user-c1", role: "user" },
    autoClose: true,
  });
  assert.equal(afterClose.err, null);

  // 3. Kiểm thử Burst per minute (guestPerMin = 2)
  const burstLimiter = createAiRateLimiter({
    globalPerDay: 100,
    guestPerMin: 2,
    guestPerDay: 10,
    guestConcurrent: 2,
  });
  assert.equal((await runFakeReq(burstLimiter, { ip: "9.9.9.9" })).err, null);
  assert.equal((await runFakeReq(burstLimiter, { ip: "9.9.9.9" })).err, null);
  const burst3 = await runFakeReq(burstLimiter, { ip: "9.9.9.9" });
  assert.ok(burst3.err);
  assert.equal(burst3.err.code, "AI_BURST_RATE_LIMIT");
});

test(
  "A4.2-2. POST /api/v1/ai/consult (SSE): stream chuẩn event (session, delta, done), lưu ai_sessions/ai_messages, trúng AiResponseCache & quản lý phiên",
  { skip: SKIP },
  async () => {
    const { resetAiRateLimitStore } = require("#middlewares/aiRateLimit.middleware.js");
    resetAiRateLimitStore();

    const owner = await kit.createUser({ fullName: "Thành Viên Luận AI" });
    const uniquePhone = "0914913187";
    const uniqueQuestion = `Phân tích sâu cấu trúc Bát Cực cho phiên kiểm thử ${Date.now()}`;

    // Lượt 1: Stream SSE mới (miss cache -> lưu AiSession, 2 AiMessage & ghi AiResponseCache)
    const turn1 = await postSseConsult(
      {
        feature: "sim",
        question: uniqueQuestion,
        contextInput: {
          phone: uniquePhone,
          career: "tech",
          elementSystem: "lacthu",
        },
      },
      { token: owner.token }
    );

    assert.equal(turn1.status, 200);
    assert.match(turn1.contentType, /text\/event-stream/);
    assert.equal(turn1.headers.get("x-accel-buffering"), "no");

    const sessionEvent = turn1.events.find((e) => e.event === "session");
    const deltaEvents = turn1.events.filter((e) => e.event === "delta");
    const doneEvent = turn1.events.find((e) => e.event === "done");

    assert.ok(sessionEvent?.data?.sessionId);
    assert.equal(sessionEvent.data.feature, "sim");
    assert.equal(sessionEvent.data.cached, false);
    assert.equal(sessionEvent.data.guestToken, undefined, "User đăng nhập không sinh guestToken");
    assert.ok(deltaEvents.length >= 2, "Phải stream thành nhiều mảnh delta");
    const fullAnswer = deltaEvents.map((e) => e.data.text).join("");
    assert.match(fullAnswer, /0914\.913\.187|0914913187/);
    assert.ok(doneEvent?.data?.messageId);
    assert.equal(doneEvent.data.cached, false);

    // Lượt 2 trên cùng cấu hình + câu hỏi mở đầu mới (sessionId không truyền) -> PHẢI TRÚNG CACHE!
    const cachedTurn = await postSseConsult(
      {
        feature: "sim",
        question: uniqueQuestion,
        contextInput: {
          phone: "+84 914 913 187",
          elementSystem: "lacthu",
          career: "tech",
        },
      },
      { token: owner.token }
    );
    const cachedDone = cachedTurn.events.find((e) => e.event === "done");
    assert.equal(cachedDone?.data?.cached, true, "Câu hỏi mở đầu trùng contextHash phải trúng AiResponseCache");

    // Ghi nhận cache row để dọn sau test
    const cacheRow = await kit.prisma().aiResponseCache.findFirst({
      orderBy: { createdAt: "desc" },
    });
    if (cacheRow) createdCacheHashes.push(cacheRow.inputHash);

    // Lượt nối tiếp hội thoại (truyền sessionId của turn1) -> lưu thêm 2 tin nhắn (tổng 4 tin)
    const followUp = await postSseConsult(
      {
        feature: "sim",
        sessionId: sessionEvent.data.sessionId,
        question: "Gợi ý thói quen làm việc thực tế phù hợp với quẻ trên?",
      },
      { token: owner.token }
    );
    assert.equal(followUp.status, 200);
    const followSessionEv = followUp.events.find((e) => e.event === "session");
    assert.equal(followSessionEv.data.sessionId, sessionEvent.data.sessionId);

    // Kiểm tra API GET /ai/sessions & GET /ai/sessions/:id
    const listRes = await kit.request("GET", "/ai/sessions?feature=sim", {
      token: owner.token,
    });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.data.items.length >= 2);

    const detailRes = await kit.request(
      "GET",
      `/ai/sessions/${sessionEvent.data.sessionId}`,
      { token: owner.token }
    );
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.session.messages.length, 4);
    assert.equal(detailRes.body.data.session.messages[0].role, "user");
    assert.equal(detailRes.body.data.session.messages[1].role, "assistant");
  }
);

test(
  "A4.2-3. Chống IDOR tuyệt đối trên AiSession (User vs User, Guest guestToken HMAC) & Trả JSON lỗi 400 trước khi mở SSE",
  { skip: SKIP },
  async () => {
    const { resetAiRateLimitStore } = require("#middlewares/aiRateLimit.middleware.js");
    resetAiRateLimitStore();

    const userA = await kit.createUser({ fullName: "Chủ Phiên A" });
    const userB = await kit.createUser({ fullName: "Kẻ Xâm Nhập B" });

    // 1. Input sai (SĐT sai hoặc câu hỏi rỗng) -> trả HTTP 400 JSON chuẩn trước khi mở stream SSE
    const badSim = await postSseConsult({
      feature: "sim",
      question: "Chấm điểm giúp tôi",
      contextInput: { phone: "1234567890" },
    });
    assert.equal(badSim.status, 400);
    assert.match(badSim.contentType, /application\/json/);
    assert.equal(badSim.body.meta.code, "INVALID_PHONE_NUMBER");

    // 2. Khách vãng lai tạo phiên -> nhận guestToken HMAC -> hỏi tiếp đúng guestToken thành công, sai guestToken bị chặn 404
    const guestStart = await postSseConsult({
      feature: "kymon",
      question: "Xem tổng quan bàn Kỳ Môn cho khách",
      contextInput: { date: "2026-03-15", hour: 10, minute: 0 },
    });
    assert.equal(guestStart.status, 200);
    const guestSessionEv = guestStart.events.find((e) => e.event === "session");
    assert.ok(guestSessionEv.data.sessionId);
    assert.ok(guestSessionEv.data.guestToken, "Guest bắt buộc nhận guestToken");

    // Kẻ khác cố nối vào guestSession mà không có guestToken hoặc sai guestToken -> 404 AI_SESSION_NOT_FOUND
    const forgedGuest = await postSseConsult({
      feature: "kymon",
      sessionId: guestSessionEv.data.sessionId,
      guestToken: "00000000000000000000000000000000",
      question: "Đọc trộm phiên của khách khác",
    });
    assert.equal(forgedGuest.status, 404);
    assert.equal(forgedGuest.body.meta.code, "AI_SESSION_NOT_FOUND");

    // Chính khách đó gửi đúng guestToken -> tiếp tục phiên thành công 200 SSE
    const validGuestFollowUp = await postSseConsult({
      feature: "kymon",
      sessionId: guestSessionEv.data.sessionId,
      guestToken: guestSessionEv.data.guestToken,
      question: "Hướng nào thuận lợi nhất trong bàn này?",
    });
    assert.equal(validGuestFollowUp.status, 200);
    assert.match(validGuestFollowUp.contentType, /text\/event-stream/);

    // 3. User A tạo phiên -> User B cố đọc / xóa / chat nối vào sessionId của User A -> tất cả trả 404
    const userASession = await postSseConsult(
      {
        feature: "bazi",
        question: "Xem thời vận ngày hôm nay",
        contextInput: { targetDate: "2026-12-27" },
      },
      { token: userA.token }
    );
    const sidA = userASession.events.find((e) => e.event === "session").data.sessionId;

    const idorChat = await postSseConsult(
      {
        feature: "bazi",
        sessionId: sidA,
        question: "Chiếm phiên của A",
      },
      { token: userB.token }
    );
    assert.equal(idorChat.status, 404);

    const idorGet = await kit.request("GET", `/ai/sessions/${sidA}`, { token: userB.token });
    assert.equal(idorGet.status, 404);

    const idorDel = await kit.request("DELETE", `/ai/sessions/${sidA}`, { token: userB.token });
    assert.equal(idorDel.status, 404);

    // Chủ sở hữu User A xóa phiên của chính mình -> 200
    const ownerDel = await kit.request("DELETE", `/ai/sessions/${sidA}`, { token: userA.token });
    assert.equal(ownerDel.status, 200);
  }
);

test(
  "A4.2-4. Hủy stream giữa chừng (AbortController) ngắt ngay luồng upstream & giải phóng Concurrent Stream slot",
  { skip: SKIP },
  async () => {
    const { resetAiRateLimitStore } = require("#middlewares/aiRateLimit.middleware.js");
    resetAiRateLimitStore();

    const user = await kit.createUser({ fullName: "Người Dùng Bấm Dừng" });
    const abortCtrl = new AbortController();

    const res = await fetch(`${rawBaseUrl}${kit.env.apiPrefix}/ai/consult`, {
      method: "POST",
      headers: {
        Accept: "text/event-stream",
        "Content-Type": "application/json",
        Authorization: `Bearer ${user.token}`,
      },
      body: JSON.stringify({
        feature: "phitinh",
        question: `Luận tinh bàn nhà ở thử nghiệm hủy stream ${Date.now()}`,
        contextInput: { mode: "house", degree: 180, period: 9, annualYear: 2026 },
        _testChunkDelayMs: 40,
      }),
      signal: abortCtrl.signal,
    });

    assert.equal(res.status, 200);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let partialSse = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      partialSse += decoder.decode(value, { stream: true });
      if (partialSse.includes("event: session")) {
        const eventsSoFar = parseSseTranscript(partialSse);
        const sEv = eventsSoFar.find((e) => e.event === "session");
        if (sEv?.data?.sessionId) {
          createdSessionIds.push(sEv.data.sessionId);
        }
        abortCtrl.abort();
        break;
      }
    }

    // Chờ ngắn để server nhận sự kiện close socket và nhả khóa userConcurrent = 1
    await new Promise((r) => setTimeout(r, 80));

    // Gọi ngay lượt mới phải thành công (không bị kẹt 429 AI_CONCURRENT_STREAM_LIMIT)
    const retryAfterAbort = await postSseConsult(
      {
        feature: "phitinh",
        question: "Hỏi lại sau khi bấm Dừng tạo",
        contextInput: { mode: "house", degree: 180, period: 9, annualYear: 2026 },
      },
      { token: user.token }
    );
    assert.equal(retryAfterAbort.status, 200);
    assert.match(retryAfterAbort.contentType, /text\/event-stream/);
  }
);

