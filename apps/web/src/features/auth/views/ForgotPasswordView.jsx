"use client";

import { useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { FormAlert, SubmitButton, TextField } from "@/components/forms/index.js";
import { useResendCooldown } from "@/features/auth/hooks/useResendCooldown.js";
import { forgotPasswordSchema } from "@/features/auth/schemas/auth.schema.js";
import { useForgotPasswordMutation } from "@/store/api/authApi.js";
import { applyServerErrors } from "@/utils/formErrors.js";

export function ForgotPasswordView() {
  const [forgotPassword, { isLoading }] = useForgotPasswordMutation();
  const [feedback, setFeedback] = useState({ type: "info", message: "" });

  const {
    register,
    handleSubmit,
    watch,
    setError,
    formState: { errors },
  } = useForm({
    resolver: yupResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const watchedEmail = (watch("email") || "").trim().toLowerCase();
  const { secondsLeft, isCoolingDown, startCooldown } = useResendCooldown(
    `forgot:${watchedEmail || "guest"}`
  );

  const onSubmit = async (values) => {
    setFeedback({ type: "info", message: "" });
    try {
      const res = await forgotPassword({
        email: values.email.trim().toLowerCase(),
      }).unwrap();

      startCooldown();
      setFeedback({
        type: "success",
        message:
          res?.message ||
          "Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi vào hộp thư của bạn.",
      });
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, ["email"]);
      if (formMessage) {
        setFeedback({ type: "error", message: formMessage });
      }
    }
  };

  return (
    <article className="auth-card" aria-labelledby="forgot-pw-title">
      <div className="auth-card__head">
        <span className="auth-card__eyebrow">Khôi phục Truy cập</span>
        <h2 id="forgot-pw-title" className="auth-card__title">
          Quên mật khẩu?
        </h2>
        <p className="auth-card__sub">
          Nhập địa chỉ email đăng ký tài khoản. Hệ thống sẽ gửi liên kết đặt lại mật khẩu có hiệu
          lực một lần.
        </p>
      </div>

      <FormAlert type={feedback.type} message={feedback.message} />

      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField
          label="Email tài khoản"
          type="email"
          autoComplete="email"
          placeholder="ban@lichphongthuy.vn"
          error={errors.email?.message}
          {...register("email")}
        />

        <SubmitButton
          isLoading={isLoading}
          loadingLabel="Đang gửi hướng dẫn..."
          disabled={isCoolingDown}
        >
          {isCoolingDown
            ? `Có thể gửi lại sau ${secondsLeft}s`
            : "Gửi liên kết đặt lại mật khẩu"}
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

export default ForgotPasswordView;
