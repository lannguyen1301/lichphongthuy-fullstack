import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd.jsx";
import {
  SITE_NAME,
  CONTACT_EMAIL,
  buildPageMetadata,
  buildWebPageJsonLd,
  buildBreadcrumbJsonLd,
} from "@/lib/seo.js";

export const dynamic = "force-static";

const PAGE_TITLE = "Điều Khoản Sử Dụng Dịch Vụ — Lịch Phong Thủy";
const PAGE_DESCRIPTION =
  "Điều khoản sử dụng nền tảng Lịch Phong Thủy (lichphongthuy.vn): quy định quyền và nghĩa vụ người dùng, bản quyền nội dung biên tập, chính sách sử dụng công bằng API/AI và thay đổi dịch vụ.";
const PAGE_PATH = "/dieu-khoan-su-dung";

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
  keywords: [
    "điều khoản sử dụng lịch phong thủy",
    "quy định sử dụng dịch vụ",
    "bản quyền nội dung lichphongthuy.vn",
    "giới hạn sử dụng ai công bằng",
  ],
});

export default function TermsOfUsePage() {
  const termsJsonLd = buildWebPageJsonLd({
    type: "WebPage",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: PAGE_PATH,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Điều khoản sử dụng", path: PAGE_PATH },
  ]);

  return (
    <div className="seo-page">
      <JsonLd id="jsonld-terms-page" data={[termsJsonLd, breadcrumbJsonLd]} />

      <div className="container">
        <div className="seo-page__stack">
          <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
            <Link href="/">Trang chủ</Link>
            <span className="seo-breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="seo-breadcrumb__current">Điều khoản sử dụng</span>
          </nav>

          <header className="seo-legal-hero">
            <span className="seo-legal-hero__eyebrow">Quy ước vận hành • Minh bạch &amp; Công bằng</span>
            <h1 className="seo-legal-hero__title">Điều Khoản Sử Dụng Dịch Vụ</h1>
            <p className="seo-legal-hero__lead">
              Văn bản này quy định quyền lợi, trách nhiệm và giới hạn sử dụng hợp pháp khi bạn truy
              cập hoặc khai thác các công cụ tra cứu trên hệ thống <strong>{SITE_NAME}</strong>. Việc
              tiếp tục sử dụng website đồng nghĩa với việc bạn đã đọc, hiểu và đồng thuận với các
              điều khoản dưới đây.
            </p>
            <div className="seo-legal-hero__meta">
              <span>
                <strong>Đơn vị vận hành:</strong> Ban quản trị {SITE_NAME}
              </span>
              <span>
                <strong>Hiệu lực cập nhật:</strong> 29/12/2026
              </span>
            </div>
          </header>

          <section className="seo-legal-section" aria-labelledby="terms-rights-heading">
            <h2 id="terms-rights-heading" className="seo-legal-section__title">
              1. Quyền và nghĩa vụ của người dùng
            </h2>
            <p className="seo-legal-section__text">
              Người dùng được cấp quyền truy cập và sử dụng các công cụ tra cứu Lịch Vạn Niên, Phong
              Thủy SIM, Kỳ Môn Độn Giáp, Huyền Không Phi Tinh, 64 Quẻ Kinh Dịch và Văn Khấn cho nhu
              cầu tham khảo cá nhân, nghiên cứu văn hóa và học tập phi thương mại. Khi tham gia nền
              tảng, người dùng cam kết:
            </p>
            <ul className="seo-checklist">
              <li>
                Cung cấp thông tin chính xác khi đăng ký tài khoản, tự bảo quản thông tin đăng nhập
                và thông báo kịp thời cho Ban quản trị nếu phát hiện truy cập trái phép.
              </li>
              <li>
                <strong>Không lợi dụng kết quả tra cứu để trục lợi hoặc hù dọa:</strong> Nghiêm cấm
                cắt ghép, xuyên tạc nội dung từ website để tuyên truyền mê tín dị đoan, ép buộc
                người khác mua bán vật phẩm, giao dịch tài chính hay gây hoang mang dư luận.
              </li>
              <li>
                <strong>Không xâm phạm an toàn hệ thống:</strong> Không phát tán mã độc, giả mạo
                danh tính, thử nghiệm xâm nhập trái phép hoặc thực hiện các hành vi gây quá tải hạ
                tầng máy chủ.
              </li>
              <li>
                Tuân thủ đầy đủ quy định pháp luật hiện hành của nước Cộng hòa Xã hội Chủ nghĩa Việt
                Nam về an ninh mạng và văn hóa thông tin.
              </li>
            </ul>
          </section>

          <section className="seo-legal-section" aria-labelledby="terms-copyright-heading">
            <h2 id="terms-copyright-heading" className="seo-legal-section__title">
              2. Quyền sở hữu trí tuệ &amp; Bản quyền nội dung
            </h2>
            <p className="seo-legal-section__text">
              Toàn bộ kiến trúc phần mềm, giao diện thiết kế Bento 5 Ngũ Hành, mã nguồn tính toán,
              hệ thống biểu đồ trực quan, cấu trúc phân loại dữ liệu và các bài bình giải thực dụng
              do đội ngũ <strong>{SITE_NAME}</strong> biên soạn thuộc quyền sở hữu trí tuệ của dự
              án.
            </p>
            <p className="seo-legal-section__text">
              Đối với các tư liệu thuộc di sản văn hóa chung (như nguyên tác Hán – Việt 64 Quẻ Chu
              Dịch hoặc các bài văn khấn dân gian phổ thông), quyền bảo hộ áp dụng trên{" "}
              <strong>bản biên tập, hiệu đính, chú giải hiện đại và cách thức trình bày</strong>{" "}
              của nền tảng:
            </p>
            <ul className="seo-checklist">
              <li>
                Bạn được phép chia sẻ liên kết (URL) hoặc trích dẫn một phần ngắn nội dung cho mục
                đích thảo luận, học thuật phi thương mại với điều kiện ghi rõ nguồn{" "}
                <strong>lichphongthuy.vn</strong> và giữ nguyên ngữ cảnh trung lập ban đầu.
              </li>
              <li>
                Nghiêm cấm sao chép toàn bộ cơ sở dữ liệu, nhân bản giao diện website (cloning) hoặc
                khai thác thương mại nội dung biên tập khi chưa có sự chấp thuận bằng văn bản từ Ban
                quản trị.
              </li>
            </ul>
          </section>

          <section className="seo-legal-section" aria-labelledby="terms-fairuse-heading">
            <h2 id="terms-fairuse-heading" className="seo-legal-section__title">
              3. Chính sách sử dụng công bằng đối với API &amp; Trợ lý AI
            </h2>
            <p className="seo-legal-section__text">
              Để đảm bảo tốc độ tính toán mượt mà và phân bổ tài nguyên công bằng cho mọi người truy
              cập hợp lệ, hệ thống áp dụng cơ chế{" "}
              <strong>Giới hạn tần suất yêu cầu (Rate Limiting &amp; Fair Use Quota)</strong> đối với
              cả API tính toán lẫn dịch vụ luận giải Trợ lý AI theo ngữ cảnh:
            </p>
            <ul className="seo-checklist">
              <li>
                Không sử dụng công cụ thu thập dữ liệu tự động (crawler/scraper trái phép), bot gửi
                yêu cầu hàng loạt hoặc gọi trực tiếp API nội bộ ngoài giao diện người dùng chính
                thức.
              </li>
              <li>
                Không gửi các câu lệnh thao túng mô hình (prompt injection), nội dung vi phạm pháp
                luật, kích động thù ghét hoặc yêu cầu ngoài phạm vi văn hóa – lịch pháp vào khung
                Trợ lý AI.
              </li>
              <li>
                Hệ thống có quyền tự động tạm chặn địa chỉ IP, giới hạn hạn mức phiên hoặc tạm khóa
                tài khoản có dấu hiệu lạm dụng tài nguyên bất thường mà không cần thông báo trước.
              </li>
            </ul>
          </section>

          <section className="seo-legal-section" aria-labelledby="terms-changes-heading">
            <h2 id="terms-changes-heading" className="seo-legal-section__title">
              4. Thay đổi dịch vụ &amp; Cập nhật điều khoản
            </h2>
            <p className="seo-legal-section__text">
              Trong quá trình phát triển, <strong>{SITE_NAME}</strong> có quyền nâng cấp thuật toán
              lịch pháp, điều chỉnh giao diện, bổ sung hoặc tạm ngưng một số tính năng để bảo trì kỹ
              thuật, cũng như cập nhật Điều khoản sử dụng nhằm đáp ứng các quy định pháp lý mới.
            </p>
            <p className="seo-legal-section__text">
              Mọi sửa đổi sẽ có hiệu lực ngay khi được đăng tải công khai tại trang này kèm ngày cập
              nhật mới nhất. Nếu có bất kỳ thắc mắc nào về điều khoản vận hành, xin vui lòng liên hệ
              qua email{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="seo-legal-section__link">
                {CONTACT_EMAIL}
              </a>
              .
            </p>

            <div className="bento-surface__chips" style={{ marginTop: "1.8rem" }}>
              <Link href="/gioi-thieu" className="bento-surface__chip">
                Giới thiệu
              </Link>
              <Link href="/lien-he" className="bento-surface__chip">
                Liên hệ
              </Link>
              <Link href="/chinh-sach-bao-mat" className="bento-surface__chip">
                Chính sách bảo mật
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
