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
import { signInFormSchema } from "@/features/auth/schemas/auth.schema.js";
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
    resolver: yupResolver(signInFormSchema),
    defaultValues: {
      email: location.state?.email || "",
      password: "",
      rememberSession: true,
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
    <section className="auth-card" aria-labelledby="signin-heading">
      <header className="auth-card__head">
        <span className="auth-card__eyebrow">Tài khoản thành viên</span>
        <h2 id="signin-heading" className="auth-card__title">
          Đăng nhập hệ thống
        </h2>
        <p className="auth-card__sub">
          Chưa có tài khoản?{" "}
          <Link to="/dang-ky" className="auth-card__switch-link">
            Đăng ký miễn phí ngay
          </Link>
        </p>
      </header>

      <aside
        id="auth-guidance-note"
        className="auth-guidance"
        aria-label="Lưu ý bảo mật và độ chính xác hồ sơ Bản mệnh"
      >
        <span className="auth-guidance__badge">
          Bảo mật &amp; Độ chính xác Bản mệnh
        </span>
        <p className="auth-guidance__text">
          Đăng nhập nhanh qua đối tác bảo mật — hệ thống không lưu mật khẩu của
          bạn. Để các luận giải chính xác nhất, hãy đảm bảo đã cập nhật đủ{" "}
          <strong>Họ tên</strong>, <strong>Ngày/Giờ sinh</strong> (ước lượng
          hoặc bỏ qua) và <strong>Email / SĐT</strong> nhận lịch nhắc trong
          trang Hồ sơ.
        </p>
      </aside>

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

      <form
        className="auth-form"
        id="form-signin"
        data-auth-form="signin"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <TextField
          id="signin-email"
          label="Địa chỉ Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="nhap@email.vn"
          error={errors.email?.message}
          {...register("email")}
        />

        <PasswordField
          id="signin-password"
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

        <div className="auth-form__options">
          <label className="auth-form__check">
            <input
              type="checkbox"
              id="signin-remember"
              {...register("rememberSession")}
            />
            <span>Ghi nhớ phiên đăng nhập trên thiết bị này</span>
          </label>
        </div>

        <SubmitButton
          isLoading={isSubmitting}
          loadingLabel="Đang đăng nhập..."
          trailingIcon={<i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />}
        >
          Đăng nhập ngay
        </SubmitButton>

        <SocialAuthButtons
          disabled={isSubmitting}
          returnPath={rawReturnFrom}
          dividerLabel="Hoặc tiếp tục với"
          googleLabel="Tiếp tục với Google"
          groupAriaLabel="Đăng nhập nhanh bằng tài khoản liên kết"
          onUnavailable={(_provider, message) => {
            setFormAlert({ type: "info", message });
          }}
        />
      </form>
    </section>
  );
}

export default SignInView;
