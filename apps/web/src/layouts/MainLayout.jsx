"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import { BentoModal, Header, ShareModal, Sidebar } from "@/components/bento/index.js";
import { useTheme } from "@/hooks/useTheme.js";
import { AppLink as Link, useAppPathname } from "@/lib/navigation.jsx";
import {
  getDayLunarSnapshot,
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

export function MainLayout({ children }) {
  const pathname = useAppPathname();
  const {
    theme,
    setTheme,
    colorMode,
    setColorMode,
    activeElementMeta,
    activeModeMeta,
    elements,
    colorModes,
  } = useTheme();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDaySummaryOpen, setIsDaySummaryOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  const [lunarAnchor, setLunarAnchor] = useState(() => readSsrAnchoredVietnamParts());

  useEffect(() => {
    const liveParts = getVietnamDateParts();
    setLunarAnchor((prev) =>
      prev.isoDate === liveParts.isoDate && prev.hour === liveParts.hour ? prev : liveParts
    );
  }, []);

  const todaySnap = useMemo(() => getDayLunarSnapshot(lunarAnchor), [lunarAnchor]);

  const handleToggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  const handleCloseSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  const handleOpenDaySummary = useCallback(() => {
    setIsDaySummaryOpen(true);
  }, []);

  const handleScrollTop = useCallback(() => {
    if (typeof window === "undefined") return;
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, []);

  return (
    <div className="app-shell">
      <a href="#main-content" className="app-shell__skip-link">
        Chuyển tới nội dung chính
      </a>

      <Header
        isSidebarOpen={isSidebarOpen}
        onToggleSidebar={handleToggleSidebar}
        onOpenDaySummary={handleOpenDaySummary}
        isDaySummaryOpen={isDaySummaryOpen}
      />

      <Sidebar
        isOpen={isSidebarOpen}
        onClose={handleCloseSidebar}
        onQuickAction={handleOpenDaySummary}
      />

      <main id="main-content" className="app-shell__main">
        <AppErrorBoundary resetKey={pathname}>
          <Suspense fallback={<PageLoader />}>
            {children ?? null}
          </Suspense>
        </AppErrorBoundary>
      </main>

      <footer className="bento-shell-footer" aria-label="Chân trang Lịch Phong Thủy">
        <div className="container">
          <div className="bento-shell-footer__box">
            <div className="bento-shell-footer__grid">
              <div className="bento-shell-footer__brand">
                <Link to="/" className="bento-shell-footer__logo">
                  <img
                    src="/assets/icons/logo.svg"
                    alt="Lịch Phong Thủy"
                    width="36"
                    height="38"
                    className="bento-shell-footer__logo-img"
                  />
                  <span className="bento-shell-footer__logo-copy">
                    <strong className="bento-shell-footer__brand-name">Lịch Phong Thủy</strong>
                    <span className="bento-shell-footer__brand-tag">
                      Lịch Vạn Niên &amp; Cổ Học GMT+7
                    </span>
                  </span>
                </Link>

                <p className="bento-shell-footer__desc">
                  Tra cứu Âm Dương lịch, Tiết Khí, Bát Tự, Phong Thủy SIM, Kỳ Môn Độn Giáp, Huyền
                  Không Phi Tinh, 64 Quẻ Kinh Dịch &amp; Văn Khấn theo hướng trung lập, thực tế.
                </p>

                <div className="bento-shell-footer__actions">
                  <button
                    type="button"
                    className="bento-surface__chip"
                    onClick={handleOpenDaySummary}
                  >
                    <img
                      src="/assets/icons/sparkle.svg"
                      alt=""
                      aria-hidden="true"
                      width="15"
                      height="15"
                      className="bento-shell-footer__sparkle"
                    />
                    <span>Xem nhanh hôm nay</span>
                  </button>

                  <button
                    type="button"
                    className="bento-surface__chip"
                    onClick={() => setIsShareOpen(true)}
                    aria-label="Mở hộp thoại chia sẻ Lịch Phong Thủy"
                  >
                    <span className="ui-ico ui-ico--share" aria-hidden="true" />
                    <span>Chia sẻ</span>
                  </button>
                </div>
              </div>

              <nav
                className="bento-shell-footer__col"
                aria-label="Liên kết chuyên mục tra cứu nhanh"
              >
                <h2 className="bento-shell-footer__heading">Chuyên mục chính</h2>
                <ul className="bento-shell-footer__links bento-shell-footer__links--two-col">
                  <li>
                    <Link to="/lich-thang" className="bento-shell-footer__link">
                      Lịch Tháng
                    </Link>
                  </li>
                  <li>
                    <Link to="/lich-ngay" className="bento-shell-footer__link">
                      Lịch Ngày
                    </Link>
                  </li>
                  <li>
                    <Link to="/phong-thuy-sim" className="bento-shell-footer__link">
                      Phong Thủy SIM
                    </Link>
                  </li>
                  <li>
                    <Link to="/ky-mon" className="bento-shell-footer__link">
                      Kỳ Môn Độn Giáp
                    </Link>
                  </li>
                  <li>
                    <Link to="/phi-tinh" className="bento-shell-footer__link">
                      Huyền Không Phi Tinh
                    </Link>
                  </li>
                  <li>
                    <Link to="/kinh-dich" className="bento-shell-footer__link">
                      64 Quẻ Kinh Dịch
                    </Link>
                  </li>
                  <li>
                    <Link to="/van-khan" className="bento-shell-footer__link">
                      Văn Khấn Cổ Truyền
                    </Link>
                  </li>
                  <li>
                    <Link to="/danh-nhan" className="bento-shell-footer__link">
                      Danh Nhân Lịch Sử
                    </Link>
                  </li>
                </ul>
              </nav>

              <nav className="bento-shell-footer__col" aria-label="Thông tin pháp lý và liên hệ">
                <h2 className="bento-shell-footer__heading">Pháp lý &amp; Hỗ trợ</h2>
                <ul className="bento-shell-footer__links">
                  <li>
                    <Link to="/gioi-thieu" className="bento-shell-footer__link">
                      Giới thiệu
                    </Link>
                  </li>
                  <li>
                    <Link to="/lien-he" className="bento-shell-footer__link">
                      Liên hệ
                    </Link>
                  </li>
                  <li>
                    <Link to="/chinh-sach-bao-mat" className="bento-shell-footer__link">
                      Chính sách bảo mật
                    </Link>
                  </li>
                  <li>
                    <Link to="/dieu-khoan-su-dung" className="bento-shell-footer__link">
                      Điều khoản sử dụng
                    </Link>
                  </li>
                  <li>
                    <Link to="/mien-tru-trach-nhiem" className="bento-shell-footer__link">
                      Miễn trừ trách nhiệm
                    </Link>
                  </li>
                </ul>
              </nav>

              <div className="bento-shell-footer__themes">
                <h2 className="bento-shell-footer__heading">Giao diện Ngũ Hành</h2>
                <p className="bento-shell-footer__theme-note">
                  Đang dùng: <strong>{activeElementMeta.label}</strong> • Chế độ{" "}
                  <strong>{activeModeMeta.label}</strong>
                </p>

                <div
                  role="group"
                  aria-label="Chọn nhanh 5 Theme Ngũ Hành"
                  className="bento-shell-footer__elements"
                >
                  {elements.map((el) => {
                    const isActive = el.key === theme;
                    return (
                      <button
                        key={el.key}
                        type="button"
                        className={`bento-shell-footer__element-btn${isActive ? " is-active" : ""}`}
                        aria-pressed={isActive}
                        aria-label={el.label}
                        onClick={() => setTheme(el.key)}
                      >
                        <img src={el.icon} alt="" aria-hidden="true" width="18" height="18" />
                        <span>{el.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div
                  role="group"
                  aria-label="Chọn nhanh chế độ Sáng hoặc Tối"
                  className="bento-shell-footer__modes"
                >
                  {colorModes.map((modeItem) => {
                    const isActive = modeItem.key === colorMode;
                    return (
                      <button
                        key={modeItem.key}
                        type="button"
                        className={`bento-shell-footer__mode-btn${isActive ? " is-active" : ""}`}
                        aria-pressed={isActive}
                        onClick={() => setColorMode(modeItem.key)}
                      >
                        {modeItem.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="bento-shell-footer__bottom">
              <p className="bento-shell-footer__copy">
                © {todaySnap.sYear} <strong>Lịch Phong Thủy</strong> (lichphongthuy.vn) • Mọi nội
                dung mang tính chất tham khảo văn hóa &amp; lối sống cân bằng, thực tế.
              </p>

              <button
                type="button"
                className="bento-shell-footer__top-btn"
                onClick={handleScrollTop}
                aria-label="Cuộn lên đầu trang"
              >
                <span>Lên đầu trang</span>
                <span aria-hidden="true">↑</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      <BentoModal
        open={isDaySummaryOpen}
        onClose={() => setIsDaySummaryOpen(false)}
        category={`Tiết ${todaySnap.solarTerm} • ${todaySnap.fortuneLabel}`}
        title={`Dương ${pad2(todaySnap.sDay)}/${pad2(todaySnap.sMonth)}/${todaySnap.sYear} — Âm ${pad2(todaySnap.lunarDay)}/${pad2(todaySnap.lunarMonth)} (${todaySnap.yearCanChi})`}
        visual={{
          iconSrc: `/assets/icons/zodiac/${todaySnap.zodiacFile}.svg`,
          label: `Ngày ${todaySnap.dayCanChi}`,
          isZodiacFiltered: true,
        }}
        metaPills={[
          { label: `Trực ${todaySnap.trucObj?.name || ""}`, highlight: true },
          { label: `Nạp âm: ${todaySnap.dayNapAm}` },
          { label: `Tháng ${todaySnap.monthCanChi}` },
        ]}
        primaryAction={{
          label: "Chia sẻ thông tin ngày",
          onClick: () => {
            setIsDaySummaryOpen(false);
            setIsShareOpen(true);
          },
        }}
      >
        <div className="day-term-modal__box">
          <strong className="day-term-modal__box-title">Giờ Hoàng Đạo Trong Ngày</strong>
          <p className="day-term-modal__desc">{todaySnap.goodHoursStr}</p>
        </div>

        <div className="day-term-modal__box day-term-modal__box--advice">
          <strong className="day-term-modal__box-title">Hướng Xuất Hành &amp; Tuổi Hợp</strong>
          <p className="day-term-modal__advice">
            Hỷ Thần: <strong>{todaySnap.directions?.hy}</strong> • Tài Thần:{" "}
            <strong>{todaySnap.directions?.tai}</strong>. Tam hợp: {todaySnap.ageHarmony?.tamHop} •
            Lục hợp: {todaySnap.ageHarmony?.lucHop} • Xung: {todaySnap.ageHarmony?.xung}.
          </p>
        </div>
      </BentoModal>

      <ShareModal
        open={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        title={`Lịch Phong Thủy — Ngày ${pad2(todaySnap.sDay)}/${pad2(todaySnap.sMonth)}/${todaySnap.sYear} (Âm ${pad2(todaySnap.lunarDay)}/${pad2(todaySnap.lunarMonth)})`}
        description={`Ngày ${todaySnap.dayCanChi} (${todaySnap.dayNapAm}) • Giờ Hoàng Đạo: ${todaySnap.goodHoursStr}.`}
      />
    </div>
  );
}

export default MainLayout;
