import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd.jsx";
import {
  SITE_NAME,
  CONTACT_EMAIL,
  SUPPORT_EMAIL,
  buildPageMetadata,
  buildWebPageJsonLd,
  buildBreadcrumbJsonLd,
} from "@/lib/seo.js";

export const dynamic = "force-static";

const PAGE_TITLE = "Chính Sách Bảo Mật & Quyền Riêng Tư — Lịch Phong Thủy";
const PAGE_DESCRIPTION =
  "Chính sách bảo mật của Lịch Phong Thủy (lichphongthuy.vn): minh bạch quy định thu thập dữ liệu tài khoản và ngày sinh, bộ nhớ cục bộ localStorage, Cookie, Google AdSense / Analytics và quyền xóa dữ liệu.";
const PAGE_PATH = "/chinh-sach-bao-mat";

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
  keywords: [
    "chính sách bảo mật lịch phong thủy",
    "quyền riêng tư người dùng",
    "cookie google adsense",
    "bảo vệ dữ liệu cá nhân",
  ],
});

export default function PrivacyPolicyPage() {
  const privacyJsonLd = buildWebPageJsonLd({
    type: "WebPage",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: PAGE_PATH,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Chính sách bảo mật", path: PAGE_PATH },
  ]);

  return (
    <div className="seo-page">
      <JsonLd id="jsonld-privacy-page" data={[privacyJsonLd, breadcrumbJsonLd]} />

      <div className="container">
        <div className="seo-page__stack">
          <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
            <Link href="/">Trang chủ</Link>
            <span className="seo-breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="seo-breadcrumb__current">Chính sách bảo mật</span>
          </nav>

          <header className="seo-legal-hero">
            <span className="seo-legal-hero__eyebrow">Quyền riêng tư • Bảo vệ dữ liệu</span>
            <h1 className="seo-legal-hero__title">Chính Sách Bảo Mật &amp; Quyền Riêng Tư</h1>
            <p className="seo-legal-hero__lead">
              <strong>{SITE_NAME}</strong> cam kết tôn trọng quyền riêng tư của người dùng theo
              nguyên tắc <strong>thu thập tối thiểu (Data Minimization)</strong>: chỉ lưu trữ những
              thông tin thực sự cần thiết để vận hành tính năng cá nhân hóa mà người dùng chủ động
              yêu cầu, không mua bán dữ liệu cá nhân dưới mọi hình thức.
            </p>
            <div className="seo-legal-hero__meta">
              <span>
                <strong>Phạm vi áp dụng:</strong> Toàn bộ hệ thống lichphongthuy.vn
              </span>
              <span>
                <strong>Cập nhật lần cuối:</strong> 29/12/2026
              </span>
            </div>
          </header>

          <section className="seo-legal-section" aria-labelledby="privacy-data-heading">
            <h2 id="privacy-data-heading" className="seo-legal-section__title">
              1. Dữ liệu tài khoản, ngày sinh &amp; thông tin tra cứu
            </h2>
            <p className="seo-legal-section__text">
              Người dùng hoàn toàn có thể tra cứu miễn phí Lịch Vạn Niên, Lịch Ngày, 64 Quẻ Kinh
              Dịch, Văn Khấn, Kỳ Môn Độn Giáp và Huyền Không Phi Tinh mà{" "}
              <strong>không cần đăng ký tài khoản</strong> hay khai báo danh tính. Hệ thống chỉ ghi
              nhận dữ liệu cá nhân khi bạn chủ động sử dụng các tính năng sau:
            </p>
            <ul className="seo-checklist">
              <li>
                <strong>Thông tin tài khoản đăng ký:</strong> Địa chỉ email, tên hiển thị và mật
                khẩu đã được mã hóa băm một chiều (<code>bcrypt</code>). Chúng tôi tuyệt đối không
                lưu trữ mật khẩu dạng văn bản thuần (plain text).
              </li>
              <li>
                <strong>Thông tin Hồ sơ mệnh lý &amp; ngày kỷ niệm:</strong> Ngày, tháng, năm, giờ
                sinh (Âm lịch hoặc Dương lịch), giới tính và danh sách ngày giỗ/kỷ niệm người thân
                do bạn chủ động lưu để hệ thống tính Tứ Trụ, Dụng Thần và nhắc lịch tự động.
              </li>
              <li>
                <strong>Dữ liệu phiên tra cứu SIM &amp; Trợ lý AI:</strong> Dãy số điện thoại hoặc
                câu hỏi ngữ cảnh bạn nhập vào công cụ chỉ được dùng để thực thi phép tính và sinh
                phản hồi luận giải ngay trong phiên yêu cầu; chúng tôi không sử dụng các số điện
                thoại này cho hoạt động gọi điện, nhắn tin quảng cáo (spam).
              </li>
              <li>
                <strong>Nhật ký kỹ thuật tiêu chuẩn:</strong> Địa chỉ IP ẩn danh một phần, loại
                trình duyệt (User-Agent) và mã lỗi hệ thống nhằm phòng chống tấn công tự động (DDoS,
                brute-force) và tối ưu hiệu năng máy chủ.
              </li>
            </ul>
          </section>

          <section className="seo-legal-section" aria-labelledby="privacy-storage-heading">
            <h2 id="privacy-storage-heading" className="seo-legal-section__title">
              2. Lưu trữ cục bộ trên trình duyệt (localStorage) &amp; Cookie
            </h2>
            <h3 className="seo-legal-section__subtitle">2.1. Bộ nhớ cục bộ (localStorage)</h3>
            <p className="seo-legal-section__text">
              Để giao diện phản hồi tức thì mà không gây chớp màu khi chuyển trang, ứng dụng lưu một
              số cấu hình giao diện ngay trên bộ nhớ cục bộ <code>localStorage</code> thuộc trình
              duyệt của bạn, bao gồm: chế độ Sáng/Tối (Light/Dark Mode), chủ đề 5 Ngũ Hành (
              <code>wood</code>, <code>fire</code>, <code>earth</code>, <code>metal</code>,{" "}
              <code>water</code>), thông số tra cứu nháp gần nhất và trạng thái đồng bộ phiên đăng
              nhập. Dữ liệu trong <code>localStorage</code> nằm trên thiết bị của bạn và có thể được
              xóa bất cứ lúc nào khi đăng xuất hoặc xóa dữ liệu duyệt web.
            </p>

            <h3 className="seo-legal-section__subtitle">2.2. Cookie</h3>
            <p className="seo-legal-section__text">
              Cookie là các tệp văn bản nhỏ được trình duyệt lưu giữ nhằm duy trì trạng thái phiên
              làm việc an toàn và đo lường chất lượng dịch vụ:
            </p>
            <ul className="seo-checklist">
              <li>
                <strong>Cookie thiết yếu &amp; bảo mật:</strong> Duy trì phiên xác thực người dùng
                (Refresh Token bảo mật), ngăn chặn giả mạo yêu cầu liên trang và cân bằng tải.
              </li>
              <li>
                <strong>Cookie hiệu năng &amp; thống kê:</strong> Ghi nhận số lượt xem trang tổng
                hợp, tỷ lệ hiển thị trên màn hình di động để đội ngũ kỹ thuật cải thiện tốc độ tải.
              </li>
              <li>
                <strong>Cookie phân phối quảng cáo:</strong> Giúp hiển thị nội dung tài trợ phù hợp
                và giới hạn tần suất lặp lại của một mẫu quảng cáo.
              </li>
            </ul>
          </section>

          <section className="seo-legal-section" aria-labelledby="privacy-thirdparty-heading">
            <h2 id="privacy-thirdparty-heading" className="seo-legal-section__title">
              3. Dịch vụ bên thứ ba (Google AdSense &amp; Google Analytics)
            </h2>
            <p className="seo-legal-section__text">
              Nhằm duy trì kinh phí vận hành hạ tầng máy chủ và giữ cho các công cụ tra cứu luôn
              miễn phí với cộng đồng, website có thể tích hợp dịch vụ thống kê{" "}
              <strong>Google Analytics</strong> và mạng hiển thị quảng cáo{" "}
              <strong>Google AdSense</strong> do Google LLC cung cấp:
            </p>
            <ul className="seo-checklist">
              <li>
                Các nhà cung cấp bên thứ ba, bao gồm Google, sử dụng cookie để phân phát quảng cáo
                dựa trên các lượt truy cập trước đây của người dùng vào website này hoặc các website
                khác trên Internet.
              </li>
              <li>
                Việc Google sử dụng cookie quảng cáo cho phép Google và các đối tác hiển thị quảng
                cáo phù hợp với mối quan tâm của người dùng dựa trên dữ liệu truy cập hợp lệ.
              </li>
              <li>
                <strong>Quyền quản lý &amp; tắt cá nhân hóa quảng cáo:</strong> Người dùng có toàn
                quyền kiểm soát hoặc tắt quảng cáo được cá nhân hóa bất kỳ lúc nào tại trang{" "}
                <a
                  href="https://adssettings.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="seo-legal-section__link"
                >
                  Cài đặt Quảng cáo của Google (Google Ads Settings)
                </a>
                . Ngoài ra, bạn có thể tìm hiểu chi tiết cách Google xử lý dữ liệu tại{" "}
                <a
                  href="https://policies.google.com/technologies/partner-sites"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="seo-legal-section__link"
                >
                  Chính sách dữ liệu đối tác của Google
                </a>{" "}
                hoặc từ chối cookie quảng cáo của nhiều nhà cung cấp bên thứ ba tại{" "}
                <a
                  href="https://www.aboutads.info/choices/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="seo-legal-section__link"
                >
                  www.aboutads.info/choices
                </a>
                .
              </li>
            </ul>
          </section>

          <section className="seo-legal-section" aria-labelledby="privacy-rights-heading">
            <h2 id="privacy-rights-heading" className="seo-legal-section__title">
              4. Bảo mật hạ tầng &amp; Quyền xóa dữ liệu của người dùng
            </h2>
            <p className="seo-legal-section__text">
              Toàn bộ luồng truyền tải dữ liệu giữa trình duyệt của bạn và máy chủ{" "}
              <strong>{SITE_NAME}</strong> đều được mã hóa qua giao thức HTTPS/TLS. Chúng tôi không
              bán, cho thuê hay chia sẻ thông tin định danh cá nhân (email, ngày giờ sinh, danh sách
              kỷ niệm) cho bất kỳ bên môi giới dữ liệu nào.
            </p>

            <div className="seo-legal-callout" style={{ marginTop: "1.4rem" }}>
              <h3 className="seo-legal-callout__title">
                Quyền truy cập, chỉnh sửa và yêu cầu xóa vĩnh viễn dữ liệu
              </h3>
              <p className="seo-legal-callout__text">
                Bạn có toàn quyền chỉnh sửa thông tin ngày sinh, xóa các mục kỷ niệm đã lưu ngay
                trong trang Hồ sơ cá nhân, hoặc gửi yêu cầu <strong>xóa vĩnh viễn tài khoản</strong>{" "}
                cùng toàn bộ dữ liệu liên quan về địa chỉ{" "}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="seo-legal-section__link">
                  {SUPPORT_EMAIL}
                </a>{" "}
                (hoặc{" "}
                <a href={`mailto:${CONTACT_EMAIL}`} className="seo-legal-section__link">
                  {CONTACT_EMAIL}
                </a>
                ). Yêu cầu xóa dữ liệu hợp lệ sẽ được xác nhận và hoàn tất trong vòng tối đa{" "}
                <strong>07 ngày làm việc</strong>.
              </p>
            </div>

            <div className="bento-surface__chips" style={{ marginTop: "1.8rem" }}>
              <Link href="/gioi-thieu" className="bento-surface__chip">
                Giới thiệu
              </Link>
              <Link href="/lien-he" className="bento-surface__chip">
                Liên hệ hỗ trợ
              </Link>
              <Link href="/dieu-khoan-su-dung" className="bento-surface__chip">
                Điều khoản sử dụng
              </Link>
              <Link href="/mien-tru-trach-nhiem" className="bento-surface__chip">
                Miễn trừ trách nhiệm
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
