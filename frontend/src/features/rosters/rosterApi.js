import { baseApi } from '@/services/baseApi';

export const rosterApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRosters: builder.query({
      query: ({ year, month }) => {
        const params = new URLSearchParams({
          year: String(year),
          month: String(month),
        });
        return `/api/rosters?${params.toString()}`;
      },
      providesTags: ['Roster'],
    }),

    saveRosterAssignment: builder.mutation({
      query: (payload) => ({
        url: '/api/rosters',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Roster'],
    }),

    deleteRosterAssignment: builder.mutation({
      query: (id) => ({
        url: `/api/rosters/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Roster'],
    }),
  }),
});

export const {
  useGetRostersQuery,
  useSaveRosterAssignmentMutation,
  useDeleteRosterAssignmentMutation,
} = rosterApi;
