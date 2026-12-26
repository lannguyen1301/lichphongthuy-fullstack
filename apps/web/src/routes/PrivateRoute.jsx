import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth.jsx";

/**
 * Bảo vệ các tuyến cá nhân hóa (`/ho-so`).
 * Khi chưa đăng nhập, chuyển hướng về `/dang-nhap` kèm vị trí gốc (`state.from`)
 * và cờ `sessionExpired` để hiển thị thông báo phù hợp.
 */
export function PrivateRoute({ redirectTo = "/dang-nhap", children }) {
  const { isAuthenticated, sessionExpired } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const returnPath = `${location.pathname}${location.search}${location.hash}`;
    return (
      <Navigate
        to={redirectTo}
        replace
        state={{
          from: returnPath,
          sessionExpired: Boolean(sessionExpired),
        }}
      />
    );
  }

  return children ?? <Outlet />;
}

export default PrivateRoute;
