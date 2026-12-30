"use client";

import { useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AppLink as Link } from "@/lib/navigation.jsx";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";

/**
 * BentoModal — Hộp thoại Modal chuẩn Luxury Minimalist dùng chung toàn ứng dụng.
 * - Kế thừa 100% class BEM `.day-term-modal` từ `src/styles/components/_term-modal.scss`.
 * - Hỗ trợ cả bố cục 2 cột chuyên sâu (kèm ô `.day-term-modal__visual` linh vật / tiết khí / ngũ hành)
 *   lẫn bố cục 1 cột đa dụng (`.day-term-modal__body--single`) khi không truyền `visual`.
 * - Đạt chuẩn WAI-ARIA Dialog (`role="dialog"`, `aria-modal="true"`, Focus Trap, Escape, khóa cuộn `<html>`).
 */
export function BentoModal({
  open = false,
  onClose,
  title,
  category,
  visual = null,
  metaPills = [],
  primaryAction = null,
  closeLabel = "Đóng",
  footer,
  closeOnBackdrop = true,
  closeOnEsc = true,
  initialFocusRef = null,
  disablePortal = false,
  maxWidth,
  children,
  className = "",
}) {
  const reactId = useId();
  const titleId = `bento-modal-title-${reactId}`;
  const bodyId = `bento-modal-body-${reactId}`;
  const dialogRef = useRef(null);

  useDismissibleLayer({
    open,
    onClose,
    containerRef: dialogRef,
    closeOnEsc,
    closeOnOutsideClick: false,
    trapFocus: true,
    restoreFocus: true,
    htmlLockClass: "is-mobile-overlay-open",
    initialFocusRef,
  });

  if (!open) return null;

  const rootClasses = ["day-term-modal", className].filter(Boolean).join(" ");
  const dialogStyle = maxWidth ? { maxWidth } : undefined;

  const renderPrimaryAction = () => {
    if (!primaryAction) return null;
    const actionLabel = primaryAction.label || "Xem chi tiết";

    if (primaryAction.to) {
      return (
        <Link
          to={primaryAction.to}
          className="day-term-modal__btn-seo"
          onClick={() => {
            primaryAction.onClick?.();
            if (primaryAction.closeOnAction !== false) {
              onClose?.();
            }
          }}
        >
          {actionLabel}
        </Link>
      );
    }

    if (primaryAction.href) {
      return (
        <a
          href={primaryAction.href}
          target={primaryAction.external ? "_blank" : undefined}
          rel={primaryAction.external ? "noopener noreferrer" : undefined}
          className="day-term-modal__btn-seo"
          onClick={() => primaryAction.onClick?.()}
        >
          {actionLabel}
        </a>
      );
    }

    return (
      <button
        type="button"
        className="day-term-modal__btn-seo"
        onClick={() => primaryAction.onClick?.()}
      >
        {actionLabel}
      </button>
    );
  };

  const modalNode = (
    <div className={rootClasses}>
      <div
        className="day-term-modal__backdrop"
        aria-hidden="true"
        onClick={closeOnBackdrop ? () => onClose?.() : undefined}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className="day-term-modal__dialog"
        style={dialogStyle}
      >
        <header className="day-term-modal__header">
          <div className="day-term-modal__title-group">
            {category ? <span className="day-term-modal__category">{category}</span> : null}
            <h2 id={titleId} className="day-term-modal__title">
              {title}
            </h2>
          </div>

          <button
            type="button"
            className="day-term-modal__close"
            onClick={() => onClose?.()}
            aria-label="Đóng hộp thoại"
          >
            <span className="ui-ico ui-ico--close" aria-hidden="true" />
          </button>
        </header>

        <div
          id={bodyId}
          className={`day-term-modal__body${visual ? "" : " day-term-modal__body--single"}`}
        >
          {visual ? (
            <div
              className={`day-term-modal__visual${visual.isZodiacFiltered ? " is-zodiac-filtered" : ""}`}
              data-dir-code={visual.dirCode || undefined}
              data-term-anim={visual.termAnim || undefined}
              data-lucdieu-slug={visual.lucDieuSlug || undefined}
              data-modal-kind={visual.modalKind || undefined}
            >
              {visual.iconSrc ? (
                <img
                  src={visual.iconSrc}
                  alt={visual.alt || ""}
                  aria-hidden={visual.alt ? undefined : "true"}
                  className={
                    visual.imgClassName || (visual.isElementIcon ? "el-icon" : undefined)
                  }
                  onError={
                    visual.fallbackSrc
                      ? (e) => {
                          if (e.currentTarget.dataset.fbApplied) return;
                          e.currentTarget.dataset.fbApplied = "1";
                          e.currentTarget.src = visual.fallbackSrc;
                          if (visual.fallbackClassName) {
                            e.currentTarget.classList.add(visual.fallbackClassName);
                          }
                        }
                      : undefined
                  }
                />
              ) : null}
              {visual.label ? <strong>{visual.label}</strong> : null}
            </div>
          ) : null}

          <div className="day-term-modal__content">
            {Array.isArray(metaPills) && metaPills.length > 0 ? (
              <div className="day-term-modal__meta-pills">
                {metaPills.map((pill, idx) => (
                  <span
                    key={`${pill.label}-${idx}`}
                    className={`day-term-modal__pill${pill.highlight ? " day-term-modal__pill--highlight" : ""}`}
                  >
                    {pill.iconSrc ? <img src={pill.iconSrc} alt="" aria-hidden="true" /> : null}
                    <span>{pill.label}</span>
                  </span>
                ))}
              </div>
            ) : null}

            {children}
          </div>
        </div>

        {footer === null ? null : footer !== undefined ? (
          <footer className="day-term-modal__footer">{footer}</footer>
        ) : (
          <footer className="day-term-modal__footer">
            <button
              type="button"
              className="day-term-modal__btn-close"
              onClick={() => onClose?.()}
            >
              {closeLabel}
            </button>
            {renderPrimaryAction()}
          </footer>
        )}
      </div>
    </div>
  );

  if (disablePortal || typeof document === "undefined") {
    return modalNode;
  }

  return createPortal(modalNode, document.body);
}

export default BentoModal;
