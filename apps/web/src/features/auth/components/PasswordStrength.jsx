import { evaluatePasswordStrength } from "@/features/auth/schemas/auth.schema.js";

export function PasswordStrength({ password = "" }) {
  const { score, label } = evaluatePasswordStrength(password);

  return (
    <div
      className="auth-strength"
      data-strength={score > 0 ? String(score) : undefined}
      aria-live="polite"
    >
      <div className="auth-strength__bars" aria-hidden="true">
        <span className="auth-strength__seg" />
        <span className="auth-strength__seg" />
        <span className="auth-strength__seg" />
        <span className="auth-strength__seg" />
      </div>
      <span className="auth-strength__label">{label}</span>
    </div>
  );
}

export default PasswordStrength;
