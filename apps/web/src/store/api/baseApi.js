import { createApi } from "@reduxjs/toolkit/query/react";
import { createBaseQueryWithReauth } from "@/store/api/baseQueryWithReauth.js";

export const API_TAG_TYPES = [
  "Me",
  "Profile",
  "Overview",
  "NotificationSettings",
  "FamilyMember",
  "FamilyStats",
  "SavedReading",
  "ReadingStats",
  "Floorplans",
  "PublicConfig",
  "AdminOverview",
  "AdminAnalytics",
  "AdminUsers",
  "AdminSettings",
  "AdminAuditLogs",
  "AdminCmsPrayers",
  "AdminCmsFigures",
  "AdminCmsHolidays",
];

let resetCacheHook = null;

export const baseApi = createApi({
  reducerPath: "api",
  baseQuery: createBaseQueryWithReauth({
    onSessionCleared(dispatch) {
      // Trì hoãn sang microtask kế tiếp để request đang kết thúc không bị hủy giữa chừng
      queueMicrotask(() => {
        resetCacheHook?.(dispatch);
      });
    },
  }),
  tagTypes: API_TAG_TYPES,
  endpoints: () => ({}),
});

resetCacheHook = (dispatch) => {
  dispatch(baseApi.util.resetApiState());
};

export default baseApi;
