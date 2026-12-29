"use client";

import { useEffect, useRef } from "react";
import { AppNavLink as NavLink, useAppPathname } from "@/lib/navigation.jsx";
import { useTheme } from "@/hooks/useTheme.js";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";

export const DEFAULT_SIDEBAR_ITEMS = [
  {
    key: "home",
    to: "/",
    end: true,
    label: "Lịch Hôm Nay",
    iconMod: "home",
  },
  {
    key: "sim",
    to: "/phong-thuy-sim",
    label: "Phong Thủy SIM",
    iconMod: "utilities",
  },
  {
    key: "kymon",
    to: "/ky-mon",
    label: "Kỳ Môn Độn Giáp",
    iconMod: "menhly",
  },
  {
    key: "phitinh",
    to: "/phi-tinh",
    label: "Huyền Không Phi Tinh",
    iconMod: "phongthuy",
  },
  {
    key: "lich-thang",
    to: "/lich-thang",
    label: "Lịch Tháng Âm Dương",
    iconMod: "calendar",
  },
  {
    key: "lich-ngay",
    to: "/lich-ngay",
    label: "Lịch Ngày Chi Tiết",
    iconMod: "calendar",
  },
  {
    key: "kinh-dich",
    to: "/kinh-dich",
    label: "64 Quẻ Kinh Dịch",
    iconMod: "menhly",
  },
  {
    key: "van-khan",
    to: "/van-khan",
    label: "Văn Khấn Cổ Truyền",
    iconMod: "vanhan",
  },
  {
    key: "danh-nhan",
    to: "/danh-nhan",
    label: "Danh Nhân Lịch Sử",
    iconMod: "vanhan",
  },
  {
    key: "profile",
    to: "/ho-so",
    label: "Hồ Sơ Bản Mệnh",
    iconMod: "vanhan",
    hasSeparator: true,
  },
];

// Chiều rộng tối thiểu trên Desktop để Sidebar cố định bên trái không chèn vào `.container` (1170px + 2 * 76px)
const SIDEBAR_SAFE_VIEWPORT_WIDTH = 1360;

/**
 * Sidebar — Thanh Dock nổi dọc bên trái trên Desktop (>= 768px) & Ngăn kéo Drawer trên Mobile (< 768px).
 * - Kế thừa 100% class BEM từ `src/styles/layout/_sidebar.scss`.
 * - Tự bật `html.is-sidebar-ready` sau frame đầu để chống nháy transition 0ms.
 * - Tự căn lề `html.has-sidebar-inset` trên màn hình Desktop vừa / chia đôi cửa sổ.
 * - Ngăn kéo Mobile tích hợp sẵn bộ chọn 5 Theme Ngũ Hành & 3 chế độ Sáng/Tối/Tự động.
 */
export function Sidebar({
  id = "lpt-sidebar",
  isOpen = false,
  onClose,
  items = DEFAULT_SIDEBAR_ITEMS,
  onQuickAction,
  quickActionLabel = "Xem Âm lịch & Giờ Cát hôm nay",
  className = "",
}) {
  const pathname = useAppPathname();
  const sidebarRef = useRef(null);
  const prevPathRef = useRef(pathname);

  const { theme, setTheme, colorMode, setColorMode, elements, colorModes } = useTheme();

  // Đóng ngăn kéo mobile tự động khi người dùng chuyển route
  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      prevPathRef.current = pathname;
      if (isOpen) {
        onClose?.();
      }
    }
  }, [pathname, isOpen, onClose]);

  // Chống nháy frame đầu & tự tính toán chừa lề an toàn trên Desktop hẹp
  useEffect(() => {
    if (typeof window === "undefined" || typeof document === "undefined") return undefined;

    const rootHtml = document.documentElement;

    const syncSidebarInset = () => {
      const needsInset =
        window.innerWidth >= 768 && window.innerWidth < SIDEBAR_SAFE_VIEWPORT_WIDTH;
      rootHtml.classList.toggle("has-sidebar-inset", needsInset);
    };

    syncSidebarInset();

    const rafId = window.requestAnimationFrame(() => {
      rootHtml.classList.add("is-sidebar-ready");
    });

    window.addEventListener("resize", syncSidebarInset);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncSidebarInset);
      rootHtml.classList.remove("has-sidebar-inset");
    };
  }, []);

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
      <div
        className={`sidebar-backdrop${isOpen ? " is-active" : ""}`}
        aria-hidden="true"
        onClick={() => onClose?.()}
      />

      <aside
        id={id}
        ref={sidebarRef}
        className={asideClasses}
        aria-label="Điều hướng phân hệ Huyền học"
      >
        <nav aria-label="Danh mục chính">
          <ul className="sidebar__list">
            {items.map((item) => (
              <li
                key={item.key || item.to}
                className={item.hasSeparator ? "sidebar__item--sep" : undefined}
              >
                <NavLink
                  to={item.to}
                  end={Boolean(item.end)}
                  aria-label={item.label}
                  className={({ isActive }) =>
                    `sidebar__link${isActive ? " sidebar__link--active" : ""}`
                  }
                  onClick={() => {
                    if (isOpen) {
                      onClose?.();
                    }
                  }}
                >
                  <span
                    className={`sidebar__ico sidebar__ico--${item.iconMod || "home"}`}
                    aria-hidden="true"
                  />
                  <span className="sidebar__tooltip">{item.label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="sidebar__mobile-tools">
          {onQuickAction ? (
            <button
              type="button"
              className="sidebar__mobile-action"
              onClick={() => {
                onClose?.();
                onQuickAction();
              }}
            >
              <img
                src="/assets/icons/sparkle.svg"
                alt=""
                aria-hidden="true"
                className="sidebar__mobile-action-icon"
              />
              <span>{quickActionLabel}</span>
            </button>
          ) : null}

          <div className="sidebar__mobile-section">
            <span className="sidebar__mobile-label">5 Theme Ngũ Hành</span>
            <div
              className="sidebar__mobile-themes"
              role="group"
              aria-label="Chọn Theme Ngũ Hành trên di động"
            >
              {elements.map((el) => {
                const isActive = el.key === theme;
                return (
                  <button
                    key={el.key}
                    type="button"
                    aria-pressed={isActive}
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
            <span className="sidebar__mobile-label">Chế Độ Hiển Thị</span>
            <div
              className="sidebar__mobile-langs"
              role="group"
              aria-label="Chọn chế độ Sáng hoặc Tối"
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
    </>
  );
}

export default Sidebar;
