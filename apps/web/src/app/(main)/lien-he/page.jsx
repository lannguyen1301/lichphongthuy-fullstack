import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd.jsx";
import {
  SITE_NAME,
  SITE_URL,
  CONTACT_EMAIL,
  SUPPORT_EMAIL,
  ADS_CONTACT_EMAIL,
  buildPageMetadata,
  buildWebPageJsonLd,
  buildBreadcrumbJsonLd,
} from "@/lib/seo.js";

export const dynamic = "force-static";

const PAGE_TITLE = "Liên Hệ & Hỗ Trợ Người Dùng — Lịch Phong Thủy";
const PAGE_DESCRIPTION =
  "Kênh liên hệ chính thức của Lịch Phong Thủy (lichphongthuy.vn): hỗ trợ kỹ thuật tài khoản, tiếp nhận góp ý hiệu đính nội dung lịch pháp và hợp tác quảng cáo minh bạch.";
const PAGE_PATH = "/lien-he";

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
  keywords: [
    "liên hệ lịch phong thủy",
    "hỗ trợ người dùng lichphongthuy.vn",
    "góp ý nội dung lịch vạn niên",
    "hợp tác quảng cáo lịch phong thủy",
  ],
});

export default function ContactPage() {
  const contactJsonLd = buildWebPageJsonLd({
    type: "ContactPage",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: PAGE_PATH,
    mainEntity: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      email: CONTACT_EMAIL,
      contactPoint: [
        {
          "@type": "ContactPoint",
          contactType: "customer support",
          email: SUPPORT_EMAIL,
          availableLanguage: ["vi"],
          areaServed: "VN",
        },
        {
          "@type": "ContactPoint",
          contactType: "editorial & general inquiries",
          email: CONTACT_EMAIL,
          availableLanguage: ["vi"],
          areaServed: "VN",
        },
        {
          "@type": "ContactPoint",
          contactType: "advertising & media partnership",
          email: ADS_CONTACT_EMAIL,
          availableLanguage: ["vi"],
          areaServed: "VN",
        },
      ],
    },
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Liên hệ", path: PAGE_PATH },
  ]);

  return (
    <div className="seo-page">
      <JsonLd id="jsonld-contact-page" data={[contactJsonLd, breadcrumbJsonLd]} />

      <div className="container">
        <div className="seo-page__stack">
          <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
            <Link href="/">Trang chủ</Link>
            <span className="seo-breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="seo-breadcrumb__current">Liên hệ</span>
          </nav>

          <header className="seo-legal-hero">
            <span className="seo-legal-hero__eyebrow">Kết nối • Hỗ trợ &amp; Hợp tác</span>
            <h1 className="seo-legal-hero__title">Liên Hệ Với Ban Quản Trị Lịch Phong Thủy</h1>
            <p className="seo-legal-hero__lead">
              Chúng tôi luôn trân trọng mọi ý kiến đóng góp về độ chính xác lịch pháp, trải nghiệm
              giao diện trên thiết bị di động, yêu cầu hỗ trợ tài khoản cũng như các đề xuất hợp tác
              truyền thông phù hợp định hướng văn hóa lành mạnh.
            </p>
            <div className="seo-legal-hero__meta">
              <span>
                <strong>Tiếp nhận thư điện tử:</strong> 24/7
              </span>
              <span>
                <strong>Giờ làm việc hỗ trợ:</strong> 08:30 – 17:30 (Thứ Hai – Thứ Bảy, UTC+7)
              </span>
              <span>
                <strong>Thời gian phản hồi:</strong> 24 – 48 giờ làm việc
              </span>
            </div>
          </header>

          <section className="seo-legal-section" aria-labelledby="contact-channels-heading">
            <h2 id="contact-channels-heading" className="seo-legal-section__title">
              1. Các kênh liên hệ chính thức
            </h2>
            <p className="seo-legal-section__text">
              Để yêu cầu của bạn được chuyển thẳng tới đúng bộ phận phụ trách và xử lý nhanh nhất,
              vui lòng lựa chọn địa chỉ thư điện tử tương ứng dưới đây:
            </p>

            <div className="seo-legal-grid" style={{ marginTop: "1.6rem" }}>
              <article className="seo-legal-card">
                <span className="seo-legal-card__badge">Hỗ trợ kỹ thuật</span>
                <h3 className="seo-legal-card__title">Tài khoản &amp; Dữ liệu cá nhân</h3>
                <p className="seo-legal-card__desc">
                  Hỗ trợ đăng nhập, xác thực email, đồng bộ Hồ sơ cá nhân, báo lỗi hiển thị trên
                  trình duyệt hoặc gửi yêu cầu trích xuất / xóa vĩnh viễn dữ liệu tài khoản.
                </p>
                <a href={`mailto:${SUPPORT_EMAIL}`} className="seo-legal-card__mail">
                  {SUPPORT_EMAIL}
                </a>
              </article>

              <article className="seo-legal-card">
                <span className="seo-legal-card__badge">Biên tập &amp; Học thuật</span>
                <h3 className="seo-legal-card__title">Góp ý &amp; Hiệu đính nội dung</h3>
                <p className="seo-legal-card__desc">
                  Đóng góp ý kiến chuyên môn về thuật toán Âm – Dương lịch UTC+7, 24 Tiết Khí, bản
                  dịch 64 Quẻ Kinh Dịch, bài Văn Khấn cổ truyền hoặc đề xuất tính năng mới.
                </p>
                <a href={`mailto:${CONTACT_EMAIL}`} className="seo-legal-card__mail">
                  {CONTACT_EMAIL}
                </a>
              </article>

              <article className="seo-legal-card">
                <span className="seo-legal-card__badge">Đối tác &amp; Truyền thông</span>
                <h3 className="seo-legal-card__title">Hợp tác Quảng cáo</h3>
                <p className="seo-legal-card__desc">
                  Liên hệ đặt vị trí truyền thông thương hiệu hoặc tài trợ chuyên mục. Chúng tôi chỉ
                  hợp tác với sản phẩm/dịch vụ minh bạch, tuân thủ pháp luật Việt Nam và chính sách
                  quảng cáo lành mạnh.
                </p>
                <a href={`mailto:${ADS_CONTACT_EMAIL}`} className="seo-legal-card__mail">
                  {ADS_CONTACT_EMAIL}
                </a>
              </article>
            </div>
          </section>

          <div className="seo-legal-grid seo-legal-grid--two">
            <section className="seo-legal-section" aria-labelledby="contact-sla-heading">
              <h2 id="contact-sla-heading" className="seo-legal-section__title">
                2. Khung giờ phản hồi &amp; Hướng dẫn gửi yêu cầu
              </h2>
              <p className="seo-legal-section__text">
                Ban quản trị làm việc từ <strong>08:30 đến 17:30</strong> (Thứ Hai đến Thứ Bảy theo
                giờ chuẩn Việt Nam GMT+7, không tính các ngày nghỉ Lễ, Tết theo quy định). Hầu hết
                thư liên hệ hợp lệ đều được phản hồi trong vòng <strong>24 – 48 giờ làm việc</strong>.
              </p>
              <p className="seo-legal-section__text">
                Khi báo cáo lỗi kỹ thuật hoặc sai lệch dữ liệu ngày/giờ, bạn vui lòng đính kèm:
              </p>
              <ul className="seo-checklist">
                <li>Đường dẫn trang (URL) cụ thể và mốc ngày Dương/Âm lịch bạn đang tra cứu.</li>
                <li>Thiết bị và trình duyệt đang sử dụng (ví dụ: iPhone Safari, Android Chrome).</li>
                <li>Ảnh chụp màn hình hoặc mô tả ngắn gọn bước thao tác gặp sự cố.</li>
              </ul>
            </section>

            <section className="seo-legal-section" aria-labelledby="contact-security-heading">
              <h2 id="contact-security-heading" className="seo-legal-section__title">
                3. Lưu ý bảo mật &amp; Phòng chống giả mạo
              </h2>
              <div className="seo-legal-callout">
                <h3 className="seo-legal-callout__title">Cảnh báo an toàn cho người dùng</h3>
                <p className="seo-legal-callout__text">
                  Ban quản trị <strong>{SITE_NAME}</strong> tuyệt đối <strong>KHÔNG bao giờ</strong>{" "}
                  yêu cầu người dùng cung cấp mật khẩu tài khoản, mã OTP ngân hàng, thông tin thẻ
                  thanh toán và không bao giờ chủ động nhắn tin gạ gẫm mua bán SIM, vật phẩm phong
                  thủy hay dịch vụ &ldquo;dâng sao giải hạn&rdquo;.
                </p>
              </div>
              <ul className="seo-checklist" style={{ marginTop: "1.4rem" }}>
                <li>
                  Không đính kèm mật khẩu hoặc giấy tờ tùy thân nhạy cảm (CCCD/Hộ chiếu) vào nội dung
                  email liên hệ thông thường.
                </li>
                <li>
                  Với yêu cầu xóa tài khoản, vui lòng gửi thư trực tiếp từ chính địa chỉ email đã
                  dùng để đăng ký tài khoản trên hệ thống để xác minh chính chủ an toàn.
                </li>
                <li>
                  Nếu phát hiện lỗ hổng bảo mật (Security Vulnerability), xin gửi tiêu đề{" "}
                  <code>[Security]</code> về địa chỉ{" "}
                  <a href={`mailto:${SUPPORT_EMAIL}`} className="seo-legal-section__link">
                    {SUPPORT_EMAIL}
                  </a>{" "}
                  để đội ngũ kỹ thuật ưu tiên khắc phục sớm nhất.
                </li>
              </ul>
            </section>
          </div>

          <section className="seo-legal-section" aria-labelledby="contact-related-heading">
            <h2 id="contact-related-heading" className="seo-legal-section__title">
              4. Tài liệu pháp lý liên quan
            </h2>
            <p className="seo-legal-section__text">
              Trước khi gửi câu hỏi về quyền riêng tư hoặc quy định vận hành, bạn có thể tham khảo
              nhanh các văn bản pháp lý công khai của nền tảng:
            </p>
            <div className="bento-surface__chips" style={{ marginTop: "1.4rem" }}>
              <Link href="/gioi-thieu" className="bento-surface__chip">
                Giới thiệu dự án
              </Link>
              <Link href="/chinh-sach-bao-mat" className="bento-surface__chip">
                Chính sách bảo mật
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
