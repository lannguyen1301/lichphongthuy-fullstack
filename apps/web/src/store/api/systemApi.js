import { baseApi } from "@/store/api/baseApi.js";

const PUBLIC_EXTRA_OPTIONS = { skipAuth: true, skipReauth: true };

export const systemApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPublicConfig: builder.query({
      query: () => "/system/public-config",
      extraOptions: PUBLIC_EXTRA_OPTIONS,
      providesTags: ["PublicConfig"],
      transformResponse: (response) =>
        response?.data || {
          aiEnabled: true,
          announcement: {
            enabled: false,
            text: "",
            tone: "info",
          },
        },
    }),
  }),
  overrideExisting: false,
});

export const { useGetPublicConfigQuery } = systemApi;

export default systemApi;
