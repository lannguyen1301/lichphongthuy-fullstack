"use client";

import { useEffect } from "react";
import MainLayout from "@/layouts/MainLayout.jsx";

/**
 * Trang xử lý lỗi runtime cục bộ (Next.js App Router Error Boundary — Mã 500).
 * Giữ nguyên ngôn ngữ Bento UI 5 hành × Light/Dark chuẩn WCAG, tuyệt đối không in stack trace ra giao diện.
 */
export default function AppError({ error, reset }) {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" &&
      typeof console !== "undefined" &&
      typeof console.error === "function"
    ) {
      console.error("[NextAppError]", error?.message || "Runtime error");
    }
  }, [error]);

  return (
    <MainLayout>
      <div className="container bento-status" role="alert">
        <section className="bento-status__card bento-error-surface" aria-labelledby="app-error-title">
          <div className="bento-status__hero">
            <div className="bento-status__copy">
              <span className="bento-status__eyebrow bento-status__eyebrow--error">
                Mã 500 • Sự cố tạm thời
              </span>
              <h1 id="app-error-title" className="bento-status__title">
                Trang này vừa gặp gián đoạn khi tải dữ liệu
              </h1>
              <p className="bento-status__desc">
                Kết nối máy chủ có thể vừa tạm ngắt hoặc xảy ra lỗi ngoài dự kiến trong phiên hiển
                thị. Bạn hãy bấm Thử tải lại hoặc quay về Trang chủ để tiếp tục tra cứu bình thường.
              </p>
            </div>

            <div
              className="bento-status__code-box bento-status__code-box--error"
              aria-hidden="true"
            >
              <span className="bento-status__code">500</span>
              <span className="bento-status__code-label">Lỗi hệ thống</span>
            </div>
          </div>

          <div className="bento-status__actions">
            <button
              type="button"
              className="bento-status__btn bento-status__btn--primary"
              onClick={() => reset?.()}
            >
              Thử tải lại trang
            </button>
            <a href="/" className="bento-status__btn">
              Về Trang chủ
            </a>
            <a href="/lich-ngay" className="bento-status__btn">
              Lịch Hôm Nay
            </a>
          </div>

          <div className="bento-status__section">
            <span className="bento-status__section-label">Gợi ý khắc phục nhanh</span>
            <div className="bento-status__grid bento-status__grid--two">
              <div className="bento-status__shortcut bento-status__shortcut--static">
                <span className="bento-status__shortcut-tag">Bước 1</span>
                <strong className="bento-status__shortcut-title">Tải lại phiên hiện tại</strong>
                <p className="bento-status__shortcut-desc">
                  Bấm nút Thử tải lại ở trên để khôi phục nhanh mà không làm mất giao diện Ngũ Hành
                  đang chọn.
                </p>
              </div>
              <div className="bento-status__shortcut bento-status__shortcut--static">
                <span className="bento-status__shortcut-tag">Bước 2</span>
                <strong className="bento-status__shortcut-title">Tiếp tục từ Trang chủ</strong>
                <p className="bento-status__shortcut-desc">
                  Các tính năng Lịch Vạn Niên, Văn Khấn và tra cứu cốt lõi luôn sẵn sàng ngay cả khi
                  mạng chập chờn.
                </p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
