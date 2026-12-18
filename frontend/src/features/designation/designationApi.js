import { baseApi } from '@/services/baseApi';

export const designationApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDesignations: builder.query({
      query: ({
        search = '',
        activeOnly = false,
        page,
        limit,
        offset,
      } = {}) => {
        const params = new URLSearchParams();
        if (search) params.set('search', search);
        if (activeOnly) params.set('activeOnly', 'true');
        if (page) params.set('page', String(page));
        if (limit) params.set('limit', String(limit));
        if (offset !== undefined && offset !== null) {
          params.set('offset', String(offset));
        }
        const qs = params.toString();
        return `/api/designations${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['Designation'],
    }),

    createDesignation: builder.mutation({
      query: (payload) => ({
        url: '/api/designations',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Designation', 'MasterOptions'],
    }),

    updateDesignation: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/designations/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        'Designation',
        'MasterOptions',
        { type: 'Designation', id: String(id) },
        'Employee',
        'Salary',
        'Roster',
        'Attendance',
      ],
    }),

    deleteDesignation: builder.mutation({
      query: (id) => ({
        url: `/api/designations/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Designation', 'MasterOptions', 'Employee'],
    }),

    getDesignationEmployees: builder.query({
      query: (arg) => {
        const designationId =
          typeof arg === 'object' && arg !== null ? arg.designationId : arg;
        const params = new URLSearchParams();
        if (typeof arg === 'object' && arg !== null) {
          if (arg.search) params.set('search', arg.search);
          if (arg.page) params.set('page', String(arg.page));
          if (arg.limit) params.set('limit', String(arg.limit));
        }
        const qs = params.toString();
        return `/api/designations/${encodeURIComponent(designationId)}/employees${qs ? `?${qs}` : ''}`;
      },
      providesTags: (_res, _err, arg) => {
        const designationId =
          typeof arg === 'object' && arg !== null ? arg.designationId : arg;
        return [{ type: 'Designation', id: String(designationId) }];
      },
    }),

    assignEmployeesToDesignation: builder.mutation({
      query: ({ designationId, employeeIds }) => ({
        url: `/api/designations/${encodeURIComponent(designationId)}/employees`,
        method: 'POST',
        body: { employeeIds },
      }),
      invalidatesTags: (_res, _err, { designationId }) => [
        'Designation',
        { type: 'Designation', id: String(designationId) },
        'Employee',
        'Salary',
        'Roster',
        'Attendance',
      ],
    }),

    removeEmployeeFromDesignation: builder.mutation({
      query: ({ designationId, employeeId }) => ({
        url: `/api/designations/${encodeURIComponent(designationId)}/employees/${encodeURIComponent(employeeId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { designationId }) => [
        'Designation',
        { type: 'Designation', id: String(designationId) },
        'Employee',
        'Salary',
        'Roster',
        'Attendance',
      ],
    }),
  }),
});

export const {
  useGetDesignationsQuery,
  useCreateDesignationMutation,
  useUpdateDesignationMutation,
  useDeleteDesignationMutation,
  useGetDesignationEmployeesQuery,
  useAssignEmployeesToDesignationMutation,
  useRemoveEmployeeFromDesignationMutation,
} = designationApi;

