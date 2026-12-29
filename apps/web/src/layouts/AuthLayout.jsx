"use client";

import { Suspense, useCallback, useState } from "react";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import { ConverterModal, Footer, Header, Sidebar } from "@/components/bento/index.js";
import { AppLink as Link, useAppPathname } from "@/lib/navigation.jsx";

const SIGNIN_HERO = {
  view: "signin",
  ariaLabel: "Quyền lợi thành viên Lịch Phong Thủy",
  badgeIcon: "/assets/icons/sparkle.svg",
  badgeText: "Không Gian Cá Nhân Hóa Ngũ Hành",
  titleLines: ["Chào Mừng Trở Lại", "Lịch Phong Thủy"],
  desc: "Đăng nhập để tự động áp dụng bản mệnh Ngũ Hành, quản lý danh sách ngày sinh người thân và đồng bộ lá số trên mọi thiết bị.",
  perks: [
    {
      iconType: "sparkle",
      title: "Đồng bộ giao diện 5 Bản Mệnh",
      desc: "Tự động kích hoạt màu sắc tương sinh Kim, Mộc, Thủy, Hỏa hoặc Thổ.",
    },
    {
      iconType: "sparkle",
      title: "Lưu danh sách ngày sinh người thân",
      desc: "Tự động quy đổi Âm lịch, Nạp âm và đối chiếu Dụng Thần chỉ với 1 lần chạm.",
    },
    {
      iconType: "sparkle",
      title: "Trọn bộ Tiện ích Cổ học & Lịch pháp",
      desc: "Phong Thủy SIM, Kỳ Môn Độn Giáp, Phi Tinh Vận 9, Kinh Dịch 64 quẻ & Văn Khấn.",
    },
  ],
  watermark: "/assets/icons/zodiac/dragon.svg",
};

const SIGNUP_HERO = {
  view: "signup",
  ariaLabel: "Khởi tạo hồ sơ Bản mệnh Ngũ Hành",
  badgeIcon: "/assets/icons/ying-yang-2.svg",
  badgeText: "Khởi Tạo Hồ Sơ Bản Mệnh",
  titleLines: ["Tạo Tài Khoản", "Lịch Phong Thủy"],
  desc: "Đăng ký nhanh chỉ trong 30 giây — sau đó thiết lập ngày giờ sinh trong Hồ sơ để tự động đồng bộ Ngũ Hành, Bát Tự, Kỳ Môn và Phi Tinh.",
  perks: [
    {
      iconType: "number",
      badgeNum: "01",
      title: "Tự động đồng bộ Bản Mệnh & Theme",
      desc: "Nhập ngày giờ sinh 1 lần trong Hồ sơ để tự tính Niên mệnh, Dụng Thần và đổi màu.",
    },
    {
      iconType: "number",
      badgeNum: "02",
      title: "Bản Đồ Huyền Học chuẩn xác GMT+7",
      desc: "Tứ Trụ, Kỳ Môn Sách Bổ Pháp, Phi Tinh 24 Sơn, Phong Thủy SIM & 64 Quẻ Kinh Dịch.",
    },
    {
      iconType: "number",
      badgeNum: "03",
      title: "Lưu trữ an toàn & Nhắc lịch tự động",
      desc: "Quản lý tối đa 20 người thân, 100 bản luận giải đã lưu và lịch nhắc Rằm / Mùng 1.",
    },
  ],
  watermark: "/assets/icons/zodiac/horse.svg",
};

export function AuthLayout({ children }) {
  const pathname = useAppPathname();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isConverterOpen, setIsConverterOpen] = useState(false);

  const handleToggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  const handleCloseSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  const handleOpenConverter = useCallback(() => {
    setIsConverterOpen(true);
  }, []);

  const handleCloseConverter = useCallback(() => {
    setIsConverterOpen(false);
  }, []);

  const isSignUpRoute = pathname === "/dang-ky" || pathname === "/sign-up";
  const hero = isSignUpRoute ? SIGNUP_HERO : SIGNIN_HERO;

  return (
    <div className="app-shell auth-body">
      <a href="#main-content" className="app-shell__skip-link">
        Chuyển tới nội dung chính
      </a>

      <Header
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        isConverterOpen={isConverterOpen}
        onOpenConverter={handleOpenConverter}
      />

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={handleCloseSidebar}
        onOpenConverter={handleOpenConverter}
      />

      <main id="main-content" className="main auth-page app-shell__main">
        <div className="container">
          <div className="auth-bento" data-auth-view={hero.view}>
            <aside className="auth-hero" aria-label={hero.ariaLabel}>
              <div className="auth-hero__top">
                <span className="auth-hero__badge">
                  <img src={hero.badgeIcon} alt="" aria-hidden="true" className="icon" />
                  <span>{hero.badgeText}</span>
                </span>

                <h1 className="auth-hero__title">
                  {hero.titleLines[0]}
                  <br />
                  {hero.titleLines[1]}
                </h1>
                <p className="auth-hero__desc">{hero.desc}</p>
              </div>

              <ul className="auth-hero__perks">
                {hero.perks.map((perk) => (
                  <li key={perk.title} className="auth-hero__perk">
                    <span className="auth-hero__perk-icon" aria-hidden="true">
                      {perk.iconType === "number" ? (
                        perk.badgeNum
                      ) : (
                        <img
                          src="/assets/icons/sparkle.svg"
                          alt=""
                          aria-hidden="true"
                          width="16"
                          height="16"
                          style={{ filter: "brightness(0) invert(1)" }}
                        />
                      )}
                    </span>
                    <div>
                      <strong>{perk.title}</strong>
                      <p>{perk.desc}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <footer className="auth-hero__foot">
                <Link
                  to="/"
                  className="auth-hero__back-link"
                  title="Quay về trang chủ xem Lịch Tháng"
                >
                  <i className="ui-ico ui-ico--arrow-left" aria-hidden="true" />
                  <span>Quay về trang Lịch chính</span>
                </Link>

                <img
                  src={hero.watermark}
                  alt=""
                  aria-hidden="true"
                  className="auth-hero__watermark"
                />
              </footer>
            </aside>

            <AppErrorBoundary resetKey={pathname}>
              <Suspense fallback={<PageLoader label="Đang tải biểu mẫu xác thực..." />}>
                {children ?? null}
              </Suspense>
            </AppErrorBoundary>
          </div>
        </div>
      </main>

      <Footer onOpenConverter={handleOpenConverter} />

      <ConverterModal open={isConverterOpen} onClose={handleCloseConverter} />
    </div>
  );
}

export default AuthLayout;
