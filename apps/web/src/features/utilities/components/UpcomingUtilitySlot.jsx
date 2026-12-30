"use client";

import { AppLink as Link } from "@/lib/navigation.jsx";
import { SUB_NAV_MAP, UTILITY_CATEGORIES } from "../utils/utilCore.js";

/**
 * UpcomingUtilitySlot — Khung chờ sạch cho các tab thuộc gói 3D-2 (Kinh Dịch & Tarot, Thần số học)
 * và 3D-3 (Ngày Này Năm Xưa, Cung Hoàng Đạo, Nhịp sinh học, Từ điển Cổ học).
 * Nếu đã có route riêng (/kinh-dich, /danh-nhan), cung cấp nút mở nhanh trực tiếp.
 */
export function UpcomingUtilitySlot({ categoryId, activeSub = "" }) {
  const meta =
    UTILITY_CATEGORIES.find((cat) => cat.id === categoryId) || UTILITY_CATEGORIES[0];
  const subList = SUB_NAV_MAP[categoryId] || [];
  const activeSubMeta = subList.find((item) => item.id === activeSub) || null;

  return (
    <section
      className="util-panel"
      id={`panel-${categoryId}`}
      data-panel-cat={categoryId}
      aria-label={meta.label}
    >
      <div className="util-card">
        <header className="util-card__head">
          <div>
            <h2 className="util-card__title">
              {meta.label}
              {activeSubMeta ? ` • ${activeSubMeta.label}` : ""}
            </h2>
            <p className="util-card__sub">
              {meta.summary ||
                "Công cụ đang được hoàn thiện giao diện tương tác trực tiếp ngay trong Trung tâm Tiện ích."}
            </p>
          </div>
          <span className="util-card__tag">Đang hoàn thiện tích hợp</span>
        </header>

        <article className="util-date-result-banner">
          <div className="util-date-result-banner__main">
            <span className="util-date-result-banner__tag">
              Tiện Ích Cổ Học • {meta.label}
            </span>
            <h3 className="util-date-result-banner__solar">
              {meta.standaloneRoute
                ? `Bạn có thể trải nghiệm ${meta.label} ngay trên trang chuyên biệt`
                : `Module ${meta.label} đang được kết nối trực tiếp vào Trung tâm Tiện ích`}
            </h3>
            <p className="util-date-result-banner__lunar">
              {meta.standaloneRoute
                ? "Phiên bản tích hợp ngay trong bảng điều khiển này sẽ sớm mở khóa trong bản cập nhật kế tiếp."
                : "Khung điều hướng và liên kết chia sẻ đã sẵn sàng; toàn bộ giao diện tương tác sẽ cập nhật ngay trong đợt kế tiếp."}
            </p>
          </div>

          <div className="util-date-result-banner__actions">
            {meta.standaloneRoute ? (
              <Link to={meta.standaloneRoute} className="btn util-btn util-btn--primary">
                <span>{meta.standaloneLabel || `Mở ${meta.label}`}</span>
                <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
              </Link>
            ) : (
              <Link to="/tien-ich?tab=converter" className="btn util-btn util-btn--secondary">
                <span>Dùng Đổi Ngày Âm Dương</span>
                <i className="util-ico util-ico--sm util-ico--arrow-right" aria-hidden="true" />
              </Link>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}

export default UpcomingUtilitySlot;
