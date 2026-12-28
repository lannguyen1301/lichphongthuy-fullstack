"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSelector } from "react-redux";
import PageLoader from "@/components/common/PageLoader.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import {
  peekNavigationState,
  sanitizeInternalReturnPath,
  stashNavigationState,
} from "@/lib/navigation.jsx";
import { selectAuthState } from "@/store/slices/authSlice.js";

function GuestGuardInner({
  redirectTo = "/ho-so",
  unverifiedRedirectTo = null,
  children,
}) {
  const router = useRouter();
  const pathname = usePathname() || "/dang-nhap";
  const searchParams = useSearchParams();
  const authSlice = useSelector(selectAuthState);
  const { isAuthenticated, user } = useAuth();

  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const isRehydrated = isMounted && authSlice?._persist?.rehydrated !== false;
  const fromQuery = searchParams
    ? searchParams.get("from") || searchParams.get("redirect")
    : null;

  useEffect(() => {
    if (!isRehydrated || !isAuthenticated) return;

    if (unverifiedRedirectTo && user && user.isVerified === false) {
      const target = `${unverifiedRedirectTo}?justRegistered=1`;
      stashNavigationState(target, {
        email: user.email,
        justRegistered: true,
      });
      router.replace(target);
      return;
    }

    const transient = peekNavigationState(pathname);
    const rawFrom = fromQuery || transient?.from;
    const safeTarget = sanitizeInternalReturnPath(rawFrom, redirectTo);
    router.replace(safeTarget);
  }, [
    isRehydrated,
    isAuthenticated,
    unverifiedRedirectTo,
    user,
    pathname,
    fromQuery,
    redirectTo,
    router,
  ]);

  if (isRehydrated && isAuthenticated) {
    return <PageLoader label="Đang chuyển hướng..." />;
  }

  return children;
}

/**
 * Bảo vệ các tuyến dành cho khách (`/dang-nhap`, `/dang-ky`) trên Next.js App Router.
 * Tương đương 100% `GuestRoute.jsx`: chặn Open Redirect qua `sanitizeInternalReturnPath`,
 * hỗ trợ `unverifiedRedirectTo="/xac-thuc-email"` cho tài khoản mới chưa xác thực email.
 */
export function GuestGuard({
  redirectTo = "/ho-so",
  unverifiedRedirectTo = null,
  children,
}) {
  return (
    <Suspense fallback={<PageLoader label="Đang tải biểu mẫu xác thực..." />}>
      <GuestGuardInner redirectTo={redirectTo} unverifiedRedirectTo={unverifiedRedirectTo}>
        {children}
      </GuestGuardInner>
    </Suspense>
  );
}

export default GuestGuard;
