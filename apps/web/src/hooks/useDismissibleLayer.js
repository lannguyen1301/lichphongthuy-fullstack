import { useEffect, useId, useRef } from "react";

const FOCUSABLE_SELECTOR = [
  "a[href]:not([tabindex='-1'])",
  "button:not(:disabled):not([tabindex='-1'])",
  "input:not(:disabled):not([type='hidden']):not([tabindex='-1'])",
  "select:not(:disabled):not([tabindex='-1'])",
  "textarea:not(:disabled):not([tabindex='-1'])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

// Ngăn xếp các lớp phủ đang mở để phím Escape luôn chỉ đóng lớp trên cùng
const activeLayerStack = [];

// Đếm tham chiếu khóa cuộn theo từng class trên <html> để các modal lồng nhau không tự gỡ nhầm
const htmlLockCounters = new Map();

function acquireHtmlLock(className) {
  if (!className || typeof document === "undefined") return () => {};
  const current = htmlLockCounters.get(className) || 0;
  htmlLockCounters.set(className, current + 1);
  document.documentElement.classList.add(className);

  let released = false;
  return () => {
    if (released || typeof document === "undefined") return;
    released = true;
    const count = (htmlLockCounters.get(className) || 1) - 1;
    if (count <= 0) {
      htmlLockCounters.delete(className);
      document.documentElement.classList.remove(className);
    } else {
      htmlLockCounters.set(className, count);
    }
  };
}

function getFocusableElements(container) {
  if (!container || typeof container.querySelectorAll !== "function") return [];
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute("disabled") && el.getAttribute("aria-hidden") !== "true"
  );
}

/**
 * Hook quản lý lớp phủ (Modal, ShareModal, QuickSearch, BentoPicker, Mobile Sidebar Drawer):
 * - Đóng bằng phím Escape theo đúng thứ tự ngăn xếp (LIFO)
 * - Đóng khi click ra ngoài vùng container & trigger
 * - Khóa cuộn trên `<html>` (giữ nguyên `position: sticky` của `.header`)
 * - Bẫy tiêu điểm bàn phím (Focus Trap) & trả focus lại phần tử kích hoạt sau khi đóng
 */
export function useDismissibleLayer({
  open,
  onClose,
  containerRef,
  triggerRef = null,
  closeOnEsc = true,
  closeOnOutsideClick = false,
  trapFocus = false,
  restoreFocus = true,
  htmlLockClass = "",
  lockOnlyBelowPx = 0,
  initialFocusRef = null,
}) {
  const layerId = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  // 1. Khóa cuộn trên <html> (hỗ trợ khóa có điều kiện theo breakpoint cho Bottom Sheet / Drawer)
  useEffect(() => {
    if (!open || !htmlLockClass || typeof window === "undefined") return undefined;

    let releaseLock = null;

    const syncLock = () => {
      const shouldLock = lockOnlyBelowPx > 0 ? window.innerWidth < lockOnlyBelowPx : true;
      if (shouldLock && !releaseLock) {
        releaseLock = acquireHtmlLock(htmlLockClass);
      } else if (!shouldLock && releaseLock) {
        releaseLock();
        releaseLock = null;
      }
    };

    syncLock();

    if (lockOnlyBelowPx > 0) {
      window.addEventListener("resize", syncLock);
    }

    return () => {
      if (lockOnlyBelowPx > 0) {
        window.removeEventListener("resize", syncLock);
      }
      if (releaseLock) {
        releaseLock();
      }
    };
  }, [open, htmlLockClass, lockOnlyBelowPx]);

  // 2. Đăng ký ngăn xếp LIFO, Focus Trap, Escape & trả focus khi đóng
  useEffect(() => {
    if (!open || typeof document === "undefined") return undefined;

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    activeLayerStack.push(layerId);

    // Chuyển focus vào phần tử ưu tiên hoặc phần tử tương tác đầu tiên trong hộp thoại
    if (trapFocus) {
      const focusTarget =
        initialFocusRef?.current || getFocusableElements(containerRef?.current)[0] || containerRef?.current;
      if (focusTarget && typeof focusTarget.focus === "function") {
        focusTarget.focus({ preventScroll: true });
      }
    }

    const handleKeyDown = (event) => {
      const isTopmost = activeLayerStack[activeLayerStack.length - 1] === layerId;
      if (!isTopmost) return;

      if (closeOnEsc && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (trapFocus && event.key === "Tab" && containerRef?.current) {
        const focusables = getFocusableElements(containerRef.current);
        if (focusables.length === 0) {
          event.preventDefault();
          containerRef.current.focus?.({ preventScroll: true });
          return;
        }

        const firstEl = focusables[0];
        const lastEl = focusables[focusables.length - 1];
        const activeEl = document.activeElement;

        if (event.shiftKey) {
          if (activeEl === firstEl || !containerRef.current.contains(activeEl)) {
            event.preventDefault();
            lastEl.focus();
          }
        } else if (activeEl === lastEl || !containerRef.current.contains(activeEl)) {
          event.preventDefault();
          firstEl.focus();
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      const idx = activeLayerStack.lastIndexOf(layerId);
      if (idx !== -1) {
        activeLayerStack.splice(idx, 1);
      }

      if (restoreFocus) {
        const fallbackTarget = triggerRef?.current || previouslyFocused;
        if (
          fallbackTarget &&
          typeof fallbackTarget.focus === "function" &&
          document.contains(fallbackTarget)
        ) {
          fallbackTarget.focus({ preventScroll: true });
        }
      }
    };
  }, [open, layerId, closeOnEsc, trapFocus, restoreFocus, containerRef, triggerRef, initialFocusRef]);

  // 3. Đóng khi click / chạm bên ngoài vùng container & nút mở
  useEffect(() => {
    if (!open || !closeOnOutsideClick || typeof document === "undefined") return undefined;

    const handlePointerDown = (event) => {
      const isTopmost = activeLayerStack[activeLayerStack.length - 1] === layerId;
      if (!isTopmost) return;

      const target = event.target;
      if (!(target instanceof Node)) return;
      if (containerRef?.current?.contains(target)) return;
      if (triggerRef?.current?.contains(target)) return;

      onCloseRef.current?.();
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open, closeOnOutsideClick, layerId, containerRef, triggerRef]);
}

export default useDismissibleLayer;
