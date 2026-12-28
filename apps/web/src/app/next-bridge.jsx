"use client";

import { Suspense, useCallback, useMemo } from "react";
import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import PageLoader from "@/components/common/PageLoader.jsx";
import { NextNavContext } from "@/lib/navigation.jsx";

/**
 * Cầu nối cấp Root cho Layout (`Header`, `Sidebar`, `Footer`, `AiConsultDrawer`, trang tĩnh `/`):
 * TUYỆT ĐỐI KHÔNG gọi `useSearchParams()` ở nhánh gốc ngoài `<Suspense>`,
 * đảm bảo trang `/` và các route tĩnh giữ nguyên trạng thái SSR/static sạch cho Chặng 5.4c.
 */
export function NextAppBridge({ children }) {
  const router = useRouter();
  const pathname = usePathname() || "/";

  const handlePush = useCallback((href, opts) => router.push(href, opts), [router]);
  const handleReplace = useCallback((href, opts) => router.replace(href, opts), [router]);
  const handleBack = useCallback(() => router.back(), [router]);

  const navContextValue = useMemo(
    () => ({
      isNext: true,
      LinkComponent: NextLink,
      pathname,
      search: "",
      push: handlePush,
      replace: handleReplace,
      back: handleBack,
    }),
    [pathname, handlePush, handleReplace, handleBack]
  );

  return (
    <NextNavContext.Provider value={navContextValue}>
      {children}
    </NextNavContext.Provider>
  );
}

function SuspendedRouteBridgeInner({ children }) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const qs = searchParams ? searchParams.toString() : "";
  const search = qs ? `?${qs}` : "";

  const handlePush = useCallback((href, opts) => router.push(href, opts), [router]);
  const handleReplace = useCallback((href, opts) => router.replace(href, opts), [router]);
  const handleBack = useCallback(() => router.back(), [router]);

  const navContextValue = useMemo(
    () => ({
      isNext: true,
      LinkComponent: NextLink,
      pathname,
      search,
      push: handlePush,
      replace: handleReplace,
      back: handleBack,
    }),
    [pathname, search, handlePush, handleReplace, handleBack]
  );

  return (
    <NextNavContext.Provider value={navContextValue}>
      {children}
    </NextNavContext.Provider>
  );
}

/**
 * Bọc các trang đọc query string (`?token=`, `?from=`, `?tab=`, `?phone=`, `?readingId=`...)
 * bên trong `<Suspense>` chuẩn Next.js App Router để có sẵn `search` ngay ở frame render đầu tiên
 * mà không bao giờ gây lỗi `Missing Suspense boundary with useSearchParams` khi `next build`.
 */
export function SuspendedRouteBridge({
  children,
  fallbackLabel = "Đang tải dữ liệu trang...",
}) {
  return (
    <Suspense fallback={<PageLoader label={fallbackLabel} />}>
      <SuspendedRouteBridgeInner>{children}</SuspendedRouteBridgeInner>
    </Suspense>
  );
}

export default NextAppBridge;
