import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";

const VALID_ROLE_MODES = ["tablist", "radiogroup", "group"];
const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * SlidingPills — Thanh chọn Tab / Filter có viên thuốc trượt mượt bằng GPU.
 * - Kế thừa 100% class BEM `.bento-pills` từ `src/styles/components/_bento-ui.scss`.
 * - Đồng bộ `transform: translate3d(x, y, 0)`, `width`, `height` mượt theo `bento-ui.js`.
 * - Khi chưa đo DOM (SSR / hydration frame 0), CSS tự fallback nền `--primary-color` không gây Hydration Error #418.
 * - Hỗ trợ đầy đủ phím mũi tên Trái/Phải/Home/End và `ResizeObserver`.
 */
export function SlidingPills({
  options = [],
  value,
  onChange,
  size = "md",
  fullWidth = false,
  roleMode = "tablist",
  ariaLabel = "Bộ chọn danh mục",
  idPrefix,
  className = "",
}) {
  const reactId = useId();
  const baseId = idPrefix || `bento-pill-${reactId}`;
  const safeRole = VALID_ROLE_MODES.includes(roleMode) ? roleMode : "tablist";

  const containerRef = useRef(null);
  const itemRefs = useRef(new Map());
  const hasMeasuredOnceRef = useRef(false);
  const prevValueRef = useRef(value);
  const lastRectRef = useRef({ x: 0, y: 0, w: 0, h: 0 });
  const enableAnimRafRef = useRef(0);

  const [indicator, setIndicator] = useState({
    x: 0,
    y: 0,
    w: 0,
    h: 0,
    visible: false,
    animated: false,
  });

  const scheduleEnableAnimation = useCallback(() => {
    if (typeof window === "undefined" || prefersReducedMotion()) return;
    if (enableAnimRafRef.current) {
      window.cancelAnimationFrame(enableAnimRafRef.current);
    }
    enableAnimRafRef.current = window.requestAnimationFrame(() => {
      enableAnimRafRef.current = window.requestAnimationFrame(() => {
        enableAnimRafRef.current = 0;
        setIndicator((prev) =>
          prev.visible && !prev.animated ? { ...prev, animated: true } : prev
        );
      });
    });
  }, []);

  const measureIndicator = useCallback(
    (allowAnimation = false, { skipIfUnchanged = false } = {}) => {
      const containerEl = containerRef.current;
      const activeEl = itemRefs.current.get(value);

      if (!containerEl || !activeEl) {
        setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      const nextX = activeEl.offsetLeft;
      const nextY = activeEl.offsetTop;
      const nextW = activeEl.offsetWidth;
      const nextH = activeEl.offsetHeight;

      if (nextW <= 0 || nextH <= 0) {
        return;
      }

      const prev = lastRectRef.current;
      const isSameRect =
        hasMeasuredOnceRef.current &&
        prev.x === nextX &&
        prev.y === nextY &&
        prev.w === nextW &&
        prev.h === nextH;

      if (skipIfUnchanged && isSameRect) {
        return;
      }

      const isFirstMeasure = !hasMeasuredOnceRef.current;
      const shouldAnimate =
        !isFirstMeasure && allowAnimation && !prefersReducedMotion();

      lastRectRef.current = { x: nextX, y: nextY, w: nextW, h: nextH };
      hasMeasuredOnceRef.current = true;

      setIndicator({
        x: nextX,
        y: nextY,
        w: nextW,
        h: nextH,
        visible: true,
        animated: shouldAnimate,
      });

      if (!shouldAnimate) {
        scheduleEnableAnimation();
      }
    },
    [value, scheduleEnableAnimation]
  );

  useIsomorphicLayoutEffect(() => {
    const valueChanged = prevValueRef.current !== value;
    prevValueRef.current = value;

    measureIndicator(valueChanged, { skipIfUnchanged: !valueChanged });

    if (valueChanged) {
      const containerEl = containerRef.current;
      const activeEl = itemRefs.current.get(value);
      if (
        containerEl &&
        activeEl &&
        containerEl.scrollWidth > containerEl.clientWidth + 2 &&
        typeof activeEl.scrollIntoView === "function"
      ) {
        activeEl.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
          inline: "nearest",
          block: "nearest",
        });
      }
    }
  }, [value, options, fullWidth, size, measureIndicator]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleResize = () => measureIndicator(false, { skipIfUnchanged: true });
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);

    let observer = null;
    if (typeof ResizeObserver === "function" && containerRef.current) {
      observer = new ResizeObserver(handleResize);
      observer.observe(containerRef.current);
      const activeEl = itemRefs.current.get(value);
      if (activeEl) {
        observer.observe(activeEl);
      }
    }

    const postHydrateRaf = window.requestAnimationFrame(() => {
      measureIndicator(false, { skipIfUnchanged: true });
    });

    let cancelled = false;
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) {
          measureIndicator(false, { skipIfUnchanged: true });
        }
      });
    }

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(postHydrateRaf);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
      observer?.disconnect();
      if (enableAnimRafRef.current) {
        window.cancelAnimationFrame(enableAnimRafRef.current);
        enableAnimRafRef.current = 0;
      }
    };
  }, [value, measureIndicator]);

  const firstEnabledValue = options.find((item) => !item.disabled)?.value;
  const hasActiveMatch = options.some((item) => item.value === value && !item.disabled);

  const handleKeyDown = (event, currentIndex) => {
    if (safeRole === "group") return;

    const enabledIndices = options
      .map((item, idx) => (item.disabled ? -1 : idx))
      .filter((idx) => idx !== -1);

    if (enabledIndices.length === 0) return;

    const posInEnabled = enabledIndices.indexOf(currentIndex);
    let targetEnabledPos = -1;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      targetEnabledPos = posInEnabled < 0 ? 0 : (posInEnabled + 1) % enabledIndices.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      targetEnabledPos =
        posInEnabled <= 0 ? enabledIndices.length - 1 : posInEnabled - 1;
    } else if (event.key === "Home") {
      event.preventDefault();
      targetEnabledPos = 0;
    } else if (event.key === "End") {
      event.preventDefault();
      targetEnabledPos = enabledIndices.length - 1;
    }

    if (targetEnabledPos >= 0) {
      const targetOption = options[enabledIndices[targetEnabledPos]];
      if (targetOption) {
        onChange?.(targetOption.value);
        const targetBtn = itemRefs.current.get(targetOption.value);
        targetBtn?.focus();
      }
    }
  };

  const rootClasses = [
    "bento-pills",
    fullWidth ? "bento-pills--full" : "",
    size === "sm" ? "bento-pills--sm" : "",
    indicator.visible ? "has-pill-indicator" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const indicatorClasses = [
    "bento-pills__indicator",
    indicator.visible ? "is-visible" : "",
    indicator.animated ? "is-animated" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const indicatorStyle = indicator.visible
    ? {
        top: 0,
        width: `${indicator.w}px`,
        height: `${indicator.h}px`,
        transform: `translate3d(${indicator.x}px, ${indicator.y}px, 0)`,
      }
    : undefined;

  return (
    <div
      ref={containerRef}
      role={safeRole}
      aria-label={ariaLabel}
      className={rootClasses}
      style={{
        "--pill-x": `${indicator.x}px`,
        "--pill-y": `${indicator.y}px`,
        "--pill-w": `${indicator.w}px`,
        "--pill-h": `${indicator.h}px`,
      }}
    >
      <span className={indicatorClasses} style={indicatorStyle} aria-hidden="true" />

      {options.map((opt, index) => {
        const isActive = opt.value === value;
        const isDisabled = Boolean(opt.disabled);
        const itemId = `${baseId}-item-${String(opt.value)}`;

        const ariaProps =
          safeRole === "tablist"
            ? {
                role: "tab",
                "aria-selected": isActive,
                tabIndex: isDisabled
                  ? -1
                  : isActive || (!hasActiveMatch && opt.value === firstEnabledValue)
                    ? 0
                    : -1,
              }
            : safeRole === "radiogroup"
              ? {
                  role: "radio",
                  "aria-checked": isActive,
                  tabIndex: isDisabled
                    ? -1
                    : isActive || (!hasActiveMatch && opt.value === firstEnabledValue)
                      ? 0
                      : -1,
                }
              : {
                  "aria-pressed": isActive,
                };

        return (
          <button
            key={String(opt.value)}
            id={itemId}
            ref={(node) => {
              if (node) {
                itemRefs.current.set(opt.value, node);
              } else {
                itemRefs.current.delete(opt.value);
              }
            }}
            type="button"
            disabled={isDisabled}
            className={`bento-pills__item${isActive ? " is-active" : ""}`}
            onClick={() => {
              if (!isDisabled && opt.value !== value) {
                onChange?.(opt.value);
              }
            }}
            onKeyDown={(event) => handleKeyDown(event, index)}
            {...ariaProps}
          >
            {opt.icon ? <span aria-hidden="true">{opt.icon}</span> : null}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export default SlidingPills;
