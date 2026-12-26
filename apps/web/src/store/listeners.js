import { createListenerMiddleware, isAnyOf } from "@reduxjs/toolkit";
import { normalizeElementThemeKey } from "@/hooks/useTheme.js";
import {
  clearSession,
  mergeUser,
  setCredentials,
  setTokens,
} from "@/store/slices/authSlice.js";
import {
  clearCrossTabAuthSnapshot,
  writeCrossTabAuthSnapshot,
} from "@/store/storage.js";

/**
 * Listener Middleware xử lý các side-effect ngoài reducer thuần:
 * 1. Đồng bộ bản chụp phiên đa tab (`lpt_auth_sync_v2`) khi đăng nhập/cập nhật/đăng xuất.
 * 2. Áp dụng thuộc tính `data-theme` theo Ngũ Hành người dùng khi đăng nhập / đăng ký / sửa hồ sơ
 *    (KHÔNG ghi đè theme khi chỉ rehydrate trang lần đầu).
 */
export function createAuthListenerMiddleware({
  syncTheme = true,
  persist = true,
  storageTarget = null,
} = {}) {
  const listener = createListenerMiddleware();

  listener.startListening({
    matcher: isAnyOf(setCredentials, setTokens, mergeUser),
    effect: (action, listenerApi) => {
      const auth = listenerApi.getState()?.auth;

      if (persist) {
        writeCrossTabAuthSnapshot(auth, storageTarget);
      }

      if (
        syncTheme &&
        (setCredentials.match(action) || mergeUser.match(action)) &&
        typeof document !== "undefined"
      ) {
        const elementKey = normalizeElementThemeKey(auth?.user?.themeElement);
        if (elementKey) {
          document.documentElement.setAttribute("data-theme", elementKey);
        }
      }
    },
  });

  listener.startListening({
    actionCreator: clearSession,
    effect: () => {
      if (persist) {
        clearCrossTabAuthSnapshot(storageTarget);
      }
    },
  });

  return listener;
}

export default createAuthListenerMiddleware;
