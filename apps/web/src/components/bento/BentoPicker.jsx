import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useDebounce } from "@/hooks/useDebounce.js";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";

const VALID_VARIANTS = ["list", "days", "months", "years", "hours"];
const DESKTOP_MIN_WIDTH = 768;
const VIEWPORT_MARGIN = 12;
const POPOVER_GAP = 8;
const MAX_POPOVER_HEIGHT = 400;
const MIN_POPOVER_HEIGHT = 180;

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function normalizeSearchText(input) {
  return String(input || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .toLowerCase();
}

/**
 * BentoPicker — Custom Dropdown Picker chuẩn Bento Luxury Minimalist.
 * - Desktop (>= 768px): Popover nổi định vị theo nút mở.
 * - Mobile / Tablet dọc (< 768px): Tự động chuyển thành Bottom Sheet + Backdrop khóa cuộn nền.
 * - Kế thừa 100% class BEM từ `src/styles/components/_bento-picker.scss`.
 */
export function BentoPicker({
  id,
  value,
  onChange,
  options = [],
  variant = "list",
  size = "md",
  align = "left",
  headerTitle = "",
  placeholder = "Chọn...",
  searchable,
  searchPlaceholder = "Tìm nhanh...",
  pageSize = 12,
  disabled = false,
  ariaLabel,
  renderSummary,
  defaultOpen = false,
  className = "",
}) {
  const reactId = useId();
  const summaryId = id || `bento-picker-btn-${reactId}`;
  const listboxId = `bento-picker-list-${reactId}`;
  const safeVariant = VALID_VARIANTS.includes(variant) ? variant : "list";
  const isSearchEnabled =
    typeof searchable === "boolean" ? searchable : safeVariant === "years" && options.length > pageSize;

  const [isOpen, setIsOpen] = useState(Boolean(defaultOpen && !disabled));
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [popoverLayout, setPopoverLayout] = useState({
    placement: "bottom",
    shiftX: 0,
    maxHeight: null,
  });
  const debouncedQuery = useDebounce(searchQuery, 150);

  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const listboxRef = useRef(null);
  const searchInputRef = useRef(null);
  const shiftXRef = useRef(0);

  const selectedOption = useMemo(
    () => options.find((item) => item.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const keyword = normalizeSearchText(debouncedQuery);
    if (!keyword) return options;
    return options.filter((opt) => {
      const target = normalizeSearchText(`${opt.label ?? ""} ${opt.subLabel ?? ""} ${opt.value ?? ""}`);
      return target.includes(keyword);
    });
  }, [options, debouncedQuery]);

  const isPaginated =
    safeVariant === "years" &&
    !debouncedQuery.trim() &&
    pageSize > 0 &&
    filteredOptions.length > pageSize;

  const totalPages = isPaginated ? Math.ceil(filteredOptions.length / pageSize) : 1;

  const computePageForSelected = useCallback(() => {
    if (!isPaginated) return 0;
    const selectedIdx = filteredOptions.findIndex((item) => item.value === value);
    if (selectedIdx === -1) return Math.max(0, Math.floor((totalPages - 1) / 2));
    return Math.floor(selectedIdx / pageSize);
  }, [isPaginated, filteredOptions, value, pageSize, totalPages]);

  const [pageIndex, setPageIndex] = useState(computePageForSelected);

  useEffect(() => {
    if (isOpen) {
      setPageIndex(computePageForSelected());
    } else {
      setSearchQuery("");
    }
  }, [isOpen, computePageForSelected]);

  const safePageIndex = Math.min(Math.max(0, pageIndex), Math.max(0, totalPages - 1));

  const visibleOptions = useMemo(() => {
    if (!isPaginated) return filteredOptions;
    const start = safePageIndex * pageSize;
    return filteredOptions.slice(start, start + pageSize);
  }, [isPaginated, filteredOptions, safePageIndex, pageSize]);

  const rangeLabel = useMemo(() => {
    if (!isPaginated || visibleOptions.length === 0) return "";
    const first = visibleOptions[0]?.label ?? visibleOptions[0]?.value ?? "";
    const last =
      visibleOptions[visibleOptions.length - 1]?.label ??
      visibleOptions[visibleOptions.length - 1]?.value ??
      "";
    return `${first} – ${last}`;
  }, [isPaginated, visibleOptions]);

  const closePicker = useCallback(() => {
    setIsOpen(false);
  }, []);

  useDismissibleLayer({
    open: isOpen,
    onClose: closePicker,
    containerRef: popoverRef,
    triggerRef,
    closeOnEsc: true,
    closeOnOutsideClick: true,
    trapFocus: false,
    restoreFocus: true,
    htmlLockClass: "is-picker-sheet-open",
    lockOnlyBelowPx: 768,
  });

  useIsomorphicLayoutEffect(() => {
    if (typeof window === "undefined") return undefined;

    const syncViewport = () => {
      setIsMobileViewport(window.innerWidth < DESKTOP_MIN_WIDTH);
    };

    syncViewport();

    const mql =
      typeof window.matchMedia === "function"
        ? window.matchMedia(`(max-width: ${DESKTOP_MIN_WIDTH - 0.02}px)`)
        : null;

    if (mql) {
      if (typeof mql.addEventListener === "function") {
        mql.addEventListener("change", syncViewport);
      } else if (typeof mql.addListener === "function") {
        mql.addListener(syncViewport);
      }
    }
    window.addEventListener("resize", syncViewport);

    return () => {
      if (mql) {
        if (typeof mql.removeEventListener === "function") {
          mql.removeEventListener("change", syncViewport);
        } else if (typeof mql.removeListener === "function") {
          mql.removeListener(syncViewport);
        }
      }
      window.removeEventListener("resize", syncViewport);
    };
  }, []);

  const updatePopoverPosition = useCallback(() => {
    if (typeof window === "undefined") return;

    if (window.innerWidth < DESKTOP_MIN_WIDTH) {
      shiftXRef.current = 0;
      setPopoverLayout((prev) =>
        prev.placement === "bottom" && prev.shiftX === 0 && prev.maxHeight === null
          ? prev
          : { placement: "bottom", shiftX: 0, maxHeight: null }
      );
      return;
    }

    const triggerEl = triggerRef.current;
    const popoverEl = popoverRef.current;
    if (!triggerEl || !popoverEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const popoverRect = popoverEl.getBoundingClientRect();
    const viewportW = window.innerWidth;
    const viewportH = window.innerHeight;

    const spaceBelow = viewportH - triggerRect.bottom - VIEWPORT_MARGIN - POPOVER_GAP;
    const spaceAbove = triggerRect.top - VIEWPORT_MARGIN - POPOVER_GAP;
    const contentHeight = popoverEl.scrollHeight || popoverRect.height || MAX_POPOVER_HEIGHT;
    const desiredHeight = Math.min(contentHeight, MAX_POPOVER_HEIGHT);

    const shouldFlipUp = spaceBelow < desiredHeight && spaceAbove > spaceBelow;
    const availableVert = shouldFlipUp ? spaceAbove : spaceBelow;
    const nextMaxHeight = Math.max(
      MIN_POPOVER_HEIGHT,
      Math.min(MAX_POPOVER_HEIGHT, Math.floor(availableVert))
    );

    const prevShift = shiftXRef.current;
    const naturalLeft = popoverRect.left - prevShift;
    const naturalRight = popoverRect.right - prevShift;
    let nextShiftX = 0;

    if (naturalRight > viewportW - VIEWPORT_MARGIN) {
      nextShiftX = viewportW - VIEWPORT_MARGIN - naturalRight;
    }
    if (naturalLeft + nextShiftX < VIEWPORT_MARGIN) {
      nextShiftX = VIEWPORT_MARGIN - naturalLeft;
    }
    nextShiftX = Math.round(nextShiftX);
    shiftXRef.current = nextShiftX;

    const nextPlacement = shouldFlipUp ? "top" : "bottom";
    setPopoverLayout((prev) =>
      prev.placement === nextPlacement &&
      prev.shiftX === nextShiftX &&
      prev.maxHeight === nextMaxHeight
        ? prev
        : {
            placement: nextPlacement,
            shiftX: nextShiftX,
            maxHeight: nextMaxHeight,
          }
    );
  }, []);

  useIsomorphicLayoutEffect(() => {
    if (!isOpen) {
      shiftXRef.current = 0;
      setPopoverLayout((prev) =>
        prev.placement === "bottom" && prev.shiftX === 0 && prev.maxHeight === null
          ? prev
          : { placement: "bottom", shiftX: 0, maxHeight: null }
      );
      return undefined;
    }

    updatePopoverPosition();

    const handleReposition = () => updatePopoverPosition();
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, { capture: true, passive: true });
    return () => {
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, { capture: true });
    };
  }, [isOpen, visibleOptions.length, safePageIndex, updatePopoverPosition]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const scrollSelectedIntoView = () => {
      const listboxEl = listboxRef.current;
      const activeOptBtn = popoverRef.current?.querySelector(".bento-picker__option.is-selected");
      if (listboxEl instanceof HTMLElement) {
        if (listboxEl.scrollHeight <= listboxEl.clientHeight + 2) {
          listboxEl.scrollTop = 0;
        } else if (activeOptBtn instanceof HTMLElement) {
          const nextScrollTop =
            activeOptBtn.offsetTop - Math.max(0, (listboxEl.clientHeight - activeOptBtn.offsetHeight) / 2);
          listboxEl.scrollTop = Math.max(0, nextScrollTop);
        }
      }

      if (isSearchEnabled && searchInputRef.current) {
        searchInputRef.current.focus({ preventScroll: true });
      } else if (activeOptBtn instanceof HTMLElement) {
        activeOptBtn.focus({ preventScroll: true });
      }
    };

    const rafId =
      typeof window !== "undefined" && typeof window.requestAnimationFrame === "function"
        ? window.requestAnimationFrame(scrollSelectedIntoView)
        : 0;

    if (!rafId) {
      scrollSelectedIntoView();
    }

    return () => {
      if (rafId && typeof window !== "undefined") {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [isOpen, isSearchEnabled, safePageIndex]);

  const handleToggle = () => {
    if (disabled) return;
    if (typeof window !== "undefined") {
      setIsMobileViewport(window.innerWidth < DESKTOP_MIN_WIDTH);
    }
    setIsOpen((prev) => !prev);
  };

  const handleTriggerKeyDown = (event) => {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (typeof window !== "undefined") {
        setIsMobileViewport(window.innerWidth < DESKTOP_MIN_WIDTH);
      }
      setIsOpen(true);
    }
  };

  const handleSelectOption = (option) => {
    if (option.disabled) return;
    onChange?.(option.value, option);
    closePicker();
  };

  const handleListboxKeyDown = (event) => {
    const enabledButtons = Array.from(
      popoverRef.current?.querySelectorAll(".bento-picker__option:not(:disabled)") || []
    );
    if (enabledButtons.length === 0) return;

    const currentIdx = enabledButtons.indexOf(document.activeElement);
    let nextIdx = -1;

    if (event.key === "ArrowDown" || event.key === "ArrowRight") {
      event.preventDefault();
      nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % enabledButtons.length;
    } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
      event.preventDefault();
      nextIdx =
        currentIdx <= 0 ? enabledButtons.length - 1 : (currentIdx - 1) % enabledButtons.length;
    } else if (event.key === "Home") {
      event.preventDefault();
      nextIdx = 0;
    } else if (event.key === "End") {
      event.preventDefault();
      nextIdx = enabledButtons.length - 1;
    }

    if (nextIdx >= 0 && enabledButtons[nextIdx] instanceof HTMLElement) {
      enabledButtons[nextIdx].focus();
    }
  };

  const shouldPortalMobile =
    isOpen && isMobileViewport && typeof document !== "undefined";

  const rootClasses = [
    "bento-picker",
    size === "sm" ? "bento-picker--sm" : "",
    isOpen
      ? shouldPortalMobile
        ? "is-open"
        : "is-open has-open-picker-sheet has-open-picker-sheet--rel"
      : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const popoverClasses = [
    "bento-picker__popover",
    safeVariant !== "list" ? `bento-picker__popover--${safeVariant}` : "",
    align === "right" ? "bento-picker__popover--align-right" : "",
    popoverLayout.placement === "top" ? "bento-picker__popover--top" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const popoverStyle =
    popoverLayout.maxHeight !== null || popoverLayout.shiftX !== 0
      ? {
          ...(popoverLayout.maxHeight !== null
            ? { maxHeight: `${popoverLayout.maxHeight}px` }
            : {}),
          ...(popoverLayout.shiftX !== 0
            ? { "--picker-shift-x": `${popoverLayout.shiftX}px` }
            : {}),
        }
      : undefined;

  const listContainerClass =
    safeVariant === "list"
      ? "bento-picker__list"
      : `bento-picker__grid bento-picker__grid--${safeVariant}`;

  const summaryContent = renderSummary
    ? renderSummary(selectedOption)
    : selectedOption
      ? selectedOption.label
      : placeholder;

  const popoverNode = isOpen ? (
    <div
      ref={popoverRef}
      className={popoverClasses}
      style={shouldPortalMobile ? undefined : popoverStyle}
    >
      {headerTitle ? <div className="bento-picker__head">{headerTitle}</div> : null}

      {isSearchEnabled ? (
        <div className="bento-picker__search-wrap">
          <input
            ref={searchInputRef}
            type="search"
            className="bento-picker__search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
          />
        </div>
      ) : null}

      {isPaginated ? (
        <div className="bento-picker__nav" role="group" aria-label="Điều hướng phân trang">
          <button
            type="button"
            className="bento-picker__step"
            onClick={() => setPageIndex((prev) => Math.max(0, prev - 1))}
            disabled={safePageIndex <= 0}
            aria-label="Trang trước"
          >
            ‹
          </button>
          <span className="bento-picker__range">{rangeLabel}</span>
          <button
            type="button"
            className="bento-picker__step"
            onClick={() => setPageIndex((prev) => Math.min(totalPages - 1, prev + 1))}
            disabled={safePageIndex >= totalPages - 1}
            aria-label="Trang tiếp theo"
          >
            ›
          </button>
        </div>
      ) : null}

      <div
        ref={listboxRef}
        id={listboxId}
        role="listbox"
        aria-label={headerTitle || ariaLabel || "Danh sách lựa chọn"}
        className={listContainerClass}
        onKeyDown={handleListboxKeyDown}
      >
        {visibleOptions.map((opt) => {
          const isSelected = opt.value === value;
          const optionClasses = [
            "bento-picker__option",
            opt.fullRow ? "bento-picker__full-row" : "",
            opt.dashed ? "bento-picker__option--dashed" : "",
            safeVariant === "list"
              ? "bento-picker__option--row"
              : opt.subLabel
                ? "bento-picker__option--stack"
                : "",
            isSelected ? "is-selected" : "",
          ]
            .filter(Boolean)
            .join(" ");

          return (
            <button
              key={String(opt.value)}
              type="button"
              role="option"
              aria-selected={isSelected}
              disabled={Boolean(opt.disabled)}
              className={optionClasses}
              onClick={() => handleSelectOption(opt)}
            >
              <span>{opt.shortLabel ?? opt.label}</span>
              {opt.subLabel ? <small>{opt.subLabel}</small> : null}
            </button>
          );
        })}
      </div>
    </div>
  ) : null;

  const mobilePortalNode = shouldPortalMobile
    ? createPortal(
        <div
          className="bento-picker-portal"
          data-bento-picker-portal="true"
          role="presentation"
        >
          <div
            className="bento-picker-portal__backdrop"
            aria-hidden="true"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
            }}
            onClick={(event) => {
              event.stopPropagation();
              closePicker();
            }}
          />
          {popoverNode}
        </div>,
        document.body
      )
    : null;

  return (
    <div ref={rootRef} className={rootClasses} {...(isOpen ? { open: true } : {})}>
      <button
        ref={triggerRef}
        id={summaryId}
        type="button"
        className="bento-picker__summary"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listboxId : undefined}
        aria-label={ariaLabel || undefined}
        disabled={disabled}
        onClick={handleToggle}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="bento-picker__summary-text">{summaryContent}</span>
        <img
          src="/assets/icons/arrow-down.svg"
          alt=""
          aria-hidden="true"
          className="bento-picker__arrow"
        />
      </button>

      {shouldPortalMobile ? mobilePortalNode : popoverNode}
    </div>
  );
}

export default BentoPicker;
