import { baseApi } from "@/store/api/baseApi.js";
import { mergeUser } from "@/store/slices/authSlice.js";

export const profileApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProfile: builder.query({
      query: () => "/profile",
      providesTags: ["Profile"],
      transformResponse: (response) => response?.data?.profile || null,
    }),

    getProfileOverview: builder.query({
      query: () => "/profile/overview",
      providesTags: ["Overview", "Profile", "NotificationSettings"],
      transformResponse: (response) => response?.data || null,
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.profile) {
            dispatch(mergeUser(data.profile));
          }
        } catch (_err) {
          // Xử lý ở ProfileView
        }
      },
    }),

    updateProfile: builder.mutation({
      query: (patch) => ({
        url: "/profile",
        method: "PATCH",
        body: patch,
      }),
      invalidatesTags: ["Profile", "Overview", "Me"],
      transformResponse: (response) => ({
        profile: response?.data?.profile || null,
        message: response?.message || "Cập nhật hồ sơ bản mệnh thành công",
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.profile) {
            dispatch(mergeUser(data.profile));
          }
        } catch (_err) {
          // Xử lý ở BirthProfileForm
        }
      },
    }),

    clearBirthInfo: builder.mutation({
      query: () => ({
        url: "/profile/birth-info",
        method: "DELETE",
      }),
      invalidatesTags: ["Profile", "Overview", "Me"],
      transformResponse: (response) => ({
        profile: response?.data?.profile || null,
        message: response?.message || "Đã xóa thông tin bản mệnh",
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.profile) {
            dispatch(mergeUser(data.profile));
          }
        } catch (_err) {
          // Xử lý ở BirthProfileForm
        }
      },
    }),

    uploadAvatar: builder.mutation({
      query: (file) => {
        const body = new FormData();
        body.append("file", file);
        return { url: "/profile/avatar", method: "POST", body };
      },
      invalidatesTags: ["Profile", "Overview", "Me"],
      transformResponse: (response) => ({
        profile: response?.data?.profile || null,
        message: response?.message || "Cập nhật ảnh đại diện thành công",
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.profile) {
            dispatch(mergeUser(data.profile));
          }
        } catch (_err) {
          // Xử lý ở AvatarUploader
        }
      },
    }),

    deleteAvatar: builder.mutation({
      query: () => ({ url: "/profile/avatar", method: "DELETE" }),
      invalidatesTags: ["Profile", "Overview", "Me"],
      transformResponse: (response) => ({
        profile: response?.data?.profile || null,
        message: response?.message || "Đã gỡ ảnh đại diện",
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.profile) {
            dispatch(mergeUser(data.profile));
          }
        } catch (_err) {
          // Xử lý ở AvatarUploader
        }
      },
    }),

    getNotificationSettings: builder.query({
      query: () => "/profile/notification-settings",
      providesTags: ["NotificationSettings"],
      transformResponse: (response) => response?.data?.notificationSettings || null,
    }),

    replaceNotificationSettings: builder.mutation({
      query: (schedule) => ({
        url: "/profile/notification-settings",
        method: "PUT",
        body: schedule,
      }),
      invalidatesTags: ["NotificationSettings", "Overview"],
      transformResponse: (response) => ({
        notificationSettings: response?.data?.notificationSettings || null,
        message: response?.message || "Cập nhật cấu hình thông báo thành công",
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetProfileQuery,
  useGetProfileOverviewQuery,
  useUpdateProfileMutation,
  useClearBirthInfoMutation,
  useUploadAvatarMutation,
  useDeleteAvatarMutation,
  useGetNotificationSettingsQuery,
  useReplaceNotificationSettingsMutation,
} = profileApi;

export default profileApi;
