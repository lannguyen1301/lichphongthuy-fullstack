"use client";

import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import VerifyEmailView from "@/features/auth/views/VerifyEmailView.jsx";

export default function VerifyEmailPage() {
  return (
    <SuspendedRouteBridge fallbackLabel="Đang kiểm tra trạng thái xác thực email...">
      <VerifyEmailView />
    </SuspendedRouteBridge>
  );
}
