"use client";

import { useState } from "react";
import {
  AppLink as Link,
  useAppNavigate as useNavigate,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { FormAlert, PasswordField, SubmitButton } from "@/components/forms/index.js";
import PasswordStrength from "@/features/auth/components/PasswordStrength.jsx";
import { resetPasswordSchema } from "@/features/auth/schemas/auth.schema.js";
import { useResetPasswordMutation } from "@/store/api/authApi.js";
import { applyServerErrors } from "@/utils/formErrors.js";

const INVALID_TOKEN_CODES = new Set([
  "RESET_TOKEN_INVALID",
  "RESET_TOKEN_USED",
  "RESET_TOKEN_EXPIRED",
]);

export function ResetPasswordView() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const rawToken = (searchParams.get("token") || "").trim();

  const [resetPassword, { isLoading }] = useResetPasswordMutation();
  const [alertState, setAlertState] = useState({
    type: "error",
    message: "",
    isTokenBroken: false,
  });

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(resetPasswordSchema),
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
  });

  const watchedNewPassword = watch("newPassword", "");

  if (!rawToken) {
    return (
      <article className="auth-card" aria-labelledby="reset-missing-title">
        <div className="auth-card__head">
          <span className="auth-card__eyebrow">Đặt lại Mật khẩu</span>
          <h2 id="reset-missing-title" className="auth-card__title">
            Thiếu mã xác thực đặt lại mật khẩu
          </h2>
          <p className="auth-card__sub">
            Liên kết bạn mở không chứa mã <code>token</code> hợp lệ. Vui lòng gửi yêu cầu khôi phục
            mật khẩu mới.
          </p>
        </div>

        <FormAlert
          type="error"
          message="Đường dẫn không hợp lệ hoặc bị cắt ngắn khi sao chép từ email."
        />

        <div className="auth-status__actions">
          <Link to="/quen-mat-khau" className="auth-link-btn auth-link-btn--primary">
            <span>Gửi yêu cầu đặt lại mật khẩu mới</span>
          </Link>
          <Link to="/dang-nhap" className="auth-link-btn">
            <span>Về trang Đăng nhập</span>
          </Link>
        </div>
      </article>
    );
  }

  const onSubmit = async (values) => {
    setAlertState({ type: "error", message: "", isTokenBroken: false });
    try {
      const res = await resetPassword({
        token: rawToken,
        newPassword: values.newPassword,
      }).unwrap();

      navigate("/dang-nhap?reset=success", {
        replace: true,
        state: {
          resetSuccessMessage:
            res?.message ||
            "Đặt lại mật khẩu thành công. Toàn bộ phiên cũ đã được thu hồi, vui lòng đăng nhập lại.",
        },
      });
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, ["newPassword"]);
      const isTokenBroken = INVALID_TOKEN_CODES.has(err?.code);
      if (formMessage || isTokenBroken) {
        setAlertState({
          type: "error",
          message: formMessage || "Liên kết đặt lại mật khẩu không còn hiệu lực.",
          isTokenBroken,
        });
      }
    }
  };

  return (
    <article className="auth-card" aria-labelledby="reset-pw-title">
      <div className="auth-card__head">
        <span className="auth-card__eyebrow">Bảo mật Tài khoản</span>
        <h2 id="reset-pw-title" className="auth-card__title">
          Thiết lập mật khẩu mới
        </h2>
        <p className="auth-card__sub">
          Sau khi đổi mật khẩu, hệ thống sẽ tự động thu hồi mọi phiên đăng nhập cũ trên tất cả thiết
          bị để bảo vệ tài khoản.
        </p>
      </div>

      <FormAlert type={alertState.type} message={alertState.message} />

      {alertState.isTokenBroken ? (
        <div className="auth-status__actions">
          <Link to="/quen-mat-khau" className="auth-link-btn auth-link-btn--primary">
            <span>Yêu cầu liên kết đặt lại mật khẩu mới</span>
          </Link>
        </div>
      ) : null}

      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <PasswordField
          label="Mật khẩu mới"
          autoComplete="new-password"
          placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
          error={errors.newPassword?.message}
          {...register("newPassword")}
        >
          <PasswordStrength password={watchedNewPassword} />
        </PasswordField>

        <PasswordField
          label="Xác nhận mật khẩu mới"
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu mới"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        <SubmitButton isLoading={isLoading} loadingLabel="Đang cập nhật mật khẩu...">
          Lưu mật khẩu mới
        </SubmitButton>
      </form>

      <div className="auth-status__actions">
        <Link to="/dang-nhap" className="auth-link-btn">
          <span>Quay lại Đăng nhập</span>
        </Link>
      </div>
    </article>
  );
}

export default ResetPasswordView;
