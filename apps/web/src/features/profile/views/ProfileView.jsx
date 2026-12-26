import { Link } from "react-router-dom";

export function ProfileView() {
  return (
    <div className="container">
      <section className="bento-surface bento-surface--elevated">
        <span className="bento-surface__eyebrow">Cá Nhân Hóa • Chặng 3.3</span>
        <h1 className="bento-surface__title">Hồ sơ Bản mệnh &amp; Gia đình</h1>
        <p className="bento-surface__desc">
          Khung định tuyến <code>/ho-so</code> đã sẵn sàng. Ở Chặng 3.3 sẽ bảo vệ qua{" "}
          <code>PrivateRoute</code>, đồng bộ CRUD với <code>/api/v1/profile</code>,{" "}
          <code>/api/v1/family-members</code> và danh sách lá số đã lưu{" "}
          <code>/api/v1/readings</code>.
        </p>
        <div className="bento-surface__chips">
          <Link to="/dang-nhap" className="bento-surface__chip is-active">
            Đăng nhập tài khoản
          </Link>
          <Link to="/" className="bento-surface__chip">
            Về Trang chủ
          </Link>
        </div>
      </section>
    </div>
  );
}

export default ProfileView;
