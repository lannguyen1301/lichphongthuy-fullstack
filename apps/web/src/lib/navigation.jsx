"use client";

import { createContext, forwardRef, useCallback, useContext, useMemo } from "react";
import {
  Link as RouterLink,
  NavLink as RouterNavLink,
  Router,
  useLocation as useRouterLocation,
  useNavigate as useRouterNavigate,
  useSearchParams as useRouterSearchParams,
} from "react-router-dom";

export const NextNavContext = createContext(null);

const TRANSIENT_NAV_STATE_KEY = "lpt_transient_nav_state_v1";
const TRANSIENT_TTL_MS = 2 * 60 * 1000;
let memoryTransientEntry = null;

/**
 * Chuẩn hóa chuỗi đích hoặc object `{ pathname, search, hash }` thành các thành phần URL an toàn.
 */
export function parseHrefParts(to) {
  if (typeof to === "string") {
    const trimmed = to.trim() || "/";
    const hashIdx = trimmed.indexOf("#");
    const withoutHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
    const hash = hashIdx >= 0 ? trimmed.slice(hashIdx) : "";
    const queryIdx = withoutHash.indexOf("?");
    const rawPathname = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
    const search = queryIdx >= 0 ? withoutHash.slice(queryIdx) : "";
    const pathname = rawPathname || "/";
    return {
      pathname,
      search,
      hash,
      href: `${pathname}${search}${hash}`,
    };
  }

  if (to && typeof to === "object") {
    const pathname = typeof to.pathname === "string" && to.pathname ? to.pathname : "/";
    const rawSearch = typeof to.search === "string" ? to.search : "";
    const search = rawSearch ? (rawSearch.startsWith("?") ? rawSearch : `?${rawSearch}`) : "";
    const rawHash = typeof to.hash === "string" ? to.hash : "";
    const hash = rawHash ? (rawHash.startsWith("#") ? rawHash : `#${rawHash}`) : "";
    return {
      pathname,
      search,
      hash,
      href: `${pathname}${search}${hash}`,
    };
  }

  return { pathname: "/", search: "", hash: "", href: "/" };
}

/**
 * Lưu tạm `location.state` (ví dụ `justRegistered`, `email`, `resetSuccessMessage`, `from`, `sessionExpired`)
 * khi điều hướng giữa các trang trên Next.js App Router (vốn không có `history.state` kiểu React Router).
 */
export function stashNavigationState(targetTo, state) {
  if (!state || typeof state !== "object") return;
  const { pathname } = parseHrefParts(targetTo);
  const entry = {
    pathname,
    state,
    ts: Date.now(),
  };
  memoryTransientEntry = entry;

  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.setItem(TRANSIENT_NAV_STATE_KEY, JSON.stringify(entry));
    } catch (_err) {
      // Bỏ qua lỗi sessionStorage ở chế độ riêng tư nghiêm ngặt
    }
  }
}

export function peekNavigationState(currentPathname) {
  const now = Date.now();

  if (
    memoryTransientEntry &&
    memoryTransientEntry.pathname === currentPathname &&
    now - memoryTransientEntry.ts <= TRANSIENT_TTL_MS
  ) {
    return memoryTransientEntry.state;
  }

  if (typeof window !== "undefined") {
    try {
      const raw = window.sessionStorage.getItem(TRANSIENT_NAV_STATE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        parsed.pathname === currentPathname &&
        now - Number(parsed.ts || 0) <= TRANSIENT_TTL_MS
      ) {
        return parsed.state || null;
      }
    } catch (_err) {
      return null;
    }
  }

  return null;
}

export function clearNavigationState() {
  memoryTransientEntry = null;
  if (typeof window !== "undefined") {
    try {
      window.sessionStorage.removeItem(TRANSIENT_NAV_STATE_KEY);
    } catch (_err) {
      // Bỏ qua
    }
  }
}

/**
 * Cầu nối `<Router location={...} navigator={...}>` (KHÔNG dùng BrowserRouter)
 * đồng bộ 2 chiều với `next/navigation` để giữ toàn bộ trang tra cứu hiện có (chờ sang 5.4b)
 * render an toàn tuyệt đối trên cả SSR (`typeof window === "undefined"`, `next build`) lẫn CSR.
 */
export function LegacyRouterBridge({
  pathname = "/",
  search = "",
  onPush,
  onReplace,
  children,
}) {
  const transientState = useMemo(() => peekNavigationState(pathname), [pathname]);

  const locationObject = useMemo(
    () => ({
      pathname: pathname || "/",
      search: search || "",
      hash: "",
      state: transientState,
      key: `${pathname}${search}`,
    }),
    [pathname, search, transientState]
  );

  const navigatorAdapter = useMemo(
    () => ({
      createHref(to) {
        return parseHrefParts(to).href;
      },
      encodeLocation(to) {
        const parts = parseHrefParts(to);
        return {
          pathname: parts.pathname,
          search: parts.search,
          hash: parts.hash,
        };
      },
      push(to, state) {
        const resolved =
          typeof to === "object" && to !== null && !to.pathname
            ? parseHrefParts({ pathname, ...to })
            : parseHrefParts(to);
        if (state && typeof state === "object") {
          stashNavigationState(resolved.href, state);
        }
        onPush?.(resolved.href);
      },
      replace(to, state) {
        const resolved =
          typeof to === "object" && to !== null && !to.pathname
            ? parseHrefParts({ pathname, ...to })
            : parseHrefParts(to);
        if (state && typeof state === "object") {
          stashNavigationState(resolved.href, state);
        }
        onReplace?.(resolved.href);
      },
      go(delta) {
        if (typeof window !== "undefined") {
          window.history.go(delta);
        }
      },
    }),
    [pathname, onPush, onReplace]
  );

  return (
    <Router location={locationObject} navigationType="POP" navigator={navigatorAdapter}>
      {children}
    </Router>
  );
}

/**
 * Thẻ liên kết chuẩn cho Chặng 5.4+:
 * - Trong Next.js App Router: render `<Link>` gốc của `next/link` (hỗ trợ prefetch & RSC navigation).
 * - Trong môi trường unit test `<MemoryRouter>`: fallback mượt về `<Link>` của `react-router-dom`.
 */
export const AppLink = forwardRef(function AppLink(
  { to, href, replace = false, prefetch, children, ...rest },
  ref
) {
  const nextCtx = useContext(NextNavContext);
  const target = href ?? to ?? "/";

  if (nextCtx?.isNext && nextCtx.LinkComponent) {
    const NextLink = nextCtx.LinkComponent;
    const normalizedHref = typeof target === "string" ? target : parseHrefParts(target).href;
    return (
      <NextLink
        ref={ref}
        href={normalizedHref}
        replace={replace}
        prefetch={prefetch}
        {...rest}
      >
        {children}
      </NextLink>
    );
  }

  return (
    <RouterLink ref={ref} to={target} replace={replace} {...rest}>
      {children}
    </RouterLink>
  );
});

/**
 * NavLink tương thích song song Next.js `usePathname` và `<MemoryRouter>` unit tests.
 */
export const AppNavLink = forwardRef(function AppNavLink(
  { to, href, end = false, className, children, ...rest },
  ref
) {
  const nextCtx = useContext(NextNavContext);
  const target = href ?? to ?? "/";

  if (nextCtx?.isNext && nextCtx.LinkComponent) {
    const NextLink = nextCtx.LinkComponent;
    const { pathname: targetPath, href: normalizedHref } = parseHrefParts(target);
    const currentPath = nextCtx.pathname || "/";
    const isActive = end
      ? currentPath === targetPath
      : currentPath === targetPath ||
        (targetPath !== "/" && currentPath.startsWith(`${targetPath}/`));

    const resolvedClassName =
      typeof className === "function" ? className({ isActive, isPending: false }) : className;

    return (
      <NextLink
        ref={ref}
        href={normalizedHref}
        aria-current={isActive ? "page" : undefined}
        className={resolvedClassName}
        {...rest}
      >
        {typeof children === "function" ? children({ isActive, isPending: false }) : children}
      </NextLink>
    );
  }

  return (
    <RouterNavLink ref={ref} to={target} end={end} className={className} {...rest}>
      {children}
    </RouterNavLink>
  );
});

export function useAppLocation() {
  const nextCtx = useContext(NextNavContext);
  const routerLoc = useRouterLocation();

  if (nextCtx?.isNext) {
    return routerLoc;
  }
  return routerLoc;
}

export function useAppPathname() {
  const nextCtx = useContext(NextNavContext);
  const routerLoc = useRouterLocation();

  if (nextCtx?.isNext) {
    return nextCtx.pathname || "/";
  }
  return routerLoc.pathname || "/";
}

export function useAppNavigate() {
  const nextCtx = useContext(NextNavContext);
  const routerNavigate = useRouterNavigate();

  return useCallback(
    (to, options = {}) => {
      if (typeof to === "number") {
        if (nextCtx?.isNext) {
          if (to === -1) {
            nextCtx.back?.();
          } else if (typeof window !== "undefined") {
            window.history.go(to);
          }
          return;
        }
        routerNavigate(to);
        return;
      }

      if (nextCtx?.isNext) {
        const { href } = parseHrefParts(to);
        if (options?.state && typeof options.state === "object") {
          stashNavigationState(href, options.state);
        }
        if (options?.replace) {
          nextCtx.replace?.(href);
        } else {
          nextCtx.push?.(href);
        }
        return;
      }

      routerNavigate(to, options);
    },
    [nextCtx, routerNavigate]
  );
}

export function useAppSearchParams() {
  return useRouterSearchParams();
}
