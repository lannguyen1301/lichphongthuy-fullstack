import { appConfig } from "@/config/env.js";

export const AD_SLOT_VARIANTS = Object.freeze([
  "leaderboard",
  "in-article",
  "sidebar",
  "mobile-banner",
]);

const VARIANT_META = Object.freeze({
  leaderboard: {
    sizeHint: "728×90 / 320×50",
    format: "horizontal",
  },
  "in-article": {
    sizeHint: "Fluid / 300×250",
    format: "fluid",
  },
  sidebar: {
    sizeHint: "300×250",
    format: "rectangle",
  },
  "mobile-banner": {
    sizeHint: "320×50",
    format: "horizontal",
  },
});

/**
 * AdSlot — Khung vị trí quảng cáo khóa cứng `min-height` theo từng breakpoint (`CLS = 0`).
 * - Mặc định khi `NEXT_PUBLIC_ADS_ENABLED` là `false` (và không bật `preview`): trả về `null`
 *   để giữ giao diện Bento sạch tuyệt đối khi chưa khai thác quảng cáo.
 * - Tuyệt đối KHÔNG gắn trong nhóm `(auth)`, `/ho-so`, Modal hoặc Drawer.
 */
export function AdSlot({
  variant = "leaderboard",
  slotId = "",
  label = "Không gian tài trợ",
  enabled,
  preview = false,
  className = "",
}) {
  const isAdsActive = typeof enabled === "boolean" ? enabled : appConfig.adsEnabled;
  if (!isAdsActive && !preview) {
    return null;
  }

  const safeVariant = AD_SLOT_VARIANTS.includes(variant) ? variant : "leaderboard";
  const meta = VARIANT_META[safeVariant];
  const rootClassName = ["ad-slot", `ad-slot--${safeVariant}`, className]
    .filter(Boolean)
    .join(" ");

  const hasLiveAdConfig = Boolean(
    isAdsActive && !preview && appConfig.adsenseClientId && String(slotId || "").trim()
  );

  return (
    <aside
      className={rootClassName}
      data-ad-slot={slotId || safeVariant}
      data-ad-variant={safeVariant}
      aria-label={label}
    >
      <div className="ad-slot__frame">
        <span className="ad-slot__badge">{label}</span>

        {hasLiveAdConfig ? (
          <ins
            className="adsbygoogle ad-slot__ins"
            style={{ display: "block" }}
            data-ad-client={appConfig.adsenseClientId}
            data-ad-slot={String(slotId).trim()}
            data-ad-format={meta.format}
            data-full-width-responsive="true"
          />
        ) : (
          <div className="ad-slot__placeholder" aria-hidden="true">
            <span className="ad-slot__size">AdSlot • {safeVariant} ({meta.sizeHint})</span>
          </div>
        )}
      </div>
    </aside>
  );
}

export default AdSlot;
