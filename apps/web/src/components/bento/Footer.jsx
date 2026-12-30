"use client";

import { useCallback, useEffect, useState } from "react";
import { AppLink as Link } from "@/lib/navigation.jsx";
import { useTheme } from "@/hooks/useTheme.js";
import {
  getVietnamDateParts,
  readSsrAnchoredVietnamParts,
} from "@/services/enginesClient.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const SITEMAP_COLUMNS = [
  {
    key: "calendar",
    ariaLabel: "Tra cứu Lịch và Trạch Nhật",
    heading: "Lịch & Trạch Nhật",
    links: [
      { to: "/lich-thang", label: "Lịch Tháng & Hoàng Đạo" },
      { to: "/lich-ngay", label: "Chi Tiết Ngày (ÂL / DL)" },
      { to: "/lich-tuan", label: "Lịch Tuần Phong Thủy" },
      { to: "/lich-nam", label: "Lịch Năm & 24 Tiết Khí" },
      { to: "/ngay-le", label: "Sự Kiện, Lễ Tết & Đếm Ngược" },
      { to: "/dong-ho", label: "Đồng Hồ & 12 Canh Giờ" },
      { to: "/dung-su", label: "Lịch Dụng Sự & Chọn Ngày Tốt" },
    ],
  },
  {
    key: "fengshui",
    ariaLabel: "Mệnh lý, Phong thủy và Vận hạn",
    heading: "Mệnh Lý & Phong Thủy",
    links: [
      { to: "/ky-mon", label: "Kỳ Môn Độn Giáp Thời Gia" },
      { to: "/phi-tinh", label: "Huyền Không Phi Tinh Vận 9" },
      { to: "/ho-so", label: "Hồ Sơ Bản Mệnh & Người Thân" },
      { to: "/bat-tu", label: "Lập Lá Số Bát Tự Tử Bình" },
      { to: "/tu-vi", label: "Lập Lá Số Tử Vi Nam Phái" },
      { to: "/hop-tuoi", label: "Xem Tuổi Hợp – Xung & Sinh Con" },
      { to: "/bat-trach", label: "Xem Hướng Nhà & Bát Trạch" },
    ],
  },
  {
    key: "utilities",
    ariaLabel: "Nghi lễ và Tiện ích Cổ học",
    heading: "Nghi Lễ & Tiện Ích",
    links: [
      { to: "/phong-thuy-sim", label: "Tra Cứu Phong Thủy SIM" },
      { to: "/van-khan", label: "Kho Văn Khấn Cổ Truyền" },
      { to: "/kinh-dich", label: "Gieo Quẻ Kinh Dịch (64 Quẻ)" },
      { to: "/danh-nhan", label: "Danh Nhân & Ngày Này Năm Xưa" },
      { to: "/sao-han", label: "Bảng Sao Hạn Gia Đình" },
      { to: "/xong-dat", label: "Xem Tuổi Xông Đất Đầu Năm" },
      { to: "/tien-ich", label: "Trung Tâm Tiện Ích Vạn Niên" },
    ],
  },
];

const LEGAL_LINKS = [
  { to: "/gioi-thieu", label: "Giới thiệu" },
  { to: "/mien-tru-trach-nhiem", label: "Miễn trừ trách nhiệm" },
  { to: "/chinh-sach-bao-mat", label: "Chính sách bảo mật" },
  { to: "/dieu-khoan-su-dung", label: "Điều khoản sử dụng" },
  { to: "/lien-he", label: "Liên hệ" },
];

const COMING_SOON_BADGE_STYLE = {
  display: "inline-flex",
  alignItems: "center",
  marginLeft: "0.6rem",
  padding: "0.12rem 0.6rem",
  borderRadius: "99.9rem",
  border: "1px solid var(--border-color)",
  backgroundColor: "var(--bg-surface)",
  fontSize: "1.05rem",
  fontWeight: 700,
  color: "var(--text-muted)",
  verticalAlign: "middle",
};

/**
 * Footer — Chân trang Bento 3 tầng khớp 1:1 với `E:\lichphongthuy2\templates\footer.html` & `styles/layout/_footer.scss`.
 * - Tầng 1 (`.footer__top-tier`): Form nhận lịch ngày tốt + 5 nút đổi nhanh Ngũ Hành.
 * - Tầng 2 (`.footer__bento-row` 4–8): Thẻ thương hiệu có nút mở `ConverterModal` + Sitemap 3 cột (không có link 404).
 * - Tầng 3: Dải 5 link pháp lý thật + lời ngỏ văn hóa + thanh đáy `.footer__bottom-bar` kèm nút Đầu trang.
 */
export function Footer({ onOpenConverter }) {
  const { theme, setTheme, elements } = useTheme();

  const [footerYear, setFooterYear] = useState(() => readSsrAnchoredVietnamParts().year);
  const [email, setEmail] = useState("");
  const [feedback, setFeedback] = useState({ status: "", message: "" });

  useEffect(() => {
    const liveYear = getVietnamDateParts().year;
    setFooterYear((prev) => (prev === liveYear ? prev : liveYear));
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

  const handleNewsletterSubmit = (event) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !EMAIL_PATTERN.test(trimmed)) {
      setFeedback({
        status: "error",
        message: "Vui lòng nhập địa chỉ email hợp lệ!",
      });
      return;
    }

    setFeedback({
      status: "success",
      message: "Đăng ký nhận lịch ngày tốt thành công!",
    });
    setEmail("");
  };

  return (
    <footer id="footer" className="footer" aria-label="Chân trang Lịch Phong Thủy">
      <div className="container">
        {/* TẦNG 1: THANH BENTO TIỆN ÍCH 12 CỘT (NHẬN LỊCH NGÀY TỐT + ĐỔI NHANH 5 BẢN MỆNH) */}
        <div className="footer__top-tier">
          <section
            className="footer__top-box footer__top-box--newsletter"
            aria-labelledby="footer-newsletter-heading"
          >
            <div className="footer__top-head">
              <h2 className="footer__heading" id="footer-newsletter-heading">
                Nhận Lịch Ngày Tốt &amp; Giờ Hoàng Đạo
              </h2>
              <p className="footer__sub-desc">
                Nhận thông báo ngày Rằm, Mùng 1, 24 Tiết khí và khung giờ cát tường đầu mỗi tuần.
              </p>
            </div>

            <form
              className="footer__form"
              id="footer-newsletter-form"
              data-form-type="newsletter"
              onSubmit={handleNewsletterSubmit}
              noValidate
            >
              <label htmlFor="footer-email" className="footer__sr-only">
                Địa chỉ Email của bạn
              </label>
              <div className="footer__input-group">
                <input
                  type="email"
                  id="footer-email"
                  name="email"
                  className="footer__input"
                  placeholder="nhap@email.vn"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (feedback.status === "error") {
                      setFeedback({ status: "", message: "" });
                    }
                  }}
                  aria-invalid={feedback.status === "error" ? "true" : "false"}
                  aria-describedby="footer-form-feedback"
                />
                <button
                  type="submit"
                  className="btn footer__submit-btn"
                  aria-label="Đăng ký nhận lịch ngày tốt qua Email"
                >
                  <span>Đăng ký</span>
                </button>
              </div>
              <p
                id="footer-form-feedback"
                className={`footer__feedback${
                  feedback.status ? ` footer__feedback--${feedback.status}` : ""
                }`}
                role="status"
                aria-live="polite"
                aria-atomic="true"
                hidden={!feedback.message}
              >
                {feedback.message}
              </p>
            </form>
          </section>

          <section
            className="footer__top-box footer__top-box--elements"
            aria-labelledby="footer-elements-heading"
          >
            <div className="footer__top-head">
              <h2 className="footer__heading" id="footer-elements-heading">
                Chọn Nhanh Giao Diện Ngũ Hành
              </h2>
              <p className="footer__sub-desc">
                Đồng bộ màu sắc toàn trang theo bản mệnh của bạn.
              </p>
            </div>

            <div
              className="footer__elements-list"
              role="group"
              aria-label="Đổi nhanh bản mệnh giao diện"
            >
              {elements.map((el) => {
                const isActive = el.key === theme;
                return (
                  <button
                    key={el.key}
                    type="button"
                    data-quick-theme={el.key}
                    aria-pressed={isActive}
                    title={`Giao diện ${el.label}`}
                    className={`footer__element-dot has-el-icon-hover${
                      isActive ? " is-active" : ""
                    }`}
                    onClick={() => setTheme(el.key)}
                  >
                    <img
                      src={el.icon}
                      alt=""
                      aria-hidden="true"
                      className="footer__element-icon el-icon"
                      data-element={el.key}
                      data-element-anim="hover"
                    />
                    <span>{el.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* TẦNG 2: BENTO CHÍNH TỶ LỆ 4 - 8 (THƯƠNG HIỆU + SITEMAP 3 CỘT ĐỒNG ĐỀU 7x3) */}
        <div className="row footer__bento-row">
          <div className="col-4 col-lg-12">
            <section
              className="footer__card footer__card--brand"
              aria-label="Thông tin nền tảng Lịch Phong Thủy"
              itemScope
              itemType="https://schema.org/Organization"
            >
              <meta itemProp="url" content="https://lichphongthuy.vn" />

              <div className="footer__brand-top">
                <Link
                  to="/"
                  className="footer__logo-link"
                  title="Về trang chủ Lịch Phong Thủy"
                >
                  <img
                    src="/assets/icons/logo.svg"
                    alt="Logo Lịch Phong Thủy"
                    className="footer__logo-img"
                    itemProp="logo"
                    loading="lazy"
                  />
                  <span className="footer__brand-name" itemProp="name">
                    Lịch Phong Thủy
                  </span>
                </Link>

                <p className="footer__desc" itemProp="description">
                  Nền tảng tra cứu <strong>Lịch Vạn Niên</strong>, Kỳ Môn Độn Giáp, Phong Thủy SIM,
                  Huyền Không Phi Tinh Vận 9, 64 Quẻ Kinh Dịch &amp; Kho Văn Khấn trên giao diện
                  Bento trực quan.
                </p>
              </div>

              <div className="footer__brand-bottom">
                <button
                  type="button"
                  className="btn footer__converter-btn"
                  data-footer-action="open-converter"
                  aria-haspopup="dialog"
                  aria-controls="converter-modal"
                  title="Mở hộp thoại quy đổi ngày Âm Dương"
                  onClick={() => onOpenConverter?.()}
                >
                  <img src="/assets/icons/sparkle.svg" alt="" aria-hidden="true" className="icon" />
                  <span>
                    Đổi Ngày Âm <i className="ui-ico ui-ico--swap" aria-hidden="true" /> Dương Nhanh
                  </span>
                </button>

                <address
                  className="footer__contact"
                  itemProp="address"
                  itemScope
                  itemType="https://schema.org/PostalAddress"
                >
                  <span className="footer__contact-item">
                    <img
                      src="/assets/icons/weather/location-pin.svg"
                      alt=""
                      aria-hidden="true"
                      className="footer__contact-icon"
                    />
                    <span>
                      <span itemProp="addressLocality">TP. Hồ Chí Minh</span>,{" "}
                      <span itemProp="addressCountry">Việt Nam</span>
                    </span>
                  </span>

                  <a
                    href="mailto:lienhe@lichphongthuy.vn"
                    className="footer__contact-link"
                    itemProp="email"
                    title="Gửi email liên hệ hợp tác"
                  >
                    lienhe@lichphongthuy.vn
                  </a>
                </address>

                <div className="footer__social">
                  <span className="footer__social-label">Kết nối &amp; Tham khảo:</span>
                  <ul className="footer__social-list">
                    <li>
                      <a
                        href="https://www.facebook.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        itemProp="sameAs"
                        className="footer__social-link"
                        aria-label="Theo dõi Lịch Phong Thủy trên Facebook (Mở trong tab mới)"
                        title="Facebook (Mở trong tab mới)"
                      >
                        <img
                          src="/assets/icons/social/facebook.svg"
                          alt=""
                          aria-hidden="true"
                          className="icon"
                          style={{ width: "1.8rem", height: "1.8rem" }}
                        />
                      </a>
                    </li>
                    <li>
                      <a
                        href="https://www.youtube.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        itemProp="sameAs"
                        className="footer__social-link"
                        aria-label="Theo dõi Lịch Phong Thủy trên YouTube (Mở trong tab mới)"
                        title="YouTube (Mở trong tab mới)"
                      >
                        <img
                          src="/assets/icons/social/youtube.svg"
                          alt=""
                          aria-hidden="true"
                          className="icon"
                          style={{ width: "1.8rem", height: "1.8rem" }}
                        />
                      </a>
                    </li>
                    <li>
                      <a
                        href="https://x.com/"
                        target="_blank"
                        rel="noopener noreferrer"
                        itemProp="sameAs"
                        className="footer__social-link"
                        aria-label="Theo dõi Lịch Phong Thủy trên X / Twitter (Mở trong tab mới)"
                        title="X / Twitter (Mở trong tab mới)"
                      >
                        <img
                          src="/assets/icons/social/twitter.svg"
                          alt=""
                          aria-hidden="true"
                          className="icon"
                          style={{ width: "1.8rem", height: "1.8rem" }}
                        />
                      </a>
                    </li>
                    <li>
                      <a
                        href="https://www.threads.net/"
                        target="_blank"
                        rel="noopener noreferrer"
                        itemProp="sameAs"
                        className="footer__social-link"
                        aria-label="Theo dõi Lịch Phong Thủy trên Threads (Mở trong tab mới)"
                        title="Threads (Mở trong tab mới)"
                      >
                        <img
                          src="/assets/icons/social/thread.svg"
                          alt=""
                          aria-hidden="true"
                          className="icon"
                          style={{ width: "1.8rem", height: "1.8rem" }}
                        />
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
            </section>
          </div>

          <div className="col-8 col-lg-12">
            <div className="footer__card footer__card--links">
              {SITEMAP_COLUMNS.map((col) => (
                <nav key={col.key} className="footer__nav" aria-label={col.ariaLabel}>
                  <h2 className="footer__heading">{col.heading}</h2>
                  <ul className="footer__list">
                    {col.links.map((item) => (
                      <li key={item.label} className="footer__item">
                        <Link
                          to={item.to}
                          className="footer__link"
                          title={item.comingSoon ? "Sắp ra mắt" : undefined}
                        >
                          <span>{item.label}</span>
                          {item.comingSoon ? (
                            <small style={COMING_SOON_BADGE_STYLE}>Sắp có</small>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ))}
            </div>
          </div>
        </div>

        {/* TẦNG 3: DẢI PHÁP LÝ, LỜI NGỎ & MIỄN TRỪ TRÁCH NHIỆM */}
        <div className="footer__legal" aria-label="Thông tin pháp lý và miễn trừ trách nhiệm">
          <nav className="footer__legal-nav" aria-label="Liên kết chính sách">
            {LEGAL_LINKS.map((item, idx) => (
              <span key={item.to} style={{ display: "inline-flex", alignItems: "center", gap: "1.2rem" }}>
                {idx > 0 ? <span aria-hidden="true">·</span> : null}
                <Link to={item.to} className="footer__legal-link">
                  {item.label}
                </Link>
              </span>
            ))}
          </nav>
          <p className="footer__legal-note">
            Mọi nội dung lịch sử, Bát Tự, Tử Vi và Ngũ Hành được chia sẻ với tinh thần cầu thị nhằm{" "}
            <strong>tham khảo văn hóa – học thuật</strong>, không cổ súy mê tín dị đoan. Nếu có sai
            sót về tư liệu hoặc bản quyền hình ảnh, kính mong quý vị liên hệ để chúng tôi kịp thời
            điều chỉnh và gỡ bỏ trong 24–48 giờ.
          </p>
        </div>

        {/* THANH ĐÁY BENTO BAR: BẢN QUYỀN & NÚT LÊN ĐẦU TRANG */}
        <div className="footer__bottom-bar">
          <p className="footer__copyright">
            &copy;{" "}
            <time dateTime={String(footerYear)} id="footer-year">
              {footerYear}
            </time>{" "}
            <strong>Lịch Phong Thủy</strong>. Mọi thông tin Can Chi, Giờ Hoàng Đạo và Huyền học mang
            tính chất tham khảo, chiêm nghiệm văn hóa.
          </p>

          <button
            type="button"
            className="footer__top-btn"
            data-footer-action="scroll-top"
            onClick={handleScrollTop}
            aria-label="Cuộn mượt lên đầu trang"
            title="Lên đầu trang"
          >
            <span>Đầu trang</span>
            <img
              src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23000' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='18 15 12 9 6 15'/%3E%3C/svg%3E"
              alt=""
              aria-hidden="true"
              className="icon"
              style={{ width: "1.6rem", height: "1.6rem" }}
            />
          </button>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
