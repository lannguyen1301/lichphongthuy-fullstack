import { useEffect, useState } from "react";

const ELEMENT_ACCENTS = Object.freeze({
  water: "#38bdf8",
  earth: "#eab308",
  wood: "#22c55e",
  metal: "#e2e8f0",
  fire: "#f97316",
});

function resolvePublicAssetPath(rawPath) {
  if (!rawPath || typeof rawPath !== "string") return "";
  if (rawPath.startsWith("/")) return rawPath;
  if (rawPath.startsWith("./")) return `/${rawPath.slice(2)}`;
  return `/${rawPath}`;
}

/**
 * PhiTinhStarArtwork — Hiển thị Thẻ bài SVG Cửu Tinh gốc (`/assets/images/phitinh/01..09.svg`)
 * kèm Fallback vector Luxury Minimalist tự dựng nếu ảnh thiếu/lỗi — đảm bảo 0 lỗi 404.
 */
export function PhiTinhStarArtwork({
  star,
  forceFallback = false,
  priority = false,
  className = "",
}) {
  const src = resolvePublicAssetPath(star?.cardSvg);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!star) return null;

  if (src && !forceFallback && !failed) {
    return (
      <img
        src={src}
        alt={`Thẻ Cửu Tinh ${star.fullName || star.name}`}
        width={400}
        height={600}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : "low"}
        className={className || undefined}
        onError={() => setFailed(true)}
      />
    );
  }

  const accent = ELEMENT_ACCENTS[star.element] || "#d4af37";

  return (
    <svg
      viewBox="0 0 400 600"
      role="img"
      aria-label={`Thẻ Cửu Tinh ${star.fullName || star.name}`}
      style={{ width: "100%", height: "100%", display: "block" }}
    >
      <defs>
        <radialGradient id={`pt-star-glow-${star.num}`} cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.32" />
          <stop offset="100%" stopColor="#09101e" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="400" height="600" fill="#0b1426" />
      <rect width="400" height="600" fill={`url(#pt-star-glow-${star.num})`} />
      <rect
        x="20"
        y="20"
        width="360"
        height="560"
        rx="22"
        fill="none"
        stroke={accent}
        strokeOpacity="0.55"
        strokeWidth="2"
      />
      <rect
        x="32"
        y="32"
        width="336"
        height="536"
        rx="16"
        fill="none"
        stroke="#d4af37"
        strokeOpacity="0.28"
        strokeDasharray="6 6"
      />

      <text
        x="200"
        y="86"
        textAnchor="middle"
        fill="#fde68a"
        fontSize="16"
        fontWeight="800"
        letterSpacing="3"
      >
        CỬU TINH HUYỀN KHÔNG • SAO SỐ {star.num}
      </text>

      <circle
        cx="200"
        cy="248"
        r="92"
        fill="none"
        stroke={accent}
        strokeWidth="2.2"
        strokeOpacity="0.7"
      />
      <circle
        cx="200"
        cy="248"
        r="72"
        fill="#111c33"
        stroke="#d4af37"
        strokeWidth="1.2"
        strokeOpacity="0.45"
      />

      <text
        x="200"
        y="274"
        textAnchor="middle"
        fill="#ffffff"
        fontSize="78"
        fontWeight="800"
      >
        {star.num}
      </text>

      <text
        x="200"
        y="394"
        textAnchor="middle"
        fill="#f8fafc"
        fontSize="26"
        fontWeight="800"
      >
        {star.fullName || star.name}
      </text>

      <text
        x="200"
        y="432"
        textAnchor="middle"
        fill={accent}
        fontSize="22"
        fontWeight="700"
      >
        {star.hanzi || ""} • Hành {star.elementVn || ""} ({star.trigram || ""})
      </text>

      <text
        x="200"
        y="520"
        textAnchor="middle"
        fill="#cbd5e1"
        fontSize="15"
        fontWeight="700"
      >
        {star.period9Status || ""}
      </text>
    </svg>
  );
}

export default PhiTinhStarArtwork;
