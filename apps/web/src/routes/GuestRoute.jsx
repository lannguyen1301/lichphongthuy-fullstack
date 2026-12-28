import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth.jsx";
import { sanitizeInternalReturnPath } from "@/lib/navigation.jsx";

export { sanitizeInternalReturnPath };

/**
 * Dành cho `/dang-nhap` và `/dang-ky`:
 * Nếu người dùng đã có phiên đăng nhập hợp lệ, tự động điều hướng về trang trước đó (`state.from`),
 * hoặc về `/xac-thuc-email` khi vừa tạo tài khoản mới chưa xác thực (`unverifiedRedirectTo`),
 * hoặc mặc định về `/ho-so`.
 */
export function GuestRoute({
  redirectTo = "/ho-so",
  unverifiedRedirectTo = null,
  children,
}) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (isAuthenticated) {
    if (unverifiedRedirectTo && user && user.isVerified === false) {
      return (
        <Navigate
          to={unverifiedRedirectTo}
          replace
          state={{ email: user.email, justRegistered: true }}
        />
      );
    }

    const safeTarget = sanitizeInternalReturnPath(location.state?.from, redirectTo);
    return <Navigate to={safeTarget} replace />;
  }

  return children ?? <Outlet />;
}

export default GuestRoute;
