/**
 * Nút gửi biểu mẫu tích hợp trạng thái chờ (`aria-busy` + `.form-spinner`).
 */
export function SubmitButton({
  isLoading = false,
  loadingLabel = "Đang xử lý...",
  disabled = false,
  variant = "auth",
  type = "submit",
  className = "",
  trailingIcon = null,
  children,
  ...btnProps
}) {
  const baseCls =
    variant === "profile" ? "btn profile-btn-primary" : "btn auth-form__submit";

  return (
    <button
      type={type}
      className={`${baseCls}${className ? ` ${className}` : ""}`}
      disabled={disabled || isLoading}
      aria-busy={isLoading ? "true" : "false"}
      {...btnProps}
    >
      {isLoading ? <span className="form-spinner" aria-hidden="true" /> : null}
      <span>{isLoading ? loadingLabel : children}</span>
      {!isLoading ? trailingIcon : null}
    </button>
  );
}

export default SubmitButton;
