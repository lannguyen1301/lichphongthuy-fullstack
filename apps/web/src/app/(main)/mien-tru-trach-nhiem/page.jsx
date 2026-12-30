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

const PAGE_TITLE = "Miễn Trừ Trách Nhiệm & Giới Hạn Tham Khảo";
const PAGE_DESCRIPTION =
  "Tuyên bố miễn trừ trách nhiệm của Lịch Phong Thủy (lichphongthuy.vn): mọi thông tin Lịch Vạn Niên, Phong Thủy SIM, Kỳ Môn Độn Giáp, Huyền Không Phi Tinh, Kinh Dịch và luận giải AI chỉ mang tính tham khảo văn hóa – chiêm nghiệm.";
const PAGE_PATH = "/mien-tru-trach-nhiem";

export const metadata = buildPageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
  keywords: [
    "miễn trừ trách nhiệm lịch phong thủy",
    "tham khảo văn hóa chiêm nghiệm",
    "giới hạn luận giải ai",
    "lưu ý sử dụng lịch vạn niên",
  ],
});

export default function DisclaimerPage() {
  const disclaimerJsonLd = buildWebPageJsonLd({
    type: "WebPage",
    name: PAGE_TITLE,
    description: PAGE_DESCRIPTION,
    path: PAGE_PATH,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Trang chủ", path: "/" },
    { name: "Miễn trừ trách nhiệm", path: PAGE_PATH },
  ]);

  return (
    <div className="seo-page">
      <JsonLd id="jsonld-disclaimer-page" data={[disclaimerJsonLd, breadcrumbJsonLd]} />

      <div className="container">
        <div className="seo-page__stack">
          <nav className="seo-breadcrumb" aria-label="Đường dẫn điều hướng">
            <Link href="/">Trang chủ</Link>
            <span className="seo-breadcrumb__sep" aria-hidden="true">
              /
            </span>
            <span className="seo-breadcrumb__current">Miễn trừ trách nhiệm</span>
          </nav>

          <header className="seo-legal-hero">
            <span className="seo-legal-hero__eyebrow">Tuyên bố minh bạch • Văn hóa &amp; Chiêm nghiệm</span>
            <h1 className="seo-legal-hero__title">Tuyên Bố Miễn Trừ Trách Nhiệm</h1>
            <p className="seo-legal-hero__lead">
              Toàn bộ dữ liệu tính toán, thư viện tra cứu và nội dung diễn giải trên{" "}
              <strong>{SITE_NAME}</strong> được cung cấp với mục đích nghiên cứu lịch pháp, bảo tồn
              văn hóa truyền thống Phương Đông và hỗ trợ chiêm nghiệm tinh thần tích cực —{" "}
              <strong>
                tuyệt đối không thay thế cho các tư vấn chuyên môn Y tế, Pháp lý hay Đầu tư Tài
                chính
              </strong>
              .
            </p>
            <div className="seo-legal-hero__meta">
              <span>
                <strong>Phạm vi áp dụng:</strong> Mọi công cụ tính toán &amp; Trợ lý AI
              </span>
              <span>
                <strong>Cập nhật lần cuối:</strong> 29/12/2026
              </span>
            </div>
          </header>

          <section className="seo-legal-section" aria-labelledby="disclaimer-scope-heading">
            <h2 id="disclaimer-scope-heading" className="seo-legal-section__title">
              1. Bản chất tham khảo văn hóa – chiêm nghiệm của các công cụ
            </h2>
            <p className="seo-legal-section__text">
              Các kết quả hiển thị trên nền tảng — bao gồm nhưng không giới hạn ở{" "}
              <strong>Lịch Vạn Niên (Âm – Dương lịch, 24 Tiết Khí, Trực, Sao, Giờ Hoàng Đạo)</strong>
              , <strong>Tra cứu Phong Thủy SIM</strong>, <strong>Kỳ Môn Độn Giáp</strong>,{" "}
              <strong>Huyền Không Phi Tinh</strong>, <strong>64 Quẻ Kinh Dịch</strong>,{" "}
              <strong>Văn Khấn cổ truyền</strong> và <strong>phần luận giải từ Trợ lý AI</strong> —
              đều được xây dựng dựa trên hệ thống học thuyết cổ học Phương Đông (Hậu Thiên Lạc Thư,
              Hà Đồ, Âm Dương Ngũ Hành).
            </p>
            <p className="seo-legal-section__text">
              Trong lịch sử học thuật Á Đông, mỗi bộ môn đều tồn tại nhiều trường phái và cách chiết
              tự khác nhau. Dù đội ngũ kỹ thuật đã chuẩn hóa thuật toán tính toán nhất quán theo múi
              giờ Việt Nam (UTC+7), mọi nhận định về sự tương hợp, cát – hung hay xu hướng thuận lợi{" "}
              <strong>
                chỉ mang giá trị tham khảo văn hóa và chiêm nghiệm cá nhân, không phải là bằng chứng
                khoa học thực nghiệm hay lời tiên tri định mệnh bắt buộc xảy ra
              </strong>
              .
            </p>
          </section>

          <section className="seo-legal-section" aria-labelledby="disclaimer-professional-heading">
            <h2 id="disclaimer-professional-heading" className="seo-legal-section__title">
              2. Không thay thế tư vấn Y tế, Pháp lý và Đầu tư Tài chính
            </h2>
            <div className="seo-legal-callout">
              <h3 className="seo-legal-callout__title">Nguyên tắc phân định chuyên môn bắt buộc</h3>
              <p className="seo-legal-callout__text">
                Người dùng tuyệt đối không sử dụng kết quả xem ngày, xem quẻ, xem sao tinh bàn hay
                đánh giá số SIM để trì hoãn hoặc thay thế lời khuyên từ các chuyên gia được cấp phép
                hành nghề trong các lĩnh vực trọng yếu dưới đây:
              </p>
            </div>

            <div className="seo-legal-grid" style={{ marginTop: "1.6rem" }}>
              <article className="seo-legal-card">
                <span className="seo-legal-card__badge">Y tế &amp; Tâm lý</span>
                <h3 className="seo-legal-card__title">Không thay thế chẩn đoán y khoa</h3>
                <p className="seo-legal-card__desc">
                  Các gợi ý về nhịp sinh học theo Tiết Khí hay cân bằng Ngũ Hành không phải là chỉ
                  định khám chữa bệnh. Khi gặp vấn đề sức khỏe thể chất hoặc tinh thần, bạn cần thăm
                  khám trực tiếp tại cơ sở y tế và tuân thủ phác đồ của bác sĩ chuyên khoa.
                </p>
              </article>

              <article className="seo-legal-card">
                <span className="seo-legal-card__badge">Pháp lý &amp; Hành chính</span>
                <h3 className="seo-legal-card__title">Không thay thế tư vấn luật sư</h3>
                <p className="seo-legal-card__desc">
                  Mọi quyết định ký kết hợp đồng, giải quyết tranh chấp dân sự/thương mại, thủ tục
                  nhà đất hay hôn nhân gia đình phải căn cứ trên quy định pháp luật hiện hành và ý
                  kiến tư vấn của luật sư hoặc cơ quan có thẩm quyền.
                </p>
              </article>

              <article className="seo-legal-card">
                <span className="seo-legal-card__badge">Tài chính &amp; Đầu tư</span>
                <h3 className="seo-legal-card__title">Không phải khuyến nghị đầu tư</h3>
                <p className="seo-legal-card__desc">
                  Thông tin chọn giờ khai trương, hướng bàn làm việc, quẻ Dịch hay điểm số SIM hoàn
                  toàn không phải là lời khuyên đầu tư chứng khoán, bất động sản, tài sản số hay cam
                  kết lợi nhuận kinh doanh.
                </p>
              </article>
            </div>
          </section>

          <section className="seo-legal-section" aria-labelledby="disclaimer-ai-heading">
            <h2 id="disclaimer-ai-heading" className="seo-legal-section__title">
              3. Giới hạn của phần luận giải bằng Trí tuệ nhân tạo (AI)
            </h2>
            <p className="seo-legal-section__text">
              Trên <strong>{SITE_NAME}</strong>, mọi thông số gốc (Can Chi, Tiết Khí, Cục số Kỳ Môn,
              Tinh bàn Phi Tinh, Quẻ Dịch, tổ hợp số SIM) đều do bộ máy thuật toán xác định
              (Deterministic Engine) tính toán trước. Trợ lý AI chỉ đảm nhiệm bước diễn đạt lại dữ
              liệu JSON đó thành văn bản tiếng Việt dễ hiểu và gợi ý các giải pháp cân bằng thực tế
              (như sắp xếp góc làm việc gọn gàng, điều chỉnh thói quen sinh hoạt).
            </p>
            <p className="seo-legal-section__text">
              Tuy nhiên, do đặc trưng xác suất của mô hình ngôn ngữ lớn (LLM), nội dung diễn đạt của
              AI đôi khi có thể chưa bao quát hết bối cảnh đời thực hoặc có cách dùng từ chưa hoàn
              hảo. Người dùng cần đọc với tư duy phản biện tỉnh táo, chọn lọc những gợi ý tích cực
              và phù hợp nhất với hoàn cảnh thực tế của bản thân.
            </p>
          </section>

          <section className="seo-legal-section" aria-labelledby="disclaimer-liability-heading">
            <h2 id="disclaimer-liability-heading" className="seo-legal-section__title">
              4. Tự chủ quyết định &amp; Giới hạn trách nhiệm pháp lý
            </h2>
            <ul className="seo-checklist">
              <li>
                <strong>{SITE_NAME}</strong> kiên quyết phản đối mọi hành vi mê tín dị đoan, lợi
                dụng tâm linh để trục lợi. Chúng tôi không bán SIM phong thủy, không bán vật phẩm
                giải hạn và không cam kết bất kỳ sự thay đổi vận mệnh siêu nhiên nào.
              </li>
              <li>
                Thành công và hạnh phúc trong cuộc sống phụ thuộc trước hết vào năng lực chuyên môn,
                đạo đức, pháp luật và nỗ lực thực tế của mỗi con người. Mọi hành động hoặc quyết
                định của người dùng sau khi tham khảo thông tin trên website hoàn toàn thuộc quyền
                tự quyết và tự chịu trách nhiệm của chính người dùng.
              </li>
              <li>
                Ban quản trị không chịu trách nhiệm đối với bất kỳ tổn thất trực tiếp, gián tiếp hay
                hệ quả phát sinh nào từ việc áp dụng máy móc nội dung tham khảo trên website, cũng
                như nội dung thuộc các trang web/quảng cáo của bên thứ ba được liên kết ngoài phạm
                vi kiểm soát trực tiếp của chúng tôi.
              </li>
            </ul>

            <p className="seo-legal-section__text" style={{ marginTop: "1.4rem" }}>
              Mọi góp ý hoặc câu hỏi cần làm rõ thêm về nội dung tuyên bố này, vui lòng gửi về{" "}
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
              <Link href="/dieu-khoan-su-dung" className="bento-surface__chip">
                Điều khoản sử dụng
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
