import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import ResetPasswordView from "@/features/auth/views/ResetPasswordView.jsx";
import { buildPageMetadata } from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Đặt lại mật khẩu mới",
  description:
    "Thiết lập mật khẩu mới bảo mật cho tài khoản Lịch Phong Thủy bằng mã xác thực từ email.",
  path: "/dat-lai-mat-khau",
  noIndex: true,
});

export default function ResetPasswordPage() {
  return (
    <SuspendedRouteBridge fallbackLabel="Đang kiểm tra liên kết đặt lại mật khẩu...">
      <ResetPasswordView />
    </SuspendedRouteBridge>
  );
}
