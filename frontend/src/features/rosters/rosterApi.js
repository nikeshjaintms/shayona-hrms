import { baseApi } from '@/services/baseApi';

export const rosterApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRosters: builder.query({
      query: ({ year, month, department = '', employeeId = '' } = {}) => {
        const params = new URLSearchParams({
          year: String(year),
          month: String(month),
        });
        if (department && department !== 'ALL') {
          params.set('department', department);
        }
        if (employeeId && employeeId !== 'ALL') {
          params.set('employeeId', String(employeeId));
        }
        return `/api/rosters?${params.toString()}`;
      },
      providesTags: ['Roster'],
    }),

    getRosterCalendar: builder.query({
      query: ({ year, month, department = '', employeeId = '' } = {}) => {
        const params = new URLSearchParams({
          year: String(year),
          month: String(month),
        });
        if (department && department !== 'ALL') {
          params.set('department', department);
        }
        if (employeeId && employeeId !== 'ALL') {
          params.set('employeeId', String(employeeId));
        }
        return `/api/rosters/calendar?${params.toString()}`;
      },
      providesTags: ['Roster'],
    }),

    getRosterMatrix: builder.query({
      query: ({
        year,
        month,
        search = '',
        department = '',
        employeeId = '',
        page,
        limit,
      } = {}) => {
        const params = new URLSearchParams({
          year: String(year),
          month: String(month),
        });
        if (search) params.set('search', search);
        if (department && department !== 'ALL') {
          params.set('department', department);
        }
        if (employeeId && employeeId !== 'ALL') {
          params.set('employeeId', String(employeeId));
        }
        if (page) params.set('page', String(page));
        if (limit) params.set('limit', String(limit));
        return `/api/rosters/matrix?${params.toString()}`;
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
  useGetRosterCalendarQuery,
  useGetRosterMatrixQuery,
  useSaveRosterAssignmentMutation,
  useDeleteRosterAssignmentMutation,
} = rosterApi;
