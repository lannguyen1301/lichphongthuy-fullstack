import * as yup from "yup";

export const THEME_ELEMENTS = ["wood", "fire", "earth", "metal", "water"];

// Khớp chính xác kiểm tra email chuẩn và giới hạn UTF-8 72 bytes bcrypt của apps/api/src/validations/auth.validation.js
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FORBIDDEN_NAME_REGEX = /[<>]|[\u0000-\u001F\u007F]/;

export function utf8ByteLength(value) {
  if (typeof value !== "string" || value.length === 0) return 0;
  return new TextEncoder().encode(value).length;
}

export const emailFieldSchema = yup
  .string()
  .transform((val) => (typeof val === "string" ? val.trim().toLowerCase() : val))
  .required("Email không được để trống")
  .max(255, "Email tối đa 255 ký tự")
  .matches(EMAIL_PATTERN, "Định dạng email không hợp lệ")
  .email("Định dạng email không hợp lệ");

export const fullNameFieldSchema = yup
  .string()
  .transform((val) => (typeof val === "string" ? val.trim() : val))
  .required("Họ và tên là bắt buộc")
  .min(2, "Họ và tên phải có ít nhất 2 ký tự")
  .max(120, "Họ và tên tối đa 120 ký tự")
  .test(
    "no-html-or-control",
    "Họ và tên không được chứa thẻ HTML hoặc ký tự điều khiển",
    (val) => !val || !FORBIDDEN_NAME_REGEX.test(val)
  );

export const registerPasswordFieldSchema = yup
  .string()
  .required("Mật khẩu là bắt buộc")
  .min(8, "Mật khẩu phải có ít nhất 8 ký tự")
  .test(
    "bcrypt-max-72-bytes",
    "Mật khẩu không được vượt quá 72 bytes (giới hạn an toàn bcrypt)",
    (val) => utf8ByteLength(val || "") <= 72
  )
  .test(
    "letter-and-digit",
    "Mật khẩu phải bao gồm ít nhất 1 chữ cái và 1 chữ số",
    (val) => Boolean(val && /[A-Za-z]/.test(val) && /\d/.test(val))
  );

export const loginPasswordFieldSchema = yup
  .string()
  .required("Mật khẩu không được để trống")
  .min(1, "Mật khẩu không được để trống")
  .test(
    "bcrypt-max-72-bytes",
    "Mật khẩu vượt quá độ dài hợp lệ",
    (val) => utf8ByteLength(val || "") <= 72
  );

export const themeElementFieldSchema = yup
  .string()
  .oneOf(
    THEME_ELEMENTS,
    "themeElement phải thuộc một trong 5 hành: wood, fire, earth, metal, water"
  )
  .default("earth");

export const loginSchema = yup
  .object({
    email: emailFieldSchema,
    password: loginPasswordFieldSchema,
  })
  .noUnknown();

export const signInFormSchema = yup
  .object({
    email: emailFieldSchema,
    password: loginPasswordFieldSchema,
    rememberSession: yup.boolean().default(true),
  })
  .noUnknown();

export const registerSchema = yup
  .object({
    fullName: fullNameFieldSchema,
    email: emailFieldSchema,
    password: registerPasswordFieldSchema,
    confirmPassword: yup
      .string()
      .required("Vui lòng nhập lại mật khẩu xác nhận")
      .oneOf([yup.ref("password")], "Mật khẩu xác nhận không khớp"),
    themeElement: themeElementFieldSchema,
  })
  .noUnknown();

export const signUpFormSchema = yup
  .object({
    fullName: fullNameFieldSchema,
    email: emailFieldSchema,
    password: registerPasswordFieldSchema,
    confirmPassword: yup
      .string()
      .required("Vui lòng nhập lại mật khẩu xác nhận")
      .oneOf([yup.ref("password")], "Mật khẩu xác nhận không khớp"),
    themeElement: themeElementFieldSchema,
    acceptTerms: yup
      .boolean()
      .required("Bạn cần đồng ý với Điều khoản sử dụng & Chính sách bảo mật.")
      .oneOf([true], "Bạn cần đồng ý với Điều khoản sử dụng & Chính sách bảo mật."),
  })
  .noUnknown();

export const forgotPasswordSchema = yup
  .object({
    email: emailFieldSchema,
  })
  .noUnknown();

export const resendVerificationSchema = yup
  .object({
    email: emailFieldSchema,
  })
  .noUnknown();

export const resetPasswordSchema = yup
  .object({
    newPassword: registerPasswordFieldSchema,
    confirmPassword: yup
      .string()
      .required("Vui lòng nhập lại mật khẩu mới")
      .oneOf([yup.ref("newPassword")], "Mật khẩu xác nhận không khớp"),
  })
  .noUnknown();

/**
 * Đánh giá độ mạnh mật khẩu 4 nấc hiển thị thanh `.auth-strength`.
 * @param {string} password
 * @returns {{ score: 0 | 1 | 2 | 3 | 4, label: string }}
 */
export function evaluatePasswordStrength(password) {
  const raw = typeof password === "string" ? password : "";
  if (!raw) {
    return { score: 0, label: "Tối thiểu 8 ký tự, gồm cả chữ cái và chữ số." };
  }

  if (utf8ByteLength(raw) > 72) {
    return { score: 1, label: "Mật khẩu vượt quá giới hạn 72 bytes của hệ thống." };
  }

  const hasLetter = /[A-Za-z]/.test(raw);
  const hasDigit = /\d/.test(raw);
  const hasMixedCase = /[a-z]/.test(raw) && /[A-Z]/.test(raw);
  const hasSpecial = /[^A-Za-z0-9]/.test(raw);

  if (raw.length < 8 || !hasLetter || !hasDigit) {
    return {
      score: 1,
      label: "Chưa đạt chuẩn: cần ít nhất 8 ký tự, có chữ cái và chữ số.",
    };
  }

  let score = 2;
  if (raw.length >= 10 && (hasMixedCase || hasSpecial)) {
    score = 3;
  }
  if (raw.length >= 12 && hasMixedCase && hasSpecial) {
    score = 4;
  }

  const labels = {
    2: "Đạt chuẩn an toàn cơ bản.",
    3: "Mật khẩu khá mạnh.",
    4: "Mật khẩu rất mạnh.",
  };

  return { score, label: labels[score] };
}
