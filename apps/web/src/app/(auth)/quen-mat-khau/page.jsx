import ForgotPasswordView from "@/features/auth/views/ForgotPasswordView.jsx";
import { buildPageMetadata } from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Quên mật khẩu Tài khoản",
  description:
    "Yêu cầu gửi liên kết đặt lại mật khẩu an toàn qua email cho tài khoản Lịch Phong Thủy của bạn.",
  path: "/quen-mat-khau",
  noIndex: true,
});

export default function ForgotPasswordPage() {
  return <ForgotPasswordView />;
}
