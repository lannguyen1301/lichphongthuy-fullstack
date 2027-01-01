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

    // ==================== CMS: VĂN KHẤN ====================
    getAdminCmsPrayers: builder.query({
      query: ({ page = 1, limit = 15, search = "", status = "all", category = "all" } = {}) => {
        const params = { page, limit };
        if (search && search.trim()) params.search = search.trim();
        if (status && status !== "all") params.status = status;
        if (category && category !== "all") params.category = category;
        return { url: "/admin/cms/prayers", params };
      },
      providesTags: ["AdminCmsPrayers"],
      transformResponse: (response) => ({
        items: response?.data?.items || [],
        meta: response?.meta || {
          page: 1,
          limit: 15,
          total: 0,
          totalPages: 1,
          availableCategories: [],
        },
      }),
    }),

    createAdminCmsPrayer: builder.mutation({
      query: (body) => ({
        url: "/admin/cms/prayers",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminCmsPrayers", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã lưu & làm mới trang công khai",
      }),
    }),

    updateAdminCmsPrayer: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/admin/cms/prayers/${encodeURIComponent(id)}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["AdminCmsPrayers", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã lưu & làm mới trang công khai",
      }),
    }),

    deleteAdminCmsPrayer: builder.mutation({
      query: (id) => ({
        url: `/admin/cms/prayers/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["AdminCmsPrayers", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã xóa bài văn khấn & làm mới trang công khai",
      }),
    }),

    // ==================== CMS: DANH NHÂN ====================
    getAdminCmsFigures: builder.query({
      query: ({ page = 1, limit = 15, search = "", status = "all", birthMonth = "all" } = {}) => {
        const params = { page, limit };
        if (search && search.trim()) params.search = search.trim();
        if (status && status !== "all") params.status = status;
        if (birthMonth && birthMonth !== "all") params.birthMonth = birthMonth;
        return { url: "/admin/cms/figures", params };
      },
      providesTags: ["AdminCmsFigures"],
      transformResponse: (response) => ({
        items: response?.data?.items || [],
        meta: response?.meta || { page: 1, limit: 15, total: 0, totalPages: 1 },
      }),
    }),

    createAdminCmsFigure: builder.mutation({
      query: (body) => ({
        url: "/admin/cms/figures",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminCmsFigures", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã lưu & làm mới trang công khai",
      }),
    }),

    updateAdminCmsFigure: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/admin/cms/figures/${encodeURIComponent(id)}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["AdminCmsFigures", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã lưu & làm mới trang công khai",
      }),
    }),

    deleteAdminCmsFigure: builder.mutation({
      query: (id) => ({
        url: `/admin/cms/figures/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["AdminCmsFigures", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã xóa hồ sơ danh nhân & làm mới trang công khai",
      }),
    }),

    // ==================== CMS: NGÀY LỄ / SỰ KIỆN ====================
    getAdminCmsHolidays: builder.query({
      query: ({
        page = 1,
        limit = 15,
        search = "",
        status = "all",
        calendarType = "all",
        month = "all",
      } = {}) => {
        const params = { page, limit };
        if (search && search.trim()) params.search = search.trim();
        if (status && status !== "all") params.status = status;
        if (calendarType && calendarType !== "all") params.calendarType = calendarType;
        if (month && month !== "all") params.month = month;
        return { url: "/admin/cms/holidays", params };
      },
      providesTags: ["AdminCmsHolidays"],
      transformResponse: (response) => ({
        items: response?.data?.items || [],
        meta: response?.meta || { page: 1, limit: 15, total: 0, totalPages: 1 },
      }),
    }),

    createAdminCmsHoliday: builder.mutation({
      query: (body) => ({
        url: "/admin/cms/holidays",
        method: "POST",
        body,
      }),
      invalidatesTags: ["AdminCmsHolidays", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã lưu & làm mới trang công khai",
      }),
    }),

    updateAdminCmsHoliday: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `/admin/cms/holidays/${encodeURIComponent(id)}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["AdminCmsHolidays", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã lưu & làm mới trang công khai",
      }),
    }),

    deleteAdminCmsHoliday: builder.mutation({
      query: (id) => ({
        url: `/admin/cms/holidays/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["AdminCmsHolidays", "AdminAuditLogs"],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã xóa ngày lễ / sự kiện & làm mới trang công khai",
      }),
    }),

    importAdminCmsDefaults: builder.mutation({
      query: (body = {}) => ({
        url: "/admin/cms/import-defaults",
        method: "POST",
        body,
      }),
      invalidatesTags: [
        "AdminCmsPrayers",
        "AdminCmsFigures",
        "AdminCmsHolidays",
        "AdminAuditLogs",
      ],
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đồng bộ dữ liệu gốc hoàn tất",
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
  useGetAdminCmsPrayersQuery,
  useCreateAdminCmsPrayerMutation,
  useUpdateAdminCmsPrayerMutation,
  useDeleteAdminCmsPrayerMutation,
  useGetAdminCmsFiguresQuery,
  useCreateAdminCmsFigureMutation,
  useUpdateAdminCmsFigureMutation,
  useDeleteAdminCmsFigureMutation,
  useGetAdminCmsHolidaysQuery,
  useCreateAdminCmsHolidayMutation,
  useUpdateAdminCmsHolidayMutation,
  useDeleteAdminCmsHolidayMutation,
  useImportAdminCmsDefaultsMutation,
} = adminApi;

export default adminApi;
