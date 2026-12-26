import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";

function buildExternalChannels(encodedUrl, encodedCombined, encodedText) {
  return [
    {
      key: "facebook",
      label: "Facebook",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      svg: (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d="M13.5 21v-8.2h2.75l.41-3.2H13.5V7.56c0-.93.26-1.56 1.59-1.56h1.7V3.14A22.9 22.9 0 0 0 14.31 3c-2.45 0-4.13 1.5-4.13 4.24v2.36H7.4v3.2h2.78V21h3.32Z" />
        </svg>
      ),
    },
    {
      key: "zalo",
      label: "Zalo",
      href: `https://sp.zalo.me/plugins/sdk?u=${encodedUrl}`,
      isZaloCopyAssist: true,
      svg: (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d="M12 3C6.75 3 2.5 6.84 2.5 11.58c0 2.71 1.39 5.13 3.57 6.7L5.2 21l3.18-1.58c1.14.35 2.36.54 3.62.54 5.25 0 9.5-3.84 9.5-8.58S17.25 3 12 3Zm3.68 11.42H8.42v-1.36l4.66-4.74H8.68V6.96h6.8v1.32l-4.7 4.78h4.9v1.36Z" />
        </svg>
      ),
    },
    {
      key: "threads",
      label: "Threads",
      href: `https://www.threads.net/intent/post?text=${encodedCombined}`,
      svg: (
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d="M15.1 11.34c-.17-.08-.34-.16-.52-.23-.16-2.36-1.45-3.68-3.66-3.7-1.58-.01-2.88.86-3.36 2.26l1.73.63c.3-.84.99-1.22 1.82-1.22 1.24 0 1.78.7 1.87 1.78-.68-.13-1.41-.18-2.18-.13-2.22.14-3.65 1.34-3.54 3.04.1 1.66 1.54 2.73 3.43 2.63 1.59-.08 2.8-.79 3.38-1.99.21-.44.35-.95.41-1.52.54.33.91.79 1.03 1.37.24 1.19-.54 2.57-2.46 2.82-2.26.29-4.53-.65-5.51-2.66-.51-1.05-.75-2.37-.69-3.77.14-3.44 2.28-5.68 5.45-5.7 2.94-.02 5.05 1.89 5.5 4.98l1.84-.29C18.99 5.66 16.14 3.1 12.28 3.12c-4.19.02-7.03 2.95-7.22 7.45-.07 1.74.24 3.37.89 4.71 1.32 2.7 4.29 4.02 7.36 3.63 2.91-.37 4.41-2.46 4.01-4.96-.21-1.3-.98-2.33-2.22-2.61Zm-4.08 4.48c-.97.05-1.76-.41-1.81-1.13-.05-.75.62-1.32 1.89-1.4.59-.04 1.17 0 1.72.1-.1 1.49-.84 2.38-1.8 2.43Z" />
        </svg>
      ),
    },
    {
      key: "x",
      label: "X / Twitter",
      href: `https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedText}`,
      svg: (
        <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true">
          <path d="M17.53 3h3.07l-6.71 7.67L21.78 21h-6.17l-4.84-6.33L5.24 21H2.16l7.18-8.2L1.77 3h6.33l4.37 5.78L17.53 3Zm-1.08 16.16h1.7L7.14 4.74H5.32l11.13 14.42Z" />
        </svg>
      ),
    },
  ];
}

/**
 * ShareModal — Hộp thoại Chia sẻ kết quả Lịch / SIM / Kỳ Môn / Phi Tinh đa kênh.
 * - Kế thừa 100% class BEM `.bento-share-modal` từ `src/styles/components/_bento-ui.scss`.
 * - Tích hợp Web Share API (`navigator.share`), 4 kênh MXH phổ biến và sao chép URL có phản hồi A11y.
 */
export function ShareModal({
  open = false,
  onClose,
  url,
  title = "Chia sẻ kết quả tra cứu Lịch Phong Thủy",
  description = "Sao chép liên kết hoặc gửi nhanh kết quả tra cứu tới bạn bè & người thân.",
  shareText = "",
  badge = "Chia sẻ kết quả",
  onShareChannel,
  disablePortal = false,
  className = "",
}) {
  const reactId = useId();
  const titleId = `bento-share-title-${reactId}`;
  const descId = `bento-share-desc-${reactId}`;

  const dialogRef = useRef(null);
  const urlInputRef = useRef(null);
  const timerRef = useRef(null);

  const [copied, setCopied] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");

  const resolvedUrl = useMemo(() => {
    if (url) return url;
    if (typeof window !== "undefined" && window.location?.href) {
      return window.location.href;
    }
    return "https://lichphongthuy.vn";
  }, [url]);

  const effectiveText = shareText || title;

  const clearFeedback = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      clearFeedback();
      setCopied(false);
      setStatusMessage("");
    }
    return clearFeedback;
  }, [open, clearFeedback]);

  useDismissibleLayer({
    open,
    onClose,
    containerRef: dialogRef,
    closeOnEsc: true,
    closeOnOutsideClick: false,
    trapFocus: true,
    restoreFocus: true,
    htmlLockClass: "is-bento-share-open",
  });

  const showTemporaryStatus = useCallback(
    (msg, markCopied = false) => {
      clearFeedback();
      setCopied(markCopied);
      setStatusMessage(msg);
      timerRef.current = setTimeout(() => {
        setCopied(false);
        setStatusMessage("");
        timerRef.current = null;
      }, 2400);
    },
    [clearFeedback]
  );

  const copyToClipboard = useCallback(
    async (customNotice = "Đã sao chép liên kết vào bộ nhớ tạm!") => {
      let ok = false;
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(resolvedUrl);
          ok = true;
        } catch (_err) {
          ok = false;
        }
      }

      if (!ok && urlInputRef.current) {
        urlInputRef.current.focus();
        urlInputRef.current.select();
        try {
          ok = typeof document.execCommand === "function" && document.execCommand("copy");
        } catch (_err) {
          ok = false;
        }
      }

      showTemporaryStatus(
        ok ? customNotice : "Đã bôi đen liên kết, bấm Ctrl+C để sao chép.",
        ok
      );
      return ok;
    },
    [resolvedUrl, showTemporaryStatus]
  );

  const handleNativeShare = async () => {
    onShareChannel?.("native");
    if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
      try {
        await navigator.share({
          title,
          text: effectiveText,
          url: resolvedUrl,
        });
        showTemporaryStatus("Đã mở bảng chia sẻ thiết bị.");
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    await copyToClipboard("Thiết bị chưa hỗ trợ chia sẻ trực tiếp — đã sao chép liên kết!");
  };

  const externalChannels = useMemo(() => {
    const encodedUrl = encodeURIComponent(resolvedUrl);
    const encodedText = encodeURIComponent(effectiveText);
    const encodedCombined = encodeURIComponent(`${effectiveText} ${resolvedUrl}`);
    return buildExternalChannels(encodedUrl, encodedCombined, encodedText);
  }, [resolvedUrl, effectiveText]);

  if (!open) return null;

  const rootClasses = ["bento-share-modal", className].filter(Boolean).join(" ");

  const modalNode = (
    <div className={rootClasses}>
      <div
        className="bento-share-modal__backdrop"
        aria-hidden="true"
        onClick={() => onClose?.()}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className="bento-share-modal__dialog"
      >
        <div className="bento-share-modal__header">
          <div>
            {badge ? <span className="bento-share-modal__badge">{badge}</span> : null}
            <h2 id={titleId} className="bento-share-modal__title">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="bento-share-modal__desc">
                {description}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            className="bento-share-modal__close"
            onClick={() => onClose?.()}
            aria-label="Đóng hộp thoại chia sẻ"
          >
            <span className="ui-ico ui-ico--close" aria-hidden="true" />
          </button>
        </div>

        <div
          className="bento-share-modal__channels"
          role="group"
          aria-label="Các kênh chia sẻ mạng xã hội"
        >
          <button
            type="button"
            className="bento-share-modal__channel"
            onClick={handleNativeShare}
          >
            <span className="bento-share-modal__channel-badge bento-share-modal__channel-badge--native">
              <img
                src="/assets/icons/ui/share-ios.svg"
                alt=""
                aria-hidden="true"
                className="bento-share-modal__channel-icon"
              />
            </span>
            <span>Thiết bị</span>
          </button>

          {externalChannels.map((channel) => (
            <a
              key={channel.key}
              href={channel.href}
              target="_blank"
              rel="noopener noreferrer"
              className="bento-share-modal__channel"
              onClick={async (event) => {
                onShareChannel?.(channel.key);
                if (channel.isZaloCopyAssist) {
                  event.preventDefault();
                  await copyToClipboard("Đã sao chép link — dán gửi ngay trong Zalo!");
                  if (typeof window !== "undefined") {
                    window.open("https://chat.zalo.me", "_blank", "noopener,noreferrer");
                  }
                }
              }}
            >
              <span className="bento-share-modal__channel-badge">{channel.svg}</span>
              <span>{channel.label}</span>
            </a>
          ))}
        </div>

        <div className="bento-share-modal__link-row">
          <input
            ref={urlInputRef}
            type="text"
            readOnly
            value={resolvedUrl}
            aria-label="Liên kết chia sẻ"
            className="bento-share-modal__url-input"
            onFocus={(event) => event.target.select()}
          />

          <button
            type="button"
            className={`bento-share-modal__copy-btn${copied ? " is-copied" : ""}`}
            onClick={() => {
              onShareChannel?.("copy");
              copyToClipboard();
            }}
          >
            {copied ? "Đã sao chép" : "Sao chép link"}
          </button>
        </div>

        <p
          className="bento-share-modal__status"
          role="status"
          aria-live="polite"
          hidden={!statusMessage}
        >
          {statusMessage}
        </p>
      </div>
    </div>
  );

  if (disablePortal || typeof document === "undefined") {
    return modalNode;
  }

  return createPortal(modalNode, document.body);
}

export default ShareModal;
