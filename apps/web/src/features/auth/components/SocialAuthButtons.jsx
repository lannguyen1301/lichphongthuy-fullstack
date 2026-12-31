"use client";

import { appConfig } from "@/config/env.js";
import { sanitizeInternalReturnPath } from "@/lib/navigation.jsx";

function buildOAuthRedirectTarget(baseOauthUrl, rawReturnPath) {
  if (!baseOauthUrl) return "";
  if (!rawReturnPath) return baseOauthUrl;

  const safeFrom = sanitizeInternalReturnPath(rawReturnPath, "");
  if (!safeFrom) return baseOauthUrl;

  const separator = baseOauthUrl.includes("?") ? "&" : "?";
  return `${baseOauthUrl}${separator}from=${encodeURIComponent(safeFrom)}`;
}

const PROVIDER_META = {
  google: {
    label: "Google",
    getUrl: () => appConfig.oauthGoogleUrl,
  },
  facebook: {
    label: "Facebook",
    getUrl: () => appConfig.oauthFacebookUrl,
  },
  x: {
    label: "X (Twitter)",
    getUrl: () => appConfig.oauthXUrl,
  },
};

/**
 * Cụm nút Đăng nhập / Đăng ký nhanh qua Mạng xã hội khớp 1:1 bản gốc `sign-in.html` & `sign-up.html`:
 * - `.auth-divider` ở trên → `.auth-social` ở dưới:
 *   - Hàng 1 rộng 100%: **Google**
 *   - Hàng 2 chia 2 cột `.auth-social__row`: **Facebook** và **X (Twitter)**
 * - Khi chưa cấu hình biến môi trường OAuth: hiển thị thông báo hướng dẫn qua `onUnavailable`, tuyệt đối không crash hay 404.
 */
export function SocialAuthButtons({
  enabled,
  disabled = false,
  returnPath = "",
  dividerLabel = "Hoặc tiếp tục với",
  googleLabel = "Tiếp tục với Google",
  groupAriaLabel = "Đăng nhập nhanh bằng tài khoản liên kết",
  onUnavailable,
}) {
  const isOAuthEnabled = typeof enabled === "boolean" ? enabled : appConfig.oauthEnabled;
  if (!isOAuthEnabled) {
    return null;
  }

  const handleProviderClick = (providerKey) => {
    if (disabled) return;

    const meta = PROVIDER_META[providerKey];
    if (!meta) return;

    const configuredUrl = meta.getUrl();
    const targetUrl = buildOAuthRedirectTarget(configuredUrl, returnPath);

    if (targetUrl && typeof window !== "undefined") {
      window.location.assign(targetUrl);
      return;
    }

    onUnavailable?.(
      meta.label,
      `Đăng nhập nhanh qua ${meta.label} chưa được kích hoạt trên môi trường hiện tại. Bạn vui lòng tiếp tục bằng Email và mật khẩu ở biểu mẫu phía trên.`
    );
  };

  return (
    <>
      <div className="auth-divider" role="separator">
        <span>{dividerLabel}</span>
      </div>

      <div className="auth-social" role="group" aria-label={groupAriaLabel}>
        <button
          type="button"
          className="btn auth-social__btn auth-social__btn--google"
          data-auth-provider="google"
          data-oauth-provider="google"
          disabled={disabled}
          onClick={() => handleProviderClick("google")}
        >
          <img
            src="/assets/icons/ui/google.svg"
            alt=""
            aria-hidden="true"
            width="20"
            height="20"
            className="auth-social__icon"
          />
          <span className="auth-social__label">{googleLabel}</span>
        </button>

        <div className="auth-social__row">
          <button
            type="button"
            className="btn auth-social__btn auth-social__btn--facebook"
            data-auth-provider="facebook"
            data-oauth-provider="facebook"
            disabled={disabled}
            onClick={() => handleProviderClick("facebook")}
          >
            <img
              src="/assets/icons/social/facebook.svg"
              alt=""
              aria-hidden="true"
              width="20"
              height="20"
              className="auth-social__icon icon"
            />
            <span className="auth-social__label">Facebook</span>
          </button>

          <button
            type="button"
            className="btn auth-social__btn auth-social__btn--x"
            data-auth-provider="x"
            data-oauth-provider="x"
            disabled={disabled}
            onClick={() => handleProviderClick("x")}
          >
            <img
              src="/assets/icons/social/twitter.svg"
              alt=""
              aria-hidden="true"
              width="20"
              height="20"
              className="auth-social__icon icon"
            />
            <span className="auth-social__label">X (Twitter)</span>
          </button>
        </div>
      </div>
    </>
  );
}

export default SocialAuthButtons;
