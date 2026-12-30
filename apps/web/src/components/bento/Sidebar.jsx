"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AppLink as Link, useAppPathname } from "@/lib/navigation.jsx";
import { useTheme } from "@/hooks/useTheme.js";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";

export const DEFAULT_SIDEBAR_ITEMS = [
  {
    key: "home",
    to: "/",
    end: true,
    label: "Trang chủ",
    title: "Trang chủ — Tổng quan Lịch Vạn Niên",
    iconMod: "home",
    subItems: [
      { key: "home-overview", to: "/", end: true, label: "Tổng quan Lịch Vạn Niên" },
      { key: "home-profile", to: "/ho-so", label: "Hồ sơ Bản mệnh" },
    ],
  },
  {
    key: "calendar",
    to: "/lich-ngay",
    matchPrefixes: [
      "/lich-ngay",
      "/dong-ho",
      "/lich-tuan",
      "/lich-thang",
      "/lich-nam",
      "/ngay-le",
      "/dung-su",
    ],
    label: "Lịch",
    title: "Lịch Vạn Niên (Ngày, Giờ, Tuần, Tháng, Năm, Lễ Tết & Dụng Sự)",
    iconMod: "calendar",
    subItems: [
      { key: "cal-day", to: "/lich-ngay", label: "Lịch Ngày" },
      { key: "cal-clock", to: "/dong-ho", label: "Đồng Hồ & Giờ" },
      { key: "cal-week", to: "/lich-tuan", label: "Lịch Tuần" },
      { key: "cal-month", to: "/lich-thang", label: "Lịch Tháng" },
      { key: "cal-year", to: "/lich-nam", label: "Lịch Năm" },
      { key: "cal-festival", to: "/ngay-le", label: "Ngày Lễ" },
      { key: "cal-dungsu", to: "/dung-su", label: "Lịch Dụng Sự" },
    ],
  },
  {
    key: "menhly",
    to: "/bat-tu",
    matchPrefixes: ["/bat-tu", "/tu-vi", "/hop-tuoi", "/ho-so"],
    label: "Mệnh lý",
    title: "Mệnh Lý (Lá Số Bát Tự, Hồ Sơ Bản Mệnh, Tử Vi & Hợp Tuổi)",
    iconMod: "menhly",
    hasSeparator: true,
    subItems: [
      { key: "ml-bazi", to: "/bat-tu", label: "Lá Số Bát Tự" },
      { key: "ml-profile", to: "/ho-so", label: "Hồ Sơ Bản Mệnh" },
      { key: "ml-tuvi", to: "/tu-vi", label: "Tử Vi Nam Phái" },
      { key: "ml-xemtuoi", to: "/hop-tuoi", label: "Hợp Tuổi" },
    ],
  },
  {
    key: "phongthuy",
    to: "/phi-tinh",
    matchPrefixes: ["/phi-tinh", "/ky-mon", "/phong-thuy-sim", "/bat-trach"],
    label: "Phong thủy",
    title: "Phong Thủy (Phi Tinh Vận 9, Kỳ Môn, Phong Thủy SIM & Hướng Nhà Bát Trạch)",
    iconMod: "phongthuy",
    subItems: [
      { key: "pt-phitinh", to: "/phi-tinh", label: "Huyền Không Phi Tinh" },
      { key: "pt-kymon", to: "/ky-mon", label: "Kỳ Môn Độn Giáp" },
      { key: "pt-sim", to: "/phong-thuy-sim", label: "Phong Thủy SIM" },
      { key: "pt-battrach", to: "/bat-trach", label: "Hướng Nhà & Bát Trạch" },
    ],
  },
  {
    key: "vanhan",
    to: "/sao-han",
    matchPrefixes: ["/sao-han", "/xong-dat", "/van-khan", "/danh-nhan"],
    label: "Sao hạn",
    title: "Sao Hạn, Tuổi Xông Đất, Văn Khấn & Danh Nhân",
    iconMod: "vanhan",
    subItems: [
      { key: "vh-saohan", to: "/sao-han", label: "Xem Sao Hạn" },
      { key: "vh-xongdat", to: "/xong-dat", label: "Tuổi Xông Đất" },
      { key: "vh-vankhan", to: "/van-khan", label: "Văn Khấn" },
      { key: "vh-danhnhan", to: "/danh-nhan", label: "Danh Nhân & Sử Việt" },
    ],
  },
  {
    key: "utilities",
    to: "/tien-ich",
    matchPrefixes: ["/tien-ich", "/kinh-dich"],
    label: "Tiện ích",
    title: "Tiện Ích Vạn Niên & Cổ Học (Trung Tâm Tiện Ích, 64 Quẻ Kinh Dịch)",
    iconMod: "utilities",
    hasSeparator: true,
    subItems: [
      { key: "ut-hub", to: "/tien-ich", end: true, label: "Trung tâm Tiện ích" },
      { key: "ut-kinhdich", to: "/kinh-dich", label: "64 Quẻ Kinh Dịch" },
    ],
  },
];

function isSidebarItemActive(item, currentPath) {
  if (!currentPath || !item) return false;
  if (item.end) {
    return currentPath === item.to;
  }
  if (Array.isArray(item.matchPrefixes) && item.matchPrefixes.length > 0) {
    return item.matchPrefixes.some(
      (prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`)
    );
  }
  if (!item.to) return false;
  return (
    currentPath === item.to ||
    (item.to !== "/" && currentPath.startsWith(`${item.to}/`))
  );
}

const SIDEBAR_SUBMENU_STYLES = `
  button.sidebar__link {
    border: 0;
    background: transparent;
    padding: 0;
    cursor: pointer;
    font: inherit;
    text-align: left;
  }

  @media (min-width: 768px) {
    .sidebar {
      overflow: visible !important;
    }
    .sidebar__nav,
    .sidebar__list {
      overflow: visible !important;
    }
    .sidebar__item--has-sub {
      position: relative;
    }
    .sidebar__item--has-sub > .sidebar__link > .sidebar__tooltip {
      display: none !important;
    }
    .sidebar__chevron {
      display: none !important;
    }
    .sidebar__submenu {
      position: absolute;
      left: calc(100% + 1.2rem);
      top: 50%;
      transform: translateY(-50%) translateX(-0.6rem);
      min-width: 27.6rem;
      width: max-content;
      max-width: min(32rem, calc(100vw - 9.6rem));
      padding: 1rem;
      border-radius: 1.6rem;
      border: 1px solid var(--border-color, rgba(120, 120, 128, 0.22));
      background: var(--bg-card, var(--bg-surface, #ffffff));
      box-shadow: 0 16px 38px rgba(15, 23, 42, 0.16);
      opacity: 0;
      visibility: hidden;
      pointer-events: none;
      transition: opacity 0.16s ease, transform 0.16s ease, visibility 0.16s ease;
      z-index: 1200;
    }
    .sidebar__submenu::before {
      content: "";
      position: absolute;
      top: 0;
      bottom: 0;
      left: -1.6rem;
      width: 1.6rem;
    }
    .sidebar__item--align-top > .sidebar__submenu {
      top: -0.4rem;
      transform: translateX(-0.6rem);
    }
    .sidebar__item--align-bottom > .sidebar__submenu {
      top: auto;
      bottom: -0.4rem;
      transform: translateX(-0.6rem);
    }
    .sidebar__item--has-sub.is-flyout-open > .sidebar__submenu {
      opacity: 1;
      visibility: visible;
      pointer-events: auto;
      transform: translateY(-50%) translateX(0);
    }
    .sidebar__item--align-top.is-flyout-open > .sidebar__submenu,
    .sidebar__item--align-bottom.is-flyout-open > .sidebar__submenu {
      transform: translateX(0);
    }
    .sidebar__sublink {
      white-space: nowrap;
    }
  }

  .sidebar__submenu-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.4rem 0.8rem 0.7rem;
    margin-bottom: 0.4rem;
    border-bottom: 1px solid var(--border-color, rgba(120, 120, 128, 0.16));
    font-size: 1.15rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--text-muted, #64748b);
  }
  .sidebar__sublist {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .sidebar__sublink {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.8rem;
    width: 100%;
    padding: 0.75rem 1rem;
    border-radius: 1rem;
    font-size: 1.35rem;
    font-weight: 500;
    line-height: 1.35;
    color: var(--text-primary, #0f172a);
    text-decoration: none;
    transition: background-color 0.14s ease, color 0.14s ease;
  }
  :where([data-color-mode="dark"], [data-theme="dark"]) .sidebar__sublink {
    color: var(--text-color, #f1f5f9);
  }
  @media (prefers-color-scheme: dark) {
    :where(:root:not([data-color-mode="light"])) .sidebar__sublink {
      color: var(--text-color, #f1f5f9);
    }
  }
  a.sidebar__sublink:hover,
  a.sidebar__sublink:focus-visible {
    background: var(--bg-surface, rgba(120, 120, 128, 0.1));
    color: var(--accent-color, var(--primary-color, #b45309));
  }
  .sidebar__sublink--active {
    background: var(--bg-surface, rgba(120, 120, 128, 0.14));
    color: var(--accent-color, var(--primary-color, #b45309));
    font-weight: 700;
  }
  .sidebar__sublink--soon {
    color: var(--text-muted, #64748b);
    cursor: default;
    opacity: 0.82;
  }
  .sidebar__soon-badge {
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    padding: 0.12rem 0.58rem;
    border-radius: 99.9rem;
    border: 1px solid var(--border-color, rgba(120, 120, 128, 0.24));
    background: var(--bg-surface, rgba(120, 120, 128, 0.08));
    font-size: 1.02rem;
    font-weight: 700;
    white-space: nowrap;
    color: var(--text-muted, #64748b);
  }

  @media (max-width: 767.98px) {
    .sidebar__item--has-sub {
      display: flex;
      flex-direction: column;
      align-items: stretch;
    }
    .sidebar__item--has-sub > .sidebar__link {
      position: relative;
      width: 100%;
    }
    button.sidebar__link {
      padding: 0 1.4rem;
    }
    .sidebar__chevron {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 1.2rem;
      opacity: 0.72;
      transition: transform 0.18s ease;
    }
    .sidebar__item--has-sub.is-mobile-expanded .sidebar__chevron {
      transform: rotate(90deg);
    }
    .sidebar__submenu {
      display: none;
      margin: 0.35rem 0 0.5rem 1.2rem;
      padding: 0.35rem 0 0.35rem 1rem;
      border-left: 2px solid var(--border-color, rgba(120, 120, 128, 0.22));
    }
    .sidebar__item--has-sub.is-mobile-expanded > .sidebar__submenu {
      display: block;
    }
    .sidebar__submenu-head {
      display: none;
    }
    .sidebar__sublink {
      padding: 0.7rem 0.9rem;
      font-size: 1.35rem;
    }
  }
`;

/**
 * Sidebar — Thanh Dock 6 trụ cột nổi dọc bên trái trên Desktop (>= 768px) & Ngăn kéo Drawer trên Mobile (< 768px).
 * - Khớp 1:1 với `E:\lichphongthuy2\assets\js\sidebar.js` & `styles/layout/_sidebar.scss`.
 * - Hỗ trợ Flyout Submenu khi rê chuột/focus/chạm trên Desktop và Accordion Submenu trong ngăn kéo Mobile.
 */
export function Sidebar({
  id = "calendar-sidebar",
  isOpen = false,
  onClose,
  items = DEFAULT_SIDEBAR_ITEMS,
  onOpenConverter,
  onQuickAction,
  className = "",
}) {
  const pathname = useAppPathname();
  const sidebarRef = useRef(null);
  const prevPathRef = useRef(pathname);

  const activeGroupKey = useMemo(() => {
    const matched = items.find((item) => isSidebarItemActive(item, pathname));
    return matched?.key || "home";
  }, [items, pathname]);

  const [openFlyoutKey, setOpenFlyoutKey] = useState(null);
  const [pinnedFlyoutKey, setPinnedFlyoutKey] = useState(null);
  const [mobileExpandedKey, setMobileExpandedKey] = useState(activeGroupKey);

  const { theme, setTheme, colorMode, setColorMode, elements, colorModes } = useTheme();
  const handleConverterTrigger = onOpenConverter || onQuickAction;

  useEffect(() => {
    setMobileExpandedKey(activeGroupKey);
    setOpenFlyoutKey(null);
    setPinnedFlyoutKey(null);
  }, [activeGroupKey, pathname]);

  // Đóng ngăn kéo mobile tự động khi người dùng chuyển route
  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      if (isOpen) {
        onClose?.();
      }
    }
  }, [pathname, isOpen, onClose]);

  // Đóng flyout desktop khi bấm ra ngoài hoặc nhấn Escape
  useEffect(() => {
    if (!openFlyoutKey && !pinnedFlyoutKey) return undefined;
    if (typeof document === "undefined") return undefined;

    const handlePointerDown = (event) => {
      if (sidebarRef.current && !sidebarRef.current.contains(event.target)) {
        setOpenFlyoutKey(null);
        setPinnedFlyoutKey(null);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpenFlyoutKey(null);
        setPinnedFlyoutKey(null);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openFlyoutKey, pinnedFlyoutKey]);

  // Đo đạc tọa độ Desktop `--sidebar-left` & `has-sidebar-inset` khớp 1:1 với `sidebar.js` bản gốc
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return undefined;

    const rootHtml = document.documentElement;
    let rafId = 0;

    const syncDesktopSidebarPosition = () => {
      const vw = window.innerWidth;
      if (vw < 768) {
        rootHtml.classList.remove("has-sidebar-inset", "is-sidebar-booting");
        rootHtml.style.removeProperty("--sidebar-left");
        return;
      }

      const containerSelectors = [
        ".header__container",
        "main > .container",
        "main .container",
        ".footer > .container",
      ];
      const containers = [];
      const seen = new Set();

      for (const sel of containerSelectors) {
        const el = document.querySelector(sel);
        if (!el || seen.has(el)) continue;
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const rect = el.getBoundingClientRect();
        if (rect.width < 320) continue;
        seen.add(el);
        containers.push({ el, style, rect });
      }

      if (!containers.length) {
        const needsFallbackInset = vw < 1360;
        rootHtml.classList.toggle("has-sidebar-inset", needsFallbackInset);
        return;
      }

      const sidebarWidth = sidebarRef.current
        ? Math.round(sidebarRef.current.getBoundingClientRect().width) || 56
        : 56;
      const gapToMain = 14;
      const hasInsetNow = rootHtml.classList.contains("has-sidebar-inset");
      const insetPx = hasInsetNow ? 74 : 0;

      let widestNaturalW = 0;
      for (const entry of containers) {
        const rawMaxW = String(entry.style.maxWidth || "").trim();
        let naturalW = Math.min(Math.round(entry.rect.width) + insetPx, vw);
        if (/^\d+(?:\.\d+)?px$/i.test(rawMaxW)) {
          const parsed = Number.parseFloat(rawMaxW);
          if (Number.isFinite(parsed) && parsed > 320) {
            naturalW = Math.min(parsed, vw);
          }
        }
        if (naturalW > widestNaturalW) {
          widestNaturalW = naturalW;
        }
      }

      const naturalLeft = Math.max(0, (vw - widestNaturalW) / 2);
      let needsInset = naturalLeft < sidebarWidth + gapToMain + 12;
      if (rootHtml.classList.contains("has-sidebar-inset") !== needsInset) {
        rootHtml.classList.toggle("has-sidebar-inset", needsInset);
      }

      const freshLefts = containers
        .map((c) => c.el.getBoundingClientRect())
        .filter((r) => r.width >= 320)
        .map((r) => r.left);
      const minContainerLeft = freshLefts.length ? Math.min(...freshLefts) : naturalLeft;

      let sidebarLeft = needsInset ? 12 : Math.round(naturalLeft - sidebarWidth - gapToMain);
      if (!needsInset) {
        const maxSafeLeft = Math.round(minContainerLeft - sidebarWidth - gapToMain);
        if (maxSafeLeft < 12) {
          needsInset = true;
          rootHtml.classList.add("has-sidebar-inset");
          sidebarLeft = 12;
        } else {
          sidebarLeft = Math.min(sidebarLeft, maxSafeLeft);
        }
      }

      rootHtml.style.setProperty("--sidebar-left", `${Math.max(12, sidebarLeft)}px`);
    };

    const scheduleSync = () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncDesktopSidebarPosition();
      });
    };

    syncDesktopSidebarPosition();
    const readyRafId = window.requestAnimationFrame(() => {
      rootHtml.classList.add("is-sidebar-ready");
    });

    window.addEventListener("resize", scheduleSync);
    const resizeObserver =
      typeof ResizeObserver === "function" ? new ResizeObserver(scheduleSync) : null;
    resizeObserver?.observe(rootHtml);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.cancelAnimationFrame(readyRafId);
      window.removeEventListener("resize", scheduleSync);
      resizeObserver?.disconnect();
      rootHtml.classList.remove("has-sidebar-inset");
      rootHtml.style.removeProperty("--sidebar-left");
    };
  }, [pathname]);

  useDismissibleLayer({
    open: isOpen,
    onClose,
    containerRef: sidebarRef,
    closeOnEsc: true,
    closeOnOutsideClick: false,
    trapFocus: true,
    restoreFocus: true,
    htmlLockClass: "is-mobile-overlay-open",
    lockOnlyBelowPx: 768,
  });

  const asideClasses = ["sidebar", isOpen ? "is-open" : "", className]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: SIDEBAR_SUBMENU_STYLES }} />
      <aside
        id={id}
        ref={sidebarRef}
        className={asideClasses}
        aria-label="Thanh điều hướng chính"
      >
        <nav className="sidebar__nav" aria-label="Danh mục tính năng">
          <ul className="sidebar__list">
            {items.map((item, idx) => {
              const isActive = isSidebarItemActive(item, pathname);
              const subItems = Array.isArray(item.subItems) ? item.subItems : [];
              const hasSub = subItems.length > 0;
              const isFlyoutOpen = openFlyoutKey === item.key;
              const isMobileExpanded = mobileExpandedKey === item.key;
              const alignClass =
                idx === 0
                  ? "sidebar__item--align-top"
                  : idx >= items.length - 2
                    ? "sidebar__item--align-bottom"
                    : "";

              const liClassName = [
                "sidebar__item",
                item.hasSeparator ? "sidebar__item--sep" : "",
                hasSub ? "sidebar__item--has-sub" : "",
                alignClass,
                isFlyoutOpen ? "is-flyout-open" : "",
                isMobileExpanded ? "is-mobile-expanded" : "",
              ]
                .filter(Boolean)
                .join(" ");

              const isSubmenuTriggerOnly = hasSub && (Boolean(item.submenuOnly) || !item.to);
              const triggerContent = (
                <>
                  <i
                    className={`sidebar__ico sidebar__ico--${item.iconMod || "home"}`}
                    aria-hidden="true"
                  />
                  <span className="sidebar__tooltip">{item.label}</span>
                  {hasSub ? (
                    <span className="sidebar__chevron" aria-hidden="true">
                      <i className="ui-ico ui-ico--chev-right" aria-hidden="true" />
                    </span>
                  ) : null}
                </>
              );

              return (
                <li
                  key={item.key || item.to}
                  className={liClassName}
                  onMouseEnter={() => {
                    if (hasSub && typeof window !== "undefined" && window.innerWidth >= 768) {
                      if (pinnedFlyoutKey && pinnedFlyoutKey !== item.key) {
                        setPinnedFlyoutKey(null);
                      }
                      setOpenFlyoutKey(item.key);
                    }
                  }}
                  onMouseLeave={() => {
                    if (hasSub && typeof window !== "undefined" && window.innerWidth >= 768) {
                      if (pinnedFlyoutKey === item.key) return;
                      setOpenFlyoutKey((prev) => (prev === item.key ? null : prev));
                    }
                  }}
                  onFocus={() => {
                    if (hasSub && typeof window !== "undefined" && window.innerWidth >= 768) {
                      setOpenFlyoutKey(item.key);
                    }
                  }}
                  onBlur={(event) => {
                    if (
                      hasSub &&
                      !event.currentTarget.contains(event.relatedTarget) &&
                      typeof window !== "undefined" &&
                      window.innerWidth >= 768
                    ) {
                      if (pinnedFlyoutKey === item.key) {
                        setPinnedFlyoutKey(null);
                      }
                      setOpenFlyoutKey((prev) => (prev === item.key ? null : prev));
                    }
                  }}
                >
                  {isSubmenuTriggerOnly ? (
                    <button
                      type="button"
                      data-nav-group={item.key}
                      aria-label={item.label}
                      aria-haspopup="true"
                      aria-expanded={isOpen ? isMobileExpanded : isFlyoutOpen}
                      title={item.title || item.label}
                      className={`sidebar__link${isActive ? " sidebar__link--active" : ""}`}
                      onClick={() => {
                        if (typeof window !== "undefined" && window.innerWidth < 768) {
                          setMobileExpandedKey((prev) =>
                            prev === item.key ? null : item.key
                          );
                          return;
                        }
                        if (pinnedFlyoutKey === item.key) {
                          setPinnedFlyoutKey(null);
                          setOpenFlyoutKey(null);
                        } else {
                          setPinnedFlyoutKey(item.key);
                          setOpenFlyoutKey(item.key);
                        }
                      }}
                    >
                      {triggerContent}
                    </button>
                  ) : (
                    <Link
                      to={item.to}
                      data-nav-group={item.key}
                      aria-label={item.label}
                      aria-current={isActive ? "page" : undefined}
                      aria-haspopup={hasSub ? "true" : undefined}
                      aria-expanded={
                        hasSub ? (isOpen ? isMobileExpanded : isFlyoutOpen) : undefined
                      }
                      title={item.title || item.label}
                      className={`sidebar__link${isActive ? " sidebar__link--active" : ""}`}
                      onClick={(event) => {
                        if (hasSub && typeof window !== "undefined") {
                          if (window.innerWidth < 768) {
                            event.preventDefault();
                            setMobileExpandedKey((prev) =>
                              prev === item.key ? null : item.key
                            );
                            return;
                          }
                          const isTouchDesktop =
                            window.matchMedia?.("(hover: none)")?.matches ?? false;
                          if (isTouchDesktop && openFlyoutKey !== item.key) {
                            event.preventDefault();
                            setOpenFlyoutKey(item.key);
                            return;
                          }
                        }
                        setOpenFlyoutKey(null);
                        setPinnedFlyoutKey(null);
                        if (isOpen) {
                          onClose?.();
                        }
                      }}
                    >
                      {triggerContent}
                    </Link>
                  )}

                  {hasSub ? (
                    <div
                      className="sidebar__submenu"
                      aria-label={`Danh mục con ${item.label}`}
                    >
                      <div className="sidebar__submenu-head">
                        <span>{item.label}</span>
                      </div>
                      <ul className="sidebar__sublist">
                        {subItems.map((sub) => {
                          if (sub.comingSoon || !sub.to) {
                            return (
                              <li key={sub.key || sub.label} className="sidebar__subitem">
                                <span
                                  className="sidebar__sublink sidebar__sublink--soon"
                                  aria-disabled="true"
                                  title="Tính năng đang hoàn thiện"
                                >
                                  <span>{sub.label}</span>
                                  <small className="sidebar__soon-badge">Sắp có</small>
                                </span>
                              </li>
                            );
                          }

                          const isSubActive = isSidebarItemActive(sub, pathname);
                          return (
                            <li key={sub.key || sub.to} className="sidebar__subitem">
                              <Link
                                to={sub.to}
                                aria-current={isSubActive ? "page" : undefined}
                                className={`sidebar__sublink${
                                  isSubActive ? " sidebar__sublink--active" : ""
                                }`}
                                onClick={() => {
                                  setOpenFlyoutKey(null);
                                  setPinnedFlyoutKey(null);
                                  if (isOpen) {
                                    onClose?.();
                                  }
                                }}
                              >
                                <span>{sub.label}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Tiện ích gom từ Header xuống ngăn kéo Mobile (< 768px) */}
        <div className="sidebar__mobile-tools" aria-label="Tiện ích nhanh trên di động">
          {handleConverterTrigger ? (
            <button
              type="button"
              className="sidebar__mobile-action"
              data-sidebar-action="open-converter"
              aria-controls="converter-modal"
              onClick={() => {
                onClose?.();
                handleConverterTrigger();
              }}
            >
              <img
                src="/assets/icons/sparkle.svg"
                alt=""
                aria-hidden="true"
                className="sidebar__mobile-action-icon"
              />
              <span>
                Đổi Ngày Âm <i className="ui-ico ui-ico--swap" aria-hidden="true" /> Dương
              </span>
            </button>
          ) : null}

          <div className="sidebar__mobile-section">
            <span className="sidebar__mobile-label">Giao diện Ngũ Hành</span>
            <div
              className="sidebar__mobile-themes"
              role="group"
              aria-label="Chọn 5 bản mệnh Ngũ Hành"
            >
              {elements.map((el) => {
                const isActive = el.key === theme;
                return (
                  <button
                    key={el.key}
                    type="button"
                    data-sidebar-theme={el.key}
                    aria-pressed={isActive}
                    title={el.label}
                    className={`sidebar__mobile-theme-btn${isActive ? " is-active" : ""}`}
                    onClick={() => setTheme(el.key)}
                  >
                    <img src={el.icon} alt="" aria-hidden="true" />
                    <span>{el.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sidebar__mobile-section">
            <span className="sidebar__mobile-label">Chế độ hiển thị</span>
            <div
              className="sidebar__mobile-langs"
              role="group"
              aria-label="Chọn chế độ hiển thị Sáng hoặc Tối"
            >
              {colorModes.map((modeItem) => {
                const isActive = modeItem.key === colorMode;
                return (
                  <button
                    key={modeItem.key}
                    type="button"
                    aria-pressed={isActive}
                    className={`sidebar__mobile-lang-btn${isActive ? " is-active" : ""}`}
                    onClick={() => setColorMode(modeItem.key)}
                  >
                    {modeItem.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>

      <div
        id="sidebar-backdrop"
        className={`sidebar-backdrop${isOpen ? " is-active" : ""}`}
        aria-hidden="true"
        onClick={() => onClose?.()}
      />
    </>
  );
}

export default Sidebar;
