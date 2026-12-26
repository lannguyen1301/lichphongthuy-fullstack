import { useCallback, useEffect, useState } from "react";
import { appConfig } from "@/config/env.js";

const STORAGE_PREFIX = "lpt_mail_cooldown:";

function readStoredExpiry(scopeKey) {
  if (typeof window === "undefined" || !scopeKey) return 0;
  try {
    const raw = window.sessionStorage.getItem(`${STORAGE_PREFIX}${scopeKey}`);
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  } catch (_err) {
    return 0;
  }
}

function writeStoredExpiry(scopeKey, expiresAtMs) {
  if (typeof window === "undefined" || !scopeKey) return;
  try {
    if (expiresAtMs <= Date.now()) {
      window.sessionStorage.removeItem(`${STORAGE_PREFIX}${scopeKey}`);
    } else {
      window.sessionStorage.setItem(`${STORAGE_PREFIX}${scopeKey}`, String(expiresAtMs));
    }
  } catch (_err) {
    // Bỏ qua lỗi sessionStorage
  }
}

/**
 * Đếm ngược thời gian chờ gửi lại email (mặc định 60 giây đồng bộ với EMAIL_RESEND_COOLDOWN_SECONDS của Backend).
 */
export function useResendCooldown(
  scopeKey = "default",
  defaultSeconds = appConfig.emailResendCooldownSeconds
) {
  const [secondsLeft, setSecondsLeft] = useState(() => {
    const expiresAt = readStoredExpiry(scopeKey);
    const diff = Math.ceil((expiresAt - Date.now()) / 1000);
    return diff > 0 ? diff : 0;
  });

  useEffect(() => {
    const expiresAt = readStoredExpiry(scopeKey);
    const diff = Math.ceil((expiresAt - Date.now()) / 1000);
    setSecondsLeft(diff > 0 ? diff : 0);
  }, [scopeKey]);

  useEffect(() => {
    if (secondsLeft <= 0) return undefined;
    const timerId = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          writeStoredExpiry(scopeKey, 0);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timerId);
  }, [secondsLeft, scopeKey]);

  const startCooldown = useCallback(
    (customSeconds = defaultSeconds) => {
      const safeSec = Math.max(0, Number(customSeconds) || 0);
      if (safeSec <= 0) {
        setSecondsLeft(0);
        writeStoredExpiry(scopeKey, 0);
        return;
      }
      writeStoredExpiry(scopeKey, Date.now() + safeSec * 1000);
      setSecondsLeft(safeSec);
    },
    [scopeKey, defaultSeconds]
  );

  return {
    secondsLeft,
    isCoolingDown: secondsLeft > 0,
    startCooldown,
  };
}

export default useResendCooldown;
