"use client";

import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import GuestGuard from "@/components/auth/GuestGuard.jsx";
import SignInView from "@/features/auth/views/SignInView.jsx";

export default function SignInPage() {
  return (
    <GuestGuard>
      <SuspendedRouteBridge fallbackLabel="Đang tải biểu mẫu đăng nhập...">
        <SignInView />
      </SuspendedRouteBridge>
    </GuestGuard>
  );
}
