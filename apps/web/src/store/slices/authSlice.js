import { createSlice } from "@reduxjs/toolkit";
import { stripUserForAuthState } from "@/store/storage.js";

export const initialAuthState = Object.freeze({
  user: null,
  accessToken: null,
  refreshToken: null,
  sessionExpired: false,
});

function extractTokens(payload) {
  if (!payload || typeof payload !== "object") {
    return { accessToken: null, refreshToken: null };
  }
  const rawAccess = payload.tokens?.accessToken ?? payload.accessToken ?? null;
  const rawRefresh = payload.tokens?.refreshToken ?? payload.refreshToken ?? null;
  return {
    accessToken: typeof rawAccess === "string" && rawAccess ? rawAccess : null,
    refreshToken: typeof rawRefresh === "string" && rawRefresh ? rawRefresh : null,
  };
}

const authSlice = createSlice({
  name: "auth",
  initialState: { ...initialAuthState },
  reducers: {
    setCredentials(state, action) {
      const payload = action.payload || {};
      const cleanUser = stripUserForAuthState(payload.user);
      const { accessToken, refreshToken } = extractTokens(payload);

      if (!cleanUser || !accessToken) {
        state.user = null;
        state.accessToken = null;
        state.refreshToken = null;
        state.sessionExpired = false;
        return;
      }

      state.user = cleanUser;
      state.accessToken = accessToken;
      state.refreshToken = refreshToken;
      state.sessionExpired = false;
    },

    /**
     * Dành riêng cho POST /auth/refresh (API chỉ trả `{ tokens }`, không trả `user`).
     * Bắt buộc giữ nguyên `state.user`.
     */
    setTokens(state, action) {
      const { accessToken, refreshToken } = extractTokens(action.payload);
      if (!accessToken) return;

      state.accessToken = accessToken;
      if (refreshToken) {
        state.refreshToken = refreshToken;
      }
      state.sessionExpired = false;
    },

    mergeUser(state, action) {
      const patch = action.payload;
      if (!state.user || !patch || typeof patch !== "object") return;
      state.user = stripUserForAuthState({
        ...state.user,
        ...patch,
      });
    },

    clearSession(state, action) {
      const expired = Boolean(action.payload?.expired);
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.sessionExpired = expired;
    },

    acknowledgeSessionExpired(state) {
      state.sessionExpired = false;
    },

    hydrateFromStorage(state, action) {
      const snap = action.payload;
      const cleanUser = stripUserForAuthState(snap?.user);
      const accessToken =
        typeof snap?.accessToken === "string" && snap.accessToken ? snap.accessToken : null;
      const refreshToken =
        typeof snap?.refreshToken === "string" && snap.refreshToken ? snap.refreshToken : null;

      if (!cleanUser || !accessToken) {
        state.user = null;
        state.accessToken = null;
        state.refreshToken = null;
        return;
      }

      state.user = cleanUser;
      state.accessToken = accessToken;
      state.refreshToken = refreshToken;
      state.sessionExpired = false;
    },
  },
});

export const {
  setCredentials,
  setTokens,
  mergeUser,
  clearSession,
  acknowledgeSessionExpired,
  hydrateFromStorage,
} = authSlice.actions;

export const selectAuthState = (state) => state?.auth || initialAuthState;
export const selectUser = (state) => state?.auth?.user || null;
export const selectAccessToken = (state) => state?.auth?.accessToken || null;
export const selectRefreshToken = (state) => state?.auth?.refreshToken || null;
export const selectIsAuthenticated = (state) =>
  Boolean(state?.auth?.user && state?.auth?.accessToken);
export const selectSessionExpired = (state) => Boolean(state?.auth?.sessionExpired);

export const authReducer = authSlice.reducer;
export default authSlice;
