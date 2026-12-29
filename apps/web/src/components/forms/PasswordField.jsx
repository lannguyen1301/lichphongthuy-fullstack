import { forwardRef, useId, useState } from "react";

/**
 * Trường nhập mật khẩu có nút ẩn/hiện (`.auth-form__input--password` + `.auth-form__eye-btn`).
 */
export const PasswordField = forwardRef(function PasswordField(
  {
    id,
    label,
    labelRight = null,
    error = "",
    children = null,
    className = "",
    ...inputProps
  },
  ref
) {
  const reactId = useId();
  const fieldId = id || `lpt-pw-${reactId}`;
  const errorId = `${fieldId}-err`;
  const [visible, setVisible] = useState(false);

  return (
    <div className={`auth-form__group${className ? ` ${className}` : ""}`}>
      {label ? (
        labelRight ? (
          <div className="auth-form__label-row">
            <label htmlFor={fieldId} className="auth-form__label">
              {label}
            </label>
            {labelRight}
          </div>
        ) : (
          <label htmlFor={fieldId} className="auth-form__label">
            {label}
          </label>
        )
      ) : null}

      <div className="auth-form__input-wrap">
        <input
          ref={ref}
          id={fieldId}
          type={visible ? "text" : "password"}
          className="auth-form__input auth-form__input--password"
          aria-invalid={error ? "true" : "false"}
          aria-describedby={error ? errorId : undefined}
          {...inputProps}
        />
        <button
          type="button"
          className="auth-form__eye-btn"
          onClick={() => setVisible((prev) => !prev)}
          aria-pressed={visible}
          aria-controls={fieldId}
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          title="Bật hoặc tắt hiển thị mật khẩu"
        >
          <img
            src={visible ? "/assets/icons/ui/eye.svg" : "/assets/icons/ui/eye-off.svg"}
            alt=""
            aria-hidden="true"
            width="20"
            height="20"
            className="auth-form__eye-icon icon"
          />
        </button>
      </div>

      {children}

      {error ? (
        <span id={errorId} role="alert" className="auth-form__error">
          {error}
        </span>
      ) : null}
    </div>
  );
});

export default PasswordField;
