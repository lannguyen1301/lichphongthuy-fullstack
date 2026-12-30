"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";

/**
 * CardLightbox — Lightbox phóng to lá bài 2:3 dùng chung cho Kinh Dịch, Tarot (có chiều Ngược) và Thần Số Học.
 * Khớp 1:1 BEM `.util-card-lightbox` trong `_util-base.scss`.
 */
export function CardLightbox({ open, src, alt = "", caption = "", reversed = false, onClose }) {
  useEffect(() => {
    if (!open || typeof window === "undefined") return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !src) return null;

  const node = (
    <div
      className="util-card-lightbox is-open"
      role="dialog"
      aria-modal="true"
      aria-label={caption || "Phóng to lá bài"}
    >
      <div
        className="util-card-lightbox__backdrop"
        aria-hidden="true"
        onClick={() => onClose?.()}
      />
      <div className="util-card-lightbox__stage">
        <button
          type="button"
          className="util-card-lightbox__close"
          aria-label="Đóng khung phóng to"
          onClick={() => onClose?.()}
        >
          ×
        </button>
        <img
          src={src}
          alt={alt || caption}
          className={`util-card-lightbox__img${reversed ? " is-reversed" : ""}`}
        />
        {caption ? <p className="util-card-lightbox__caption">{caption}</p> : null}
      </div>
    </div>
  );

  if (typeof document === "undefined") return node;
  return createPortal(node, document.body);
}

export default CardLightbox;
