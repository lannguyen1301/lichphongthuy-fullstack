"use client";

import { useEffect, useState } from "react";
import { AppLink as Link, useAppNavigate as useNavigate } from "@/lib/navigation.jsx";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { FormAlert, PasswordField, SubmitButton, TextField } from "@/components/forms/index.js";
import PasswordStrength from "@/features/auth/components/PasswordStrength.jsx";
import SocialAuthButtons from "@/features/auth/components/SocialAuthButtons.jsx";
import { signUpFormSchema } from "@/features/auth/schemas/auth.schema.js";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useTheme } from "@/hooks/useTheme.js";
import { applyServerErrors } from "@/utils/formErrors.js";

export function SignUpView() {
  const navigate = useNavigate();
  const { register: registerAccount } = useAuth();
  const { theme } = useTheme();

  const [formAlert, setFormAlert] = useState({ type: "error", message: "" });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: yupResolver(signUpFormSchema),
    defaultValues: {
      fullName: "",
      email: "",
      password: "",
      confirmPassword: "",
      themeElement: theme || "earth",
      acceptTerms: false,
    },
  });

  const watchedPassword = watch("password", "");

  useEffect(() => {
    if (theme) {
      setValue("themeElement", theme, { shouldValidate: false, shouldDirty: false });
    }
  }, [theme, setValue]);

  const onSubmit = async (values) => {
    setFormAlert({ type: "error", message: "" });
    try {
      const payload = await registerAccount({
        fullName: values.fullName.trim(),
        email: values.email.trim().toLowerCase(),
        password: values.password,
        themeElement: values.themeElement || theme || "earth",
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
    <section className="auth-card" aria-labelledby="signup-heading">
      <header className="auth-card__head">
        <span className="auth-card__eyebrow">Thành viên mới</span>
        <h2 id="signup-heading" className="auth-card__title">
          Đăng ký tài khoản
        </h2>
        <p className="auth-card__sub">
          Đã có tài khoản?{" "}
          <Link to="/dang-nhap" className="auth-card__switch-link">
            Đăng nhập tại đây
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
          Mật khẩu và phiên xác thực được bảo vệ độc lập khi kết nối qua đối tác
          đăng nhập. Ngay sau khi vào Hồ sơ, vui lòng nhập đầy đủ{" "}
          <strong>Họ tên</strong>, <strong>Ngày tháng năm sinh</strong> và{" "}
          <strong>Giờ sinh</strong> (có thể ước lượng hoặc bỏ qua) để dự đoán
          Bát Tự, Tử Vi và Thần Số Học chính xác nhất.
        </p>
      </aside>

      <FormAlert type={formAlert.type} message={formAlert.message} />

      <form
        className="auth-form"
        id="form-signup"
        data-auth-form="signup"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <TextField
          id="signup-name"
          label="Họ và tên hiển thị"
          autoComplete="name"
          placeholder="Ví dụ: Nguyễn Minh Khôi"
          error={errors.fullName?.message}
          {...register("fullName")}
        />

        <TextField
          id="signup-email"
          label="Địa chỉ Email"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="nhap@email.vn"
          error={errors.email?.message}
          {...register("email")}
        />

        <PasswordField
          id="signup-password"
          label="Mật khẩu"
          autoComplete="new-password"
          placeholder="Tối thiểu 8 ký tự, gồm chữ và số"
          error={errors.password?.message}
          {...register("password")}
        >
          <PasswordStrength password={watchedPassword} />
        </PasswordField>

        <PasswordField
          id="signup-confirm"
          label="Nhập lại mật khẩu"
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu khớp ở trên"
          error={errors.confirmPassword?.message}
          {...register("confirmPassword")}
        />

        <div className="auth-form__options">
          <label className="auth-form__check">
            <input
              type="checkbox"
              id="signup-terms"
              aria-invalid={errors.acceptTerms ? "true" : "false"}
              aria-describedby={errors.acceptTerms ? "signup-terms-error" : undefined}
              {...register("acceptTerms")}
            />
            <span>
              Tôi đồng ý với{" "}
              <Link to="/dieu-khoan-su-dung" className="auth-card__switch-link">
                Điều khoản sử dụng
              </Link>{" "}
              &amp;{" "}
              <Link to="/chinh-sach-bao-mat" className="auth-card__switch-link">
                Chính sách bảo mật
              </Link>
              .
            </span>
          </label>
          {errors.acceptTerms?.message ? (
            <p id="signup-terms-error" role="alert" className="auth-form__error">
              {errors.acceptTerms.message}
            </p>
          ) : null}
        </div>

        <SubmitButton
          isLoading={isSubmitting}
          loadingLabel="Đang khởi tạo tài khoản..."
          trailingIcon={<i className="ui-ico ui-ico--arrow-right" aria-hidden="true" />}
        >
          Tạo tài khoản &amp; Thiết lập Hồ sơ
        </SubmitButton>

        <SocialAuthButtons
          disabled={isSubmitting}
          dividerLabel="Hoặc đăng ký nhanh với"
          googleLabel="Đăng ký nhanh với Google"
          groupAriaLabel="Đăng ký nhanh bằng tài khoản liên kết"
          onUnavailable={(_provider, message) => {
            setFormAlert({ type: "info", message });
          }}
        />
      </form>
    </section>
  );
}

export default SignUpView;
