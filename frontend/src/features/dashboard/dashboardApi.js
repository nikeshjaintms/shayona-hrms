import { baseApi } from '@/services/baseApi';

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDashboardSummary: builder.query({
      query: ({ days = 14 } = {}) => ({
        url: '/api/dashboard/summary',
        params: { days },
      }),
      transformResponse: (response) => response?.summary || null,
      providesTags: [
        'Dashboard',
        'Attendance',
        'Employee',
        'department',
        'Designation',
        'Contractor',
        'Salary',
        'Locker',
        'User',
      ],
    }),
  }),
});

export const { useGetDashboardSummaryQuery } = dashboardApi;
