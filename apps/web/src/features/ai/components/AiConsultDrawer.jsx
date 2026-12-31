"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AppLink as Link, useAppPathname } from "@/lib/navigation.jsx";
import AiFormattedText from "@/features/ai/components/AiFormattedText.jsx";
import TtsReaderDock from "@/features/ai/components/TtsReaderDock.jsx";
import {
  getAiDomainLabel,
  getPromptChipsForContext,
} from "@/features/ai/constants/aiPromptChips.js";
import useAiConsult from "@/features/ai/hooks/useAiConsult.js";
import useTtsReader from "@/features/ai/hooks/useTtsReader.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";

/**
 * AiConsultDrawer — Drawer trượt "Hỏi AI Luận Sâu" theo ngữ cảnh kết quả Deterministic.
 * - Có chip gợi ý 1 chạm, nút Dừng tạo (`AbortController`), Sao chép và nối sang thanh đọc giọng nói TTS.
 * - Thiết kế chuẩn SCSS 7-1 + BEM (`.ai-drawer`), đồng bộ 5 theme Ngũ Hành, Dark Mode & Mobile 390px.
 */
export function AiConsultDrawer({
  open = false,
  onClose,
  feature = "sim",
  subTopic = "",
  contextMode = "",
  contextTitle = "",
  contextSummary = "",
  pageSummary = "",
  contextInput = {},
  initialMessages = [],
  disablePortal = false,
}) {
  const reactId = useId();
  const titleId = `ai-drawer-title-${reactId}`;
  const pathname = useAppPathname();
  const { isAuthenticated } = useAuth();

  const panelRef = useRef(null);
  const textareaRef = useRef(null);
  const bottomAnchorRef = useRef(null);

  const [draft, setDraft] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const resolvedPageSummary = pageSummary || (subTopic ? contextSummary : "");

  const {
    messages,
    isStreaming,
    sessionConnected,
    activeToolName,
    error,
    askQuestion,
    retryMessage,
    stopGeneration,
    resetSession,
  } = useAiConsult({
    feature,
    subTopic,
    pageSummary: resolvedPageSummary,
    contextInput,
    initialMessages,
  });

  const isWaitingFirstChunk =
    isStreaming &&
    messages.some(
      (m) => m.role === "assistant" && m.isStreaming && !String(m.content || "").trim()
    );
  const [waitSeconds, setWaitSeconds] = useState(0);

  useEffect(() => {
    if (!isWaitingFirstChunk) {
      setWaitSeconds(0);
      return undefined;
    }
    const startedAt = Date.now();
    setWaitSeconds(0);
    const timerId = window.setInterval(() => {
      setWaitSeconds(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => window.clearInterval(timerId);
  }, [isWaitingFirstChunk]);

  const waitingStage = (() => {
    if (activeToolName) {
      return {
        step: 3,
        label: activeToolName,
        detail: "Đang đối chiếu dữ liệu chuẩn từ Engine...",
      };
    }
    if (sessionConnected) {
      return {
        step: 3,
        label: "Đang phân tích luận giải...",
        detail: "Đã kết nối máy chủ • Đang tổng hợp nội dung theo ngữ cảnh",
      };
    }
    if (waitSeconds >= 12) {
      return {
        step: 3,
        label: "Đang phân tích luận giải...",
        detail: `Máy chủ đang hoàn tất khởi động và xử lý yêu cầu (${waitSeconds}s)...`,
      };
    }
    if (waitSeconds >= 4) {
      return {
        step: 2,
        label: "Máy chủ đang khởi động lại, vui lòng chờ thêm vài giây...",
        detail: "Hệ thống tự đánh thức sau thời gian nghỉ (thường mất 10–25 giây)",
      };
    }
    return {
      step: 1,
      label: "Đang kết nối máy chủ...",
      detail: "Đang truyền dữ liệu Deterministic từ Engine sang Trợ lý AI",
    };
  })();

  const tts = useTtsReader();

  const prevPathnameRef = useRef(pathname);
  const openRef = useRef(open);
  const onCloseRef = useRef(onClose);
  const stopGenerationRef = useRef(stopGeneration);
  const ttsStopRef = useRef(tts.stop);

  openRef.current = open;
  onCloseRef.current = onClose;
  stopGenerationRef.current = stopGeneration;
  ttsStopRef.current = tts.stop;

  useDismissibleLayer({
    open,
    onClose,
    containerRef: panelRef,
    closeOnEsc: true,
    closeOnOutsideClick: false,
    trapFocus: true,
    restoreFocus: true,
    htmlLockClass: "is-mobile-overlay-open",
    initialFocusRef: textareaRef,
  });

  // Đóng Drawer, hủy luồng SSE và dừng đọc TTS khi chuyển route thực sự (không kích hoạt nhầm ở lần mount đầu)
  useEffect(() => {
    if (prevPathnameRef.current !== pathname) {
      prevPathnameRef.current = pathname;
      stopGenerationRef.current?.();
      ttsStopRef.current?.();
      if (openRef.current) {
        onCloseRef.current?.();
      }
    }
  }, [pathname]);

  // Tách riêng cleanup khi unmount: hủy SSE + dừng TTS + mở khóa cuộn html.is-mobile-overlay-open
  useEffect(() => {
    return () => {
      stopGenerationRef.current?.();
      ttsStopRef.current?.();
      if (typeof document !== "undefined") {
        const hasOtherActiveOverlay = document.querySelector(
          ".day-term-modal, .quick-search, .sidebar.is-open"
        );
        if (!hasOtherActiveOverlay) {
          document.documentElement.classList.remove("is-mobile-overlay-open");
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    bottomAnchorRef.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [open, messages.length, isStreaming]);

  if (!open) {
    return tts.visible ? (
      <TtsReaderDock
        visible={tts.visible}
        status={tts.status}
        rate={tts.rate}
        title={tts.activeTitle}
        unsupportedNotice={tts.unsupportedNotice}
        onTogglePlayPause={tts.togglePlayPause}
        onCycleRate={tts.cycleRate}
        onStop={tts.stop}
        onDismiss={tts.dismiss}
      />
    ) : null;
  }

  const featureLabel = getAiDomainLabel(feature, subTopic);
  const chips = getPromptChipsForContext(feature, contextMode, subTopic);
  const loginUrl = `/dang-nhap?from=${encodeURIComponent(pathname || "/")}`;

  const handleSubmit = (event) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || isStreaming) return;
    setDraft("");
    askQuestion(text);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      const text = draft.trim();
      if (!text || isStreaming) return;
      setDraft("");
      askQuestion(text);
    }
  };

  const handleCopy = async (msg) => {
    if (!msg?.content) return;
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(msg.content);
      }
      setCopiedId(msg.id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === msg.id ? null : prev));
      }, 2000);
    } catch (_ignore) {
      // Bỏ qua nếu môi trường không cấp quyền clipboard
    }
  };

  const handleSpeakMessage = (msg) => {
    if (!msg?.content) return;
    if (tts.activeMessageId === msg.id && tts.status === "speaking") {
      tts.togglePlayPause();
      return;
    }
    tts.speakText(msg.content, {
      title: contextTitle || `Luận giải ${featureLabel}`,
      messageId: msg.id,
    });
  };

  const drawerContent = (
    <>
      <div className="ai-drawer">
        <div
          className="ai-drawer__backdrop"
          aria-hidden="true"
          onClick={() => onClose?.()}
        />

        <section
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className="ai-drawer__panel"
        >
          <header className="ai-drawer__header">
            <div className="ai-drawer__title-wrap">
              <span className="ai-drawer__eyebrow">
                <span>Hỏi AI Luận Sâu • {featureLabel}</span>
              </span>
              <h2 id={titleId} className="ai-drawer__title">
                {contextTitle || `Luận giải chuyên sâu ${featureLabel}`}
              </h2>
              {contextSummary ? (
                <p className="ai-drawer__context-sub">{contextSummary}</p>
              ) : null}
            </div>

            <div className="ai-drawer__header-actions">
              {messages.length > 0 ? (
                <button
                  type="button"
                  className="ai-drawer__reset-btn"
                  disabled={isStreaming}
                  onClick={resetSession}
                >
                  Phiên mới
                </button>
              ) : null}

              <button
                type="button"
                className="ai-drawer__close"
                aria-label="Đóng ngăn Trợ lý AI"
                onClick={() => onClose?.()}
              >
                ×
              </button>
            </div>
          </header>

          {!isAuthenticated ? (
            <div className="ai-drawer__quota-strip">
              <span>Chế độ Khách: 10 lượt hỏi/ngày • Trung lập &amp; thực dụng</span>
              <Link to={loginUrl} onClick={() => onClose?.()}>
                Đăng nhập (50 lượt/ngày)
              </Link>
            </div>
          ) : null}

          <div className="ai-drawer__body">
            <div className="ai-drawer__intro">
              <p className="ai-drawer__intro-text">
                Trợ lý AI chỉ diễn giải dựa trên <strong>kết quả toán học chuẩn</strong> từ{" "}
                <code>shared-engines</code>, không tự tính nhẩm và không hù dọa mê tín. Chọn gợi ý
                1 chạm bên dưới hoặc đặt câu hỏi riêng:
              </p>

              <div className="ai-drawer__chips" role="group" aria-label="Câu hỏi gợi ý 1 chạm">
                {chips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    className="ai-drawer__chip"
                    disabled={isStreaming}
                    onClick={() => askQuestion(chip.prompt)}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>

            {messages.length > 0 ? (
              <div className="ai-drawer__messages" aria-live="polite">
                {messages
                  .filter((m) => m.role === "user" || m.role === "assistant")
                  .map((msg) =>
                  msg.role === "user" ? (
                    <article key={msg.id} className="ai-msg ai-msg--user">
                      <p className="ai-msg__user-text">{msg.content}</p>
                    </article>
                  ) : (
                    <article
                      key={msg.id}
                      className={`ai-msg ai-msg--assistant${msg.error ? " ai-msg--error" : ""}`}
                    >
                      <div className="ai-msg__meta">
                        <span>Trợ lý Luận giải Lịch Phong Thủy</span>
                        {msg.cached ? (
                          <span className="ai-msg__badge">Phản hồi nhanh</span>
                        ) : null}
                      </div>

                      {msg.isStreaming && activeToolName ? (
                        <div className="ai-msg__tool-pill" role="status">
                          <span>{activeToolName}</span>
                        </div>
                      ) : null}

                      {String(msg.content || "").trim().length > 0 ? (
                        <AiFormattedText text={msg.content} />
                      ) : msg.isStreaming ? (
                        <div
                          className="ai-msg__typing"
                          role="status"
                          aria-live="polite"
                          aria-label={waitingStage.label}
                        >
                          <div className="ai-msg__typing-head">
                            <span className="ai-msg__typing-dots" aria-hidden="true">
                              <i />
                              <i />
                              <i />
                            </span>
                            <span className="ai-msg__typing-label">{waitingStage.label}</span>
                          </div>
                          <p className="ai-msg__typing-sub">{waitingStage.detail}</p>
                          <div className="ai-msg__wait-steps" aria-hidden="true">
                            <span
                              className={`ai-msg__wait-step${
                                waitingStage.step >= 1 ? " is-active" : ""
                              }`}
                            />
                            <span
                              className={`ai-msg__wait-step${
                                waitingStage.step >= 2 ? " is-active" : ""
                              }`}
                            />
                            <span
                              className={`ai-msg__wait-step${
                                waitingStage.step >= 3 ? " is-active" : ""
                              }`}
                            />
                          </div>
                        </div>
                      ) : null}

                      {!msg.isStreaming &&
                      (msg.error || String(msg.content || "").trim().length === 0) ? (
                        <div className="ai-msg__error-box" role="alert">
                          <p className="ai-msg__error-text">
                            {msg.error ||
                              "Trợ lý AI chưa nhận được nội dung phản hồi từ máy chủ. Vui lòng thử lại sau vài giây."}
                          </p>
                          <button
                            type="button"
                            className="ai-msg__retry-btn"
                            disabled={isStreaming}
                            onClick={() => retryMessage(msg.id)}
                          >
                            <span>Thử lại</span>
                          </button>
                        </div>
                      ) : null}

                      {!msg.isStreaming && String(msg.content || "").trim().length > 0 ? (
                        <div className="ai-msg__actions">
                          <button
                            type="button"
                            className={`ai-msg__action-btn${copiedId === msg.id ? " is-active" : ""}`}
                            onClick={() => handleCopy(msg)}
                          >
                            <span>{copiedId === msg.id ? "✓ Đã sao chép" : "Sao chép"}</span>
                          </button>

                          <button
                            type="button"
                            className={`ai-msg__action-btn${
                              tts.activeMessageId === msg.id && tts.status === "speaking"
                                ? " is-active"
                                : ""
                            }`}
                            onClick={() => handleSpeakMessage(msg)}
                          >
                            <span>
                              {tts.activeMessageId === msg.id && tts.status === "speaking"
                                ? "Tạm dừng đọc"
                                : "Nghe đọc"}
                            </span>
                          </button>
                        </div>
                      ) : null}
                    </article>
                  )
                )}
              </div>
            ) : null}

            {error ? (
              <div role="alert" className="ai-drawer__error">
                {error}
              </div>
            ) : null}

            <div ref={bottomAnchorRef} />
          </div>

          <form className="ai-drawer__composer" onSubmit={handleSubmit} noValidate>
            <div className="ai-drawer__input-row">
              <textarea
                ref={textareaRef}
                rows={2}
                maxLength={1200}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Nhập câu hỏi cụ thể (ngành nghề, mục đích sử dụng, hướng bàn làm việc...)"
                aria-label="Nhập câu hỏi gửi tới Trợ lý AI"
                className="ai-drawer__textarea"
              />

              {isStreaming ? (
                <button
                  type="button"
                  className="ai-drawer__btn ai-drawer__btn--stop"
                  onClick={stopGeneration}
                >
                  <span>■ Dừng tạo</span>
                </button>
              ) : (
                <button
                  type="submit"
                  className="ai-drawer__btn ai-drawer__btn--send"
                  disabled={!draft.trim()}
                >
                  <span>Gửi câu hỏi</span>
                </button>
              )}
            </div>

            <p className="ai-drawer__footnote">
              <span>Nhấn Enter để gửi • Shift + Enter để xuống dòng</span>
              <span>{draft.length}/1200</span>
            </p>
          </form>
        </section>
      </div>

      <TtsReaderDock
        visible={tts.visible}
        status={tts.status}
        rate={tts.rate}
        title={tts.activeTitle}
        unsupportedNotice={tts.unsupportedNotice}
        elevated
        onTogglePlayPause={tts.togglePlayPause}
        onCycleRate={tts.cycleRate}
        onStop={tts.stop}
        onDismiss={tts.dismiss}
      />
    </>
  );

  if (disablePortal || typeof document === "undefined") {
    return drawerContent;
  }

  return createPortal(drawerContent, document.body);
}

export default AiConsultDrawer;
