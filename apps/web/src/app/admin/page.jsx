import { SuspendedRouteBridge } from "@/app/next-bridge.jsx";
import AdminGuard from "@/components/auth/AdminGuard.jsx";
import AdminDashboardView from "@/features/admin/views/AdminDashboardView.jsx";
import { buildPageMetadata } from "@/lib/seo.js";

export const metadata = buildPageMetadata({
  title: "Quản trị Hệ thống",
  description:
    "Bảng điều khiển vận hành quản trị Lịch Phong Thủy — Giám sát KPI, quản lý người dùng, điều khiển hệ thống và nhật ký quản trị.",
  path: "/admin",
  noIndex: true,
});

export default function AdminPage() {
  return (
    <AdminGuard>
      <SuspendedRouteBridge fallbackLabel="Đang tải Bảng điều khiển Quản trị...">
        <AdminDashboardView />
      </SuspendedRouteBridge>
    </AdminGuard>
  );
}
