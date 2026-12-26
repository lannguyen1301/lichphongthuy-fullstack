import { lazy } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import MainLayout from "@/layouts/MainLayout.jsx";
import AuthLayout from "@/layouts/AuthLayout.jsx";
import PrivateRoute from "@/routes/PrivateRoute.jsx";
import GuestRoute from "@/routes/GuestRoute.jsx";

const HomeView = lazy(() => import("@/features/home/views/HomeView.jsx"));
const SimView = lazy(() => import("@/features/sim/views/SimView.jsx"));
const KyMonView = lazy(() => import("@/features/kymon/views/KyMonView.jsx"));
const PhiTinhView = lazy(() => import("@/features/phitinh/views/PhiTinhView.jsx"));
const ProfileView = lazy(() => import("@/features/profile/views/ProfileView.jsx"));
const SignInView = lazy(() => import("@/features/auth/views/SignInView.jsx"));
const SignUpView = lazy(() => import("@/features/auth/views/SignUpView.jsx"));
const ForgotPasswordView = lazy(() => import("@/features/auth/views/ForgotPasswordView.jsx"));
const ResetPasswordView = lazy(() => import("@/features/auth/views/ResetPasswordView.jsx"));
const VerifyEmailView = lazy(() => import("@/features/auth/views/VerifyEmailView.jsx"));
const NotFoundView = lazy(() => import("@/features/system/views/NotFoundView.jsx"));

/**
 * Chuyển hướng từ URL tiếng Anh trong email của Backend (`/verify-email?token=...`, `/reset-password?token=...`)
 * sang đường dẫn chuẩn SEO tiếng Việt mà vẫn giữ nguyên toàn bộ query string và hash.
 */
export function QueryPreservingRedirect({ to }) {
  const location = useLocation();
  return <Navigate to={`${to}${location.search}${location.hash}`} replace />;
}

export function AppRoutes() {
  return (
    <Routes>
      {/* Nhóm trang chính dùng MainLayout */}
      <Route element={<MainLayout />}>
        <Route index element={<HomeView />} />
        <Route path="phong-thuy-sim" element={<SimView />} />
        <Route path="ky-mon" element={<KyMonView />} />
        <Route path="phi-tinh" element={<PhiTinhView />} />

        {/* Bảo vệ trang Hồ sơ Bản mệnh & Gia đình bằng PrivateRoute */}
        <Route element={<PrivateRoute />}>
          <Route path="ho-so" element={<ProfileView />} />
        </Route>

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
        <Route element={<GuestRoute />}>
          <Route path="dang-nhap" element={<SignInView />} />
        </Route>
        <Route element={<GuestRoute unverifiedRedirectTo="/xac-thuc-email" />}>
          <Route path="dang-ky" element={<SignUpView />} />
        </Route>

        <Route path="quen-mat-khau" element={<ForgotPasswordView />} />
        <Route path="dat-lai-mat-khau" element={<ResetPasswordView />} />
        <Route path="xac-thuc-email" element={<VerifyEmailView />} />

        {/* Alias tiếng Anh đồng bộ link trong email Backend & giữ nguyên ?token=... */}
        <Route path="sign-in" element={<Navigate to="/dang-nhap" replace />} />
        <Route path="sign-up" element={<Navigate to="/dang-ky" replace />} />
        <Route path="forgot-password" element={<QueryPreservingRedirect to="/quen-mat-khau" />} />
        <Route path="reset-password" element={<QueryPreservingRedirect to="/dat-lai-mat-khau" />} />
        <Route path="verify-email" element={<QueryPreservingRedirect to="/xac-thuc-email" />} />
      </Route>
    </Routes>
  );
}

export default AppRoutes;
