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
              content: msg.content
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
    setActiveToolName("");
    setSessionId(null);
    setGuestToken(null);
    setMessages([]);
    setError("");
  }, []);

  const askQuestion = useCallback(
    async (rawQuestion) => {
      const cleanQuestion = String(rawQuestion ?? "").trim();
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
      const assistantTempId = `a-${Date.now()}`;

      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: "user", content: cleanQuestion },
        {
          id: assistantTempId,
          role: "assistant",
          content: "",
          isStreaming: true,
          cached: false,
        },
      ]);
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

      try {
        await streamAiConsultation(requestPayload, {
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
              prev.map((m) =>
                m.id === assistantTempId
                  ? {
                      ...m,
                      id: doneData?.messageId || m.id,
                      isStreaming: false,
                      cached: Boolean(doneData?.cached ?? m.cached),
                    }
                  : m
              )
            );
          },
        });
      } catch (err) {
        setError(resolveErrorMessage(err));
        setMessages((prev) =>
          prev.filter((m) => !(m.id === assistantTempId && !m.content))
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
    stopGeneration,
    resetSession,
  };
}

export default useAiConsult;
