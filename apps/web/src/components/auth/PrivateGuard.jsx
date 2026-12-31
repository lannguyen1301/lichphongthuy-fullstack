"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import PageLoader from "@/components/common/PageLoader.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { stashNavigationState } from "@/lib/navigation.jsx";
import { selectAuthState } from "@/store/slices/authSlice.js";

function PrivateGuardInner({ redirectTo = "/dang-nhap", children }) {
  const router = useRouter();
  const pathname = usePathname() || "/ho-so";
  const searchParams = useSearchParams();
  const authSlice = useSelector(selectAuthState);
  const { isAuthenticated, sessionExpired } = useAuth();

  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const isRehydrated = isMounted && authSlice?._persist?.rehydrated !== false;
  const qs = searchParams ? searchParams.toString() : "";
  const returnPath = `${pathname}${qs ? `?${qs}` : ""}`;

  useEffect(() => {
    if (!isRehydrated || isAuthenticated) return;
    if (pathname === redirectTo) return;

    const params = new URLSearchParams();
    params.set("from", returnPath);
    if (sessionExpired) {
      params.set("expired", "1");
    }

    const destination = `${redirectTo}?${params.toString()}`;
    stashNavigationState(destination, {
      from: returnPath,
      sessionExpired: Boolean(sessionExpired),
    });
    router.replace(destination);
  }, [isRehydrated, isAuthenticated, redirectTo, returnPath, router, sessionExpired]);

  if (!isRehydrated) {
    return <PageLoader label="Đang khôi phục phiên Bản mệnh..." />;
  }

  if (!isAuthenticated) {
    return <PageLoader label="Đang chuyển tới trang đăng nhập..." />;
  }

  return children;
}

/**
 * Bảo vệ các tuyến cá nhân hóa (`/ho-so`) trên Next.js App Router.
 * Tương đương 100% `PrivateRoute.jsx`: chờ Redux Persist khôi phục phiên từ localStorage,
 * nếu chưa đăng nhập thì chuyển về `/dang-nhap?from=...` kèm cờ `expired=1`.
 */
export function PrivateGuard({ redirectTo = "/dang-nhap", children }) {
  return (
    <Suspense fallback={<PageLoader label="Đang khôi phục phiên Bản mệnh..." />}>
      <PrivateGuardInner redirectTo={redirectTo}>{children}</PrivateGuardInner>
    </Suspense>
  );
}

export default PrivateGuard;
