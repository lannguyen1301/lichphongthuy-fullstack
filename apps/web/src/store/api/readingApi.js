import { baseApi } from "@/store/api/baseApi.js";
import { buildSavedReadingInputPayload } from "@/store/api/lookupPayloads.js";

export const MAX_SAVED_READINGS = 100;
export const MAX_PINNED_READINGS = 20;

export function buildReadingsQueryParams({
  page = 1,
  limit = 20,
  feature,
  isPinned,
  q,
  includeSnapshot = false,
  sort = "pinnedFirst",
} = {}) {
  const params = new URLSearchParams();
  params.set("page", String(Math.max(1, Number(page) || 1)));
  params.set("limit", String(Math.min(50, Math.max(1, Number(limit) || 20))));

  if (feature && feature !== "all" && String(feature).trim()) {
    params.set("feature", String(feature).trim());
  }

  if (typeof isPinned === "boolean") {
    params.set("isPinned", isPinned ? "true" : "false");
  }

  const trimmedQ = typeof q === "string" ? q.trim() : "";
  if (trimmedQ) {
    params.set("q", trimmedQ.slice(0, 100));
  }

  if (includeSnapshot === true) {
    params.set("includeSnapshot", "true");
  }

  if (sort && String(sort).trim()) {
    params.set("sort", String(sort).trim());
  }

  return params.toString();
}

export const readingApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listReadings: builder.query({
      query: (queryArgs = {}) => `/readings?${buildReadingsQueryParams(queryArgs)}`,
      transformResponse: (response) => ({
        items: Array.isArray(response?.data?.items) ? response.data.items : [],
        meta: response?.meta || { page: 1, limit: 20, total: 0, totalPages: 1 },
      }),
      providesTags: (result) =>
        result?.items
          ? [
              ...result.items.map(({ id }) => ({ type: "SavedReading", id })),
              { type: "SavedReading", id: "LIST" },
            ]
          : [{ type: "SavedReading", id: "LIST" }],
    }),

    getReadingStats: builder.query({
      query: () => "/readings/stats",
      providesTags: ["ReadingStats"],
      transformResponse: (response) => ({
        stats: response?.data?.stats || {
          total: 0,
          pinnedCount: 0,
          byFeature: [],
        },
        limits: response?.data?.limits || {
          maxTotal: MAX_SAVED_READINGS,
          maxPinned: MAX_PINNED_READINGS,
        },
      }),
    }),

    getReading: builder.query({
      query: (id) => `/readings/${encodeURIComponent(id)}`,
      providesTags: (_res, _err, id) => [{ type: "SavedReading", id }],
      transformResponse: (response) => response?.data?.reading || null,
    }),

    createReading: builder.mutation({
      query: ({ feature, title, isPinned = false, inputPayload }) => {
        const trimmedTitle = typeof title === "string" ? title.trim() : "";
        const body = {
          feature,
          isPinned: Boolean(isPinned),
          inputPayload: buildSavedReadingInputPayload(feature, inputPayload),
        };
        if (trimmedTitle) {
          body.title = trimmedTitle;
        }
        return {
          url: "/readings",
          method: "POST",
          body,
        };
      },
      invalidatesTags: [{ type: "SavedReading", id: "LIST" }, "ReadingStats"],
      transformResponse: (response) => ({
        reading: response?.data?.reading || null,
        message: response?.message || "Lưu kết quả tra cứu thành công",
      }),
    }),

    updateReading: builder.mutation({
      query: ({ id, patch = {} }) => {
        const body = {};
        if (patch.title !== undefined) {
          body.title = String(patch.title).trim();
        }
        if (typeof patch.isPinned === "boolean") {
          body.isPinned = patch.isPinned;
        }
        return {
          url: `/readings/${encodeURIComponent(id)}`,
          method: "PATCH",
          body,
        };
      },
      invalidatesTags: (_res, _err, { id }) => [
        { type: "SavedReading", id },
        { type: "SavedReading", id: "LIST" },
        "ReadingStats",
      ],
      transformResponse: (response) => ({
        reading: response?.data?.reading || null,
        message: response?.message || "Cập nhật bản ghi lịch sử tra cứu thành công",
      }),
    }),

    deleteReading: builder.mutation({
      query: (id) => ({
        url: `/readings/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, id) => [
        { type: "SavedReading", id },
        { type: "SavedReading", id: "LIST" },
        "ReadingStats",
      ],
      transformResponse: (response) => ({
        id: response?.data?.id || id,
        message: response?.message || "Đã xóa bản ghi lịch sử tra cứu",
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useListReadingsQuery,
  useGetReadingStatsQuery,
  useGetReadingQuery,
  useLazyGetReadingQuery,
  useCreateReadingMutation,
  useUpdateReadingMutation,
  useDeleteReadingMutation,
} = readingApi;

export default readingApi;
