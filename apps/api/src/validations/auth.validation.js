const { z } = require("zod");
const { isSafePlainText } = require("#utils/sanitize.js");

const THEME_ELEMENTS = ["wood", "fire", "earth", "metal", "water"];

const emailField = z
  .string({
    required_error: "Email là bắt buộc",
    invalid_type_error: "Email phải là chuỗi ký tự",
  })
  .trim()
  .toLowerCase()
  .min(1, "Email không được để trống")
  .max(255, "Email tối đa 255 ký tự")
  .email("Định dạng email không hợp lệ");

const registerPasswordField = z
  .string({
    required_error: "Mật khẩu là bắt buộc",
    invalid_type_error: "Mật khẩu phải là chuỗi ký tự",
  })
  .min(8, "Mật khẩu phải có ít nhất 8 ký tự")
  .refine(
    (val) => Buffer.byteLength(val, "utf8") <= 72,
    "Mật khẩu không được vượt quá 72 bytes (giới hạn an toàn bcrypt)"
  )
  .refine(
    (val) => /[A-Za-z]/.test(val) && /\d/.test(val),
    "Mật khẩu phải bao gồm ít nhất 1 chữ cái và 1 chữ số"
  );

const loginPasswordField = z
  .string({
    required_error: "Mật khẩu là bắt buộc",
    invalid_type_error: "Mật khẩu phải là chuỗi ký tự",
  })
  .min(1, "Mật khẩu không được để trống")
  .refine(
    (val) => Buffer.byteLength(val, "utf8") <= 72,
    "Mật khẩu vượt quá độ dài hợp lệ"
  );

const fullNameField = z
  .string({
    required_error: "Họ và tên là bắt buộc",
    invalid_type_error: "Họ và tên phải là chuỗi ký tự",
  })
  .trim()
  .min(2, "Họ và tên phải có ít nhất 2 ký tự")
  .max(120, "Họ và tên tối đa 120 ký tự")
  .refine(
    (val) => isSafePlainText(val, { multiline: false }),
    "Họ và tên không được chứa thẻ HTML hoặc ký tự điều khiển"
  );

const refreshTokenField = z
  .string({
    required_error: "refreshToken là bắt buộc",
    invalid_type_error: "refreshToken phải là chuỗi ký tự",
  })
  .trim()
  .min(1, "refreshToken không được để trống");

const verificationTokenField = z
  .string({
    required_error: "token là bắt buộc",
    invalid_type_error: "token phải là chuỗi ký tự",
  })
  .trim()
  .min(1, "token không được để trống")
  .max(256, "token vượt quá độ dài hợp lệ");

const registerBodySchema = z
  .object({
    email: emailField,
    password: registerPasswordField,
    fullName: fullNameField,
    themeElement: z
      .enum(THEME_ELEMENTS, {
        errorMap: () => ({
          message: "themeElement phải thuộc một trong 5 hành: wood, fire, earth, metal, water",
        }),
      })
      .optional()
      .default("earth"),
  })
  .strip();

const loginBodySchema = z
  .object({
    email: emailField,
    password: loginPasswordField,
  })
  .strip();

const refreshBodySchema = z
  .object({
    refreshToken: refreshTokenField,
  })
  .strip();

const logoutBodySchema = z
  .object({
    refreshToken: refreshTokenField,
  })
  .strip();

const verifyEmailBodySchema = z
  .object({
    token: verificationTokenField,
  })
  .strip();

const resendVerificationBodySchema = z
  .object({
    email: emailField,
  })
  .strip();

const forgotPasswordBodySchema = z
  .object({
    email: emailField,
  })
  .strip();

const resetPasswordBodySchema = z
  .object({
    token: verificationTokenField,
    newPassword: registerPasswordField,
  })
  .strip();

module.exports = {
  THEME_ELEMENTS,
  fullNameField,
  registerBodySchema,
  loginBodySchema,
  refreshBodySchema,
  logoutBodySchema,
  verifyEmailBodySchema,
  resendVerificationBodySchema,
  forgotPasswordBodySchema,
  resetPasswordBodySchema,
};
