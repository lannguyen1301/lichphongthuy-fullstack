import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { httpClient } from "@/services/httpClient.js";
import { normalizeElementThemeKey } from "@/hooks/useTheme.js";
import { ELEMENTS_META } from "@/hooks/useThemeContext.jsx";

export const AUTH_STORAGE_KEY = "lpt_auth_session_v2";

const EMPTY_SESSION = Object.freeze({
  user: null,
  accessToken: null,
  refreshToken: null,
});

/**
 * Rút chữ cái viết tắt (1–2 ký tự) hiển thị trên Avatar Bento của người dùng.
 * @param {{ fullName?: string | null, email?: string | null } | null} user
 * @returns {string}
 */
export function computeUserInitials(user) {
  if (!user) return "LP";
  const fullName = String(user.fullName || "").trim();
  if (fullName) {
    const parts = fullName.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    const first = parts[0][0] || "";
    const last = parts[parts.length - 1][0] || "";
    return `${first}${last}`.toUpperCase();
  }

  const email = String(user.email || "").trim();
  if (email) {
    return email.slice(0, 2).toUpperCase();
  }
  return "LP";
}

/**
 * Lấy nhãn Ngũ Hành hiển thị dưới tên user trên Header (nếu user đã cấu hình themeElement).
 */
export function resolveUserElementMeta(user) {
  const key = normalizeElementThemeKey(user?.themeElement);
  if (!key) return null;
  return ELEMENTS_META.find((item) => item.key === key) || null;
}

function readPersistedSession() {
  if (typeof window === "undefined") return EMPTY_SESSION;
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return EMPTY_SESSION;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return EMPTY_SESSION;
    const user = parsed.user && typeof parsed.user === "object" ? parsed.user : null;
    const accessToken =
      typeof parsed.accessToken === "string" && parsed.accessToken ? parsed.accessToken : null;
    const refreshToken =
      typeof parsed.refreshToken === "string" && parsed.refreshToken ? parsed.refreshToken : null;

    if (!user || !accessToken) return EMPTY_SESSION;
    return { user, accessToken, refreshToken };
  } catch (_err) {
    return EMPTY_SESSION;
  }
}

function writePersistedSession(session) {
  if (typeof window === "undefined") return;
  try {
    if (!session?.user || !session?.accessToken) {
      window.localStorage.removeItem(AUTH_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        user: session.user,
        accessToken: session.accessToken,
        refreshToken: session.refreshToken || null,
      })
    );
  } catch (_err) {
    // Bỏ qua lỗi quota / privacy mode
  }
}

function buildGuestFallbackContext() {
  const noopAsync = async () => null;
  const noop = () => {};
  return {
    user: null,
    accessToken: null,
    refreshToken: null,
    status: "guest",
    isAuthenticated: false,
    isLoading: false,
    userInitials: "LP",
    userElementMeta: null,
    login: noopAsync,
    register: noopAsync,
    logout: noopAsync,
    refreshSession: noopAsync,
    setSession: noop,
    updateUser: noop,
    clearSession: noop,
  };
}

const DEFAULT_AUTH_CONTEXT = buildGuestFallbackContext();
const AuthContext = createContext(DEFAULT_AUTH_CONTEXT);

/**
 * AuthProvider — Facade Adapter chuẩn bị sẵn giao diện đồng nhất cho Chặng 3.2 & Chặng 3.3.
 * Ở Chặng 3.3 khi gắn Redux Toolkit + RTK Query + Redux Persist, mọi component gọi `useAuth()`
 * (Header, Sidebar, PrivateRoute, ProfileView) giữ nguyên 100% API không cần sửa JSX.
 */
export function AuthProvider({ children, initialSession = null, syncThemeOnAuth = true }) {
  const [session, setSessionState] = useState(() => {
    if (initialSession && initialSession.user && initialSession.accessToken) {
      return {
        user: initialSession.user,
        accessToken: initialSession.accessToken,
        refreshToken: initialSession.refreshToken || null,
      };
    }
    return readPersistedSession();
  });

  const [isBusy, setIsBusy] = useState(false);

  const applyThemeFromUser = useCallback(
    (nextUser) => {
      if (!syncThemeOnAuth || typeof document === "undefined") return;
      const elementKey = normalizeElementThemeKey(nextUser?.themeElement);
      if (elementKey) {
        document.documentElement.setAttribute("data-theme", elementKey);
      }
    },
    [syncThemeOnAuth]
  );

  const setSession = useCallback(
    (nextSession) => {
      if (!nextSession || !nextSession.user || !nextSession.accessToken) {
        setSessionState(EMPTY_SESSION);
        writePersistedSession(EMPTY_SESSION);
        return;
      }
      const normalized = {
        user: nextSession.user,
        accessToken: nextSession.accessToken,
        refreshToken: nextSession.refreshToken || null,
      };
      setSessionState(normalized);
      writePersistedSession(normalized);
      applyThemeFromUser(normalized.user);
    },
    [applyThemeFromUser]
  );

  const clearSession = useCallback(() => {
    setSessionState(EMPTY_SESSION);
    writePersistedSession(EMPTY_SESSION);
  }, []);

  const updateUser = useCallback(
    (partialUser) => {
      if (!partialUser || typeof partialUser !== "object") return;
      setSessionState((prev) => {
        if (!prev.user) return prev;
        const merged = {
          ...prev,
          user: { ...prev.user, ...partialUser },
        };
        writePersistedSession(merged);
        applyThemeFromUser(merged.user);
        return merged;
      });
    },
    [applyThemeFromUser]
  );

  // Đồng bộ phiên giữa nhiều tab trình duyệt
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const handleStorage = (event) => {
      if (event.key === AUTH_STORAGE_KEY) {
        setSessionState(readPersistedSession());
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const login = useCallback(
    async (credentials) => {
      setIsBusy(true);
      try {
        const res = await httpClient.post("/auth/login", credentials);
        const payload = res?.data || {};
        const nextUser = payload.user || null;
        const nextAccess = payload.tokens?.accessToken || payload.accessToken || null;
        const nextRefresh = payload.tokens?.refreshToken || payload.refreshToken || null;

        if (nextUser && nextAccess) {
          setSession({
            user: nextUser,
            accessToken: nextAccess,
            refreshToken: nextRefresh,
          });
        }
        return payload;
      } finally {
        setIsBusy(false);
      }
    },
    [setSession]
  );

  const register = useCallback(
    async (payloadInput) => {
      setIsBusy(true);
      try {
        const res = await httpClient.post("/auth/register", payloadInput);
        const payload = res?.data || {};
        const nextUser = payload.user || null;
        const nextAccess = payload.tokens?.accessToken || payload.accessToken || null;
        const nextRefresh = payload.tokens?.refreshToken || payload.refreshToken || null;

        if (nextUser && nextAccess) {
          setSession({
            user: nextUser,
            accessToken: nextAccess,
            refreshToken: nextRefresh,
          });
        }
        return payload;
      } finally {
        setIsBusy(false);
      }
    },
    [setSession]
  );

  const refreshSession = useCallback(async () => {
    if (!session.refreshToken) {
      clearSession();
      return null;
    }

    const res = await httpClient.post("/auth/refresh", {
      refreshToken: session.refreshToken,
    });
    const payload = res?.data || {};
    const nextAccess = payload.tokens?.accessToken || payload.accessToken || null;
    const nextRefresh =
      payload.tokens?.refreshToken || payload.refreshToken || session.refreshToken;
    const nextUser = payload.user || session.user;

    if (!nextAccess || !nextUser) {
      clearSession();
      return null;
    }

    const next = {
      user: nextUser,
      accessToken: nextAccess,
      refreshToken: nextRefresh,
    };
    setSession(next);
    return next;
  }, [session.refreshToken, session.user, clearSession, setSession]);

  const logout = useCallback(async () => {
    const currentAccess = session.accessToken;
    const currentRefresh = session.refreshToken;
    clearSession();

    if (!currentRefresh) return;
    try {
      await httpClient.post(
        "/auth/logout",
        { refreshToken: currentRefresh },
        {
          headers: currentAccess ? { Authorization: `Bearer ${currentAccess}` } : {},
          timeoutMs: 4000,
        }
      );
    } catch (_err) {
      // Luôn ưu tiên xóa sạch phiên ở client kể cả khi mạng chập chờn
    }
  }, [session.accessToken, session.refreshToken, clearSession]);

  const isAuthenticated = Boolean(session.user && session.accessToken);
  const status = isBusy ? "loading" : isAuthenticated ? "authenticated" : "guest";
  const userInitials = useMemo(() => computeUserInitials(session.user), [session.user]);
  const userElementMeta = useMemo(() => resolveUserElementMeta(session.user), [session.user]);

  const value = useMemo(
    () => ({
      user: session.user,
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      status,
      isAuthenticated,
      isLoading: isBusy,
      userInitials,
      userElementMeta,
      login,
      register,
      logout,
      refreshSession,
      setSession,
      updateUser,
      clearSession,
    }),
    [
      session.user,
      session.accessToken,
      session.refreshToken,
      status,
      isAuthenticated,
      isBusy,
      userInitials,
      userElementMeta,
      login,
      register,
      logout,
      refreshSession,
      setSession,
      updateUser,
      clearSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}

export default useAuth;
