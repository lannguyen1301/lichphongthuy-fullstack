export default function manifest() {
  return {
    name: "Lịch Phong Thủy — Lịch Vạn Niên",
    short_name: "Lịch Phong Thủy",
    description:
      "Lịch Vạn Niên GMT+7, Bát Tự, Huyền Không Phi Tinh, Kỳ Môn Độn Giáp, Tra cứu Phong Thủy SIM, 64 Quẻ Kinh Dịch & Văn Khấn cổ truyền.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    lang: "vi",
    dir: "ltr",
    background_color: "#141311",
    theme_color: "#141311",
    categories: ["lifestyle", "utilities", "education"],
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
