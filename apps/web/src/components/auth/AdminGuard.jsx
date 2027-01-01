"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSelector } from "react-redux";
import PageLoader from "@/components/common/PageLoader.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { AppLink as Link, stashNavigationState } from "@/lib/navigation.jsx";
import { selectAuthState } from "@/store/slices/authSlice.js";
import { isAdminUser } from "@/utils/adminRole.js";

/**
 * Đánh giá trạng thái bảo vệ tuyến `/admin` (hàm thuần phục vụ kiểm thử đơn vị & UI).
 * @param {{ isRehydrated: boolean, isAuthenticated: boolean, user: any }} params
 * @returns {"loading" | "unauthenticated" | "forbidden" | "allowed"}
 */
export function resolveAdminGuardStatus({ isRehydrated, isAuthenticated, user }) {
  if (!isRehydrated) return "loading";
  if (!isAuthenticated) return "unauthenticated";
  if (!isAdminUser(user)) return "forbidden";
  return "allowed";
}

/**
 * Màn hình 403 gọn chuẩn Bento 5 hành × Light/Dark dành cho tài khoản thường truy cập `/admin`.
 */
export function AdminForbiddenView({ userEmail = "" }) {
  return (
    <section
      className="admin-forbidden container"
      role="alert"
      aria-labelledby="admin-forbidden-title"
      data-admin-guard="forbidden"
    >
      <div className="admin-forbidden__card">
        <span className="admin-forbidden__code">403 • Không có quyền truy cập</span>
        <h1 id="admin-forbidden-title" className="admin-forbidden__title">
          Khu vực dành riêng cho Quản trị viên
        </h1>
        <p className="admin-forbidden__desc">
          {userEmail ? (
            <>
              Tài khoản <strong>{userEmail}</strong> không có quyền truy cập bảng điều khiển vận
              hành hệ thống. Nếu bạn cần cấp quyền, vui lòng liên hệ quản trị viên cấp cao.
            </>
          ) : (
            "Tài khoản hiện tại không có quyền truy cập bảng điều khiển vận hành hệ thống."
          )}
        </p>
        <div className="admin-forbidden__actions">
          <Link to="/" className="btn admin-btn admin-btn--primary">
            Quay về Trang chủ
          </Link>
          <Link to="/ho-so" className="btn admin-btn admin-btn--outline">
            Về Hồ sơ cá nhân
          </Link>
        </div>
      </div>
    </section>
  );
}

function AdminGuardInner({ redirectTo = "/dang-nhap", children }) {
  const router = useRouter();
  const pathname = usePathname() || "/admin";
  const authSlice = useSelector(selectAuthState);
  const { isAuthenticated, user, sessionExpired } = useAuth();

  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const isRehydrated = isMounted && authSlice?._persist?.rehydrated !== false;
  const guardStatus = resolveAdminGuardStatus({ isRehydrated, isAuthenticated, user });

  useEffect(() => {
    if (guardStatus !== "unauthenticated") return;
    if (pathname === redirectTo) return;

    const params = new URLSearchParams();
    params.set("redirect", pathname || "/admin");
    if (sessionExpired) {
      params.set("expired", "1");
    }

    const destination = `${redirectTo}?${params.toString()}`;
    stashNavigationState(destination, {
      from: pathname || "/admin",
      sessionExpired: Boolean(sessionExpired),
    });
    router.replace(destination);
  }, [guardStatus, pathname, redirectTo, router, sessionExpired]);

  if (guardStatus === "loading") {
    return <PageLoader label="Đang xác thực quyền quản trị..." />;
  }

  if (guardStatus === "unauthenticated") {
    return <PageLoader label="Đang chuyển tới trang đăng nhập..." />;
  }

  if (guardStatus === "forbidden") {
    return <AdminForbiddenView userEmail={user?.email || ""} />;
  }

  return children;
}

/**
 * Bảo vệ tuyến `/admin` ở tầng Frontend:
 * - Chưa đăng nhập -> chuyển `/dang-nhap?redirect=/admin`.
 * - Đã đăng nhập nhưng không phải ADMIN -> hiển thị màn hình 403 gọn có nút quay về Trang chủ.
 */
export function AdminGuard({ redirectTo = "/dang-nhap", children }) {
  return (
    <Suspense fallback={<PageLoader label="Đang xác thực quyền quản trị..." />}>
      <AdminGuardInner redirectTo={redirectTo}>{children}</AdminGuardInner>
    </Suspense>
  );
}

export default AdminGuard;
