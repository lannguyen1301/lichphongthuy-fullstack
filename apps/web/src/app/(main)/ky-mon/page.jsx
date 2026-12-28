"use client";

import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import KyMonView from "@/features/kymon/views/KyMonView.jsx";

export default function KyMonLookupPage() {
  return (
    <SuspendedRouteBridge fallbackLabel="Đang tải bàn Kỳ Môn Độn Giáp...">
      <KyMonView />
    </SuspendedRouteBridge>
  );
}
