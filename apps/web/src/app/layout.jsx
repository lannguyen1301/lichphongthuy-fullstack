import "@/styles/main.scss";
import { appConfig } from "@/config/env.js";
import { buildThemeInitScript } from "@/lib/themeScript.js";
import AppProviders from "@/app/providers.jsx";

export const metadata = {
  metadataBase: new URL(appConfig.appUrl || "http://localhost:5173"),
  title: {
    default: "Lịch Phong Thủy — Lịch Vạn Niên, Kỳ Môn, Phi Tinh & Phong Thủy SIM",
    template: "%s | Lịch Phong Thủy",
  },
  description:
    "Lịch Phong Thủy v2 — Lịch Vạn Niên, Bát Tự, Huyền Không Phi Tinh, Kỳ Môn Độn Giáp, Tra cứu Phong Thủy SIM & Trợ lý AI luận giải thực dụng.",
  icons: {
    icon: "/assets/icons/ying-yang-2.svg",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

const PRELOAD_LOCAL_FONTS = [
  "/assets/fonts/PlusJakartaSans-Regular.woff2",
  "/assets/fonts/PlusJakartaSans-SemiBold.woff2",
  "/assets/fonts/PlusJakartaSans-Bold.woff2",
  "/assets/fonts/PlusJakartaSans-ExtraBold.woff2",
];

export default function RootLayout({ children }) {
  const themeInitScript = buildThemeInitScript();

  return (
    <html
      lang="vi"
      data-theme={appConfig.defaultTheme}
      data-color-mode={appConfig.defaultColorMode}
      suppressHydrationWarning
    >
      <head>
        {PRELOAD_LOCAL_FONTS.map((fontHref) => (
          <link
            key={fontHref}
            rel="preload"
            href={fontHref}
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
        ))}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
