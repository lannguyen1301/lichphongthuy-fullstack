import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import VerifyEmailView from "@/features/auth/views/VerifyEmailView.jsx";
import { buildPageMetadata } from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Xác thực Email Tài khoản",
  description:
    "Xác nhận địa chỉ email đăng ký để kích hoạt đầy đủ tính năng nhắc lịch ăn chay và bảo mật tài khoản Lịch Phong Thủy.",
  path: "/xac-thuc-email",
  noIndex: true,
});

export default function VerifyEmailPage() {
  return (
    <SuspendedRouteBridge fallbackLabel="Đang kiểm tra trạng thái xác thực email...">
      <VerifyEmailView />
    </SuspendedRouteBridge>
  );
}
