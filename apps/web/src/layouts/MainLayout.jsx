import { Suspense } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import { useThemeContext } from "@/hooks/useThemeContext.jsx";

const PRIMARY_NAV_ITEMS = [
  { to: "/", label: "Lịch Hôm Nay", shortLabel: "Hôm nay", end: true },
  { to: "/phong-thuy-sim", label: "Phong Thủy SIM", shortLabel: "SIM" },
  { to: "/ky-mon", label: "Kỳ Môn", shortLabel: "Kỳ Môn" },
  { to: "/phi-tinh", label: "Phi Tinh", shortLabel: "Phi Tinh" },
  { to: "/ho-so", label: "Hồ Sơ", shortLabel: "Hồ sơ" },
];

export function MainLayout() {
  const location = useLocation();
  const {
    theme,
    setTheme,
    elements,
    activeElementMeta,
    activeModeMeta,
    resolvedColorMode,
    cycleColorMode,
  } = useThemeContext();

  const navClassName = ({ isActive }) =>
    `bento-topbar__nav-link${isActive ? " is-active" : ""}`;

  const dockClassName = ({ isActive }) =>
    `bento-mobile-dock__link${isActive ? " is-active" : ""}`;

  return (
    <div className="app-shell">
      <a href="#main-content" className="app-shell__skip-link">
        Chuyển tới nội dung chính
      </a>

      <header className="bento-topbar">
        <div className="container">
          <div className="bento-topbar__inner">
            <Link to="/" className="bento-topbar__brand" aria-label="Trang chủ Lịch Phong Thủy">
              <span className="bento-topbar__mark" aria-hidden="true">
                <img src="/assets/icons/ying-yang-2.svg" alt="" width="22" height="22" />
              </span>
              <span className="bento-topbar__brand-copy">
                <strong className="bento-topbar__brand-name">Lịch Phong Thủy</strong>
                <span className="bento-topbar__brand-tag">
                  {activeElementMeta.label} • Nền {resolvedColorMode === "dark" ? "Tối" : "Sáng"}
                </span>
              </span>
            </Link>

            <nav className="bento-topbar__nav" aria-label="Điều hướng chính">
              {PRIMARY_NAV_ITEMS.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={navClassName}>
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="bento-topbar__actions">
              <button
                type="button"
                className="bento-topbar__mode-btn"
                onClick={cycleColorMode}
                title="Đổi chế độ giao diện: Tự động / Sáng / Tối"
                aria-label={`Chế độ hiển thị hiện tại: ${activeModeMeta.label}. Bấm để chuyển đổi.`}
              >
                <span>Giao diện: {activeModeMeta.shortLabel}</span>
              </button>

              <Link to="/dang-nhap" className="bento-topbar__auth-link">
                Đăng nhập
              </Link>
            </div>
          </div>
        </div>
      </header>

      <main id="main-content" className="app-shell__main">
        <AppErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </AppErrorBoundary>
      </main>

      <footer className="bento-shell-footer">
        <div className="container">
          <div className="bento-shell-footer__box">
            <p className="bento-shell-footer__copy">
              <strong>Lịch Phong Thủy v2</strong> — Lõi tính toán Deterministic Ngũ Hành Lạc Thư •
              Trung lập &amp; thực dụng.
            </p>

            <div
              className="bento-shell-footer__themes"
              role="group"
              aria-label="Chọn nhanh 5 Theme Ngũ Hành"
            >
              {elements.map((el) => {
                const isActive = el.key === theme;
                return (
                  <button
                    key={el.key}
                    type="button"
                    className={`bento-surface__chip${isActive ? " is-active" : ""}`}
                    aria-pressed={isActive}
                    onClick={() => setTheme(el.key)}
                  >
                    {el.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </footer>

      <nav className="bento-mobile-dock" aria-label="Điều hướng nhanh trên di động">
        {PRIMARY_NAV_ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={dockClassName}>
            <span>{item.shortLabel}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export default MainLayout;
