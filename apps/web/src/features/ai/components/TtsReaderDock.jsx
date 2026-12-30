"use client";

import { useState } from "react";
import { createPortal } from "react-dom";

/**
 * TtsReaderDock — Thanh điều khiển đọc giọng nói tiếng Việt kế thừa 100%
 * stylesheet `src/styles/components/_tts-reader.scss` (`.tts-dock`).
 */
export function TtsReaderDock({
  visible = false,
  status = "idle",
  rate = 1,
  title = "",
  unsupportedNotice = "",
  elevated = false,
  usePortal = false,
  onTogglePlayPause,
  onCycleRate,
  onStop,
  onDismiss,
}) {
  const [expanded, setExpanded] = useState(true);

  if (!visible) return null;

  const playLabel =
    status === "speaking" ? "Tạm dừng" : status === "paused" ? "Đọc tiếp" : "Nghe lại";

  const statusText =
    unsupportedNotice ||
    (status === "speaking"
      ? `Đang đọc: ${title}`
      : status === "paused"
        ? `Tạm dừng: ${title}`
        : title || "Trình đọc giọng nói tiếng Việt");

  const dockNode = (
    <aside
      className={`tts-dock${elevated ? " tts-dock--elevated" : ""}`}
      data-tts-status={status}
      data-tts-expanded={expanded ? "true" : "false"}
      aria-label="Thanh đọc luận giải bằng giọng nói"
    >
      {statusText ? <p className="tts-dock__status">{statusText}</p> : null}

      <div className="tts-dock__bar">
        <button
          type="button"
          className="tts-dock__btn tts-dock__btn--play"
          onClick={() => {
            if (!expanded && status === "idle") {
              setExpanded(true);
            }
            onTogglePlayPause?.();
          }}
        >
          <span className="tts-dock__wave" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span id="tts-btn-play-label">{playLabel}</span>
        </button>

        <button
          type="button"
          className="tts-dock__btn tts-dock__btn--rate"
          onClick={onCycleRate}
          aria-label={`Tốc độ đọc hiện tại ${rate}x, bấm để đổi tốc độ`}
        >
          {rate}x
        </button>

        {status === "speaking" || status === "paused" ? (
          <button
            type="button"
            className="tts-dock__btn tts-dock__btn--stop"
            onClick={onStop}
            aria-label="Dừng đọc giọng nói"
          >
            <span className="tts-dock__stop-ico" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            className="tts-dock__btn tts-dock__btn--stop"
            onClick={onDismiss}
            aria-label="Đóng thanh đọc giọng nói"
          >
            ×
          </button>
        )}

        <button
          type="button"
          className="tts-dock__btn tts-dock__btn--collapse"
          onClick={() => setExpanded(false)}
          aria-label="Thu gọn thanh đọc giọng nói"
        >
          –
        </button>
      </div>
    </aside>
  );

  if (usePortal && typeof document !== "undefined") {
    return createPortal(dockNode, document.body);
  }

  return dockNode;
}

export default TtsReaderDock;
