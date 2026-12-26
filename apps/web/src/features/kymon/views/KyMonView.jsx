import { Link } from "react-router-dom";

export function KyMonView() {
  return (
    <div className="container">
      <section className="bento-surface bento-surface--elevated">
        <span className="bento-surface__eyebrow">Thời Gia Chuyển Bàn • Chặng 3.4</span>
        <h1 className="bento-surface__title">Kỳ Môn Độn Giáp — Sách Bổ Pháp</h1>
        <p className="bento-surface__desc">
          Khung định tuyến <code>/ky-mon</code> đã sẵn sàng. Ở Chặng 3.4 sẽ lắp đặt 4 Tab Bento,
          bàn Cửu Cung Lạc Thư (Ký Khôn Nhị Cung), La bàn 24 Sơn và công cụ đối chiếu mục đích Dụng
          Thần kết nối <code>POST /api/v1/kymon/chart</code>.
        </p>
        <div className="bento-surface__chips">
          <Link to="/" className="bento-surface__chip">
            Về Trang chủ
          </Link>
          <Link to="/phi-tinh" className="bento-surface__chip">
            Sang Huyền Không Phi Tinh
          </Link>
        </div>
      </section>
    </div>
  );
}

export default KyMonView;
