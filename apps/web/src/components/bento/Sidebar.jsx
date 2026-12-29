"use client";

import { useEffect, useRef } from "react";
import { AppLink as Link, useAppPathname } from "@/lib/navigation.jsx";
import { useTheme } from "@/hooks/useTheme.js";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";

export const DEFAULT_SIDEBAR_ITEMS = [
  {
    key: "home",
    to: "/",
    end: true,
    label: "Trang chủ",
    title: "Trang chủ — Lịch Ngày & Tháng",
    iconMod: "home",
  },
  {
    key: "calendar",
    to: "/lich-ngay",
    matchPrefixes: ["/lich-ngay", "/lich-thang"],
    label: "Lịch",
    title: "Lịch Chi Tiết (Ngày, Tháng & Hoàng Đạo)",
    iconMod: "calendar",
  },
  {
    key: "menhly",
    to: "/ky-mon",
    matchPrefixes: ["/ky-mon"],
    label: "Mệnh lý",
    title: "Mệnh Lý & Kỳ Môn Độn Giáp",
    iconMod: "menhly",
    hasSeparator: true,
  },
  {
    key: "phongthuy",
    to: "/phi-tinh",
    matchPrefixes: ["/phi-tinh"],
    label: "Phong thủy",
    title: "Phong Thủy (Huyền Không Phi Tinh Vận 9)",
    iconMod: "phongthuy",
  },
  {
    key: "vanhan",
    to: "/van-khan",
    matchPrefixes: ["/van-khan", "/danh-nhan"],
    label: "Sao hạn",
    title: "Vận Hạn, Nghi Lễ & Văn Khấn",
    iconMod: "vanhan",
  },
  {
    key: "utilities",
    to: "/phong-thuy-sim",
    matchPrefixes: ["/phong-thuy-sim", "/kinh-dich"],
    label: "Tiện ích",
    title: "Tiện Ích Cổ Học (Phong Thủy SIM & 64 Quẻ Kinh Dịch)",
    iconMod: "utilities",
    hasSeparator: true,
  },
];

function isSidebarItemActive(item, currentPath) {
  if (!currentPath) return false;
  if (item.end) {
    return currentPath === item.to;
  }
  if (Array.isArray(item.matchPrefixes) && item.matchPrefixes.length > 0) {
    return item.matchPrefixes.some(
      (prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`)
    );
  }
  return (
    currentPath === item.to ||
    (item.to !== "/" && currentPath.startsWith(`${item.to}/`))
  );
}

/**
 * Sidebar — Thanh Dock 6 trụ cột nổi dọc bên trái trên Desktop (>= 768px) & Ngăn kéo Drawer trên Mobile (< 768px).
 * - Khớp 1:1 với `E:\lichphongthuy2\templates\sidebar.html` & `styles/layout/_sidebar.scss`.
 * - Tự căn tọa độ `--sidebar-left` ôm sát mép ngoài `.container` và bật `html.has-sidebar-inset` khi màn hình hẹp.
 * - Ngăn kéo Mobile tích hợp nút mở `ConverterModal`, 5 Theme Ngũ Hành và Chế độ hiển thị Sáng/Tối/Tự động.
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

  const { theme, setTheme, colorMode, setColorMode, elements, colorModes } = useTheme();
  const handleConverterTrigger = onOpenConverter || onQuickAction;

  // Đóng ngăn kéo mobile tự động khi người dùng chuyển route
  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      if (isOpen) {
        onClose?.();
      }
    }
  }, [pathname, isOpen, onClose]);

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
      <aside
        id={id}
        ref={sidebarRef}
        className={asideClasses}
        aria-label="Thanh điều hướng chính"
      >
        <nav className="sidebar__nav" aria-label="Danh mục tính năng">
          <ul className="sidebar__list">
            {items.map((item) => {
              const isActive = isSidebarItemActive(item, pathname);
              const liClassName = item.hasSeparator
                ? "sidebar__item sidebar__item--sep"
                : "sidebar__item";

              return (
                <li key={item.key || item.to} className={liClassName}>
                  <Link
                    to={item.to}
                    data-nav-group={item.key}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                    title={item.title || item.label}
                    className={`sidebar__link${isActive ? " sidebar__link--active" : ""}`}
                    onClick={() => {
                      if (isOpen) {
                        onClose?.();
                      }
                    }}
                  >
                    <i
                      className={`sidebar__ico sidebar__ico--${item.iconMod || "home"}`}
                      aria-hidden="true"
                    />
                    <span className="sidebar__tooltip">{item.label}</span>
                  </Link>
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
