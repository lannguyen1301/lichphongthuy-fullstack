const aiService = require("#services/ai/ai.service.js");
const asyncHandler = require("#utils/asyncHandler.js");
const { sendSuccess } = require("#utils/response.js");

function writeSseFrame(res, eventName, payload) {
  if (res.writableEnded || res.destroyed) return;
  res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
}

const consult = asyncHandler(async (req, res) => {
  const authUserId = req.user?.id || null;

  // Pha 1: Validate ngữ cảnh, chống IDOR & tính toán shared-engines trước khi mở stream
  const prepared = await aiService.prepareConsultSession(req.body, authUserId);

  // Pha 2: Mở kết nối SSE (text/event-stream) chống buffering ở Reverse Proxy / Nginx
  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  if (typeof res.flushHeaders === "function") {
    res.flushHeaders();
  }
  // Đẩy comment SSE mở luồng ngay sau flushHeaders để tránh proxy giữ đệm 0 byte
  if (!res.writableEnded && !res.destroyed) {
    res.write(": connected\n\n");
  }

  const upstreamAbort = new AbortController();
  const handleSocketClose = () => {
    if (!res.writableEnded) {
      upstreamAbort.abort();
    }
  };
  res.on("close", handleSocketClose);

  const heartbeatTimer = setInterval(() => {
    if (!res.writableEnded && !res.destroyed) {
      res.write(": ping\n\n");
    }
  }, 15000);

  try {
    await aiService.executeConsultSse(prepared, {
      emitEvent: (eventName, payload) => writeSseFrame(res, eventName, payload),
      signal: upstreamAbort.signal,
    });
  } catch (unexpectedErr) {
    if (!upstreamAbort.signal.aborted) {
      writeSseFrame(res, "error", {
        code: unexpectedErr?.code || "AI_STREAM_ERROR",
        message:
          unexpectedErr?.message ||
          "Kết nối tới Trợ lý AI tạm thời bị gián đoạn. Vui lòng thử lại sau.",
      });
    }
  } finally {
    clearInterval(heartbeatTimer);
    res.off("close", handleSocketClose);
    if (!res.writableEnded && !res.destroyed) {
      res.end();
    }
  }
});

const listSessions = asyncHandler(async (req, res) => {
  const { items, meta } = await aiService.listUserSessions(req.user.id, req.query);
  return sendSuccess(res, {
    data: { items },
    message: "Lấy danh sách phiên luận giải AI thành công",
    meta,
  });
});

const getSession = asyncHandler(async (req, res) => {
  const guestToken =
    typeof req.query?.guestToken === "string"
      ? req.query.guestToken
      : req.get("x-ai-guest-token") || null;

  const data = await aiService.getSessionDetail(req.params.id, {
    authUserId: req.user?.id || null,
    guestToken,
  });

  return sendSuccess(res, {
    data,
    message: "Lấy chi tiết phiên luận giải AI thành công",
  });
});

const deleteSession = asyncHandler(async (req, res) => {
  const data = await aiService.deleteUserSession(req.params.id, req.user.id);
  return sendSuccess(res, {
    data,
    message: "Đã xóa phiên luận giải AI",
  });
});

module.exports = {
  consult,
  listSessions,
  getSession,
  deleteSession,
};
