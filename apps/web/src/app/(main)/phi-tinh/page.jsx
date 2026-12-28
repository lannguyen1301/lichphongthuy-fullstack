"use client";

import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import PhiTinhView from "@/features/phitinh/views/PhiTinhView.jsx";

export default function PhiTinhLookupPage() {
  return (
    <SuspendedRouteBridge fallbackLabel="Đang tải tinh bàn Huyền Không Phi Tinh...">
      <PhiTinhView />
    </SuspendedRouteBridge>
  );
}
