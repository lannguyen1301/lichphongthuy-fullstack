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

/**
 * Cụm nút Đăng nhập / Đăng ký kết hợp Mạng xã hội (Google & Facebook) + Đường phân cách chuẩn Bento.
 * - Khi môi trường đã cấu hình `NEXT_PUBLIC_OAUTH_GOOGLE_URL` / `NEXT_PUBLIC_OAUTH_FACEBOOK_URL`: điều hướng thẳng sang luồng OAuth.
 * - Khi chạy local chưa gắn khóa OAuth thật: hiển thị thông báo hướng dẫn lịch sự qua `onUnavailable`, tuyệt đối không crash hay gây lỗi 404.
 */
export function SocialAuthButtons({
  disabled = false,
  returnPath = "",
  dividerLabel = "Hoặc tiếp tục với email",
  onUnavailable,
}) {
  const handleProviderClick = (providerKey) => {
    if (disabled) return;

    const isGoogle = providerKey === "google";
    const providerLabel = isGoogle ? "Google" : "Facebook";
    const configuredUrl = isGoogle ? appConfig.oauthGoogleUrl : appConfig.oauthFacebookUrl;
    const targetUrl = buildOAuthRedirectTarget(configuredUrl, returnPath);

    if (targetUrl && typeof window !== "undefined") {
      window.location.assign(targetUrl);
      return;
    }

    onUnavailable?.(
      providerLabel,
      `Đăng nhập nhanh qua ${providerLabel} chưa được kích hoạt trên môi trường hiện tại. Bạn vui lòng tiếp tục bằng Email và mật khẩu bên dưới.`
    );
  };

  return (
    <div className="auth-oauth-block">
      <div className="auth-social" role="group" aria-label="Đăng nhập nhanh bằng mạng xã hội">
        <button
          type="button"
          className="auth-social__btn auth-social__btn--google"
          data-oauth-provider="google"
          disabled={disabled}
          onClick={() => handleProviderClick("google")}
        >
          <svg
            className="auth-social__icon"
            viewBox="0 0 48 48"
            width="20"
            height="20"
            aria-hidden="true"
            focusable="false"
          >
            <path
              fill="#FFC107"
              d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8c-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4C12.955 4 4 12.955 4 24s8.955 20 20 20s20-8.955 20-20c0-1.341-.138-2.65-.389-3.917"
            />
            <path
              fill="#FF3D00"
              d="m6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4C16.318 4 9.656 8.337 6.306 14.691"
            />
            <path
              fill="#4CAF50"
              d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238A11.9 11.9 0 0 1 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44"
            />
            <path
              fill="#1976D2"
              d="M43.611 20.083H42V20H24v8h11.303a12.04 12.04 0 0 1-4.087 5.571l.003-.002l6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917"
            />
          </svg>
          <span className="auth-social__label">Tiếp tục với Google</span>
        </button>

        <button
          type="button"
          className="auth-social__btn auth-social__btn--facebook"
          data-oauth-provider="facebook"
          disabled={disabled}
          onClick={() => handleProviderClick("facebook")}
        >
          <svg
            className="auth-social__icon"
            viewBox="0 0 48 48"
            width="20"
            height="20"
            aria-hidden="true"
            focusable="false"
          >
            <circle cx="24" cy="24" r="20" fill="#1877F2" />
            <path
              fill="#FFFFFF"
              d="M29.48 30.89l.88-5.77h-5.54v-3.74c0-1.58.77-3.12 3.25-3.12h2.52V13.3s-2.29-.39-4.47-.39c-4.56 0-7.54 2.76-7.54 7.77v4.44h-5.07v5.77h5.07V43.8a20.2 20.2 0 0 0 6.24 0V30.89z"
            />
          </svg>
          <span className="auth-social__label">Tiếp tục với Facebook</span>
        </button>
      </div>

      <div className="auth-divider" role="separator">
        <span>{dividerLabel}</span>
      </div>
    </div>
  );
}

export default SocialAuthButtons;
