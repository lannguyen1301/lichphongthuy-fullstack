import { baseApi } from "@/store/api/baseApi.js";

function buildQueryParams({ page = 1, limit = 20, relation, sort = "createdAt_desc" } = {}) {
  const params = new URLSearchParams();
  params.set("page", String(page));
  params.set("limit", String(limit));
  if (relation && String(relation).trim()) {
    params.set("relation", String(relation).trim());
  }
  if (sort) {
    params.set("sort", String(sort));
  }
  return params.toString();
}

export const familyMemberApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    listFamilyMembers: builder.query({
      query: (queryArgs = {}) => `/family-members?${buildQueryParams(queryArgs)}`,
      transformResponse: (response) => ({
        items: Array.isArray(response?.data?.items) ? response.data.items : [],
        meta: response?.meta || { page: 1, limit: 20, total: 0, totalPages: 1 },
      }),
      providesTags: (result) =>
        result?.items
          ? [
              ...result.items.map(({ id }) => ({ type: "FamilyMember", id })),
              { type: "FamilyMember", id: "LIST" },
            ]
          : [{ type: "FamilyMember", id: "LIST" }],
    }),

    getFamilyMemberStats: builder.query({
      query: () => "/family-members/stats",
      providesTags: ["FamilyStats"],
      transformResponse: (response) =>
        response?.data?.stats || {
          total: 0,
          byRelation: [],
          byGender: [],
          withKnownBirthHour: 0,
        },
    }),

    getFamilyMember: builder.query({
      query: (id) => `/family-members/${encodeURIComponent(id)}`,
      providesTags: (_res, _err, id) => [{ type: "FamilyMember", id }],
      transformResponse: (response) => response?.data?.familyMember || null,
    }),

    createFamilyMember: builder.mutation({
      query: (body) => ({
        url: "/family-members",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "FamilyMember", id: "LIST" }, "FamilyStats", "Overview"],
      transformResponse: (response) => ({
        familyMember: response?.data?.familyMember || null,
        message: response?.message || "Thêm hồ sơ người thân thành công",
      }),
    }),

    updateFamilyMember: builder.mutation({
      query: ({ id, patch }) => ({
        url: `/family-members/${encodeURIComponent(id)}`,
        method: "PATCH",
        body: patch,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        { type: "FamilyMember", id },
        { type: "FamilyMember", id: "LIST" },
        "FamilyStats",
      ],
      transformResponse: (response) => ({
        familyMember: response?.data?.familyMember || null,
        message: response?.message || "Cập nhật hồ sơ người thân thành công",
      }),
    }),

    deleteFamilyMember: builder.mutation({
      query: (id) => ({
        url: `/family-members/${encodeURIComponent(id)}`,
        method: "DELETE",
      }),
      invalidatesTags: (_res, _err, id) => [
        { type: "FamilyMember", id },
        { type: "FamilyMember", id: "LIST" },
        "FamilyStats",
        "Overview",
      ],
      transformResponse: (response) => ({
        id: response?.data?.id || id,
        message: response?.message || "Đã xóa hồ sơ người thân",
      }),
    }),
  }),
  overrideExisting: false,
});

export const {
  useListFamilyMembersQuery,
  useGetFamilyMemberStatsQuery,
  useGetFamilyMemberQuery,
  useCreateFamilyMemberMutation,
  useUpdateFamilyMemberMutation,
  useDeleteFamilyMemberMutation,
} = familyMemberApi;

export default familyMemberApi;
