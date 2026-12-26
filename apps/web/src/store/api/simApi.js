import { baseApi } from "@/store/api/baseApi.js";
import { buildAnalyzeSimBody, buildCompareSimBody } from "@/store/api/lookupPayloads.js";

export const simApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    analyzeSim: builder.mutation({
      query: (rawPayload) => ({
        url: "/sim/analyze",
        method: "POST",
        body: buildAnalyzeSimBody(rawPayload),
      }),
      transformResponse: (response) => ({
        analysis: response?.data?.analysis || null,
        personalization: response?.data?.personalization || null,
        message: response?.message || "Phân tích phong thủy số điện thoại thành công",
      }),
    }),

    compareSim: builder.mutation({
      query: (rawPayload) => ({
        url: "/sim/compare",
        method: "POST",
        body: buildCompareSimBody(rawPayload),
      }),
      transformResponse: (response) => ({
        comparison: response?.data?.comparison || null,
        personalization: response?.data?.personalization || null,
        message: response?.message || "Đối chiếu hai số điện thoại thành công",
      }),
    }),
  }),
  overrideExisting: false,
});

export const { useAnalyzeSimMutation, useCompareSimMutation } = simApi;

export default simApi;
