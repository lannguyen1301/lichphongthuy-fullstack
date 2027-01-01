"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";

const QUICK_SHORTCUTS = [
  {
    to: "/lich-ngay",
    tag: "Lịch Vạn Niên GMT+7",
    title: "Lịch Hôm Nay",
    desc: "Xem ngày Hoàng Đạo, Giờ tốt, 24 Tiết Khí và Hướng xuất hành chuẩn xác.",
    cta: "Mở Lịch Hôm Nay →",
  },
  {
    to: "/van-khan",
    tag: "Nghi Lễ Cổ Truyền",
    title: "Kho Văn Khấn",
    desc: "Tuyển tập bài khấn Mùng 1, Ngày Rằm, Lễ Tết, Nhập Trạch và Gia Tiên.",
    cta: "Xem Văn Khấn →",
  },
  {
    to: "/ngay-le",
    tag: "Sự Kiện Trong Năm",
    title: "Ngày Lễ & Tết Việt",
    desc: "Tra cứu ngày lễ lớn, đếm ngược Tết Nguyên Đán và lịch nghỉ lễ trong năm.",
    cta: "Xem Ngày Lễ →",
  },
];

export function NotFoundView() {
  return (
    <div className="container bento-status">
      <section className="bento-status__card" aria-labelledby="not-found-title">
        <div className="bento-status__hero">
          <div className="bento-status__copy">
            <span className="bento-status__eyebrow">Mã 404 • Không tìm thấy trang</span>
            <h1 id="not-found-title" className="bento-status__title">
              Đường dẫn bạn truy cập không tồn tại
            </h1>
            <p className="bento-status__desc">
              Trang này có thể đã được di chuyển, đổi đường dẫn hoặc địa chỉ URL bị nhập thiếu ký
              tự. Bạn có thể quay về Trang chủ hoặc mở nhanh các chuyên mục tra cứu bên dưới.
            </p>
          </div>

          <div className="bento-status__code-box" aria-hidden="true">
            <span className="bento-status__code">404</span>
            <span className="bento-status__code-label">Not Found</span>
          </div>
        </div>

        <div className="bento-status__actions">
          <Link to="/" className="bento-status__btn bento-status__btn--primary">
            Quay về Trang chủ
          </Link>
          <Link to="/lich-ngay" className="bento-status__btn">
            Lịch Hôm Nay
          </Link>
          <Link to="/van-khan" className="bento-status__btn">
            Văn Khấn Cổ Truyền
          </Link>
        </div>

        <div className="bento-status__section">
          <span className="bento-status__section-label">Lối tắt tra cứu nhanh</span>
          <div className="bento-status__grid">
            {QUICK_SHORTCUTS.map((item) => (
              <Link key={item.to} to={item.to} className="bento-status__shortcut">
                <span className="bento-status__shortcut-tag">{item.tag}</span>
                <strong className="bento-status__shortcut-title">{item.title}</strong>
                <p className="bento-status__shortcut-desc">{item.desc}</p>
                <span className="bento-status__shortcut-cta">{item.cta}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export default NotFoundView;
