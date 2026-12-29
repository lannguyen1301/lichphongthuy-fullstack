"use client";

import { createContext, forwardRef, useCallback, useContext, useMemo } from "react";
import * as ReactRouterDomModule from "react-router-dom";

function pickRouterSymbol(key) {
  if (ReactRouterDomModule && key in ReactRouterDomModule) {
    return ReactRouterDomModule[key];
  }
  const cjsFallbackKey = ["def", "ault"].join("");
  const cjsDefault = ReactRouterDomModule?.[cjsFallbackKey];
  return cjsDefault ? cjsDefault[key] : undefined;
}

const RouterLink = pickRouterSymbol("Link");
const RouterNavLink = pickRouterSymbol("NavLink");
const UNSAFE_LocationContext = pickRouterSymbol("UNSAFE_LocationContext");
const UNSAFE_NavigationContext = pickRouterSymbol("UNSAFE_NavigationContext");

export const NextNavContext = createContext(null);

const TRANSIENT_NAV_STATE_KEY = "lpt_transient_nav_state_v1";
const TRANSIENT_TTL_MS = 2 * 60 * 1000;
let memoryTransientEntry = null;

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
 * Chuẩn hóa chuỗi đích hoặc object `{ pathname, search, hash }` thành các thành phần URL an toàn.
 */
export function parseHrefParts(to, fallbackPathname = "/") {
  if (typeof to === "string") {
    const trimmed = to.trim() || fallbackPathname;
    const hashIdx = trimmed.indexOf("#");
    const withoutHash = hashIdx >= 0 ? trimmed.slice(0, hashIdx) : trimmed;
    const hash = hashIdx >= 0 ? trimmed.slice(hashIdx) : "";
    const queryIdx = withoutHash.indexOf("?");
    const rawPathname = queryIdx >= 0 ? withoutHash.slice(0, queryIdx) : withoutHash;
    const search = queryIdx >= 0 ? withoutHash.slice(queryIdx) : "";
    const pathname = rawPathname || fallbackPathname;
    return {
      pathname,
      search,
      hash,
      href: `${pathname}${search}${hash}`,
    };
  }

  if (to && typeof to === "object") {
    const pathname =
      typeof to.pathname === "string" && to.pathname ? to.pathname : fallbackPathname;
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

  return { pathname: fallbackPathname, search: "", hash: "", href: fallbackPathname };
}

/**
 * Chuyển đổi mọi dạng tham số của `setSearchParams` (URLSearchParams, string, entries, plain object)
 * sang đối tượng `URLSearchParams` chuẩn.
 */
export function toUrlSearchParams(init) {
  if (init instanceof URLSearchParams) {
    return new URLSearchParams(init);
  }
  if (typeof init === "string" || Array.isArray(init)) {
    return new URLSearchParams(init);
  }
  if (init && typeof init === "object") {
    const params = new URLSearchParams();
    for (const [key, val] of Object.entries(init)) {
      if (val === undefined || val === null) continue;
      if (Array.isArray(val)) {
        for (const item of val) {
          if (item !== undefined && item !== null) {
            params.append(key, String(item));
          }
        }
      } else {
        params.set(key, String(val));
      }
    }
    return params;
  }
  return new URLSearchParams();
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

  // Không đọc sessionStorage trong pha hydrate đầu tiên để đảm bảo khớp 100% với HTML SSR
  if (typeof window !== "undefined" && window.__LPT_HYDRATED__) {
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
 * Thẻ liên kết chuẩn cho Chặng 5.4+:
 * - Trong Next.js App Router: render `<Link>` gốc của `next/link` (hỗ trợ prefetch & RSC navigation),
 *   đồng thời lưu `state` (nếu có) qua `stashNavigationState` mà không rò prop lạ xuống thẻ `<a>`.
 * - Trong môi trường unit test `<MemoryRouter>`: fallback mượt về `<Link>` của `react-router-dom`.
 */
export const AppLink = forwardRef(function AppLink(
  { to, href, replace = false, prefetch, state, onClick, children, ...rest },
  ref
) {
  const nextCtx = useContext(NextNavContext);
  const routerNavCtx = useContext(UNSAFE_NavigationContext);
  const target = href ?? to ?? "/";

  if (nextCtx?.isNext && nextCtx.LinkComponent) {
    const NextLink = nextCtx.LinkComponent;
    const normalizedHref =
      typeof target === "string"
        ? target
        : parseHrefParts(target, nextCtx.pathname || "/").href;

    const handleNextClick =
      state || onClick
        ? (event) => {
            if (state && typeof state === "object") {
              stashNavigationState(normalizedHref, state);
            }
            onClick?.(event);
          }
        : undefined;

    return (
      <NextLink
        ref={ref}
        href={normalizedHref}
        replace={replace}
        prefetch={prefetch}
        onClick={handleNextClick}
        {...rest}
      >
        {children}
      </NextLink>
    );
  }

  if (!routerNavCtx) {
    const fallbackHref = typeof target === "string" ? target : parseHrefParts(target, "/").href;
    return (
      <a ref={ref} href={fallbackHref} onClick={onClick} {...rest}>
        {children}
      </a>
    );
  }

  return (
    <RouterLink
      ref={ref}
      to={target}
      replace={replace}
      state={state}
      onClick={onClick}
      {...rest}
    >
      {children}
    </RouterLink>
  );
});

/**
 * NavLink tương thích song song Next.js `usePathname` và `<MemoryRouter>` unit tests.
 */
export const AppNavLink = forwardRef(function AppNavLink(
  { to, href, end = false, className, state, onClick, children, ...rest },
  ref
) {
  const nextCtx = useContext(NextNavContext);
  const target = href ?? to ?? "/";

  if (nextCtx?.isNext && nextCtx.LinkComponent) {
    const NextLink = nextCtx.LinkComponent;
    const currentPath = nextCtx.pathname || "/";
    const { pathname: targetPath, href: normalizedHref } = parseHrefParts(target, currentPath);
    const isActive = end
      ? currentPath === targetPath
      : currentPath === targetPath ||
        (targetPath !== "/" && currentPath.startsWith(`${targetPath}/`));

    const resolvedClassName =
      typeof className === "function" ? className({ isActive, isPending: false }) : className;

    const handleNextClick =
      state || onClick
        ? (event) => {
            if (state && typeof state === "object") {
              stashNavigationState(normalizedHref, state);
            }
            onClick?.(event);
          }
        : undefined;

    return (
      <NextLink
        ref={ref}
        href={normalizedHref}
        aria-current={isActive ? "page" : undefined}
        className={resolvedClassName}
        onClick={handleNextClick}
        {...rest}
      >
        {typeof children === "function" ? children({ isActive, isPending: false }) : children}
      </NextLink>
    );
  }

  return (
    <RouterNavLink
      ref={ref}
      to={target}
      end={end}
      className={className}
      state={state}
      onClick={onClick}
      {...rest}
    >
      {children}
    </RouterNavLink>
  );
});

/**
 * Chỉ đọc `pathname` — an toàn tuyệt đối ngoài `<Suspense>` trên Next.js App Router
 * để các trang như `/` giữ nguyên trạng thái SSR/static sạch.
 */
export function useAppPathname() {
  const nextCtx = useContext(NextNavContext);
  const routerLocCtx = useContext(UNSAFE_LocationContext);

  if (nextCtx?.isNext) {
    return nextCtx.pathname || "/";
  }
  return routerLocCtx?.location?.pathname || "/";
}

export function useAppLocation() {
  const nextCtx = useContext(NextNavContext);
  const routerLocCtx = useContext(UNSAFE_LocationContext);

  const isNext = Boolean(nextCtx?.isNext);
  const pathname = isNext
    ? nextCtx.pathname || "/"
    : routerLocCtx?.location?.pathname || "/";
  const search = isNext
    ? nextCtx.search || ""
    : routerLocCtx?.location?.search || "";
  const hash = isNext ? "" : routerLocCtx?.location?.hash || "";
  const routerLocation = routerLocCtx?.location || null;

  return useMemo(() => {
    if (isNext) {
      return {
        pathname,
        search,
        hash: "",
        state: peekNavigationState(pathname),
        key: `${pathname}${search}`,
      };
    }

    if (routerLocation) {
      return routerLocation;
    }

    return {
      pathname,
      search,
      hash,
      state: null,
      key: "default",
    };
  }, [isNext, pathname, search, hash, routerLocation]);
}

export function useAppNavigate() {
  const nextCtx = useContext(NextNavContext);
  const routerLocCtx = useContext(UNSAFE_LocationContext);
  const routerNavCtx = useContext(UNSAFE_NavigationContext);

  const currentPathname = nextCtx?.isNext
    ? nextCtx.pathname || "/"
    : routerLocCtx?.location?.pathname || "/";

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
        routerNavCtx?.navigator?.go?.(to);
        return;
      }

      const { href } = parseHrefParts(to, currentPathname);

      if (nextCtx?.isNext) {
        if (options?.state && typeof options.state === "object") {
          stashNavigationState(href, options.state);
        }
        const nextOpts =
          typeof options?.scroll === "boolean" ? { scroll: options.scroll } : undefined;
        if (options?.replace) {
          nextCtx.replace?.(href, nextOpts);
        } else {
          nextCtx.push?.(href, nextOpts);
        }
        return;
      }

      const navigator = routerNavCtx?.navigator;
      if (navigator) {
        if (options?.replace) {
          navigator.replace(href, options?.state);
        } else {
          navigator.push(href, options?.state);
        }
      }
    },
    [nextCtx, currentPathname, routerNavCtx]
  );
}

export function useAppSearchParams(defaultInit) {
  const nextCtx = useContext(NextNavContext);
  const routerLocCtx = useContext(UNSAFE_LocationContext);
  const routerNavCtx = useContext(UNSAFE_NavigationContext);

  const rawSearch = nextCtx?.isNext
    ? nextCtx.search || ""
    : routerLocCtx?.location?.search || "";

  const currentPathname = nextCtx?.isNext
    ? nextCtx.pathname || "/"
    : routerLocCtx?.location?.pathname || "/";

  const defaultSearchStr = useMemo(
    () => (defaultInit ? toUrlSearchParams(defaultInit).toString() : ""),
    [defaultInit]
  );

  const searchParams = useMemo(() => {
    const cleanRaw = rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch;
    return new URLSearchParams(cleanRaw || defaultSearchStr);
  }, [rawSearch, defaultSearchStr]);

  const setSearchParams = useCallback(
    (nextInit, navigateOptions = {}) => {
      const baseClean = rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch;
      const baseParams = new URLSearchParams(baseClean || defaultSearchStr);
      const resolvedParams =
        typeof nextInit === "function"
          ? toUrlSearchParams(nextInit(baseParams))
          : toUrlSearchParams(nextInit);

      const qs = resolvedParams.toString();
      const nextHref = `${currentPathname}${qs ? `?${qs}` : ""}`;

      if (nextCtx?.isNext) {
        if (navigateOptions?.state && typeof navigateOptions.state === "object") {
          stashNavigationState(nextHref, navigateOptions.state);
        }
        const nextOpts = { scroll: navigateOptions?.scroll ?? false };
        if (navigateOptions?.replace) {
          nextCtx.replace?.(nextHref, nextOpts);
        } else {
          nextCtx.push?.(nextHref, nextOpts);
        }
        return;
      }

      const navigator = routerNavCtx?.navigator;
      if (navigator) {
        if (navigateOptions?.replace) {
          navigator.replace(nextHref, navigateOptions?.state);
        } else {
          navigator.push(nextHref, navigateOptions?.state);
        }
      }
    },
    [rawSearch, defaultSearchStr, currentPathname, nextCtx, routerNavCtx]
  );

  return [searchParams, setSearchParams];
}
