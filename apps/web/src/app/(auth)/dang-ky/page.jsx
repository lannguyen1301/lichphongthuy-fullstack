import GuestGuard from "@/components/auth/GuestGuard.jsx";
import SignUpView from "@/features/auth/views/SignUpView.jsx";
import { buildPageMetadata } from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Đăng ký Tài khoản Bản mệnh Miễn phí",
  description:
    "Tạo tài khoản Lịch Phong Thủy miễn phí để lưu lá số Bát Tự, Tử Vi, Phong Thủy SIM, hồ sơ gia đình và nhận nhắc lịch ăn chay.",
  path: "/dang-ky",
  noIndex: true,
});

export default function SignUpPage() {
  return (
    <GuestGuard unverifiedRedirectTo="/xac-thuc-email">
      <SignUpView />
    </GuestGuard>
  );
}
