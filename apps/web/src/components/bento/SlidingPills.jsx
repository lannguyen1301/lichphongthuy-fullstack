import { useCallback, useEffect, useId, useRef, useState } from "react";

const VALID_ROLE_MODES = ["tablist", "radiogroup", "group"];

/**
 * SlidingPills — Thanh chọn Tab / Filter có viên thuốc trượt mượt bằng GPU.
 * - Kế thừa 100% class BEM `.bento-pills` từ `src/styles/components/_bento-ui.scss`.
 * - Khi chưa đo DOM (SSR / frame 0), CSS tự fallback nền `--primary-color` không chớp nháy.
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

  const [indicator, setIndicator] = useState({
    x: 0,
    w: 0,
    visible: false,
    animated: false,
  });

  const measureIndicator = useCallback(
    (allowAnimation = false) => {
      const containerEl = containerRef.current;
      const activeEl = itemRefs.current.get(value);

      if (!containerEl || !activeEl) {
        setIndicator((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      const nextX = activeEl.offsetLeft;
      const nextW = activeEl.offsetWidth;

      setIndicator({
        x: nextX,
        w: nextW,
        visible: nextW > 0,
        animated: allowAnimation && hasMeasuredOnceRef.current,
      });

      if (nextW > 0) {
        hasMeasuredOnceRef.current = true;
      }
    },
    [value]
  );

  useEffect(() => {
    measureIndicator(true);

    const activeEl = itemRefs.current.get(value);
    if (activeEl && typeof activeEl.scrollIntoView === "function") {
      const prefersReduced =
        typeof window !== "undefined" &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      activeEl.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        inline: "nearest",
        block: "nearest",
      });
    }
  }, [value, options, fullWidth, size, measureIndicator]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const handleResize = () => measureIndicator(false);
    window.addEventListener("resize", handleResize);

    let observer = null;
    if (typeof ResizeObserver === "function" && containerRef.current) {
      observer = new ResizeObserver(() => measureIndicator(false));
      observer.observe(containerRef.current);
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      observer?.disconnect();
    };
  }, [measureIndicator]);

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

  return (
    <div
      ref={containerRef}
      role={safeRole}
      aria-label={ariaLabel}
      className={rootClasses}
      style={{
        "--pill-x": `${indicator.x}px`,
        "--pill-w": `${indicator.w}px`,
      }}
    >
      <span className={indicatorClasses} aria-hidden="true" />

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
