export const LEGACY_AUTH_STORAGE_KEY = "lpt_auth_session_v2";
export const PERSIST_KEY = "lpt_auth";
export const PERSIST_STORAGE_KEY = `persist:${PERSIST_KEY}`;
export const CROSS_TAB_SYNC_KEY = "lpt_auth_sync_v2";

/**
 * Loại bỏ trường cấu hình nặng/riêng biệt (veganSchedule) khỏi auth.user trước khi lưu
 * để đồng bộ gọn nhẹ cho Header/Sidebar/PrivateRoute (trang Hồ sơ đọc qua RTK Query).
 * @param {Record<string, any> | null | undefined} rawUser
 * @returns {Record<string, any> | null}
 */
export function stripUserForAuthState(rawUser) {
  if (!rawUser || typeof rawUser !== "object" || Array.isArray(rawUser)) {
    return null;
  }
  const { veganSchedule: _ignoredVeganSchedule, passwordHash: _ignoredPw, password_hash: _ignoredPw2, ...cleanUser } = rawUser;
  return cleanUser;
}

function resolveBrowserStorage(storageTarget) {
  if (storageTarget && typeof storageTarget.getItem === "function") {
    return storageTarget;
  }
  if (typeof window !== "undefined") {
    try {
      return window.localStorage;
    } catch (_err) {
      return null;
    }
  }
  return null;
}

/**
 * Tạo storage engine bất đồng bộ tương thích redux-persist, an toàn 100% trên SSR & Privacy Mode.
 * @param {Storage | null} [storageTarget]
 */
export function createSafePersistStorage(storageTarget = null) {
  return {
    getItem(key) {
      const store = resolveBrowserStorage(storageTarget);
      if (!store) return Promise.resolve(null);
      try {
        return Promise.resolve(store.getItem(key));
      } catch (_err) {
        return Promise.resolve(null);
      }
    },
    setItem(key, value) {
      const store = resolveBrowserStorage(storageTarget);
      if (!store) return Promise.resolve();
      try {
        store.setItem(key, value);
      } catch (_err) {
        // Bỏ qua lỗi QuotaExceeded / Private mode
      }
      return Promise.resolve();
    },
    removeItem(key) {
      const store = resolveBrowserStorage(storageTarget);
      if (!store) return Promise.resolve();
      try {
        store.removeItem(key);
      } catch (_err) {
        // Bỏ qua lỗi storage
      }
      return Promise.resolve();
    },
  };
}

/**
 * Tạo storage trong RAM phục vụ kiểm thử độc lập (không chạm window.localStorage).
 */
export function createMemoryRawStorage(initialEntries = {}) {
  const map = new Map(Object.entries(initialEntries));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    removeItem(key) {
      map.delete(key);
    },
    clear() {
      map.clear();
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

/**
 * Ghi đồng bộ ảnh chụp phiên sang localStorage ngay bên trong Web Lock
 * để tab kế tiếp đọc được token mới tức thì mà không chờ chu kỳ flush bất đồng bộ của redux-persist.
 */
export function writeCrossTabAuthSnapshot(session, storageTarget = null) {
  const store = resolveBrowserStorage(storageTarget);
  if (!store) return;

  try {
    const cleanUser = stripUserForAuthState(session?.user);
    const accessToken =
      typeof session?.accessToken === "string" && session.accessToken ? session.accessToken : null;
    const refreshToken =
      typeof session?.refreshToken === "string" && session.refreshToken
        ? session.refreshToken
        : null;

    if (!cleanUser || !accessToken) {
      store.removeItem(CROSS_TAB_SYNC_KEY);
      return;
    }

    store.setItem(
      CROSS_TAB_SYNC_KEY,
      JSON.stringify({
        user: cleanUser,
        accessToken,
        refreshToken,
        updatedAt: Date.now(),
      })
    );
  } catch (_err) {
    // Bỏ qua lỗi storage
  }
}

export function clearCrossTabAuthSnapshot(storageTarget = null) {
  const store = resolveBrowserStorage(storageTarget);
  if (!store) return;
  try {
    store.removeItem(CROSS_TAB_SYNC_KEY);
    store.removeItem(LEGACY_AUTH_STORAGE_KEY);
  } catch (_err) {
    // Bỏ qua lỗi storage
  }
}

function parseReduxPersistPayload(rawPersistStr) {
  if (!rawPersistStr || typeof rawPersistStr !== "string") return null;
  try {
    const outer = JSON.parse(rawPersistStr);
    if (!outer || typeof outer !== "object") return null;
    const user = outer.user ? JSON.parse(outer.user) : null;
    const accessToken = outer.accessToken ? JSON.parse(outer.accessToken) : null;
    const refreshToken = outer.refreshToken ? JSON.parse(outer.refreshToken) : null;

    if (!user || typeof user !== "object" || typeof accessToken !== "string" || !accessToken) {
      return null;
    }
    return {
      user: stripUserForAuthState(user),
      accessToken,
      refreshToken: typeof refreshToken === "string" && refreshToken ? refreshToken : null,
    };
  } catch (_err) {
    return null;
  }
}

/**
 * Đọc nhanh phiên mới nhất từ localStorage (ưu tiên bản đồng bộ đa tab -> redux-persist -> legacy).
 */
export function readCrossTabAuthSnapshot(storageTarget = null) {
  const store = resolveBrowserStorage(storageTarget);
  if (!store) return null;

  try {
    const syncRaw = store.getItem(CROSS_TAB_SYNC_KEY);
    if (syncRaw) {
      const parsed = JSON.parse(syncRaw);
      if (
        parsed &&
        parsed.user &&
        typeof parsed.user === "object" &&
        typeof parsed.accessToken === "string" &&
        parsed.accessToken
      ) {
        return {
          user: stripUserForAuthState(parsed.user),
          accessToken: parsed.accessToken,
          refreshToken:
            typeof parsed.refreshToken === "string" && parsed.refreshToken
              ? parsed.refreshToken
              : null,
          updatedAt: Number(parsed.updatedAt) || 0,
        };
      }
    }
  } catch (_err) {
    // Fallback sang persist:lpt_auth
  }

  try {
    const persistSnap = parseReduxPersistPayload(store.getItem(PERSIST_STORAGE_KEY));
    if (persistSnap) return { ...persistSnap, updatedAt: 0 };
  } catch (_err) {
    // Bỏ qua
  }

  return null;
}

/**
 * Di cư một lần từ khóa cũ `lpt_auth_session_v2` (Chặng 3.2) sang định dạng Redux Persist `persist:lpt_auth`
 * rồi xóa khóa cũ để tránh dư thừa token trong localStorage.
 */
export function migrateLegacyAuthSession(storageTarget = null) {
  const store = resolveBrowserStorage(storageTarget);
  if (!store) return null;

  try {
    const rawLegacy = store.getItem(LEGACY_AUTH_STORAGE_KEY);
    if (!rawLegacy) {
      return readCrossTabAuthSnapshot(store);
    }

    const existingPersist = parseReduxPersistPayload(store.getItem(PERSIST_STORAGE_KEY));
    if (existingPersist) {
      store.removeItem(LEGACY_AUTH_STORAGE_KEY);
      writeCrossTabAuthSnapshot(existingPersist, store);
      return existingPersist;
    }

    const parsed = JSON.parse(rawLegacy);
    store.removeItem(LEGACY_AUTH_STORAGE_KEY);

    if (
      !parsed ||
      typeof parsed !== "object" ||
      !parsed.user ||
      typeof parsed.user !== "object" ||
      typeof parsed.accessToken !== "string" ||
      !parsed.accessToken
    ) {
      return null;
    }

    const cleanUser = stripUserForAuthState(parsed.user);
    const accessToken = parsed.accessToken;
    const refreshToken =
      typeof parsed.refreshToken === "string" && parsed.refreshToken ? parsed.refreshToken : null;

    const persistRecord = {
      user: JSON.stringify(cleanUser),
      accessToken: JSON.stringify(accessToken),
      refreshToken: JSON.stringify(refreshToken),
      _persist: JSON.stringify({ version: 1, rehydrated: true }),
    };

    store.setItem(PERSIST_STORAGE_KEY, JSON.stringify(persistRecord));
    const migrated = { user: cleanUser, accessToken, refreshToken };
    writeCrossTabAuthSnapshot(migrated, store);
    return migrated;
  } catch (_err) {
    return null;
  }
}
