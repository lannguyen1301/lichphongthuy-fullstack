"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Provider as ReduxProvider, ReactReduxContext, useSelector, useStore } from "react-redux";
import { normalizeElementThemeKey } from "@/hooks/useTheme.js";
import { ELEMENTS_META, useThemeContext } from "@/hooks/useThemeContext.jsx";
import { createAppStore } from "@/store/index.js";
import { baseApi } from "@/store/api/baseApi.js";
import { authApi } from "@/store/api/authApi.js";
import { coordinateTokenRefresh } from "@/store/api/refreshCoordinator.js";
import { toClientError } from "@/store/api/normalizeError.js";
import {
  acknowledgeSessionExpired as acknowledgeSessionExpiredAction,
  clearSession as clearSessionAction,
  initialAuthState,
  mergeUser,
  selectAuthState,
  setCredentials,
} from "@/store/slices/authSlice.js";
import {
  LEGACY_AUTH_STORAGE_KEY,
  stripUserForAuthState,
} from "@/store/storage.js";

export const AUTH_STORAGE_KEY = LEGACY_AUTH_STORAGE_KEY;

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
    isBootstrapping: false,
    sessionExpired: false,
    userInitials: "LP",
    userElementMeta: null,
    login: noopAsync,
    register: noopAsync,
    logout: noopAsync,
    logoutAll: noopAsync,
    refreshSession: noopAsync,
    setSession: noop,
    updateUser: noop,
    clearSession: noop,
    acknowledgeSessionExpired: noop,
  };
}

const DEFAULT_AUTH_CONTEXT = buildGuestFallbackContext();
const AuthContext = createContext(DEFAULT_AUTH_CONTEXT);

function buildPreloadedStateFromInitialSession(initialSession) {
  if (!initialSession || !initialSession.user || !initialSession.accessToken) {
    return undefined;
  }
  return {
    auth: {
      ...initialAuthState,
      user: stripUserForAuthState(initialSession.user),
      accessToken: initialSession.accessToken,
      refreshToken: initialSession.refreshToken || null,
      sessionExpired: false,
    },
  };
}

function AuthFacadeBridge({
  children,
  initialSession = null,
  syncThemeOnAuth = true,
  bootstrapMe = true,
}) {
  const store = useStore();
  const authState = useSelector(selectAuthState);
  const { syncElementTheme } = useThemeContext();

  const [isBusy, setIsBusy] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(false);
  const seededInitialRef = useRef(false);
  const bootstrappedUserIdRef = useRef(null);

  // Nạp initialSession nếu consumer truyền trực tiếp vào AuthProvider khi đã có sẵn Redux Provider bên ngoài
  useEffect(() => {
    if (seededInitialRef.current) return;
    if (initialSession && initialSession.user && initialSession.accessToken) {
      seededInitialRef.current = true;
      const currentAccess = store.getState()?.auth?.accessToken;
      if (!currentAccess) {
        store.dispatch(setCredentials(initialSession));
      }
    }
  }, [initialSession, store]);

  const applyThemeFromUser = useCallback(
    (nextUser) => {
      if (!syncThemeOnAuth) return;
      const elementKey = normalizeElementThemeKey(nextUser?.themeElement);
      if (!elementKey) return;

      syncElementTheme?.(elementKey);
      if (typeof document !== "undefined") {
        document.documentElement.setAttribute("data-theme", elementKey);
      }
    },
    [syncThemeOnAuth, syncElementTheme]
  );

  // Làm mới thông tin tài khoản ngầm (isVerified, role, themeElement) khi khởi động trình duyệt
  useEffect(() => {
    if (!bootstrapMe || typeof window === "undefined") return undefined;
    const currentUserId = authState.user?.id || null;
    if (!currentUserId || !authState.accessToken) {
      bootstrappedUserIdRef.current = null;
      return undefined;
    }

    if (bootstrappedUserIdRef.current === currentUserId) {
      return undefined;
    }

    bootstrappedUserIdRef.current = currentUserId;
    let isActive = true;
    setIsBootstrapping(true);

    const sub = store.dispatch(
      authApi.endpoints.getMe.initiate(undefined, { forceRefetch: true })
    );

    sub
      .unwrap()
      .catch(() => {
        // Nếu 401 hết hạn, baseQueryWithReauth đã tự xử lý xoay vòng hoặc clearSession
      })
      .finally(() => {
        sub.unsubscribe();
        if (isActive) {
          setIsBootstrapping(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [bootstrapMe, authState.user?.id, authState.accessToken, store]);

  const setSession = useCallback(
    (nextSession) => {
      if (!nextSession || !nextSession.user || !nextSession.accessToken) {
        store.dispatch(clearSessionAction({ expired: false }));
        store.dispatch(baseApi.util.resetApiState());
        return;
      }
      store.dispatch(
        setCredentials({
          user: nextSession.user,
          accessToken: nextSession.accessToken,
          refreshToken: nextSession.refreshToken || null,
        })
      );
      applyThemeFromUser(nextSession.user);
    },
    [store, applyThemeFromUser]
  );

  const clearSession = useCallback(
    (options = {}) => {
      store.dispatch(clearSessionAction({ expired: Boolean(options?.expired) }));
      store.dispatch(baseApi.util.resetApiState());
    },
    [store]
  );

  const updateUser = useCallback(
    (partialUser) => {
      if (!partialUser || typeof partialUser !== "object") return;
      store.dispatch(mergeUser(partialUser));
      if (partialUser.themeElement) {
        applyThemeFromUser(partialUser);
      }
    },
    [store, applyThemeFromUser]
  );

  const acknowledgeSessionExpired = useCallback(() => {
    store.dispatch(acknowledgeSessionExpiredAction());
  }, [store]);

  const login = useCallback(
    async (credentials) => {
      setIsBusy(true);
      try {
        const sub = store.dispatch(authApi.endpoints.login.initiate(credentials));
        const payload = await sub.unwrap();
        if (payload?.user) {
          applyThemeFromUser(payload.user);
        }
        return payload;
      } catch (err) {
        throw toClientError(err);
      } finally {
        setIsBusy(false);
      }
    },
    [store, applyThemeFromUser]
  );

  const register = useCallback(
    async (payloadInput) => {
      setIsBusy(true);
      try {
        const sub = store.dispatch(authApi.endpoints.register.initiate(payloadInput));
        const payload = await sub.unwrap();
        if (payload?.user) {
          applyThemeFromUser(payload.user);
        }
        return payload;
      } catch (err) {
        throw toClientError(err);
      } finally {
        setIsBusy(false);
      }
    },
    [store, applyThemeFromUser]
  );

  const refreshSession = useCallback(async () => {
    const currentState = store.getState()?.auth;
    if (!currentState?.refreshToken) {
      clearSession({ expired: true });
      return null;
    }

    const outcome = await coordinateTokenRefresh({
      failedAccessToken: null,
      getState: store.getState,
      dispatch: store.dispatch,
    });

    if (outcome.status === "refreshed" && outcome.accessToken) {
      const nextAuth = store.getState()?.auth;
      return {
        user: nextAuth?.user || null,
        accessToken: nextAuth?.accessToken || outcome.accessToken,
        refreshToken: nextAuth?.refreshToken || null,
      };
    }

    if (outcome.status === "unauthorized") {
      clearSession({ expired: true });
    }
    return null;
  }, [store, clearSession]);

  const logout = useCallback(async () => {
    const snapshot = store.getState()?.auth || {};
    const currentAccess = snapshot.accessToken;
    const currentRefresh = snapshot.refreshToken;

    clearSession({ expired: false });

    if (!currentRefresh) return;
    try {
      const sub = store.dispatch(
        authApi.endpoints.logout.initiate({
          refreshToken: currentRefresh,
          accessToken: currentAccess,
        })
      );
      await sub.unwrap();
    } catch (_err) {
      // Luôn ưu tiên xóa sạch phiên ở client kể cả khi mạng chập chờn
    }
  }, [store, clearSession]);

  const logoutAll = useCallback(async () => {
    setIsBusy(true);
    try {
      const sub = store.dispatch(authApi.endpoints.logoutAll.initiate());
      const res = await sub.unwrap();
      return res;
    } catch (err) {
      throw toClientError(err);
    } finally {
      setIsBusy(false);
    }
  }, [store]);

  const isAuthenticated = Boolean(authState.user && authState.accessToken);
  const status = isBusy ? "loading" : isAuthenticated ? "authenticated" : "guest";
  const userInitials = useMemo(() => computeUserInitials(authState.user), [authState.user]);
  const userElementMeta = useMemo(() => resolveUserElementMeta(authState.user), [authState.user]);

  const value = useMemo(
    () => ({
      user: authState.user,
      accessToken: authState.accessToken,
      refreshToken: authState.refreshToken,
      status,
      isAuthenticated,
      isLoading: isBusy,
      isBootstrapping,
      sessionExpired: Boolean(authState.sessionExpired),
      userInitials,
      userElementMeta,
      login,
      register,
      logout,
      logoutAll,
      refreshSession,
      setSession,
      updateUser,
      clearSession,
      acknowledgeSessionExpired,
    }),
    [
      authState.user,
      authState.accessToken,
      authState.refreshToken,
      authState.sessionExpired,
      status,
      isAuthenticated,
      isBusy,
      isBootstrapping,
      userInitials,
      userElementMeta,
      login,
      register,
      logout,
      logoutAll,
      refreshSession,
      setSession,
      updateUser,
      clearSession,
      acknowledgeSessionExpired,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * AuthProvider — Facade Adapter đồng bộ trực tiếp với Redux Toolkit + RTK Query + Redux Persist.
 * - Khi nằm trong `<Provider store={...}>` (App.jsx): dùng trực tiếp store toàn cục.
 * - Khi render độc lập trong môi trường kiểm thử / SSR (`<AuthProvider initialSession={...}>` không bọc Provider):
 *   tự dựng store cô lập không persist để giữ tương thích ngược 100% với toàn bộ bộ test Chặng 3.2.
 */
export function AuthProvider({
  children,
  initialSession = null,
  syncThemeOnAuth = true,
  bootstrapMe = true,
}) {
  const existingReduxContext = useContext(ReactReduxContext);

  const [isolatedStore] = useState(() => {
    if (existingReduxContext) return null;
    return createAppStore({
      persist: false,
      syncTheme: syncThemeOnAuth,
      preloadedState: buildPreloadedStateFromInitialSession(initialSession),
    });
  });

  if (!existingReduxContext && isolatedStore) {
    return (
      <ReduxProvider store={isolatedStore}>
        <AuthFacadeBridge
          initialSession={null}
          syncThemeOnAuth={syncThemeOnAuth}
          bootstrapMe={false}
        >
          {children}
        </AuthFacadeBridge>
      </ReduxProvider>
    );
  }

  return (
    <AuthFacadeBridge
      initialSession={initialSession}
      syncThemeOnAuth={syncThemeOnAuth}
      bootstrapMe={bootstrapMe}
    >
      {children}
    </AuthFacadeBridge>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

export default useAuth;
