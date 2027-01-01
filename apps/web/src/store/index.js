import { combineReducers, configureStore } from "@reduxjs/toolkit";
import {
  FLUSH,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
  REHYDRATE,
  persistReducer,
  persistStore,
} from "redux-persist";
import { appConfig } from "@/config/env.js";
import { authReducer, clearSession, hydrateFromStorage } from "@/store/slices/authSlice.js";
import { baseApi } from "@/store/api/baseApi.js";
import "@/store/api/authApi.js";
import "@/store/api/profileApi.js";
import "@/store/api/familyMemberApi.js";
import "@/store/api/simApi.js";
import "@/store/api/kymonApi.js";
import "@/store/api/phitinhApi.js";
import "@/store/api/readingApi.js";
import "@/store/api/uploadApi.js";
import "@/store/api/systemApi.js";
import "@/store/api/adminApi.js";
import { createAuthListenerMiddleware } from "@/store/listeners.js";
import {
  CROSS_TAB_SYNC_KEY,
  LEGACY_AUTH_STORAGE_KEY,
  PERSIST_KEY,
  PERSIST_STORAGE_KEY,
  createSafePersistStorage,
  migrateLegacyAuthSession,
  readCrossTabAuthSnapshot,
} from "@/store/storage.js";

/**
 * Khởi tạo Redux Store hỗ trợ cả 2 chế độ:
 * - Production / Browser: bật `persist: true` (Redux Persist trên localStorage + đồng bộ đa tab).
 * - SSR / Unit Tests (`AuthProvider` độc lập hoặc `node:test`): `persist: false` + inject `fetchFn`, `storageTarget`, `locksApi`.
 */
export function createAppStore({
  preloadedState,
  persist = true,
  syncTheme = true,
  fetchFn,
  baseUrl = appConfig.apiBaseUrl,
  storageTarget = null,
  locksApi,
} = {}) {
  if (persist) {
    migrateLegacyAuthSession(storageTarget);
  }

  const finalAuthReducer = persist
    ? persistReducer(
        {
          key: PERSIST_KEY,
          version: 1,
          storage: createSafePersistStorage(storageTarget),
          whitelist: ["user", "accessToken", "refreshToken"],
        },
        authReducer
      )
    : authReducer;

  const rootReducer = combineReducers({
    auth: finalAuthReducer,
    [baseApi.reducerPath]: baseApi.reducer,
  });

  const authListener = createAuthListenerMiddleware({
    syncTheme,
    persist,
    storageTarget,
  });

  const runtimeExtra = {
    fetchFn,
    baseUrl,
    storageTarget,
    locksApi,
  };

  const store = configureStore({
    reducer: rootReducer,
    preloadedState,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        thunk: {
          extraArgument: runtimeExtra,
        },
        serializableCheck: {
          ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
        },
      })
        .prepend(authListener.middleware)
        .concat(baseApi.middleware),
    devTools: !appConfig.isProd,
  });

  return store;
}

/**
 * Gắn listener `window.storage` để đồng bộ đăng nhập / xoay vòng token / đăng xuất tức thì giữa nhiều tab.
 */
export function attachCrossTabAuthSync(store, targetWindow = typeof window !== "undefined" ? window : null) {
  if (!targetWindow || typeof targetWindow.addEventListener !== "function") {
    return () => {};
  }

  const watchedKeys = new Set([
    CROSS_TAB_SYNC_KEY,
    PERSIST_STORAGE_KEY,
    LEGACY_AUTH_STORAGE_KEY,
  ]);

  const handleStorageEvent = (event) => {
    if (event.key !== null && !watchedKeys.has(event.key)) {
      return;
    }

    let storage = null;
    try {
      storage = targetWindow.localStorage;
    } catch (_err) {
      return;
    }
    const snap = readCrossTabAuthSnapshot(storage);
    if (!snap) {
      if (store.getState()?.auth?.accessToken) {
        store.dispatch(clearSession({ expired: false }));
        store.dispatch(baseApi.util.resetApiState());
      }
      return;
    }

    store.dispatch(hydrateFromStorage(snap));
  };

  targetWindow.addEventListener("storage", handleStorageEvent);
  return () => targetWindow.removeEventListener("storage", handleStorageEvent);
}

let singletonStore = null;
let singletonPersistor = null;
let cleanupStorageSync = null;

export function getAppStore() {
  const isBrowser = typeof window !== "undefined";
  if (!isBrowser) {
    // Trên SSR mỗi request phải dùng một instance Store cô lập, tuyệt đối không dùng chung singleton
    return createAppStore({ persist: false, syncTheme: false });
  }
  if (!singletonStore) {
    singletonStore = createAppStore({ persist: true });
    cleanupStorageSync = attachCrossTabAuthSync(singletonStore, window);
  }
  return singletonStore;
}

export function getAppPersistor() {
  if (!singletonPersistor && typeof window !== "undefined") {
    singletonPersistor = persistStore(getAppStore());
  }
  return singletonPersistor;
}

export function disposeSingletonStore() {
  cleanupStorageSync?.();
  cleanupStorageSync = null;
  singletonPersistor = null;
  singletonStore = null;
}

export default getAppStore;
