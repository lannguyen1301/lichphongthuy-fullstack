"use client";

import { useEffect } from "react";
import "@/styles/main.scss";
import { appConfig } from "@/config/env.js";
import { buildThemeInitScript } from "@/lib/themeScript.js";

/**
 * Trang xử lý lỗi nghiêm trọng cấp Root Layout (Next.js App Router Global Error Boundary).
 * Tự khôi phục theme Ngũ Hành & Dark Mode từ localStorage (có try/catch) mà không cần RootLayout.
 */
export default function GlobalError({ error, reset }) {
  useEffect(() => {
    if (typeof console !== "undefined" && typeof console.error === "function") {
      console.error("[NextGlobalError]", error);
    }
  }, [error]);

  const themeInitScript = buildThemeInitScript();

  return (
    <html
      lang="vi"
      data-theme={appConfig.defaultTheme}
      data-color-mode={appConfig.defaultColorMode}
      suppressHydrationWarning
    >
      <head>
        <title>Sự cố hệ thống | Lịch Phong Thủy</title>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <main className="container" role="alert">
          <section className="bento-error">
            <span className="bento-surface__eyebrow">Mã 500 • Bảo vệ hệ thống</span>
            <h1 className="bento-surface__title">Hệ thống vừa gặp sự cố ngoài dự kiến</h1>
            <p className="bento-surface__desc">
              Rất tiếc, phiên hiển thị hiện tại gặp lỗi tạm thời. Bạn có thể thử khởi tạo lại ngay
              hoặc quay về Trang chủ Lịch Phong Thủy.
            </p>
            <div className="bento-error__actions">
              <button
                type="button"
                className="bento-surface__chip is-active"
                onClick={() => reset?.()}
              >
                Thử lại ngay
              </button>
              <a href="/" className="bento-surface__chip">
                Về Trang chủ
              </a>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
