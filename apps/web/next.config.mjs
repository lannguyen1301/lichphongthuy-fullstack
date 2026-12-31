/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@lichphongthuy/shared-engines"],
  sassOptions: {
    silenceDeprecations: ["legacy-js-api"],
  },
  webpack(config) {
    config.resolve.alias = {
      ...(config.resolve.alias || {}),
      // Trỏ thống nhất về entrypoint ESM không phụ thuộc fs/__dirname cho cả SSR và Client bundle
      "@lichphongthuy/shared-engines$": "@lichphongthuy/shared-engines/browser",
    };
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
        ],
      },
    ];
  },
  async rewrites() {
    const apiOrigin = String(
      process.env.INTERNAL_API_ORIGIN ||
        process.env.API_PROXY_TARGET ||
        process.env.VITE_API_PROXY_TARGET ||
        "http://localhost:4000"
    )
      .trim()
      .replace(/\/+$/, "");

    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiOrigin}/api/v1/:path*`,
      },
      {
        source: "/uploads/:path*",
        destination: `${apiOrigin}/uploads/:path*`,
      },
    ];
  },
  async redirects() {
    return [
      // Redirect toàn bộ URL .html bản tĩnh v1 (lichphongthuy2) sang route Next.js v2 (Permanent)
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/profile.html", destination: "/ho-so", permanent: true },
      { source: "/battrach.html", destination: "/bat-trach", permanent: true },
      { source: "/saohan.html", destination: "/sao-han", permanent: true },
      { source: "/xongdat.html", destination: "/xong-dat", permanent: true },
      { source: "/dungsu.html", destination: "/dung-su", permanent: true },
      { source: "/utilities.html", destination: "/tien-ich", permanent: true },
      { source: "/tuvi.html", destination: "/tu-vi", permanent: true },
      { source: "/bazi.html", destination: "/bat-tu", permanent: true },
      { source: "/xemtuoi.html", destination: "/hop-tuoi", permanent: true },
      { source: "/phitinh.html", destination: "/phi-tinh", permanent: true },
      { source: "/kymon.html", destination: "/ky-mon", permanent: true },
      { source: "/sim.html", destination: "/phong-thuy-sim", permanent: true },
      { source: "/vankhan.html", destination: "/van-khan", permanent: true },
      { source: "/festival.html", destination: "/ngay-le", permanent: true },
      { source: "/day.html", destination: "/lich-ngay", permanent: true },
      { source: "/week.html", destination: "/lich-tuan", permanent: true },
      { source: "/month.html", destination: "/lich-thang", permanent: true },
      { source: "/year.html", destination: "/lich-nam", permanent: true },
      { source: "/clock.html", destination: "/dong-ho", permanent: true },

      // Redirect URL ngắn chuẩn SEO từ bản v1 (Permanent)
      { source: "/sim", destination: "/phong-thuy-sim", permanent: true },
      { source: "/kymon", destination: "/ky-mon", permanent: true },
      { source: "/phitinh", destination: "/phi-tinh", permanent: true },
      { source: "/profile", destination: "/ho-so", permanent: true },

      // Alias tiếng Anh đồng bộ link trong email Backend (307 Temporary, tự động giữ nguyên ?token=...)
      { source: "/sign-in", destination: "/dang-nhap", permanent: false },
      { source: "/sign-up", destination: "/dang-ky", permanent: false },
      { source: "/forgot-password", destination: "/quen-mat-khau", permanent: false },
      { source: "/reset-password", destination: "/dat-lai-mat-khau", permanent: false },
      { source: "/verify-email", destination: "/xac-thuc-email", permanent: false },
    ];
  },
};

export default nextConfig;
