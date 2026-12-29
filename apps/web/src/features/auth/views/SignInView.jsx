"use client";

import { useState } from "react";
import {
  AppLink as Link,
  sanitizeInternalReturnPath,
  useAppLocation as useLocation,
  useAppNavigate as useNavigate,
  useAppSearchParams as useSearchParams,
} from "@/lib/navigation.jsx";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { FormAlert, PasswordField, SubmitButton, TextField } from "@/components/forms/index.js";
import SocialAuthButtons from "@/features/auth/components/SocialAuthButtons.jsx";
import { loginSchema } from "@/features/auth/schemas/auth.schema.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { applyServerErrors } from "@/utils/formErrors.js";

export function SignInView() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { login, sessionExpired, acknowledgeSessionExpired } = useAuth();

  const [formAlert, setFormAlert] = useState({ type: "error", message: "" });

  const resetSuccessMessage =
    location.state?.resetSuccessMessage ||
    (searchParams.get("reset") === "success"
      ? "Đặt lại mật khẩu thành công. Toàn bộ phiên cũ đã được thu hồi, vui lòng đăng nhập lại."
      : "");
  const isExpiredNotice = Boolean(
    location.state?.sessionExpired || searchParams.get("expired") === "1" || sessionExpired
  );
  const rawReturnFrom =
    location.state?.from || searchParams.get("from") || searchParams.get("redirect");

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(loginSchema),
    defaultValues: {
      email: location.state?.email || "",
      password: "",
    },
  });

  const onSubmit = async (values) => {
    setFormAlert({ type: "error", message: "" });
    if (sessionExpired) {
      acknowledgeSessionExpired();
    }

    try {
      await login({
        email: values.email.trim().toLowerCase(),
        password: values.password,
      });

      const targetPath = sanitizeInternalReturnPath(rawReturnFrom, "/ho-so");
      navigate(targetPath, { replace: true });
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, ["email", "password"]);
      if (formMessage) {
        setFormAlert({ type: "error", message: formMessage });
      }
    }
  };

  return (
    <article className="auth-card" aria-labelledby="signin-title">
      <div className="auth-card__head">
        <span className="auth-card__eyebrow">Tài khoản Bản mệnh</span>
        <h2 id="signin-title" className="auth-card__title">
          Đăng nhập Lịch Phong Thủy
        </h2>
        <p className="auth-card__sub">
          Chưa có tài khoản?{" "}
          <Link to="/dang-ky" className="auth-card__switch-link">
            Đăng ký miễn phí
          </Link>
        </p>
      </div>

      {resetSuccessMessage && !formAlert.message ? (
        <FormAlert type="success" message={resetSuccessMessage} />
      ) : null}

      {isExpiredNotice && !formAlert.message && !resetSuccessMessage ? (
        <FormAlert
          type="warning"
          message="Phiên đăng nhập trước đó đã hết hạn. Vui lòng đăng nhập lại để tiếp tục."
        />
      ) : null}

      <FormAlert type={formAlert.type} message={formAlert.message} />

      <SocialAuthButtons
        disabled={isSubmitting}
        returnPath={rawReturnFrom}
        onUnavailable={(_provider, message) => {
          setFormAlert({ type: "info", message });
        }}
      />

      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField
          label="Địa chỉ Email"
          type="email"
          autoComplete="email"
          placeholder="ban@lichphongthuy.vn"
          error={errors.email?.message}
          {...register("email")}
        />

        <PasswordField
          label="Mật khẩu"
          autoComplete="current-password"
          placeholder="Nhập mật khẩu của bạn"
          error={errors.password?.message}
          labelRight={
            <Link to="/quen-mat-khau" className="auth-form__forgot">
              Quên mật khẩu?
            </Link>
          }
          {...register("password")}
        />

        <SubmitButton isLoading={isSubmitting} loadingLabel="Đang đăng nhập...">
          Đăng nhập
        </SubmitButton>
      </form>

      <div className="auth-card__foot">
        <Link to="/" className="auth-link-btn auth-link-btn--full">
          <span>Trải nghiệm Lịch Vạn Niên không cần đăng nhập</span>
          <span className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

export default SignInView;
