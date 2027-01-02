"use client";

import { Suspense } from "react";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import { useAppPathname } from "@/lib/navigation.jsx";

/**
 * AdminLayout — Khung bố cục độc lập dành riêng cho khu vực `/admin`.
 * Tách biệt hoàn toàn khỏi `MainLayout`: không render Header công khai,
 * Sidebar công khai, Footer marketing hay ConverterModal.
 * Vẫn kế thừa đầy đủ RootLayout Theme Engine (5 hành × Light/Dark) và AuthProvider.
 */
export function AdminLayout({ children }) {
  const pathname = useAppPathname();

  return (
    <div className="admin-layout" data-admin-layout="control-center">
      <a href="#admin-main-content" className="app-shell__skip-link">
        Chuyển tới nội dung quản trị
      </a>

      <AppErrorBoundary resetKey={pathname}>
        <Suspense fallback={<PageLoader label="Đang tải không gian Quản trị..." />}>
          {children ?? null}
        </Suspense>
      </AppErrorBoundary>
    </div>
  );
}

export default AdminLayout;
