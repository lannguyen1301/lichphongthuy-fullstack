import { Link } from "react-router-dom";

export function SimView() {
  return (
    <div className="container">
      <section className="bento-surface bento-surface--elevated">
        <span className="bento-surface__eyebrow">Phân hệ Lõi • Chặng 3.4</span>
        <h1 className="bento-surface__title">Tra cứu &amp; Chấm điểm Phong Thủy SIM</h1>
        <p className="bento-surface__desc">
          Khung định tuyến <code>/phong-thuy-sim</code> đã sẵn sàng. Ở Chặng 3.4 sẽ tích hợp trọn bộ
          4 tầng chấm điểm (Bát Cực Linh Số, Ngũ Hành Lạc Thư/Hà Đồ + Dụng Thần Bát Tự, Quẻ Kinh
          Dịch Mai Hoa, 80 Linh Động Số), đối chiếu 5 ngành nghề và 4 ô gợi ý cân bằng thực dụng
          nối trực tiếp với <code>POST /api/v1/sim/analyze</code>.
        </p>
        <div className="bento-surface__chips">
          <Link to="/" className="bento-surface__chip">
            Về Trang chủ
          </Link>
          <Link to="/ky-mon" className="bento-surface__chip">
            Sang Kỳ Môn Độn Giáp
          </Link>
        </div>
      </section>
    </div>
  );
}

export default SimView;
