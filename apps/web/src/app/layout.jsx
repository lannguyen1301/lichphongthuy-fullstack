import "@/styles/main.scss";
import { appConfig } from "@/config/env.js";
import JsonLd from "@/components/seo/JsonLd.jsx";
import {
  BRAND_ICON_PATH,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
  DEFAULT_TWITTER_IMAGE,
  MANIFEST_PATH,
  SITE_NAME,
  SITE_URL,
  buildWebSiteJsonLd,
} from "@/lib/seo.js";
import { buildThemeInitScript } from "@/lib/themeScript.js";
import AppProviders from "@/app/providers.jsx";

const DEFAULT_TITLE = "Lịch Phong Thủy — Lịch Vạn Niên, Kỳ Môn, Phi Tinh & Phong Thủy SIM";
const DEFAULT_DESC =
  "Lịch Phong Thủy v2 — Lịch Vạn Niên GMT+7, Bát Tự, Huyền Không Phi Tinh, Kỳ Môn Độn Giáp, Tra cứu Phong Thủy SIM, 64 Quẻ Kinh Dịch, Văn Khấn & Trợ lý AI luận giải thực dụng.";

// Lưu ý: KHÔNG đặt cứng alternates.canonical ở root layout để từng route tự gắn canonical riêng qua buildPageMetadata.
export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: DEFAULT_DESC,
  manifest: MANIFEST_PATH,
  icons: {
    icon: [
      {
        url: BRAND_ICON_PATH,
        type: "image/svg+xml",
        sizes: "any",
      },
    ],
    shortcut: [BRAND_ICON_PATH],
    apple: [
      {
        url: BRAND_ICON_PATH,
        type: "image/svg+xml",
      },
    ],
  },
  openGraph: {
    type: "website",
    locale: "vi_VN",
    siteName: SITE_NAME,
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
    images: [
      {
        url: DEFAULT_OG_IMAGE,
        width: DEFAULT_OG_IMAGE_WIDTH,
        height: DEFAULT_OG_IMAGE_HEIGHT,
        type: "image/png",
        alt: SITE_NAME,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: DEFAULT_DESC,
    images: [DEFAULT_TWITTER_IMAGE],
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
        <JsonLd id="ld-website" data={buildWebSiteJsonLd()} />
      </head>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
