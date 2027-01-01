import { baseApi } from "@/store/api/baseApi.js";

export const adminApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAdminOverview: builder.query({
      query: () => "/admin/overview",
      providesTags: ["AdminOverview"],
      transformResponse: (response) => response?.data || null,
    }),

    getAdminUsers: builder.query({
      query: ({ page = 1, limit = 10, search = "", role = "all", status = "all" } = {}) => {
        const params = { page, limit };
        if (search && search.trim()) params.search = search.trim();
        if (role && role !== "all") params.role = role;
        if (status && status !== "all") params.status = status;
        return {
          url: "/admin/users",
          params,
        };
      },
      providesTags: ["AdminUsers"],
      transformResponse: (response) => ({
        items: response?.data?.items || [],
        meta: response?.meta || { page: 1, limit: 10, total: 0, totalPages: 1 },
      }),
    }),

    updateAdminUserStatus: builder.mutation({
      query: ({ userId, status, reason }) => ({
        url: `/admin/users/${encodeURIComponent(userId)}/status`,
        method: "PATCH",
        body: {
          status,
          ...(reason ? { reason } : {}),
        },
      }),
      invalidatesTags: ["AdminUsers", "AdminOverview", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Cập nhật trạng thái tài khoản thành công",
      }),
    }),

    getAdminSettings: builder.query({
      query: () => "/admin/settings",
      providesTags: ["AdminSettings"],
      transformResponse: (response) => response?.data?.settings || null,
    }),

    updateAdminSettings: builder.mutation({
      query: (body) => ({
        url: "/admin/settings",
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["AdminSettings", "AdminOverview", "AdminAuditLogs", "PublicConfig"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Cập nhật cấu hình hệ thống thành công",
      }),
    }),

    getAdminAuditLogs: builder.query({
      query: ({ page = 1, limit = 20, action = "all" } = {}) => {
        const params = { page, limit };
        if (action && action !== "all") params.action = action;
        return {
          url: "/admin/audit-logs",
          params,
        };
      },
      providesTags: ["AdminAuditLogs"],
      transformResponse: (response) => ({
        items: response?.data?.items || [],
        meta: response?.meta || {
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 1,
          availableActions: [],
        },
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAdminOverviewQuery,
  useGetAdminUsersQuery,
  useUpdateAdminUserStatusMutation,
  useGetAdminSettingsQuery,
  useUpdateAdminSettingsMutation,
  useGetAdminAuditLogsQuery,
} = adminApi;

export default adminApi;
