"use client";

import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import PrivateGuard from "@/components/auth/PrivateGuard.jsx";
import ProfileView from "@/features/profile/views/ProfileView.jsx";

export default function ProfilePage() {
  return (
    <PrivateGuard>
      <SuspendedRouteBridge fallbackLabel="Đang tải Hồ sơ Bản mệnh...">
        <ProfileView />
      </SuspendedRouteBridge>
    </PrivateGuard>
  );
}
