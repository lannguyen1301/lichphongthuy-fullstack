"use client";

import { useEffect } from "react";
import MainLayout from "@/layouts/MainLayout.jsx";

/**
 * Trang xử lý lỗi runtime cục bộ (Next.js App Router Error Boundary).
 * Giữ nguyên theme Ngũ Hành & Dark Mode đang hoạt động qua hệ biến CSS + BEM `.bento-error`.
 */
export default function AppError({ error, reset }) {
  useEffect(() => {
    if (typeof console !== "undefined" && typeof console.error === "function") {
      console.error("[NextAppError]", error);
    }
  }, [error]);

  return (
    <MainLayout>
      <div className="container" role="alert">
        <section className="bento-error">
          <span className="bento-surface__eyebrow">Mã 500 • Sự cố tạm thời</span>
          <h1 className="bento-surface__title">Trang này vừa gặp sự cố khi tải dữ liệu</h1>
          <p className="bento-surface__desc">
            Kết nối mạng có thể bị gián đoạn hoặc hệ thống vừa gặp lỗi ngoài dự kiến. Bạn hãy thử
            tải lại hoặc quay về Trang chủ để tiếp tục tra cứu.
          </p>
          <div className="bento-error__actions">
            <button
              type="button"
              className="bento-surface__chip is-active"
              onClick={() => reset?.()}
            >
              Thử tải lại trang
            </button>
            <a href="/" className="bento-surface__chip">
              Về Trang chủ
            </a>
          </div>
        </section>
      </div>
    </MainLayout>
  );
}
