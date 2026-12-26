import { Link } from "react-router-dom";

export function SignInView() {
  return (
    <article className="bento-surface bento-surface--elevated">
      <span className="bento-surface__eyebrow">Tài khoản • Chặng 3.3</span>
      <h2 className="bento-surface__title">Đăng nhập Lịch Phong Thủy</h2>
      <p className="bento-surface__desc">
        Khung <code>AuthLayout</code> đã hoạt động. Ở Chặng 3.3 sẽ tích hợp biểu mẫu{" "}
        <code>react-hook-form</code> + <code>yup</code>, kết nối{" "}
        <code>POST /api/v1/auth/login</code> cùng cơ chế tự động Refresh Token Rotation.
      </p>
      <div className="bento-surface__chips">
        <Link to="/dang-ky" className="bento-surface__chip is-active">
          Chưa có tài khoản? Đăng ký
        </Link>
        <Link to="/" className="bento-surface__chip">
          Trải nghiệm không cần đăng nhập
        </Link>
      </div>
    </article>
  );
}

export default SignInView;
