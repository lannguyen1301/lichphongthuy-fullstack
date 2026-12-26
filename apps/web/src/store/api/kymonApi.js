import { baseApi } from "@/store/api/baseApi.js";
import {
  buildKyMonChartBody,
  buildKyMonMatchPhoneBody,
  buildKyMonPurposeBody,
} from "@/store/api/lookupPayloads.js";

export const kymonApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getKyMonChart: builder.query({
      query: (rawArgs = {}) => ({
        url: "/kymon/chart",
        method: "POST",
        body: buildKyMonChartBody(rawArgs),
      }),
      transformResponse: (response) => ({
        chart: response?.data?.chart || null,
        purposeAnalysis: response?.data?.purposeAnalysis || null,
        message: response?.message || "Lập bàn Thời Gia Kỳ Môn Độn Giáp thành công",
      }),
    }),

    analyzeKyMonPurpose: builder.mutation({
      query: (rawPayload) => ({
        url: "/kymon/purpose",
        method: "POST",
        body: buildKyMonPurposeBody(rawPayload),
      }),
      transformResponse: (response) => ({
        chart: response?.data?.chart || null,
        purposeAnalysis: response?.data?.purposeAnalysis || null,
        message: response?.message || "Phân tích Dụng Thần sự việc Kỳ Môn thành công",
      }),
    }),

    matchKyMonPhone: builder.mutation({
      query: (rawPayload) => ({
        url: "/kymon/match-phone",
        method: "POST",
        body: buildKyMonMatchPhoneBody(rawPayload),
      }),
      transformResponse: (response) => ({
        chart: response?.data?.chart || null,
        phoneMatch: response?.data?.phoneMatch || null,
        message: response?.message || "Đối chiếu số điện thoại trên bàn Kỳ Môn thành công",
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetKyMonChartQuery,
  useLazyGetKyMonChartQuery,
  useAnalyzeKyMonPurposeMutation,
  useMatchKyMonPhoneMutation,
} = kymonApi;

export default kymonApi;
