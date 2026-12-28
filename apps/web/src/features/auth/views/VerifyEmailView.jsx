"use client";

import { useEffect, useRef, useState } from "react";
import {
  AppLink as Link,
  useAppLocation as useLocation,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { FormAlert, SubmitButton, TextField } from "@/components/forms/index.js";
import { useResendCooldown } from "@/features/auth/hooks/useResendCooldown.js";
import { resendVerificationSchema } from "@/features/auth/schemas/auth.schema.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import {
  useResendVerificationMutation,
  useVerifyEmailMutation,
} from "@/store/api/authApi.js";
import { resolveErrorMessage } from "@/utils/errorMessages.js";
import { applyServerErrors } from "@/utils/formErrors.js";

export function VerifyEmailView() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();

  const rawToken = (searchParams.get("token") || "").trim();
  const initialEmail = location.state?.email || user?.email || "";
  const justRegistered = Boolean(
    location.state?.justRegistered || searchParams.get("justRegistered") === "1"
  );

  const [verifyEmail] = useVerifyEmailMutation();
  const [resendVerification, { isLoading: isResending }] = useResendVerificationMutation();

  // Chặn StrictMode gọi POST /auth/verify-email 2 lần liên tiếp gây lỗi VERIFICATION_TOKEN_USED giả
  const processedTokenRef = useRef(null);

  const [verifyState, setVerifyState] = useState(() => ({
    status: rawToken ? "verifying" : "idle",
    message: "",
  }));

  const [resendFeedback, setResendFeedback] = useState({ type: "info", message: "" });

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(resendVerificationSchema),
    defaultValues: {
      email: initialEmail,
    },
  });

  const watchedEmail = (watch("email") || initialEmail || "").trim().toLowerCase();
  const { secondsLeft, isCoolingDown, startCooldown } = useResendCooldown(
    `verify:${watchedEmail || "guest"}`
  );

  useEffect(() => {
    if (!rawToken) {
      setVerifyState({ status: "idle", message: "" });
      return;
    }

    if (processedTokenRef.current === rawToken) {
      return;
    }
    processedTokenRef.current = rawToken;

    setVerifyState({ status: "verifying", message: "" });

    verifyEmail({ token: rawToken })
      .unwrap()
      .then((res) => {
        setVerifyState({
          status: "success",
          message: res?.message || "Xác thực địa chỉ email thành công!",
        });
      })
      .catch((err) => {
        setVerifyState({
          status: "error",
          message: resolveErrorMessage(err),
        });
      });
  }, [rawToken, verifyEmail]);

  const onResendSubmit = async (values) => {
    setResendFeedback({ type: "info", message: "" });
    try {
      const res = await resendVerification({
        email: values.email.trim().toLowerCase(),
      }).unwrap();
      startCooldown();
      setResendFeedback({
        type: "success",
        message: res?.message || "Đã gửi lại liên kết xác thực vào hộp thư của bạn.",
      });
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, ["email"]);
      if (formMessage) {
        setResendFeedback({ type: "error", message: formMessage });
      }
    }
  };

  // Trạng thái 1: Đang xác thực hoặc xác thực thành công qua ?token=
  if (rawToken && verifyState.status === "verifying") {
    return (
      <article className="auth-card" aria-labelledby="verify-email-title">
        <div className="auth-card__head">
          <span className="auth-card__eyebrow">Xác thực Tài khoản</span>
          <h2 id="verify-email-title" className="auth-card__title">
            Đang kiểm tra liên kết xác thực...
          </h2>
        </div>

        <div className="auth-status" role="status" aria-live="polite">
          <div className="auth-status__row">
            <span className="auth-status__icon">
              <span className="form-spinner" aria-hidden="true" />
            </span>
            <div>
              <strong className="auth-status__title">Vui lòng đợi trong giây lát</strong>
              <p className="auth-status__desc">
                Hệ thống đang đối chiếu mã xác thực một lần (one-time token) với tài khoản của bạn.
              </p>
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (
    (rawToken && verifyState.status === "success") ||
    (!rawToken && isAuthenticated && user?.isVerified)
  ) {
    return (
      <article className="auth-card" aria-labelledby="verify-done-title">
        <div className="auth-card__head">
          <span className="auth-card__eyebrow">Hoàn tất Xác thực</span>
          <h2 id="verify-done-title" className="auth-card__title">
            Email đã được xác thực
          </h2>
          <p className="auth-card__sub">
            Tài khoản của bạn đã sẵn sàng nhận thông báo nhắc lịch Rằm, Mùng 1, ngày ăn chay và thời
            vận mỗi sáng.
          </p>
        </div>

        <FormAlert
          type="success"
          message={
            verifyState.message ||
            `Địa chỉ email ${user?.email || ""} đã ở trạng thái xác thực hợp lệ.`
          }
        />

        <div className="auth-status__actions">
          <Link
            to={isAuthenticated ? "/ho-so" : "/dang-nhap"}
            className="auth-link-btn auth-link-btn--primary"
          >
            <span>{isAuthenticated ? "Vào Hồ sơ Bản mệnh" : "Đăng nhập ngay"}</span>
          </Link>
          <Link to="/" className="auth-link-btn">
            <span>Về Trang chủ</span>
          </Link>
        </div>
      </article>
    );
  }

  // Trạng thái 2: Vừa đăng ký xong (chưa có ?token=) hoặc token hết hạn/đã dùng -> cho phép gửi lại email
  return (
    <article className="auth-card" aria-labelledby="verify-inbox-title">
      <div className="auth-card__head">
        <span className="auth-card__eyebrow">Xác thực Hộp thư</span>
        <h2 id="verify-inbox-title" className="auth-card__title">
          {rawToken ? "Không thể xác thực liên kết" : "Kiểm tra hộp thư Email của bạn"}
        </h2>
        <p className="auth-card__sub">
          {rawToken
            ? "Bạn có thể yêu cầu hệ thống cấp lại liên kết xác thực mới ngay bên dưới."
            : "Chúng tôi đã gửi một liên kết xác thực tới hộp thư của bạn để kích hoạt tính năng nhắc lịch tự động."}
        </p>
      </div>

      {rawToken && verifyState.status === "error" ? (
        <FormAlert type="error" message={verifyState.message} />
      ) : null}

      {justRegistered && !rawToken ? (
        <div className="auth-guidance">
          <span className="auth-guidance__badge">Tài khoản đã tạo thành công</span>
          <p className="auth-guidance__text">
            Bạn <strong>đã được đăng nhập</strong> và có thể thiết lập ngay Hồ sơ Bản mệnh &amp;
            Người thân. Xác thực email giúp hệ thống gửi thông báo nhắc lịch Âm / Ăn chay chính xác.
          </p>
        </div>
      ) : null}

      <FormAlert type={resendFeedback.type} message={resendFeedback.message} />

      <form className="auth-form" onSubmit={handleSubmit(onResendSubmit)} noValidate>
        <TextField
          label="Email nhận liên kết xác thực"
          type="email"
          autoComplete="email"
          placeholder="ban@lichphongthuy.vn"
          error={errors.email?.message}
          {...register("email")}
        />

        <SubmitButton
          isLoading={isResending}
          loadingLabel="Đang gửi liên kết mới..."
          disabled={isCoolingDown}
        >
          {isCoolingDown
            ? `Gửi lại email xác thực sau ${secondsLeft}s`
            : "Gửi lại email xác thực"}
        </SubmitButton>
      </form>

      <div className="auth-status__actions">
        {isAuthenticated ? (
          <Link to="/ho-so" className="auth-link-btn auth-link-btn--primary">
            <span>Tiếp tục vào Hồ sơ Bản mệnh</span>
          </Link>
        ) : (
          <Link to="/dang-nhap" className="auth-link-btn">
            <span>Quay lại Đăng nhập</span>
          </Link>
        )}
      </div>
    </article>
  );
}

export default VerifyEmailView;
