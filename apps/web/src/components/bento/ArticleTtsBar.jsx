"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TtsReaderDock } from "@/features/ai/components/TtsReaderDock.jsx";
import { useTtsReader } from "@/features/ai/hooks/useTtsReader.js";
import {
  buildReadableNarration,
  estimateNarrationDuration,
  normalizeTtsText,
} from "@/features/ai/utils/ttsTextNormalizer.js";

const AUDIO_RATE_STEPS = [1, 1.25, 1.5];

/**
 * ArticleTtsBar — Thanh kích hoạt đọc giọng nói tự động dùng chung chuẩn Bento (SSR-safe 100%).
 * - Nhúng trực tiếp vào Server Components (`/van-khan/[slug]`, `/kinh-dich/[slug]`, `/danh-nhan/[slug]`)
 *   mà không cần gắn `"use client"` lên `page.jsx`.
 * - Hỗ trợ bản `compact` cho khung luận giải thẻ bài tương tác trong `/tien-ich`.
 * - Hỗ trợ sẵn `audioUrl` (MP3/R2 thu âm sẵn nếu có sau này) và mặc định dùng Web Speech API `vi-VN`
 *   thông qua `useTtsReader` + `TtsReaderDock`.
 * - Tự động `cancel()` giọng đọc khi unmount, đổi trang, đóng modal hoặc đổi lá bài (`sourceKey` / `text`).
 */
export function ArticleTtsBar({
  title = "",
  text = "",
  sections = null,
  audioUrl = "",
  label = "Nghe đọc bài",
  hint = "",
  compact = false,
  elevated = false,
  sourceKey = "",
  className = "",
}) {
  const tts = useTtsReader();
  const normalizedAudioUrl = String(audioUrl || "").trim();

  const narrationText = useMemo(() => {
    if (sections && (!text || Array.isArray(sections))) {
      const fromSections = buildReadableNarration(sections);
      if (text) {
        return buildReadableNarration([text, fromSections]);
      }
      return fromSections;
    }
    return normalizeTtsText(text);
  }, [text, sections]);

  const durationLabel = useMemo(
    () => estimateNarrationDuration(narrationText),
    [narrationText]
  );

  // Chế độ phát file audio thu âm sẵn (nếu có audioUrl và chưa fallback sang TTS)
  const audioRef = useRef(null);
  const [audioFailed, setAudioFailed] = useState(false);
  const [audioVisible, setAudioVisible] = useState(false);
  const [audioStatus, setAudioStatus] = useState("idle"); // "idle" | "speaking" | "paused"
  const [audioRate, setAudioRate] = useState(1);
  const [audioNotice, setAudioNotice] = useState("");

  const useAudioMode = Boolean(normalizedAudioUrl && !audioFailed);
  const resolvedTitle = String(title || label || "Đọc nội dung").trim();

  const stopAudioElement = useCallback(() => {
    const el = audioRef.current;
    if (el) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch (_ignore) {
        // Bỏ qua lỗi audio element trên trình duyệt
      }
    }
    setAudioStatus("idle");
  }, []);

  const dismissAudio = useCallback(() => {
    stopAudioElement();
    setAudioVisible(false);
    setAudioNotice("");
  }, [stopAudioElement]);

  // Tự động dừng phiên đọc cũ ngay khi đổi lá bài / đổi quẻ / đổi nội dung / đổi audioUrl
  const contentSignature = `${sourceKey}::${normalizedAudioUrl}::${narrationText}`;
  const prevSignatureRef = useRef(contentSignature);

  useEffect(() => {
    if (prevSignatureRef.current === contentSignature) return;
    prevSignatureRef.current = contentSignature;
    setAudioFailed(false);
    dismissAudio();
    tts.dismiss();
  }, [contentSignature, dismissAudio, tts.dismiss]);

  // Đảm bảo dọn audio element khi unmount
  useEffect(() => {
    return () => {
      const el = audioRef.current;
      if (el) {
        try {
          el.pause();
          el.currentTime = 0;
        } catch (_ignore) {
          // Bỏ qua
        }
      }
    };
  }, []);

  const handleAudioToggle = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;

    if (audioStatus === "speaking") {
      el.pause();
      setAudioStatus("paused");
      return;
    }

    setAudioVisible(true);
    setAudioNotice("");
    el.playbackRate = audioRate;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => setAudioStatus("speaking"))
        .catch(() => {
          if (narrationText) {
            setAudioFailed(true);
            setAudioVisible(false);
            tts.speakText(narrationText, { title: resolvedTitle });
          } else {
            setAudioStatus("idle");
            setAudioNotice("Không thể phát tệp âm thanh trên trình duyệt này.");
          }
        });
    } else {
      setAudioStatus("speaking");
    }
  }, [audioRate, audioStatus, narrationText, resolvedTitle, tts]);

  const handleAudioCycleRate = useCallback(() => {
    const nextIdx = (AUDIO_RATE_STEPS.indexOf(audioRate) + 1) % AUDIO_RATE_STEPS.length;
    const nextRate = AUDIO_RATE_STEPS[nextIdx];
    setAudioRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  }, [audioRate]);

  const handlePrimaryClick = useCallback(() => {
    if (useAudioMode) {
      handleAudioToggle();
      return;
    }
    if (!narrationText) return;

    if (tts.status === "speaking" || tts.status === "paused") {
      tts.togglePlayPause();
      return;
    }
    tts.speakText(narrationText, { title: resolvedTitle });
  }, [useAudioMode, handleAudioToggle, narrationText, resolvedTitle, tts]);

  if (!narrationText && !normalizedAudioUrl) {
    return null;
  }

  const activeStatus = useAudioMode ? audioStatus : tts.status;
  const activeRate = useAudioMode ? audioRate : tts.rate;
  const activeVisible = useAudioMode ? audioVisible : tts.visible;
  const activeNotice = useAudioMode ? audioNotice : tts.unsupportedNotice;
  const isActivePlayback = activeStatus === "speaking" || activeStatus === "paused";

  const primaryButtonText =
    activeStatus === "speaking"
      ? compact
        ? "Tạm dừng"
        : "Tạm dừng nghe"
      : activeStatus === "paused"
        ? "Đọc tiếp"
        : label;

  const metaHint =
    hint ||
    (useAudioMode
      ? "Audio đọc chuẩn tiếng Việt"
      : durationLabel
        ? `Giọng đọc tiếng Việt • ${durationLabel}`
        : "Giọng đọc tiếng Việt tự động");

  const handleStop = useAudioMode ? stopAudioElement : tts.stop;
  const handleCycleRate = useAudioMode ? handleAudioCycleRate : tts.cycleRate;
  const handleDismiss = useAudioMode ? dismissAudio : tts.dismiss;

  return (
    <div
      className={`article-tts-bar${compact ? " article-tts-bar--compact" : ""}${
        className ? ` ${className}` : ""
      }`}
      data-tts-status={activeStatus}
      data-tts-mode={useAudioMode ? "audio" : "speech"}
    >
      {normalizedAudioUrl ? (
        <audio
          ref={audioRef}
          src={normalizedAudioUrl}
          preload="none"
          aria-hidden="true"
          onEnded={() => setAudioStatus("idle")}
          onPause={() => {
            const el = audioRef.current;
            if (el && !el.ended && el.currentTime > 0) {
              setAudioStatus("paused");
            }
          }}
          onPlay={() => setAudioStatus("speaking")}
          onError={() => {
            setAudioFailed(true);
            setAudioVisible(false);
            setAudioStatus("idle");
            if (narrationText && audioVisible) {
              tts.speakText(narrationText, { title: resolvedTitle });
            }
          }}
        />
      ) : null}

      <div className="article-tts-bar__main">
        <button
          type="button"
          className="article-tts-bar__btn article-tts-bar__btn--primary"
          onClick={handlePrimaryClick}
          aria-pressed={activeStatus === "speaking"}
          aria-label={`${primaryButtonText}: ${resolvedTitle}`}
        >
          <span className="tts-dock__wave" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>{primaryButtonText}</span>
        </button>

        {isActivePlayback ? (
          <div className="article-tts-bar__controls" role="group" aria-label="Điều khiển đọc giọng nói">
            <button
              type="button"
              className="article-tts-bar__btn article-tts-bar__btn--sub"
              onClick={handleCycleRate}
              aria-label={`Tốc độ đọc ${activeRate}x, bấm để đổi`}
            >
              {activeRate}x
            </button>
            <button
              type="button"
              className="article-tts-bar__btn article-tts-bar__btn--sub article-tts-bar__btn--stop"
              onClick={handleStop}
              aria-label="Dừng đọc giọng nói"
            >
              <span className="tts-dock__stop-ico" aria-hidden="true" />
              <span>Dừng</span>
            </button>
          </div>
        ) : !compact ? (
          <span className="article-tts-bar__meta">{metaHint}</span>
        ) : durationLabel ? (
          <span className="article-tts-bar__meta article-tts-bar__meta--compact">
            {durationLabel}
          </span>
        ) : null}
      </div>

      {activeNotice ? (
        <p className="article-tts-bar__notice" role="status">
          {activeNotice}
        </p>
      ) : null}

      <TtsReaderDock
        visible={activeVisible}
        status={activeStatus}
        rate={activeRate}
        title={resolvedTitle}
        unsupportedNotice={activeNotice}
        elevated={elevated}
        usePortal
        onTogglePlayPause={useAudioMode ? handleAudioToggle : tts.togglePlayPause}
        onCycleRate={handleCycleRate}
        onStop={handleStop}
        onDismiss={handleDismiss}
      />
    </div>
  );
}

export default ArticleTtsBar;
