"use client";

import { useEffect, useRef } from "react";
import { Provider as ReduxProvider } from "react-redux";
import AppErrorBoundary from "@/components/common/AppErrorBoundary.jsx";
import { ThemeProvider } from "@/hooks/useThemeContext.jsx";
import { AuthProvider } from "@/hooks/useAuth.jsx";
import { getAppPersistor, getAppStore } from "@/store/index.js";
import NextAppBridge from "@/app/next-bridge.jsx";

/**
 * AppProviders — Tầng Provider gốc phía Client cho Next.js App Router.
 * - SSR: `getAppStore()` tự cấp một store mới cô lập (`persist: false, syncTheme: false`) cho mỗi request.
 * - CSR: dùng singleton store + kích hoạt `getAppPersistor()` ngầm mà KHÔNG bọc `PersistGate` chặn cây DOM,
 *   giúp HTML SSR của các trang công khai hydrate khớp 1:1 (0 hydration mismatch, 0 nhấp nháy spinner).
 */
export function AppProviders({ children }) {
  const storeRef = useRef(null);
  if (!storeRef.current) {
    storeRef.current = getAppStore();
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.__LPT_HYDRATED__ = true;
    }
    getAppPersistor();
  }, []);

  return (
    <AppErrorBoundary>
      <ReduxProvider store={storeRef.current}>
        <ThemeProvider>
          <AuthProvider>
            <NextAppBridge>{children}</NextAppBridge>
          </AuthProvider>
        </ThemeProvider>
      </ReduxProvider>
    </AppErrorBoundary>
  );
}

export default AppProviders;
