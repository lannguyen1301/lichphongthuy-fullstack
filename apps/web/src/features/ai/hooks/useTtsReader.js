import { useCallback, useEffect, useRef, useState } from "react";

const RATE_STEPS = [1, 1.25, 1.5];

export function stripMarkdownForSpeech(rawText = "") {
  return String(rawText ?? "")
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/_\[\s*Đã dừng[^\]]*\]_/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^>\s*/gm, "")
    .replace(/^[-*•]\s+/gm, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, ", ")
    .replace(/\s{2,}/g, " ")
    .trim();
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

  useEffect(() => {
    rateRef.current = rate;
  }, [rate]);

  const stop = useCallback(() => {
    const synth = getSpeechSynth();
    if (synth) {
      try {
        synth.cancel();
      } catch (_ignore) {
        // Bỏ qua lỗi trình duyệt khi hủy đọc
      }
    }
    setStatus("idle");
    setActiveMessageId(null);
  }, []);

  const speakText = useCallback(
    (rawText, { title = "Đang đọc luận giải AI", messageId = null, customRate } = {}) => {
      const synth = getSpeechSynth();
      const cleaned = stripMarkdownForSpeech(rawText);
      if (!cleaned) return;

      setVisible(true);
      setActiveTitle(title);
      setActiveMessageId(messageId);
      lastSpokenTextRef.current = cleaned;

      if (!synth || typeof SpeechSynthesisUtterance === "undefined") {
        setStatus("idle");
        setUnsupportedNotice("Trình duyệt hiện tại chưa hỗ trợ đọc giọng nói tiếng Việt (Web Speech API).");
        return;
      }

      setUnsupportedNotice("");
      try {
        synth.cancel();
      } catch (_ignore) {
        // Bỏ qua
      }

      const utterance = new SpeechSynthesisUtterance(cleaned);
      utterance.lang = "vi-VN";
      utterance.rate = customRate || rateRef.current || 1;

      const viVoice = pickVietnameseVoice(synth);
      if (viVoice) {
        utterance.voice = viVoice;
      }

      utterance.onstart = () => setStatus("speaking");
      utterance.onend = () => {
        setStatus("idle");
        setActiveMessageId(null);
      };
      utterance.onerror = () => {
        setStatus("idle");
        setActiveMessageId(null);
      };

      setStatus("speaking");
      synth.speak(utterance);
    },
    []
  );

  const togglePlayPause = useCallback(() => {
    const synth = getSpeechSynth();
    if (!synth) return;

    if (status === "speaking") {
      synth.pause();
      setStatus("paused");
      return;
    }

    if (status === "paused") {
      synth.resume();
      setStatus("speaking");
      return;
    }

    if (lastSpokenTextRef.current) {
      speakText(lastSpokenTextRef.current, { title: activeTitle });
    }
  }, [status, activeTitle, speakText]);

  const cycleRate = useCallback(() => {
    const nextIdx = (RATE_STEPS.indexOf(rateRef.current) + 1) % RATE_STEPS.length;
    const nextRate = RATE_STEPS[nextIdx];
    setRate(nextRate);
    rateRef.current = nextRate;

    if (status === "speaking" && lastSpokenTextRef.current) {
      speakText(lastSpokenTextRef.current, {
        title: activeTitle,
        messageId: activeMessageId,
        customRate: nextRate,
      });
    }
  }, [status, activeTitle, activeMessageId, speakText]);

  const dismiss = useCallback(() => {
    stop();
    setVisible(false);
    setUnsupportedNotice("");
  }, [stop]);

  useEffect(() => {
    return () => {
      const synth = getSpeechSynth();
      if (synth) {
        try {
          synth.cancel();
        } catch (_ignore) {
          // Bỏ qua
        }
      }
    };
  }, []);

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
