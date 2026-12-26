import { baseApi } from "@/store/api/baseApi.js";
import {
  buildPhiTinhHouseChartBody,
  buildPhiTinhTimeChartBody,
} from "@/store/api/lookupPayloads.js";

export const phitinhApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPhiTinhTimeChart: builder.query({
      query: (rawArgs = {}) => ({
        url: "/phitinh/time-chart",
        method: "POST",
        body: buildPhiTinhTimeChartBody(rawArgs),
      }),
      transformResponse: (response) => ({
        chart: response?.data?.chart || null,
        personalization: response?.data?.personalization || null,
        message: response?.message || "Lập bảng Thời Không Phi Tinh thành công",
      }),
    }),

    getPhiTinhHouseChart: builder.query({
      query: (rawArgs = {}) => ({
        url: "/phitinh/house-chart",
        method: "POST",
        body: buildPhiTinhHouseChartBody(rawArgs),
      }),
      transformResponse: (response) => ({
        chart: response?.data?.chart || null,
        buildYear: response?.data?.buildYear ?? null,
        personalization: response?.data?.personalization || null,
        message: response?.message || "Lập Tinh Bàn Nhà Ở Huyền Không thành công",
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetPhiTinhTimeChartQuery,
  useLazyGetPhiTinhTimeChartQuery,
  useGetPhiTinhHouseChartQuery,
  useLazyGetPhiTinhHouseChartQuery,
} = phitinhApi;

export default phitinhApi;
