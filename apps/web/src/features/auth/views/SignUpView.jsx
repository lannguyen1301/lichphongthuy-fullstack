import { Link } from "react-router-dom";

export function SignUpView() {
  return (
    <article className="bento-surface bento-surface--elevated">
      <span className="bento-surface__eyebrow">Khởi tạo Bản mệnh • Chặng 3.3</span>
      <h2 className="bento-surface__title">Tạo tài khoản mới</h2>
      <p className="bento-surface__desc">
        Khung đăng ký <code>/dang-ky</code> sẽ kết nối <code>POST /api/v1/auth/register</code> và
        hàng đợi xác thực Email tự động ở Chặng 3.3.
      </p>
      <div className="bento-surface__chips">
        <Link to="/dang-nhap" className="bento-surface__chip is-active">
          Đã có tài khoản? Đăng nhập
        </Link>
        <Link to="/" className="bento-surface__chip">
          Về Trang chủ
        </Link>
      </div>
    </article>
  );
}

export default SignUpView;
