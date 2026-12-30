import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import GuestGuard from "@/components/auth/GuestGuard.jsx";
import SignInView from "@/features/auth/views/SignInView.jsx";
import { buildPageMetadata } from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Đăng nhập Tài khoản Bản mệnh",
  description:
    "Đăng nhập tài khoản Lịch Phong Thủy để đồng bộ Hồ sơ Bản mệnh, danh sách người thân, lịch ăn chay và các lá số tra cứu đã lưu.",
  path: "/dang-nhap",
  noIndex: true,
});

export default function SignInPage() {
  return (
    <GuestGuard>
      <SuspendedRouteBridge fallbackLabel="Đang tải biểu mẫu đăng nhập...">
        <SignInView />
      </SuspendedRouteBridge>
    </GuestGuard>
  );
}
