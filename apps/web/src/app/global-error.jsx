"use client";

import { useEffect } from "react";
import "@/styles/main.scss";
import { appConfig } from "@/config/env.js";
import { buildThemeInitScript } from "@/lib/themeScript.js";

/**
 * Trang xử lý lỗi nghiêm trọng cấp Root Layout (Next.js App Router Global Error Boundary).
 * Tự khôi phục theme Ngũ Hành & Dark Mode từ localStorage (có try/catch) mà không cần RootLayout.
 * Tuyệt đối không hiển thị raw stack trace ra giao diện người dùng.
 */
export default function GlobalError({ error, reset }) {
  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" &&
      typeof console !== "undefined" &&
      typeof console.error === "function"
    ) {
      console.error("[NextGlobalError]", error?.message || "Global runtime error");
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
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Sự cố hệ thống | Lịch Phong Thủy</title>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <main className="container bento-status" role="alert">
          <section className="bento-status__card" aria-labelledby="global-error-title">
            <div className="bento-status__hero">
              <div className="bento-status__copy">
                <span className="bento-status__eyebrow bento-status__eyebrow--error">
                  Mã 500 • Bảo vệ hệ thống
                </span>
                <h1 id="global-error-title" className="bento-status__title">
                  Hệ thống vừa gặp sự cố ngoài dự kiến
                </h1>
                <p className="bento-status__desc">
                  Rất tiếc, phiên hiển thị hiện tại vừa gặp gián đoạn tạm thời. Bạn hãy bấm Thử tải
                  lại hoặc quay về Trang chủ Lịch Phong Thủy.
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
                Thử lại ngay
              </button>
              <a href="/" className="bento-status__btn">
                Về Trang chủ
              </a>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
