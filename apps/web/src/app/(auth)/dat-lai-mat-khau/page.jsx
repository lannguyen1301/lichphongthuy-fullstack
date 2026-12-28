"use client";

import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import ResetPasswordView from "@/features/auth/views/ResetPasswordView.jsx";

export default function ResetPasswordPage() {
  return (
    <SuspendedRouteBridge fallbackLabel="Đang kiểm tra liên kết đặt lại mật khẩu...">
      <ResetPasswordView />
    </SuspendedRouteBridge>
  );
}
