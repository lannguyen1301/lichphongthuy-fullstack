"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import PageLoader from "@/components/common/PageLoader.jsx";
import { BentoModal, Header, ShareModal, Sidebar } from "@/components/bento/index.js";
import { useTheme } from "@/hooks/useTheme.js";
import { AppLink as Link, useAppPathname } from "@/lib/navigation.jsx";
import { getDayLunarSnapshot } from "@/services/enginesClient.js";

function pad2(num) {
  return String(num ?? "").padStart(2, "0");
}

export function MainLayout({ children }) {
  const pathname = useAppPathname();
  const { theme, setTheme, elements } = useTheme();

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isDaySummaryOpen, setIsDaySummaryOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  const todaySnap = useMemo(() => getDayLunarSnapshot(new Date()), []);

  const handleToggleSidebar = useCallback(() => {
    setIsSidebarOpen((prev) => !prev);
  }, []);

  const handleCloseSidebar = useCallback(() => {
    setIsSidebarOpen(false);
  }, []);

  const handleOpenDaySummary = useCallback(() => {
    setIsDaySummaryOpen(true);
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

      <footer className="bento-shell-footer">
        <div className="container">
          <div className="bento-shell-footer__box">
            <div className="bento-shell-footer__copy">
              <p style={{ margin: 0 }}>
                <strong>Lịch Phong Thủy v2</strong> — Lõi tính toán Deterministic Ngũ Hành Lạc Thư •
                Trung lập &amp; thực dụng.
              </p>
              <nav
                aria-label="Liên kết chuyên mục tra cứu nhanh"
                className="bento-surface__chips"
                style={{ marginTop: "0.8rem" }}
              >
                <Link to="/lich-thang" className="bento-surface__chip">
                  Lịch Tháng
                </Link>
                <Link to="/lich-ngay" className="bento-surface__chip">
                  Lịch Ngày
                </Link>
                <Link to="/kinh-dich" className="bento-surface__chip">
                  64 Quẻ Kinh Dịch
                </Link>
                <Link to="/van-khan" className="bento-surface__chip">
                  Văn Khấn
                </Link>
                <Link to="/danh-nhan" className="bento-surface__chip">
                  Danh Nhân
                </Link>
                <Link to="/phong-thuy-sim" className="bento-surface__chip">
                  Phong Thủy SIM
                </Link>
                <Link to="/ky-mon" className="bento-surface__chip">
                  Kỳ Môn
                </Link>
                <Link to="/phi-tinh" className="bento-surface__chip">
                  Phi Tinh
                </Link>
              </nav>
              <nav
                aria-label="Thông tin pháp lý và liên hệ"
                className="bento-surface__chips"
                style={{ marginTop: "0.65rem" }}
              >
                <Link to="/gioi-thieu" className="bento-surface__chip">
                  Giới thiệu
                </Link>
                <Link to="/lien-he" className="bento-surface__chip">
                  Liên hệ
                </Link>
                <Link to="/chinh-sach-bao-mat" className="bento-surface__chip">
                  Chính sách bảo mật
                </Link>
                <Link to="/dieu-khoan-su-dung" className="bento-surface__chip">
                  Điều khoản sử dụng
                </Link>
                <Link to="/mien-tru-trach-nhiem" className="bento-surface__chip">
                  Miễn trừ trách nhiệm
                </Link>
              </nav>
            </div>

            <div className="bento-shell-footer__themes">
              <div role="group" aria-label="Chọn nhanh 5 Theme Ngũ Hành" className="bento-surface__chips">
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
            Lục hợp: {todaySnap.ageHarmony?.lucHop}.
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
