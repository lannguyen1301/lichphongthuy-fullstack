"use client";

import { useEffect, useState } from "react";
import { AppLink as Link, useAppNavigate as useNavigate } from "@/lib/navigation.jsx";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { FormAlert, PasswordField, SubmitButton, TextField } from "@/components/forms/index.js";
import PasswordStrength from "@/features/auth/components/PasswordStrength.jsx";
import SocialAuthButtons from "@/features/auth/components/SocialAuthButtons.jsx";
import { registerSchema } from "@/features/auth/schemas/auth.schema.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useTheme } from "@/hooks/useTheme.js";
import { ELEMENTS_META } from "@/hooks/useThemeContext.jsx";
import { applyServerErrors } from "@/utils/formErrors.js";

export function SignUpView() {
  const navigate = useNavigate();
  const { register: registerAccount } = useAuth();
  const { theme, setTheme } = useTheme();

  const [formAlert, setFormAlert] = useState({ type: "error", message: "" });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm({
    resolver: yupResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      themeElement: theme || "earth",
    },
  });

  const watchedPassword = watch("password", "");
  const watchedElement = watch("themeElement", theme || "earth");

  useEffect(() => {
    if (theme && !dirtyFields.themeElement) {
      setValue("themeElement", theme, { shouldValidate: false, shouldDirty: false });
    }
  }, [theme, dirtyFields.themeElement, setValue]);

  const handleSelectElement = (elementKey) => {
    setValue("themeElement", elementKey, { shouldValidate: true, shouldDirty: true });
    setTheme(elementKey);
  };

  const onSubmit = async (values) => {
    setFormAlert({ type: "error", message: "" });
    try {
      const payload = await registerAccount({
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        themeElement: values.themeElement,
      });

      navigate("/xac-thuc-email?justRegistered=1", {
        replace: true,
        state: {
          email: payload?.user?.email || values.email.trim().toLowerCase(),
          justRegistered: true,
        },
      });
    } catch (err) {
      const { formMessage } = applyServerErrors(err, setError, [
        "fullName",
        "email",
        "password",
        "themeElement",
      ]);
      if (formMessage) {
        setFormAlert({ type: "error", message: formMessage });
      }
    }
  };

  return (
    <article className="auth-card" aria-labelledby="signup-title">
      <div className="auth-card__head">
        <span className="auth-card__eyebrow">Khởi tạo Bản mệnh</span>
        <h2 id="signup-title" className="auth-card__title">
          Tạo tài khoản mới
        </h2>
        <p className="auth-card__sub">
          Đã có tài khoản?{" "}
          <Link to="/dang-nhap" className="auth-card__switch-link">
            Đăng nhập ngay
          </Link>
        </p>
      </div>

      <div className="auth-guidance">
        <span className="auth-guidance__badge">Đồng bộ đa thiết bị</span>
        <p className="auth-guidance__text">
          Tài khoản lưu trữ an toàn <strong>Hồ sơ Bản mệnh</strong>,{" "}
          <strong>tối đa 20 Người thân</strong> và cấu hình nhắc lịch Rằm / Mùng 1 / ngày ăn chay qua
          email.
        </p>
      </div>

      <FormAlert type={formAlert.type} message={formAlert.message} />

      <SocialAuthButtons
        disabled={isSubmitting}
        onUnavailable={(_provider, message) => {
          setFormAlert({ type: "info", message });
        }}
      />

      <form className="auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <TextField
          label="Họ và tên"
          autoComplete="name"
          placeholder="Nguyễn Văn An"
          error={errors.fullName?.message}
          {...register("fullName")}
        />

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
          autoComplete="new-password"
          placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
          error={errors.password?.message}
          {...register("password")}
        >
          <PasswordStrength password={watchedPassword} />
        </PasswordField>

        <PasswordField
          label="Xác nhận mật khẩu"
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu phía trên"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        <div className="auth-form__group">
          <span className="auth-form__label" id="signup-theme-label">
            Sắc thái Ngũ Hành giao diện (có thể đổi sau theo Dụng Thần)
          </span>
          <div
            role="group"
            aria-labelledby="signup-theme-label"
            className="auth-elements"
          >
            {ELEMENTS_META.map((el) => {
              const isSelected = watchedElement === el.key;
              return (
                <button
                  key={el.key}
                  type="button"
                  className={`auth-elements__btn${isSelected ? " is-active" : ""}`}
                  aria-pressed={isSelected}
                  onClick={() => handleSelectElement(el.key)}
                >
                  <img src={`/assets/icons/${el.key}.svg`} alt="" width="17" height="17" />
                  <span>{el.shortLabel}</span>
                </button>
              );
            })}
          </div>
          {errors.themeElement?.message ? (
            <span role="alert" className="auth-form__error">
              {errors.themeElement.message}
            </span>
          ) : null}
        </div>

        <SubmitButton isLoading={isSubmitting} loadingLabel="Đang khởi tạo tài khoản...">
          Tạo tài khoản &amp; Tiếp tục
        </SubmitButton>
      </form>
    </article>
  );
}

export default SignUpView;
