"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";

export function NotFoundView() {
  return (
    <div className="container">
      <section className="bento-surface bento-surface--elevated">
        <span className="bento-surface__eyebrow">Mã 404 • Không tìm thấy trang</span>
        <h1 className="bento-surface__title">Đường dẫn bạn truy cập không tồn tại</h1>
        <p className="bento-surface__desc">
          Vui lòng kiểm tra lại địa chỉ URL hoặc quay về Trang chủ để tiếp tục tra cứu Lịch Vạn
          Niên, Phong Thủy SIM, Kỳ Môn Độn Giáp và Huyền Không Phi Tinh.
        </p>
        <div className="bento-surface__chips">
          <Link to="/" className="bento-surface__chip is-active">
            Quay về Trang chủ
          </Link>
        </div>
      </section>
    </div>
  );
}

export default NotFoundView;
