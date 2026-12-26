/**
 * Khung thông báo trạng thái biểu mẫu (`.auth-alert` hoặc `.profile-alert`).
 */
export function FormAlert({
  message = "",
  type = "error",
  variant = "auth",
  children = null,
  className = "",
}) {
  if (!message && !children) {
    return null;
  }

  const baseCls = variant === "profile" ? "profile-alert" : "auth-alert";
  const isError = type === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      data-type={type}
      className={`${baseCls}${className ? ` ${className}` : ""}`}
    >
      {message ? <span>{message}</span> : null}
      {children}
    </div>
  );
}

export default FormAlert;
