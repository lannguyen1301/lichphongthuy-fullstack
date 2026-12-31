import { useRef } from "react";

const DEFAULT_LABELS = Object.freeze({
  male: "Nam mệnh",
  female: "Nữ mệnh",
});

/**
 * GenderToggle — Nút chọn Giới tính chuẩn Huyền học (Nam mệnh / Nữ mệnh).
 * Kế thừa 100% `.segmented-control` (`_segmented-control.scss`) & `.bento-gender` (`_bento-ui.scss`)
 * với thanh trượt CSS `--seg-index` và mask SVG `/assets/icons/ui/gender-male.svg` & `gender-female.svg`.
 */
export function GenderToggle({
  value = "male",
  onChange,
  labels = DEFAULT_LABELS,
  size = "md",
  pill = false,
  disabled = false,
  name,
  ariaLabel = "Chọn giới tính",
  className = "",
}) {
  const maleBtnRef = useRef(null);
  const femaleBtnRef = useRef(null);

  const normalizedValue = value === "female" ? "female" : "male";
  const activeIndex = normalizedValue === "female" ? 1 : 0;

  const maleLabel = labels?.male || DEFAULT_LABELS.male;
  const femaleLabel = labels?.female || DEFAULT_LABELS.female;

  const selectGender = (nextGender, shouldFocus = false) => {
    if (disabled) return;
    if (nextGender !== normalizedValue) {
      onChange?.(nextGender);
    }
    if (shouldFocus) {
      const targetRef = nextGender === "female" ? femaleBtnRef : maleBtnRef;
      targetRef.current?.focus();
    }
  };

  const handleKeyDown = (event) => {
    if (disabled) return;
    if (
      event.key === "ArrowRight" ||
      event.key === "ArrowDown" ||
      event.key === "ArrowLeft" ||
      event.key === "ArrowUp"
    ) {
      event.preventDefault();
      const next = normalizedValue === "male" ? "female" : "male";
      selectGender(next, true);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectGender("male", true);
    } else if (event.key === "End") {
      event.preventDefault();
      selectGender("female", true);
    }
  };

  const rootClasses = [
    "segmented-control",
    "bento-gender",
    size === "sm" ? "segmented-control--sm" : "",
    pill ? "segmented-control--pill" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const isMale = normalizedValue === "male";
  const isFemale = normalizedValue === "female";

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      aria-disabled={disabled || undefined}
      className={rootClasses}
      style={{
        "--seg-count": 2,
        "--seg-index": activeIndex,
      }}
    >
      <button
        ref={maleBtnRef}
        type="button"
        role="radio"
        name={name}
        aria-checked={isMale}
        disabled={disabled}
        tabIndex={disabled ? -1 : isMale ? 0 : -1}
        className={`segmented-control__item bento-gender__btn${isMale ? " is-active" : ""}`}
        onClick={() => selectGender("male")}
        onKeyDown={handleKeyDown}
      >
        <span className="bento-gender__symbol" aria-hidden="true">
          <span className="segmented-control__icon segmented-control__icon--male" />
        </span>
        <span className="bento-gender__label">{maleLabel}</span>
      </button>

      <button
        ref={femaleBtnRef}
        type="button"
        role="radio"
        name={name}
        aria-checked={isFemale}
        disabled={disabled}
        tabIndex={disabled ? -1 : isFemale ? 0 : -1}
        className={`segmented-control__item bento-gender__btn${isFemale ? " is-active" : ""}`}
        onClick={() => selectGender("female")}
        onKeyDown={handleKeyDown}
      >
        <span className="bento-gender__symbol" aria-hidden="true">
          <span className="segmented-control__icon segmented-control__icon--female" />
        </span>
        <span className="bento-gender__label">{femaleLabel}</span>
      </button>
    </div>
  );
}

export default GenderToggle;
