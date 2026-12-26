import { lazy } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import MainLayout from "@/layouts/MainLayout.jsx";
import AuthLayout from "@/layouts/AuthLayout.jsx";

const HomeView = lazy(() => import("@/features/home/views/HomeView.jsx"));
const SimView = lazy(() => import("@/features/sim/views/SimView.jsx"));
const KyMonView = lazy(() => import("@/features/kymon/views/KyMonView.jsx"));
const PhiTinhView = lazy(() => import("@/features/phitinh/views/PhiTinhView.jsx"));
const ProfileView = lazy(() => import("@/features/profile/views/ProfileView.jsx"));
const SignInView = lazy(() => import("@/features/auth/views/SignInView.jsx"));
const SignUpView = lazy(() => import("@/features/auth/views/SignUpView.jsx"));
const NotFoundView = lazy(() => import("@/features/system/views/NotFoundView.jsx"));

export function AppRoutes() {
  return (
    <Routes>
      {/* Nhóm trang chính dùng MainLayout */}
      <Route element={<MainLayout />}>
        <Route index element={<HomeView />} />
        <Route path="phong-thuy-sim" element={<SimView />} />
        <Route path="ky-mon" element={<KyMonView />} />
        <Route path="phi-tinh" element={<PhiTinhView />} />
        <Route path="ho-so" element={<ProfileView />} />

        {/* Redirect tương thích tên gọi ngắn từ bản v1 */}
        <Route path="sim" element={<Navigate to="/phong-thuy-sim" replace />} />
        <Route path="kymon" element={<Navigate to="/ky-mon" replace />} />
        <Route path="phitinh" element={<Navigate to="/phi-tinh" replace />} />
        <Route path="profile" element={<Navigate to="/ho-so" replace />} />

        {/* Trang 404 */}
        <Route path="*" element={<NotFoundView />} />
      </Route>

      {/* Nhóm trang xác thực dùng AuthLayout */}
      <Route element={<AuthLayout />}>
        <Route path="dang-nhap" element={<SignInView />} />
        <Route path="dang-ky" element={<SignUpView />} />
        <Route path="sign-in" element={<Navigate to="/dang-nhap" replace />} />
        <Route path="sign-up" element={<Navigate to="/dang-ky" replace />} />
      </Route>
    </Routes>
  );
}

export default AppRoutes;
