import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth.jsx";

const DISALLOWED_RETURN_PATHS = new Set([
  "/dang-nhap",
  "/dang-ky",
  "/sign-in",
  "/sign-up",
]);

/**
 * Chỉ chấp nhận đường dẫn nội bộ hợp lệ bắt đầu bằng `/` (chặn Open Redirect `//evil.com`).
 */
export function sanitizeInternalReturnPath(rawFrom, fallback = "/ho-so") {
  if (typeof rawFrom !== "string") return fallback;
  const trimmed = rawFrom.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  const pathnameOnly = trimmed.split(/[?#]/)[0];
  if (DISALLOWED_RETURN_PATHS.has(pathnameOnly)) {
    return fallback;
  }
  return trimmed;
}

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
