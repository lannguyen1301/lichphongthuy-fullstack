"use client";

import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import SimView from "@/features/sim/views/SimView.jsx";

export default function SimLookupPage() {
  return (
    <SuspendedRouteBridge fallbackLabel="Đang tải công cụ Phong Thủy SIM...">
      <SimView />
    </SuspendedRouteBridge>
  );
}
