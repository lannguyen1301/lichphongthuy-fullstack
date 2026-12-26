import { baseApi } from "@/store/api/baseApi.js";
import {
  clearSession,
  mergeUser,
  selectUser,
  setCredentials,
} from "@/store/slices/authSlice.js";

const PUBLIC_EXTRA_OPTIONS = { skipAuth: true, skipReauth: true };

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    register: builder.mutation({
      query: (body) => ({
        url: "/auth/register",
        method: "POST",
        body,
      }),
      extraOptions: PUBLIC_EXTRA_OPTIONS,
      transformResponse: (response) => response?.data || null,
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.user && data?.tokens?.accessToken) {
            dispatch(setCredentials(data));
          }
        } catch (_err) {
          // Lỗi đã được chuẩn hóa về component gọi mutation
        }
      },
    }),

    login: builder.mutation({
      query: (body) => ({
        url: "/auth/login",
        method: "POST",
        body,
      }),
      extraOptions: PUBLIC_EXTRA_OPTIONS,
      transformResponse: (response) => response?.data || null,
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.user && data?.tokens?.accessToken) {
            dispatch(setCredentials(data));
          }
        } catch (_err) {
          // Xử lý ở caller
        }
      },
    }),

    logout: builder.mutation({
      query: ({ refreshToken, accessToken }) => ({
        url: "/auth/logout",
        method: "POST",
        body: { refreshToken },
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      }),
      extraOptions: PUBLIC_EXTRA_OPTIONS,
      transformResponse: (response) => response?.data ?? null,
    }),

    logoutAll: builder.mutation({
      query: () => ({
        url: "/auth/logout-all",
        method: "POST",
      }),
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message: response?.message || "Đã đăng xuất khỏi tất cả thiết bị",
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(clearSession({ expired: false }));
          queueMicrotask(() => dispatch(baseApi.util.resetApiState()));
        } catch (_err) {
          // Xử lý ở caller
        }
      },
    }),

    getMe: builder.query({
      query: () => "/auth/me",
      providesTags: ["Me"],
      transformResponse: (response) => response?.data || null,
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data?.user) {
            dispatch(mergeUser(data.user));
          }
        } catch (_err) {
          // Bỏ qua khi làm mới ngầm
        }
      },
    }),

    verifyEmail: builder.mutation({
      query: (body) => ({
        url: "/auth/verify-email",
        method: "POST",
        body,
      }),
      extraOptions: PUBLIC_EXTRA_OPTIONS,
      invalidatesTags: ["Me", "Profile", "Overview", "NotificationSettings"],
      transformResponse: (response) => ({
        user: response?.data?.user || null,
        message: response?.message || "Xác thực địa chỉ email thành công",
      }),
      async onQueryStarted(_arg, { dispatch, getState, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          const currentUser = selectUser(getState());
          if (data?.user && currentUser && currentUser.id === data.user.id) {
            dispatch(mergeUser(data.user));
          }
        } catch (_err) {
          // Xử lý ở VerifyEmailView
        }
      },
    }),

    resendVerification: builder.mutation({
      query: (body) => ({
        url: "/auth/resend-verification",
        method: "POST",
        body,
      }),
      extraOptions: PUBLIC_EXTRA_OPTIONS,
      transformResponse: (response) => ({
        message:
          response?.message ||
          "Nếu email tồn tại và chưa xác thực, liên kết xác thực mới đã được gửi vào hộp thư của bạn",
      }),
    }),

    forgotPassword: builder.mutation({
      query: (body) => ({
        url: "/auth/forgot-password",
        method: "POST",
        body,
      }),
      extraOptions: PUBLIC_EXTRA_OPTIONS,
      transformResponse: (response) => ({
        message:
          response?.message ||
          "Nếu email tồn tại trong hệ thống, hướng dẫn đặt lại mật khẩu đã được gửi vào hộp thư của bạn",
      }),
    }),

    resetPassword: builder.mutation({
      query: (body) => ({
        url: "/auth/reset-password",
        method: "POST",
        body,
      }),
      extraOptions: PUBLIC_EXTRA_OPTIONS,
      transformResponse: (response) => ({
        ...(response?.data || {}),
        message:
          response?.message ||
          "Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại bằng mật khẩu mới",
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          // Server đã thu hồi mọi Refresh Token của tài khoản -> dọn sạch phiên cục bộ
          dispatch(clearSession({ expired: false }));
          queueMicrotask(() => dispatch(baseApi.util.resetApiState()));
        } catch (_err) {
          // Xử lý ở ResetPasswordView
        }
      },
    }),
  }),
  overrideExisting: false,
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useLogoutMutation,
  useLogoutAllMutation,
  useGetMeQuery,
  useLazyGetMeQuery,
  useVerifyEmailMutation,
  useResendVerificationMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
} = authApi;

export default authApi;
