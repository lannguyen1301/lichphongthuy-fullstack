import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import PrivateGuard from "@/components/auth/PrivateGuard.jsx";
import ProfileView from "@/features/profile/views/ProfileView.jsx";
import { buildPageMetadata } from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Hồ sơ Bản mệnh & Gia đình",
  description:
    "Quản lý thông tin ngày giờ sinh, Dụng Thần Bát Tự, danh sách người thân, lịch ăn chay và các lá số đã lưu.",
  path: "/ho-so",
  noIndex: true,
});

export default function ProfilePage() {
  return (
    <PrivateGuard>
      <SuspendedRouteBridge fallbackLabel="Đang tải Hồ sơ Bản mệnh...">
        <ProfileView />
      </SuspendedRouteBridge>
    </PrivateGuard>
  );
}
