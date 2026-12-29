import { forwardRef, useId } from "react";

/**
 * Trường nhập văn bản / textarea chuẩn BEM dùng chung cho `.auth-form` và `.profile-form`.
 */
export const TextField = forwardRef(function TextField(
  {
    id,
    label,
    labelRight = null,
    error = "",
    hint = "",
    variant = "auth",
    as = "input",
    type = "text",
    className = "",
    inputClassName = "",
    ...inputProps
  },
  ref
) {
  const reactId = useId();
  const fieldId = id || `lpt-field-${reactId}`;
  const errorId = `${fieldId}-err`;
  const hintId = `${fieldId}-hint`;

  const isProfile = variant === "profile";
  const groupCls = isProfile ? "profile-form__group" : "auth-form__group";
  const labelCls = isProfile ? "profile-form__label" : "auth-form__label";
  const baseInputCls =
    as === "textarea"
      ? "profile-form__textarea"
      : isProfile
        ? "profile-form__input"
        : "auth-form__input";
  const errorCls = isProfile ? "profile-form__error" : "auth-form__error";

  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;
  const Element = as === "textarea" ? "textarea" : "input";

  return (
    <div className={`${groupCls}${className ? ` ${className}` : ""}`}>
      {label ? (
        labelRight ? (
          <div className="auth-form__label-row">
            <label htmlFor={fieldId} className={labelCls}>
              {label}
            </label>
            {labelRight}
          </div>
        ) : (
          <label htmlFor={fieldId} className={labelCls}>
            {label}
          </label>
        )
      ) : null}

      {!isProfile && as !== "textarea" ? (
        <div className="auth-form__input-wrap">
          <Element
            ref={ref}
            id={fieldId}
            type={type}
            className={`${baseInputCls}${inputClassName ? ` ${inputClassName}` : ""}`}
            aria-invalid={error ? "true" : "false"}
            aria-describedby={describedBy}
            {...inputProps}
          />
        </div>
      ) : (
        <Element
          ref={ref}
          id={fieldId}
          {...(as === "textarea" ? {} : { type })}
          className={`${baseInputCls}${inputClassName ? ` ${inputClassName}` : ""}`}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={describedBy}
          {...inputProps}
        />
      )}

      {hint && !error ? (
        <span id={hintId} className={isProfile ? "profile-form__hint" : "auth-form__error"} style={!isProfile ? { color: "var(--text-muted)", fontWeight: 600 } : undefined}>
          {hint}
        </span>
      ) : null}

      {error ? (
        <span id={errorId} role="alert" className={errorCls}>
          {error}
        </span>
      ) : null}
    </div>
  );
});

export default TextField;
