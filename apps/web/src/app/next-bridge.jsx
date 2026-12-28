"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import NextLink from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import PageLoader from "@/components/common/PageLoader.jsx";
import { LegacyRouterBridge, NextNavContext } from "@/lib/navigation.jsx";

function SearchParamsObserver({ onChange }) {
  const searchParams = useSearchParams();
  const serialized = searchParams ? searchParams.toString() : "";

  useEffect(() => {
    onChange(serialized ? `?${serialized}` : "");
  }, [serialized, onChange]);

  return null;
}

/**
 * Cầu nối cấp Root cho Layout (`Header`, `Sidebar`, `Footer`, trang tĩnh `/`):
 * Không làm suspend cây DOM ngoài `<Suspense>`, đảm bảo Next.js xuất trọn vẹn HTML tĩnh khi SSR/build.
 */
export function NextAppBridge({ children }) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const [search, setSearch] = useState("");

  const handlePush = useCallback((href) => router.push(href), [router]);
  const handleReplace = useCallback((href) => router.replace(href), [router]);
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
      <Suspense fallback={null}>
        <SearchParamsObserver onChange={setSearch} />
      </Suspense>
      <LegacyRouterBridge
        pathname={pathname}
        search={search}
        onPush={handlePush}
        onReplace={handleReplace}
      >
        {children}
      </LegacyRouterBridge>
    </NextNavContext.Provider>
  );
}

function SuspendedRouteBridgeInner({ children }) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();
  const qs = searchParams ? searchParams.toString() : "";
  const search = qs ? `?${qs}` : "";

  const handlePush = useCallback((href) => router.push(href), [router]);
  const handleReplace = useCallback((href) => router.replace(href), [router]);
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
      <LegacyRouterBridge
        pathname={pathname}
        search={search}
        onPush={handlePush}
        onReplace={handleReplace}
      >
        {children}
      </LegacyRouterBridge>
    </NextNavContext.Provider>
  );
}

/**
 * Bọc các trang/guard đọc query string (`?token=`, `?from=`, `?tab=`, `?phone=`...)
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
