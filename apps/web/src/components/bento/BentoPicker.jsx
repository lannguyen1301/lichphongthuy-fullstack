import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDebounce } from "@/hooks/useDebounce.js";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";

const VALID_VARIANTS = ["list", "days", "months", "years", "hours"];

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
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 150);

  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);
  const searchInputRef = useRef(null);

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

  useEffect(() => {
    if (!isOpen) return;
    if (isSearchEnabled && searchInputRef.current) {
      searchInputRef.current.focus({ preventScroll: true });
      return;
    }
    const activeOptBtn = popoverRef.current?.querySelector(".bento-picker__option.is-selected");
    if (activeOptBtn instanceof HTMLElement) {
      activeOptBtn.focus({ preventScroll: true });
    }
  }, [isOpen, isSearchEnabled]);

  const handleToggle = () => {
    if (disabled) return;
    setIsOpen((prev) => !prev);
  };

  const handleTriggerKeyDown = (event) => {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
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

  const rootClasses = [
    "bento-picker",
    size === "sm" ? "bento-picker--sm" : "",
    isOpen ? "has-open-picker-sheet has-open-picker-sheet--rel" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const popoverClasses = [
    "bento-picker__popover",
    safeVariant !== "list" ? `bento-picker__popover--${safeVariant}` : "",
    align === "right" ? "bento-picker__popover--align-right" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const listContainerClass =
    safeVariant === "list"
      ? "bento-picker__list"
      : `bento-picker__grid bento-picker__grid--${safeVariant}`;

  const summaryContent = renderSummary
    ? renderSummary(selectedOption)
    : selectedOption
      ? selectedOption.label
      : placeholder;

  const backdropNode =
    isOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            className="bento-picker-backdrop is-active"
            aria-hidden="true"
            onClick={closePicker}
          />,
          document.body
        )
      : null;

  return (
    <div ref={rootRef} className={rootClasses} {...(isOpen ? { open: "" } : {})}>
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

      {backdropNode}

      {isOpen && (
        <div ref={popoverRef} className={popoverClasses}>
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
                  <span>{opt.label}</span>
                  {opt.subLabel ? <small>{opt.subLabel}</small> : null}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default BentoPicker;
