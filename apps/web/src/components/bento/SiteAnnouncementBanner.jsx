"use client";

import { useCallback, useContext, useEffect, useState } from "react";
import { ReactReduxContext } from "react-redux";
import { useGetPublicConfigQuery } from "@/store/api/systemApi.js";

export const ANNOUNCEMENT_DISMISS_STORAGE_KEY = "lpt_site_announcement_dismissed_v1";

const TONE_META = Object.freeze({
  info: {
    label: "Thông báo",
    role: "status",
  },
  warning: {
    label: "Lưu ý vận hành",
    role: "status",
  },
  danger: {
    label: "Thông báo khẩn",
    role: "alert",
  },
});

export function buildAnnouncementFingerprint(announcement) {
  if (!announcement) return "";
  const tone = String(announcement.tone || "info").trim().toLowerCase();
  const text = String(announcement.text || "").trim();
  return text ? `${tone}::${text}` : "";
}

function readDismissedFingerprint() {
  if (typeof window === "undefined") return "";
  try {
    return window.sessionStorage.getItem(ANNOUNCEMENT_DISMISS_STORAGE_KEY) || "";
  } catch (_err) {
    return "";
  }
}

function writeDismissedFingerprint(fingerprint) {
  if (typeof window === "undefined") return;
  try {
    if (fingerprint) {
      window.sessionStorage.setItem(ANNOUNCEMENT_DISMISS_STORAGE_KEY, fingerprint);
    } else {
      window.sessionStorage.removeItem(ANNOUNCEMENT_DISMISS_STORAGE_KEY);
    }
  } catch (_err) {
    // Bỏ qua trong chế độ riêng tư hạn chế sessionStorage
  }
}

/**
 * Bản trình bày thuần của Banner thông báo toàn site — tái sử dụng cho cả
 * bản hiển thị ngoài Trang chủ/MainLayout và khung Xem trước trực tiếp trong `/admin`.
 */
export function SiteAnnouncementBannerView({
  announcement,
  dismissible = true,
  onDismiss,
  preview = false,
  className = "",
}) {
  const text = String(announcement?.text || "").trim();
  if (!announcement?.enabled || !text) {
    return null;
  }

  const normalizedTone =
    announcement.tone === "warning" || announcement.tone === "danger"
      ? announcement.tone
      : "info";
  const toneMeta = TONE_META[normalizedTone];

  const innerContent = (
    <div
      className={`site-announcement__card site-announcement__card--${normalizedTone}${
        preview ? " site-announcement__card--preview" : ""
      }`}
      role={toneMeta.role}
      aria-live={normalizedTone === "danger" ? "assertive" : "polite"}
      data-announcement-tone={normalizedTone}
      data-testid={preview ? "site-announcement-preview" : "site-announcement-banner"}
    >
      <div className="site-announcement__body">
        <span className="site-announcement__badge">{toneMeta.label}</span>
        <p className="site-announcement__text">{text}</p>
      </div>

      {dismissible ? (
        <button
          type="button"
          className="site-announcement__close"
          aria-label="Đóng thông báo này trong phiên hiện tại"
          title="Đóng thông báo"
          onClick={onDismiss}
        >
          <span aria-hidden="true">&times;</span>
        </button>
      ) : null}
    </div>
  );

  if (preview) {
    return <div className={`site-announcement site-announcement--preview ${className}`.trim()}>{innerContent}</div>;
  }

  return (
    <div className={`site-announcement ${className}`.trim()}>
      <div className="container">{innerContent}</div>
    </div>
  );
}

function ConnectedSiteAnnouncementBanner({ className = "" }) {
  const [isMounted, setIsMounted] = useState(false);
  const [dismissedKey, setDismissedKey] = useState("");

  useEffect(() => {
    setIsMounted(true);
    setDismissedKey(readDismissedFingerprint());
  }, []);

  const { data } = useGetPublicConfigQuery(undefined, {
    skip: !isMounted,
    pollingInterval: 60000,
    refetchOnFocus: true,
    refetchOnReconnect: true,
  });

  const announcement = data?.announcement || null;
  const fingerprint = buildAnnouncementFingerprint(announcement);

  const handleDismiss = useCallback(() => {
    if (!fingerprint) return;
    writeDismissedFingerprint(fingerprint);
    setDismissedKey(fingerprint);
  }, [fingerprint]);

  if (!isMounted || !announcement?.enabled || !fingerprint || dismissedKey === fingerprint) {
    return null;
  }

  return (
    <SiteAnnouncementBannerView
      announcement={announcement}
      dismissible
      onDismiss={handleDismiss}
      className={className}
    />
  );
}

/**
 * SiteAnnouncementBanner — Đọc `GET /api/v1/system/public-config` và hiển thị thanh thông báo
 * tinh gọn ngay dưới Smart Sticky Header (trong `<main>` để tuyệt đối không làm lệch Header
 * trên PC lẫn Mobile), hỗ trợ đóng tạm theo `sessionStorage`.
 *
 * Có thể truyền `config` tường minh khi kiểm thử hoặc xem trước.
 */
export function SiteAnnouncementBanner({ config = null, dismissible = true, className = "" }) {
  const reduxContext = useContext(ReactReduxContext);
  const [localDismissedKey, setLocalDismissedKey] = useState("");

  if (config) {
    const announcement = config.announcement || config;
    const fingerprint = buildAnnouncementFingerprint(announcement);
    if (!announcement?.enabled || !fingerprint || localDismissedKey === fingerprint) {
      return null;
    }
    return (
      <SiteAnnouncementBannerView
        announcement={announcement}
        dismissible={dismissible}
        onDismiss={() => setLocalDismissedKey(fingerprint)}
        className={className}
      />
    );
  }

  if (!reduxContext) {
    return null;
  }

  return <ConnectedSiteAnnouncementBanner className={className} />;
}

export default SiteAnnouncementBanner;
