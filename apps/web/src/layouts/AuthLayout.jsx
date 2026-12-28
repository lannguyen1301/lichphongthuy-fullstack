"use client";

import { Suspense } from "react";
import { Outlet } from "react-router-dom";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import { useThemeContext } from "@/hooks/useThemeContext.jsx";
import { AppLink as Link, useAppPathname } from "@/lib/navigation.jsx";

export function AuthLayout({ children }) {
  const pathname = useAppPathname();
  const { activeElementMeta, activeModeMeta, cycleColorMode } = useThemeContext();

  return (
    <div className="auth-shell">
      <div className="container">
        <header className="auth-shell__bar">
          <Link to="/" className="auth-shell__back">
            <span className="ui-ico ui-ico--arrow-left" aria-hidden="true" />
            <span>Về Lịch Phong Thủy</span>
          </Link>

          <button
            type="button"
            className="auth-shell__back"
            onClick={cycleColorMode}
            aria-label={`Chế độ hiển thị: ${activeModeMeta.label}`}
          >
            <span>
              {activeElementMeta.shortLabel} • {activeModeMeta.label}
            </span>
          </button>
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
                  <span>Đồng bộ Hồ sơ Bản mệnh v2</span>
                </span>
                <h1 className="auth-hero__title">
                  Cá nhân hóa Dụng Thần, Lịch Vạn Niên &amp; Lá Số Người Thân
                </h1>
                <p className="auth-hero__desc">
                  Thay thế hoàn toàn bộ nhớ trình duyệt rời rạc bằng tài khoản đồng bộ đa thiết bị,
                  tự động khớp màu giao diện theo Ngũ Hành bản mệnh.
                </p>
              </div>

              <div className="auth-hero__perks">
                <div className="auth-hero__perk">
                  <span className="auth-hero__perk-icon">01</span>
                  <div>
                    <strong>Tính toán chuẩn xác 100% (Deterministic First)</strong>
                    <p>
                      Tứ Trụ, Dụng Thần, Kỳ Môn Sách Bổ Pháp &amp; Bát Cực Linh Số chạy trực tiếp từ
                      lõi toán học đã kiểm định.
                    </p>
                  </div>
                </div>

                <div className="auth-hero__perk">
                  <span className="auth-hero__perk-icon">02</span>
                  <div>
                    <strong>Nhắc lịch Rằm, Mùng 1 &amp; Thời Vận mỗi sáng</strong>
                    <p>
                      Hệ thống hàng đợi tự động gửi thông báo lịch âm và gợi ý ứng dụng thực tế,
                      trung lập, không mê tín.
                    </p>
                  </div>
                </div>
              </div>
            </aside>

            <section aria-live="polite">
              <AppErrorBoundary resetKey={pathname}>
                <Suspense fallback={<PageLoader label="Đang tải biểu mẫu xác thực..." />}>
                  {children ?? <Outlet />}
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
