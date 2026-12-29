"use client";

import { Suspense } from "react";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import { useThemeContext } from "@/hooks/useThemeContext.jsx";
import { AppLink as Link, useAppPathname } from "@/lib/navigation.jsx";

export function AuthLayout({ children }) {
  const pathname = useAppPathname();
  const {
    theme,
    setTheme,
    elements,
    resolvedColorMode,
    activeElementMeta,
    activeModeMeta,
    cycleColorMode,
  } = useThemeContext();

  return (
    <div className="auth-shell">
      <div className="container">
        <header className="auth-shell__bar">
          <Link to="/" className="auth-shell__brand" aria-label="Về trang chủ Lịch Phong Thủy">
            <img
              src="/assets/icons/logo.svg"
              alt=""
              aria-hidden="true"
              width="32"
              height="34"
              className="auth-shell__logo"
            />
            <span className="auth-shell__brand-copy">
              <strong>Lịch Phong Thủy</strong>
              <span>Về Trang chủ</span>
            </span>
          </Link>

          <div className="auth-shell__controls">
            <div
              className="auth-shell__theme-pills"
              role="group"
              aria-label="Chọn nhanh Theme Ngũ Hành"
            >
              {elements.map((el) => {
                const isActive = el.key === theme;
                return (
                  <button
                    key={el.key}
                    type="button"
                    className={`auth-shell__theme-pill${isActive ? " is-active" : ""}`}
                    aria-pressed={isActive}
                    aria-label={el.label}
                    title={el.label}
                    onClick={() => setTheme(el.key)}
                  >
                    <img src={el.icon} alt="" aria-hidden="true" width="15" height="15" />
                    <span>{el.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="auth-shell__back"
              onClick={cycleColorMode}
              aria-label={`Ngũ Hành ${activeElementMeta.label}, chế độ hiển thị: ${activeModeMeta.label}`}
            >
              <img
                src={
                  resolvedColorMode === "dark"
                    ? "/assets/icons/dark.svg"
                    : "/assets/icons/light.svg"
                }
                alt=""
                aria-hidden="true"
                width="16"
                height="16"
                className="icon auth-shell__mode-icon"
              />
              <span>
                {activeElementMeta.shortLabel} • {activeModeMeta.label}
              </span>
            </button>
          </div>
        </header>
      </div>

      <main className="auth-shell__body">
        <div className="container auth-page">
          <div className="auth-bento">
            <aside className="auth-hero" aria-label="Giới thiệu tài khoản Lịch Phong Thủy">
              <div className="auth-hero__top">
                <span className="auth-hero__badge">
                  <img
                    src="/assets/icons/sparkle.svg"
                    alt=""
                    className="icon"
                    width="16"
                    height="16"
                  />
                  <span>Không gian Bản mệnh đồng bộ</span>
                </span>
                <h1 className="auth-hero__title">
                  Cá nhân hóa Dụng Thần, Lịch Vạn Niên &amp; Lá Số Người Thân
                </h1>
                <p className="auth-hero__desc">
                  Lưu trữ tập trung thông tin ngày giờ sinh, số SIM, bàn Kỳ Môn &amp; Phi Tinh trên
                  mọi thiết bị, tự động hòa sắc giao diện theo Ngũ Hành bạn yêu thích.
                </p>
              </div>

              <div className="auth-hero__perks">
                <div className="auth-hero__perk">
                  <span className="auth-hero__perk-icon">01</span>
                  <div>
                    <strong>Lịch pháp &amp; Cổ học chuẩn xác GMT+7</strong>
                    <p>
                      Tứ Trụ, Dụng Thần, Kỳ Môn Sách Bổ Pháp &amp; Bát Cực Linh Số tính toán nhất
                      quán từ lõi toán học chuyên sâu.
                    </p>
                  </div>
                </div>

                <div className="auth-hero__perk">
                  <span className="auth-hero__perk-icon">02</span>
                  <div>
                    <strong>Lưu 100 bản luận giải &amp; 20 Hồ sơ Người thân</strong>
                    <p>
                      Ghim lá số quan trọng, đối chiếu nhanh cho cả gia đình mà không cần nhập lại
                      ngày giờ sinh.
                    </p>
                  </div>
                </div>

                <div className="auth-hero__perk">
                  <span className="auth-hero__perk-icon">03</span>
                  <div>
                    <strong>Nhắc lịch Rằm, Mùng 1 &amp; ngày ăn chay tinh gọn</strong>
                    <p>
                      Tùy chỉnh lời nhắc lịch âm qua email theo hướng trung lập, văn minh, không
                      làm phiền.
                    </p>
                  </div>
                </div>
              </div>

              <div className="auth-hero__foot">
                <Link to="/lich-thang" className="auth-hero__back-link">
                  <span>Xem Lịch Tháng Âm Dương</span>
                  <span className="ui-ico ui-ico--arrow-right" aria-hidden="true" />
                </Link>
              </div>

              <img
                src="/assets/icons/ying-yang-2.svg"
                alt=""
                aria-hidden="true"
                className="auth-hero__watermark"
              />
            </aside>

            <section className="auth-bento__panel" aria-live="polite">
              <AppErrorBoundary resetKey={pathname}>
                <Suspense fallback={<PageLoader label="Đang tải biểu mẫu xác thực..." />}>
                  {children ?? null}
                </Suspense>
              </AppErrorBoundary>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

export default AuthLayout;
