"use client";

import { useCallback, useRef, useState } from "react";
import UserAvatar from "@/components/common/UserAvatar.jsx";
import { useAuth } from "@/hooks/useAuth.jsx";
import { useDismissibleLayer } from "@/hooks/useDismissibleLayer.js";
import { useTheme } from "@/hooks/useTheme.js";
import { AppLink as Link, useAppNavigate as useNavigate } from "@/lib/navigation.jsx";

function AdminNavIcon({ id }) {
  switch (id) {
    case "overview":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7.5" height="7.5" rx="1.8" />
          <rect x="13.5" y="3" width="7.5" height="7.5" rx="1.8" />
          <rect x="3" y="13.5" width="7.5" height="7.5" rx="1.8" />
          <rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.8" />
        </svg>
      );
    case "users":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "cms":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="8" y1="13" x2="16" y2="13" />
          <line x1="8" y1="17" x2="13" y2="17" />
        </svg>
      );
    case "controls":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="4" y1="21" x2="4" y2="14" />
          <line x1="4" y1="10" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="16" />
          <line x1="20" y1="12" x2="20" y2="3" />
          <line x1="1" y1="14" x2="7" y2="14" />
          <line x1="9" y1="8" x2="15" y2="8" />
          <line x1="17" y1="16" x2="23" y2="16" />
        </svg>
      );
    case "audit":
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <polyline points="9 12 11 14 15 10" />
        </svg>
      );
  }
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  );
}

/**
 * AdminShell — Vỏ điều hướng Control Center chuyên dụng cho `/admin`:
 * - Desktop (>= 1024px): Sidebar trái cố định 248px (Brand + Về trang chủ + Menu dọc 5 mục + Chân tài khoản/Light-Dark/Đăng xuất).
 * - Mobile/Tablet (< 1024px): Admin Topbar sticky gọn + Slide-in Sidebar Drawer có backdrop tối nhẹ.
 */
export function AdminShell({ tabs = [], activeTab = "overview", onSelectTab, children }) {
  const navigate = useNavigate();
  const { user, userInitials, logout } = useAuth();
  const { isDark, setColorMode } = useTheme();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const sidebarRef = useRef(null);
  const menuTriggerRef = useRef(null);

  const activeTabMeta = tabs.find((tab) => tab.id === activeTab) || tabs[0] || {
    id: "overview",
    label: "Tổng quan",
  };

  const handleCloseDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  useDismissibleLayer({
    open: isDrawerOpen,
    onClose: handleCloseDrawer,
    containerRef: sidebarRef,
    triggerRef: menuTriggerRef,
    closeOnEsc: true,
    closeOnOutsideClick: false,
    trapFocus: true,
    restoreFocus: true,
    htmlLockClass: "is-mobile-overlay-open",
    lockOnlyBelowPx: 1024,
  });

  const handleSelectNav = (tabId) => {
    onSelectTab?.(tabId);
    setIsDrawerOpen(false);
  };

  const handleToggleColorMode = () => {
    setColorMode(isDark ? "light" : "dark");
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setIsDrawerOpen(false);
    try {
      await logout();
      navigate("/");
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <div
      className="admin-shell"
      data-testid="admin-shell"
      data-admin-shell="control-center"
      aria-label="Bảng điều khiển Quản trị Hệ thống"
    >
      {/* Topbar gọn cho Mobile & Tablet (< 1024px) */}
      <header className="admin-topbar" data-testid="admin-mobile-topbar">
        <button
          ref={menuTriggerRef}
          type="button"
          className="admin-topbar__icon-btn"
          data-testid="admin-mobile-menu-btn"
          aria-label={isDrawerOpen ? "Đóng menu quản trị" : "Mở menu quản trị"}
          aria-expanded={isDrawerOpen}
          aria-controls="admin-sidebar-drawer"
          onClick={() => setIsDrawerOpen((prev) => !prev)}
        >
          <MenuIcon />
        </button>

        <div className="admin-topbar__center">
          <span className="admin-topbar__kicker">Admin Console</span>
          <strong className="admin-topbar__title">{activeTabMeta.label}</strong>
        </div>

        <button
          type="button"
          className="admin-topbar__icon-btn"
          data-testid="admin-topbar-theme-btn"
          aria-label={isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
          title={isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
          onClick={handleToggleColorMode}
        >
          {isDark ? <SunIcon /> : <MoonIcon />}
        </button>
      </header>

      {/* Backdrop cho Slide-in Sidebar Drawer trên Mobile/Tablet */}
      <div
        className={`admin-shell__backdrop${isDrawerOpen ? " is-open" : ""}`}
        aria-hidden="true"
        onClick={handleCloseDrawer}
      />

      {/* Sidebar PC cố định (248px) / Slide-in Drawer Mobile (< 1024px) */}
      <aside
        ref={sidebarRef}
        id="admin-sidebar-drawer"
        className={`admin-sidebar${isDrawerOpen ? " is-open" : ""}`}
        data-testid="admin-sidebar"
        aria-label="Điều hướng Admin Console"
      >
        {/* Đầu Sidebar: Logo gọn + Admin Console + Về trang chủ */}
        <div className="admin-sidebar__head">
          <div className="admin-sidebar__brand-row">
            <div className="admin-sidebar__brand">
              <span className="admin-sidebar__logo-mark" aria-hidden="true">
                <img
                  src="/assets/icons/logo.svg"
                  alt=""
                  width="24"
                  height="24"
                  className="admin-sidebar__logo-img"
                />
              </span>
              <div className="admin-sidebar__brand-copy">
                <strong className="admin-sidebar__brand-name">Lịch Phong Thủy</strong>
                <span className="admin-sidebar__console-tag">Admin Console</span>
              </div>
            </div>

            <button
              type="button"
              className="admin-sidebar__close-btn"
              aria-label="Đóng menu quản trị"
              onClick={handleCloseDrawer}
            >
              <CloseIcon />
            </button>
          </div>

          <Link
            to="/"
            className="admin-sidebar__back-link"
            data-testid="admin-back-home"
            onClick={handleCloseDrawer}
          >
            <span aria-hidden="true">←</span>
            <span>Về trang chủ</span>
          </Link>
        </div>

        {/* Menu dọc 5 phân hệ quản trị */}
        <nav className="admin-sidebar__nav" aria-label="Phân hệ quản trị">
          <span className="admin-sidebar__section-label">Điều khiển</span>
          <div
            className="admin-sidebar__menu"
            role="tablist"
            aria-orientation="vertical"
            aria-label="Các phân hệ quản trị"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`admin-tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`admin-tabpanel-${tab.id}`}
                  data-admin-tab={tab.id}
                  className={`admin-sidebar__item${isActive ? " is-active" : ""}`}
                  onClick={() => handleSelectNav(tab.id)}
                >
                  <span className="admin-sidebar__item-icon" aria-hidden="true">
                    <AdminNavIcon id={tab.id} />
                  </span>
                  <span className="admin-sidebar__item-label">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Chân Sidebar: Tài khoản quản trị gọn + Chuyển Light/Dark + Đăng xuất */}
        <div className="admin-sidebar__foot">
          <div className="admin-sidebar__account">
            <UserAvatar
              user={user}
              initials={userInitials}
              className="admin-sidebar__avatar"
            />
            <div className="admin-sidebar__account-copy">
              <strong className="admin-sidebar__account-name">
                {user?.fullName || "Quản trị viên"}
              </strong>
              <span
                className="admin-sidebar__account-email"
                title={user?.email || ""}
              >
                {user?.email || "admin@lichphongthuy.vn"}
              </span>
            </div>
          </div>

          <div className="admin-sidebar__foot-actions">
            <button
              type="button"
              className="admin-sidebar__foot-btn"
              data-testid="admin-sidebar-theme-btn"
              onClick={handleToggleColorMode}
              aria-label={isDark ? "Chuyển sang giao diện Sáng" : "Chuyển sang giao diện Tối"}
            >
              <span className="admin-sidebar__foot-icon" aria-hidden="true">
                {isDark ? <SunIcon /> : <MoonIcon />}
              </span>
              <span>{isDark ? "Sáng" : "Tối"}</span>
            </button>

            <button
              type="button"
              className="admin-sidebar__foot-btn admin-sidebar__foot-btn--logout"
              data-testid="admin-sidebar-logout-btn"
              onClick={handleLogout}
              disabled={isLoggingOut}
            >
              <span className="admin-sidebar__foot-icon" aria-hidden="true">
                <LogoutIcon />
              </span>
              <span>{isLoggingOut ? "Đang thoát..." : "Đăng xuất"}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Vùng nội dung làm việc chính */}
      <main id="admin-main-content" className="admin-shell__main">
        <div className="admin-shell__canvas">{children}</div>
      </main>
    </div>
  );
}

export default AdminShell;
