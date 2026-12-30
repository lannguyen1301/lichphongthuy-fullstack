"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  normalizeTtsText,
  splitNarrationIntoChunks,
} from "../utils/ttsTextNormalizer.js";

const RATE_STEPS = [1, 1.25, 1.5];

export function stripMarkdownForSpeech(rawText = "") {
  return normalizeTtsText(rawText);
}

function getSpeechSynth() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return null;
  }
  return window.speechSynthesis;
}

function pickVietnameseVoice(synth) {
  if (!synth || typeof synth.getVoices !== "function") return null;
  const voices = synth.getVoices() || [];
  return (
    voices.find((v) => /^vi(-|_|$)/i.test(v.lang)) ||
    voices.find((v) => /vietnam/i.test(v.name)) ||
    null
  );
}

export function useTtsReader() {
  const [status, setStatus] = useState("idle"); // "idle" | "speaking" | "paused"
  const [rate, setRate] = useState(1);
  const [activeTitle, setActiveTitle] = useState("");
  const [activeMessageId, setActiveMessageId] = useState(null);
  const [visible, setVisible] = useState(false);
  const [unsupportedNotice, setUnsupportedNotice] = useState("");

  const lastSpokenTextRef = useRef("");
  const rateRef = useRef(1);
  const playbackTokenRef = useRef(0);
  const chunksRef = useRef([]);
  const chunkIndexRef = useRef(0);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  const cancelSpeechEngine = useCallback(() => {
    playbackTokenRef.current += 1;
    chunksRef.current = [];
    chunkIndexRef.current = 0;

    const synth = getSpeechSynth();
    if (synth) {
      try {
        synth.cancel();
      } catch (_ignore) {
        // Bỏ qua lỗi trình duyệt khi hủy đọc
      }
    }
  }, []);

  const stop = useCallback(() => {
    cancelSpeechEngine();
    if (isMountedRef.current) {
      setStatus("idle");
      setActiveMessageId(null);
    }
  }, [cancelSpeechEngine]);

  const speakChunkAt = useCallback((synth, chunks, idx, token, playbackRate) => {
    if (!isMountedRef.current || playbackTokenRef.current !== token) return;
    if (idx >= chunks.length) {
      setStatus("idle");
      setActiveMessageId(null);
      return;
    }

    chunkIndexRef.current = idx;
    const utterance = new SpeechSynthesisUtterance(chunks[idx]);
    utterance.lang = "vi-VN";
    utterance.rate = playbackRate;

    const viVoice = pickVietnameseVoice(synth);
    if (viVoice) {
      utterance.voice = viVoice;
    }

    utterance.onstart = () => {
      if (isMountedRef.current && playbackTokenRef.current === token) {
        setStatus("speaking");
      }
    };
    utterance.onend = () => {
      if (!isMountedRef.current || playbackTokenRef.current !== token) return;
      if (idx + 1 < chunks.length) {
        speakChunkAt(synth, chunks, idx + 1, token, playbackRate);
      } else {
        setStatus("idle");
        setActiveMessageId(null);
      }
    };
    utterance.onerror = () => {
      if (!isMountedRef.current || playbackTokenRef.current !== token) return;
      setStatus("idle");
      setActiveMessageId(null);
    };

    synth.speak(utterance);
  }, []);

  const speakText = useCallback(
    (rawText, { title = "Đang đọc luận giải AI", messageId = null, customRate } = {}) => {
      const synth = getSpeechSynth();
      const cleaned = normalizeTtsText(rawText);
      if (!cleaned) return;

      setVisible(true);
      setActiveTitle(title);
      setActiveMessageId(messageId);
      lastSpokenTextRef.current = cleaned;

      if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
        setStatus("idle");
        setUnsupportedNotice(
          "Trình duyệt hiện tại chưa hỗ trợ đọc giọng nói tiếng Việt (Web Speech API)."
        );
        return;
      }

      setUnsupportedNotice("");
      cancelSpeechEngine();

      const chunks = splitNarrationIntoChunks(cleaned, 220);
      if (chunks.length === 0) return;

      const token = playbackTokenRef.current;
      const effectiveRate = customRate || rateRef.current || 1;
      chunksRef.current = chunks;
      chunkIndexRef.current = 0;

      setStatus("speaking");
      speakChunkAt(synth, chunks, 0, token, effectiveRate);
    },
    [cancelSpeechEngine, speakChunkAt]
  );

  const togglePlayPause = useCallback(() => {
    const synth = getSpeechSynth();
    if (!synth) return;

    if (status === "speaking") {
      try {
        synth.pause();
      } catch (_ignore) {
        // Bỏ qua
      }
      setStatus("paused");
      return;
    }

    if (status === "paused") {
      try {
        synth.resume();
      } catch (_ignore) {
        // Bỏ qua
      }
      setStatus("speaking");
      return;
    }

    if (lastSpokenTextRef.current) {
      speakText(lastSpokenTextRef.current, { title: activeTitle, messageId: activeMessageId });
    }
  }, [status, activeTitle, activeMessageId, speakText]);

  const cycleRate = useCallback(() => {
    const nextIdx = (RATE_STEPS.indexOf(rateRef.current) + 1) % RATE_STEPS.length;
    const nextRate = RATE_STEPS[nextIdx];
    setRate(nextRate);
    rateRef.current = nextRate;

    if (status === "speaking" && lastSpokenTextRef.current) {
      const synth = getSpeechSynth();
      const remaining = chunksRef.current.slice(chunkIndexRef.current);
      if (synth && remaining.length > 0 && typeof SpeechSynthesisUtterance !== "undefined") {
        cancelSpeechEngine();
        const token = playbackTokenRef.current;
        chunksRef.current = remaining;
        chunkIndexRef.current = 0;
        setStatus("speaking");
        speakChunkAt(synth, remaining, 0, token, nextRate);
        return;
      }

      speakText(lastSpokenTextRef.current, {
        title: activeTitle,
        messageId: activeMessageId,
        customRate: nextRate,
      });
    }
  }, [status, activeTitle, activeMessageId, cancelSpeechEngine, speakChunkAt, speakText]);

  const dismiss = useCallback(() => {
    stop();
    if (isMountedRef.current) {
      setVisible(false);
      setUnsupportedNotice("");
    }
  }, [stop]);

  // Tự động hủy giọng đọc khi unmount hoặc khi người dùng rời/tải lại trang
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleLeave = () => {
      cancelSpeechEngine();
    };
    window.addEventListener("pagehide", handleLeave);
    return () => {
      window.removeEventListener("pagehide", handleLeave);
      cancelSpeechEngine();
    };
  }, [cancelSpeechEngine]);

  return {
    visible,
    status,
    rate,
    activeTitle,
    activeMessageId,
    unsupportedNotice,
    speakText,
    togglePlayPause,
    cycleRate,
    stop,
    dismiss,
  };
}

export default useTtsReader;
