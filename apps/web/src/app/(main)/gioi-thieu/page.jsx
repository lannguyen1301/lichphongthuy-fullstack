import Link from "next/link";
import { JsonLd } from "@/components/seo/JsonLd.jsx";
import {
  SITE_NAME,
  SITE_URL,
  CONTACT_EMAIL,
  buildPageMetadata,
  buildWebPageJsonLd,
  buildBreadcrumbJsonLd,
} from "@/lib/seo.js";

export const dynamic = "force-static";

const PAGE_TITLE = "Giới Thiệu Lịch Phong Thủy — Nền Tảng Lịch Vạn Niên & Huyền Học Chuẩn GMT+7";
const PAGE_DESCRIPTION =
  "Tìm hiểu về Lịch Phong Thủy (lichphongthuy.vn): hệ thống Lịch Vạn Niên chuẩn múi giờ Việt Nam UTC+7, thuật toán xác định Ngũ Hành Lạc Thư và định hướng nghiên cứu văn hóa Phương Đông trung lập, thực dụng.";
const PAGE_PATH = "/gioi-thieu";

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
  keywords: [
    "giới thiệu lịch phong thủy",
    "lịch vạn niên utc+7",
    "lịch âm dương việt nam",
    "ngũ hành lạc thư",
    "lichphongthuy.vn",
  ],
});

const CORE_TOOLS = [
  {
    badge: "Lịch Pháp UTC+7",
    title: "Lịch Vạn Niên & Lịch Ngày",
    desc: "Đối chiếu Âm – Dương lịch, 24 Tiết Khí kinh tuyến 105° Đông, Can Chi, Nạp Âm, Thập Nhị Kiến Trừ, Nhị Thập Bát Tú, Giờ Hoàng Đạo và hướng xuất hành.",
    href: "/lich-ngay",
    cta: "Mở Lịch Ngày",
  },
  {
    badge: "Đa Tầng Số Học",
    title: "Tra Cứu Phong Thủy SIM",
    desc: "Phân tích tổ hợp số điện thoại dựa trên Tứ Trụ Dụng Thần, Bát Cực Linh Số, Quẻ Mai Hoa (Chủ – Hỗ – Biến) và 80 Linh Động Số theo hệ Lạc Thư.",
    href: "/phong-thuy-sim",
    cta: "Tra cứu SIM",
  },
  {
    badge: "Sách Bổ Pháp",
    title: "Kỳ Môn Độn Giáp",
    desc: "Lập bàn Thời Gia Kỳ Môn theo Sách Bổ Pháp (Ký Khôn 2), khảo sát Thiên Bàn, Địa Bàn, Cửu Tinh, Bát Môn và Bát Thần theo thời điểm thực.",
    href: "/ky-mon",
    cta: "Lập bàn Kỳ Môn",
  },
  {
    badge: "Cửu Cung Vận 9",
    title: "Huyền Không Phi Tinh",
    desc: "An tinh bàn Cửu Cung trạch vận, kết hợp Sơn – Hướng tinh với Lưu Niên và Lưu Nguyệt để tham khảo bố trí không gian sống hài hòa, thông thoáng.",
    href: "/phi-tinh",
    cta: "Xem Phi Tinh",
  },
  {
    badge: "Kinh Điển Cổ Học",
    title: "64 Quẻ Kinh Dịch",
    desc: "Hệ thống hóa 64 Quẻ Chu Dịch với Quái từ, Thoán từ, Đại Tượng truyện cùng góc nhìn ứng xử điềm tĩnh, thực tế trong công việc và cuộc sống.",
    href: "/kinh-dich",
    cta: "Tra cứu Kinh Dịch",
  },
  {
    badge: "Văn Hóa Việt",
    title: "Văn Khấn Cổ Truyền",
    desc: "Tuyển tập văn khấn lễ Tết, Rằm – Mùng Một, cúng gia tiên, khai trương và tân gia được biên tập mạch lạc, trang trọng, dễ đọc trên thiết bị di động.",
    href: "/van-khan",
    cta: "Đọc Văn Khấn",
  },
];

export default function AboutPage() {
  const aboutJsonLd = buildWebPageJsonLd({
    type: "AboutPage",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: PAGE_PATH,
    mainEntity: {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      email: CONTACT_EMAIL,
      description:
        "Nền tảng tra cứu Lịch Vạn Niên chuẩn giờ Việt Nam (UTC+7) và tri thức huyền học Phương Đông theo phương pháp tính toán xác định, trung lập và thực dụng.",
      knowsAbout: [
        "Lịch Vạn Niên Việt Nam UTC+7",
        "24 Tiết Khí",
        "Phong Thủy SIM",
        "Kỳ Môn Độn Giáp",
        "Huyền Không Phi Tinh",
        "64 Quẻ Kinh Dịch",
        "Văn Khấn Cổ Truyền Việt Nam",
      ],
    },
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Giới thiệu", path: PAGE_PATH },
  ]);

  return (
    <div className="seo-page">
      <JsonLd id="jsonld-about-page" data={[aboutJsonLd, breadcrumbJsonLd]} />

      <div className="container">
        <div className="seo-page__stack">
          <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
            <Link href="/">Trang chủ</Link>
            <span className="seo-breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="seo-breadcrumb__current">Giới thiệu</span>
          </nav>

          <header className="seo-legal-hero">
            <span className="seo-legal-hero__eyebrow">Về dự án • Minh bạch &amp; Chuẩn mực</span>
            <h1 className="seo-legal-hero__title">
              Giới Thiệu Nền Tảng Lịch Phong Thủy &amp; Lịch Vạn Niên Việt Nam
            </h1>
            <p className="seo-legal-hero__lead">
              <strong>{SITE_NAME}</strong> là nền tảng tra cứu Lịch Vạn Niên Âm – Dương lịch, 24 Tiết
              Khí và các bộ môn cổ học Phương Đông được phát triển với triết lý{" "}
              <strong>tính toán xác định (Deterministic)</strong>, chuẩn hóa theo múi giờ Việt Nam{" "}
              <strong>UTC+7 (Asia/Ho_Chi_Minh)</strong>, giao diện tối giản dễ đọc và góc nhìn văn
              hóa trung lập, thực dụng.
            </p>
            <div className="seo-legal-hero__meta">
              <span>
                <strong>Hệ quy chiếu thời gian:</strong> Kinh tuyến 105° Đông (UTC+7)
              </span>
              <span>
                <strong>Hệ Ngũ Hành mặc định:</strong> Hậu Thiên Lạc Thư (hỗ trợ Hà Đồ)
              </span>
              <span>
                <strong>Định hướng:</strong> Văn hóa • Học thuật • Thực tiễn
              </span>
            </div>
          </header>

          <section className="seo-legal-section" aria-labelledby="about-mission-heading">
            <h2 id="about-mission-heading" className="seo-legal-section__title">
              1. Sứ mệnh &amp; Giá trị cốt lõi
            </h2>
            <p className="seo-legal-section__text">
              Trong đời sống văn hóa người Việt, việc xem ngày Âm – Dương, theo dõi Tiết Khí nông
              lịch, chuẩn bị lễ nghi truyền thống hay tham khảo phong thủy không gian sống là nét
              sinh hoạt tinh thần quen thuộc. Tuy nhiên, người tra cứu trực tuyến thường gặp hai trở
              ngại lớn: sai lệch múi giờ tính lịch giữa lịch Trung Quốc (UTC+8) với lịch Việt Nam
              (UTC+7), và sự pha trộn của những nội dung hù dọa vận hạn thiếu kiểm chứng.
            </p>
            <p className="seo-legal-section__text">
              <strong>{SITE_NAME}</strong> ra đời nhằm giải quyết triệt để hai vấn đề đó bằng kỹ
              thuật phần mềm hiện đại: tách bạch rõ ràng phần <strong>lõi toán học – thiên văn</strong>{" "}
              với phần <strong>diễn giải ngữ cảnh</strong>, giúp người dùng tiếp cận tri thức cổ học
              một cách sáng rõ, điềm tĩnh và chủ động.
            </p>

            <div className="seo-legal-grid" style={{ marginTop: "1.6rem" }}>
              <article className="seo-legal-card">
                <span className="seo-legal-card__badge">Chuẩn Giờ Việt Nam</span>
                <h3 className="seo-legal-card__title">Thiên văn Lịch pháp UTC+7</h3>
                <p className="seo-legal-card__desc">
                  Thời điểm Sóc (New Moon), tháng nhuận Âm lịch, mốc chuyển giao 24 Tiết Khí và khung
                  Can Chi Ngày – Giờ đều được tính theo múi giờ Việt Nam (GMT+7), độc lập hoàn toàn
                  với múi giờ hệ thống của máy chủ.
                </p>
              </article>

              <article className="seo-legal-card">
                <span className="seo-legal-card__badge">Deterministic Engine</span>
                <h3 className="seo-legal-card__title">Nhất quán &amp; Không suy đoán</h3>
                <p className="seo-legal-card__desc">
                  Cùng một bộ thông số đầu vào luôn cho ra kết quả tính toán đồng nhất 100%. Trợ lý
                  AI (khi được người dùng kích hoạt) chỉ tóm tắt và diễn giải từ dữ liệu JSON chuẩn
                  của Engine, tuyệt đối không tự bịa số liệu lịch pháp.
                </p>
              </article>

              <article className="seo-legal-card">
                <span className="seo-legal-card__badge">Trung lập &amp; Thực dụng</span>
                <h3 className="seo-legal-card__title">Bài trừ mê tín dị đoan</h3>
                <p className="seo-legal-card__desc">
                  Chúng tôi không hù dọa tâm lý, không cổ súy hình thức giải hạn tốn kém và không ép
                  người dùng đổi SIM hay mua vật phẩm. Mọi gợi ý đều ưu tiên cân bằng thói quen sống,
                  bố cục không gian và sự an tâm thực tế.
                </p>
              </article>
            </div>
          </section>

          <section className="seo-legal-section" aria-labelledby="about-tools-heading">
            <h2 id="about-tools-heading" className="seo-legal-section__title">
              2. Hệ sinh thái công cụ tra cứu cốt lõi
            </h2>
            <p className="seo-legal-section__text">
              Toàn bộ chuyên mục trên website được đồng bộ xuyên suốt trên một hệ quy chiếu Ngũ Hành
              Hậu Thiên Lạc Thư (và tùy chọn đối chiếu Hà Đồ), tương thích mượt trên điện thoại di
              động cùng 5 giao diện Ngũ Hành (Mộc, Hỏa, Thổ, Kim, Thủy) và chế độ Sáng/Tối:
            </p>

            <div className="seo-legal-grid" style={{ marginTop: "1.6rem" }}>
              {CORE_TOOLS.map((tool) => (
                <article key={tool.href} className="seo-legal-card">
                  <span className="seo-legal-card__badge">{tool.badge}</span>
                  <h3 className="seo-legal-card__title">{tool.title}</h3>
                  <p className="seo-legal-card__desc">{tool.desc}</p>
                  <Link href={tool.href} className="seo-legal-card__mail">
                    {tool.cta} →
                  </Link>
                </article>
              ))}
            </div>
          </section>

          <section className="seo-legal-section" aria-labelledby="about-transparency-heading">
            <h2 id="about-transparency-heading" className="seo-legal-section__title">
              3. Nguyên tắc biên tập &amp; Cam kết minh bạch
            </h2>
            <ul className="seo-checklist">
              <li>
                <strong>Đối chiếu nguồn kinh điển rõ ràng:</strong> Các thuật toán Lịch Vạn Niên, Kỳ
                Môn Độn Giáp (Sách Bổ Pháp), Huyền Không Phi Tinh, Mai Hoa Dịch Số và thư viện 64 Quẻ
                Chu Dịch đều được kiểm thử chéo với tài liệu lịch pháp trước khi xuất bản.
              </li>
              <li>
                <strong>Tôn trọng quyền riêng tư:</strong> Người dùng có thể tra cứu miễn phí các
                chuyên mục công khai mà không bắt buộc tạo tài khoản; dữ liệu cá nhân (nếu đăng ký)
                được bảo vệ nghiêm ngặt theo Chính sách bảo mật.
              </li>
              <li>
                <strong>Lắng nghe hiệu đính từ cộng đồng:</strong> Mọi phản hồi học thuật hoặc báo
                cáo sai sót hiển thị đều được Ban quản trị tiếp nhận, rà soát và cập nhật minh bạch.
              </li>
            </ul>

            <div className="bento-surface__chips" style={{ marginTop: "1.8rem" }}>
              <Link href="/lien-he" className="bento-surface__chip">
                Liên hệ &amp; Góp ý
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
