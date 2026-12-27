import { baseApi } from "@/store/api/baseApi.js";

/**
 * API ảnh mặt bằng nhà (Chặng 5.1) — mỗi user tối đa 5 ảnh, lưu cô lập theo userId ở Backend.
 */
export const uploadApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getFloorplans: builder.query({
      query: () => "/uploads/floorplans",
      providesTags: ["Floorplans"],
      transformResponse: (response) => {
        const data = response?.data || {};
        return {
          items: Array.isArray(data.items) ? data.items : [],
          count: Number.isInteger(data.count) ? data.count : 0,
          limit: Number.isInteger(data.limit) ? data.limit : 5,
          maxBytes: Number.isInteger(data.maxBytes) ? data.maxBytes : 5 * 1024 * 1024,
        };
      },
    }),

    uploadFloorplan: builder.mutation({
      query: (file) => {
        const body = new FormData();
        body.append("file", file);
        return { url: "/uploads/floorplans", method: "POST", body };
      },
      invalidatesTags: ["Floorplans"],
      transformResponse: (response) => ({
        floorplan: response?.data?.floorplan || null,
        count: response?.data?.count ?? null,
        limit: response?.data?.limit ?? null,
        message: response?.message || "Tải ảnh mặt bằng thành công",
      }),
    }),

    deleteFloorplan: builder.mutation({
      query: (fileName) => ({
        url: `/uploads/floorplans/${encodeURIComponent(fileName)}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Floorplans"],
      transformResponse: (response) => ({
        fileName: response?.data?.fileName || null,
        message: response?.message || "Đã xóa ảnh mặt bằng",
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetFloorplansQuery,
  useUploadFloorplanMutation,
  useDeleteFloorplanMutation,
} = uploadApi;

export default uploadApi;
