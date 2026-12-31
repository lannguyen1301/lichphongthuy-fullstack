import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "react-redux";
import { streamAiConsultation } from "@/services/aiStreamClient.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

function computeContextKey(feature, subTopic, pageSummary, contextInput) {
  try {
    return `${feature}::${subTopic || ""}::${pageSummary || ""}::${JSON.stringify(contextInput ?? {})}`;
  } catch (_err) {
    return `${feature}::${subTopic || ""}::fallback`;
  }
}

export const MAX_AI_QUESTION_LENGTH = 1200;

export function useAiConsult({
  feature = "sim",
  subTopic = "",
  pageSummary = "",
  contextInput = {},
  initialMessages = [],
} = {}) {
  const store = useStore();
  const [messages, setMessages] = useState(() => initialMessages);
  const [sessionId, setSessionId] = useState(null);
  const [guestToken, setGuestToken] = useState(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [sessionConnected, setSessionConnected] = useState(false);
  const [activeToolName, setActiveToolName] = useState("");
  const [error, setError] = useState("");

  const abortControllerRef = useRef(null);
  const inFlightRef = useRef(false);
  const contextKey = useMemo(
    () => computeContextKey(feature, subTopic, pageSummary, contextInput),
    [feature, subTopic, pageSummary, contextInput]
  );
  const lastContextKeyRef = useRef(contextKey);

  // Khi người dùng đổi số SIM / đổi bàn Kỳ Môn / đổi hướng nhà Phi Tinh -> tự đặt lại sessionId
  // để câu hỏi kế tiếp luôn chạy trên ngữ cảnh Deterministic mới nhất.
  useEffect(() => {
    if (lastContextKeyRef.current !== contextKey) {
      lastContextKeyRef.current = contextKey;
      inFlightRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
      setSessionConnected(false);
      setActiveToolName("");
      setSessionId(null);
      setGuestToken(null);
      setMessages([]);
      setError("");
    }
  }, [contextKey]);

  const stopGeneration = useCallback(() => {
    inFlightRef.current = false;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setActiveToolName("");
    setMessages((prev) =>
      prev.map((msg) =>
        msg.isStreaming
          ? {
              ...msg,
              isStreaming: false,
              content:
                msg.content && msg.content.trim().length > 0
                  ? `${msg.content}\n\n_[Đã dừng tạo theo yêu cầu]_`
                  : "_[Đã dừng tạo theo yêu cầu]_",
            }
          : msg
      )
    );
  }, []);

  const resetSession = useCallback(() => {
    inFlightRef.current = false;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setSessionConnected(false);
    setActiveToolName("");
    setSessionId(null);
    setGuestToken(null);
    setMessages([]);
    setError("");
  }, []);

  const runConsultation = useCallback(
    async (cleanQuestion, { replaceAssistantId = null } = {}) => {
      if (!cleanQuestion || isStreaming || inFlightRef.current) return;

      if (cleanQuestion.length > MAX_AI_QUESTION_LENGTH) {
        setError(
          `Câu hỏi tối đa ${MAX_AI_QUESTION_LENGTH} ký tự (hiện tại ${cleanQuestion.length} ký tự). Vui lòng rút gọn trước khi gửi.`
        );
        return;
      }

      inFlightRef.current = true;
      setError("");
      setSessionConnected(false);
      setActiveToolName("");

      const controller = new AbortController();
      abortControllerRef.current = controller;

      const userMsgId = `u-${Date.now()}`;
      const assistantTempId = replaceAssistantId || `a-${Date.now()}`;

      if (replaceAssistantId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === replaceAssistantId
              ? {
                  ...m,
                  content: "",
                  isStreaming: true,
                  cached: false,
                  error: "",
                  retryQuestion: cleanQuestion,
                }
              : m
          )
        );
      } else {
        setMessages((prev) => [
          ...prev,
          { id: userMsgId, role: "user", content: cleanQuestion },
          {
            id: assistantTempId,
            role: "assistant",
            content: "",
            isStreaming: true,
            cached: false,
            error: "",
            retryQuestion: cleanQuestion,
          },
        ]);
      }
      setIsStreaming(true);

      const cleanSubTopic = typeof subTopic === "string" ? subTopic.trim() : "";
      const cleanPageSummary = typeof pageSummary === "string" ? pageSummary.trim() : "";

      const requestPayload = {
        feature,
        question: cleanQuestion,
        ...(cleanSubTopic ? { subTopic: cleanSubTopic } : {}),
        ...(sessionId ? { sessionId } : { contextInput }),
        ...(!sessionId && cleanPageSummary ? { pageSummary: cleanPageSummary } : {}),
        ...(sessionId && guestToken ? { guestToken } : {}),
      };

      let receivedRealText = false;
      let pendingLeadingWhitespace = "";

      try {
        const outcome = await streamAiConsultation(requestPayload, {
          signal: controller.signal,
          getState: store?.getState,
          dispatch: store?.dispatch,
          onSession: (sessData) => {
            setSessionConnected(true);
            if (sessData?.sessionId) {
              setSessionId(sessData.sessionId);
            }
            if (sessData?.guestToken) {
              setGuestToken(sessData.guestToken);
            }
            if (sessData?.cached) {
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantTempId ? { ...m, cached: true } : m))
              );
            }
          },
          onToolStatus: (statusData) => {
            if (statusData?.phase === "running") {
              setActiveToolName(statusData.label || `Đang tra cứu ${statusData.tool}...`);
            } else if (statusData?.phase === "completed" || statusData?.phase === "error") {
              setActiveToolName(statusData.label || "");
            }
          },
          onDelta: (deltaText) => {
            setSessionConnected(true);
            if (!receivedRealText) {
              const combined = `${pendingLeadingWhitespace}${deltaText}`;
              if (combined.trim().length === 0) {
                pendingLeadingWhitespace = combined;
                return;
              }
              receivedRealText = true;
              pendingLeadingWhitespace = "";
              setActiveToolName("");
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantTempId
                    ? { ...m, content: `${m.content}${combined}` }
                    : m
                )
              );
              return;
            }

            setActiveToolName("");
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantTempId
                  ? { ...m, content: `${m.content}${deltaText}` }
                  : m
              )
            );
          },
          onDone: (doneData) => {
            setActiveToolName("");
            setMessages((prev) =>
              prev.map((m) => {
                if (m.id !== assistantTempId) return m;
                if (!m.content || m.content.trim().length === 0) {
                  return {
                    ...m,
                    isStreaming: false,
                    error:
                      "Trợ lý AI chưa trả về nội dung luận giải. Vui lòng bấm Thử lại sau vài giây.",
                    retryQuestion: cleanQuestion,
                  };
                }
                return {
                  ...m,
                  id: doneData?.messageId || m.id,
                  isStreaming: false,
                  error: "",
                  cached: Boolean(doneData?.cached ?? m.cached),
                };
              })
            );
          },
        });

        // Phòng trường hợp stream kết thúc không văng lỗi nhưng vẫn chưa nhận ký tự thực nào
        if (!outcome?.aborted && !receivedRealText) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantTempId && (!m.content || !m.content.trim())
                ? {
                    ...m,
                    isStreaming: false,
                    error:
                      "Trợ lý AI chưa trả về nội dung luận giải. Vui lòng bấm Thử lại sau vài giây.",
                    retryQuestion: cleanQuestion,
                  }
                : m
            )
          );
        }
      } catch (err) {
        const friendlyMsg =
          resolveErrorMessage(err) ||
          "Kết nối tới Trợ lý AI tạm thời bị gián đoạn. Vui lòng bấm Thử lại.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantTempId
              ? {
                  ...m,
                  isStreaming: false,
                  error: friendlyMsg,
                  retryQuestion: cleanQuestion,
                }
              : m
          )
        );
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        inFlightRef.current = false;
        setIsStreaming(false);
        setActiveToolName("");
      }
    },
    [feature, subTopic, pageSummary, contextInput, sessionId, guestToken, isStreaming, store]
  );

  const askQuestion = useCallback(
    async (rawQuestion) => {
      const cleanQuestion = String(rawQuestion ?? "").trim();
      if (!cleanQuestion) return;
      await runConsultation(cleanQuestion);
    },
    [runConsultation]
  );

  const retryMessage = useCallback(
    async (assistantMsgId) => {
      if (!assistantMsgId || isStreaming || inFlightRef.current) return;
      const targetIdx = messages.findIndex((m) => m.id === assistantMsgId);
      if (targetIdx < 0) return;

      const targetMsg = messages[targetIdx];
      let retryPrompt = String(targetMsg?.retryQuestion || "").trim();
      if (!retryPrompt) {
        for (let i = targetIdx - 1; i >= 0; i -= 1) {
          if (messages[i]?.role === "user" && messages[i]?.content?.trim()) {
            retryPrompt = messages[i].content.trim();
            break;
          }
        }
      }
      if (!retryPrompt) return;
      await runConsultation(retryPrompt, { replaceAssistantId: assistantMsgId });
    },
    [messages, isStreaming, runConsultation]
  );

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return {
    messages,
    sessionId,
    isStreaming,
    sessionConnected,
    activeToolName,
    error,
    askQuestion,
    retryMessage,
    stopGeneration,
    resetSession,
  };
}

export default useAiConsult;
