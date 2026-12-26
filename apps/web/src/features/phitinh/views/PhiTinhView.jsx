import { Link } from "react-router-dom";

export function PhiTinhView() {
  return (
    <div className="container">
      <section className="bento-surface bento-surface--elevated">
        <span className="bento-surface__eyebrow">Thẩm Thị Huyền Không • Vận 1–9</span>
        <h1 className="bento-surface__title">Huyền Không Phi Tinh &amp; Tinh Bàn 24 Sơn</h1>
        <p className="bento-surface__desc">
          Khung định tuyến <code>/phi-tinh</code> đã sẵn sàng kết nối với{" "}
          <code>PhiTinhEngine</code> và API <code>/api/v1/phitinh</code> để lập tinh bàn Thời Không
          lẫn Tinh Bàn Nhà Ở (Hạ Quái &amp; Thế Quái) cá nhân hóa theo Cung Phi Bát Trạch.
        </p>
        <div className="bento-surface__chips">
          <Link to="/" className="bento-surface__chip">
            Về Trang chủ
          </Link>
          <Link to="/ho-so" className="bento-surface__chip">
            Xem Hồ sơ Bản mệnh
          </Link>
        </div>
      </section>
    </div>
  );
}

export default PhiTinhView;
