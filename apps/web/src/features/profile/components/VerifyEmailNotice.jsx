"use client";

import { useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import { useResendCooldown } from "@/features/auth/hooks/useResendCooldown.js";
import { useResendVerificationMutation } from "@/store/api/authApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";

export function VerifyEmailNotice({ email }) {
  const [resendVerification, { isLoading }] = useResendVerificationMutation();
  const { secondsLeft, isCoolingDown, startCooldown } = useResendCooldown(
    `verify:${(email || "").toLowerCase()}`
  );
  const [statusMessage, setStatusMessage] = useState("");
  const [isError, setIsError] = useState(false);

  if (!email) return null;

  const handleResend = async () => {
    setStatusMessage("");
    setIsError(false);
    try {
      const res = await resendVerification({ email }).unwrap();
      startCooldown();
      setStatusMessage(
        res?.message || "Đã gửi liên kết xác thực mới vào hộp thư của bạn."
      );
    } catch (err) {
      setIsError(true);
      setStatusMessage(resolveErrorMessage(err));
    }
  };

  return (
    <aside className="profile-digest" aria-label="Nhắc xác thực địa chỉ Email">
      <div className="profile-digest__main">
        <div className="profile-digest__head">
          <span className="profile-digest__badge">Cần xác thực Email</span>
          <strong className="profile-digest__title">
            Kích hoạt nhận thông báo Lịch Âm &amp; Thời vận qua {email}
          </strong>
        </div>

        <div className="profile-digest__body">
          <p>
            Bạn vẫn lưu và sử dụng bình thường Hồ sơ Bản mệnh cùng danh sách Người thân. Tuy nhiên,
            hàng đợi nhắc lịch Rằm / Mùng 1 / Ăn chay tự động chỉ gửi email tới tài khoản đã xác thực.
          </p>
          {statusMessage ? (
            <p
              role="status"
              style={{
                fontWeight: 700,
                color: isError ? "var(--color-danger)" : "var(--color-success)",
              }}
            >
              {statusMessage}
            </p>
          ) : null}
        </div>
      </div>

      <div className="profile-digest__actions">
        <button
          type="button"
          className="btn profile-digest__btn profile-digest__btn--done"
          onClick={handleResend}
          disabled={isLoading || isCoolingDown}
        >
          <span>
            {isLoading
              ? "Đang gửi..."
              : isCoolingDown
                ? `Gửi lại sau ${secondsLeft}s`
                : "Gửi lại email xác thực"}
          </span>
        </button>

        <Link
          to="/xac-thuc-email"
          state={{ email }}
          className="btn profile-digest__btn"
        >
          <span>Hướng dẫn xác thực</span>
        </Link>
      </div>
    </aside>
  );
}

export default VerifyEmailNotice;
