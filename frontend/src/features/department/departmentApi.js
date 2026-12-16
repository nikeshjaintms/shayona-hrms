import { baseApi } from '@/services/baseApi';

export const departmentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getdepartments: builder.query({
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
        return `/api/departments${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['department'],
    }),

    createdepartment: builder.mutation({
      query: (payload) => ({
        url: '/api/departments',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['department'],
    }),

    updatedepartment: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/departments/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        'department',
        { type: 'department', id: String(id) },
        'Employee',
      ],
    }),

    deletedepartment: builder.mutation({
      query: (id) => ({
        url: `/api/departments/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['department'],
    }),

    getdepartmentEmployees: builder.query({
      query: (departmentId) =>
        `/api/departments/${encodeURIComponent(departmentId)}/employees`,
      providesTags: (_res, _err, departmentId) => [
        { type: 'department', id: String(departmentId) },
      ],
    }),

    getAssignableEmployees: builder.query({
      query: () => '/api/employees',
      providesTags: ['Employee'],
    }),

    assignEmployeesTodepartment: builder.mutation({
      query: ({ departmentId, employeeIds }) => ({
        url: `/api/departments/${encodeURIComponent(departmentId)}/employees`,
        method: 'POST',
        body: { employeeIds },
      }),
      invalidatesTags: (_res, _err, { departmentId }) => [
        'department',
        { type: 'department', id: String(departmentId) },
        'Employee',
      ],
    }),

    removeEmployeeFromdepartment: builder.mutation({
      query: ({ departmentId, employeeId }) => ({
        url: `/api/departments/${encodeURIComponent(departmentId)}/employees/${encodeURIComponent(employeeId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { departmentId }) => [
        'department',
        { type: 'department', id: String(departmentId) },
        'Employee',
      ],
    }),
  }),
});


export const {
  useGetdepartmentsQuery: useGetDepartmentsQuery,
  useCreatedepartmentMutation: useCreateDepartmentMutation,
  useUpdatedepartmentMutation: useUpdateDepartmentMutation,
  useDeletedepartmentMutation: useDeleteDepartmentMutation,

  useGetdepartmentEmployeesQuery: useGetDepartmentEmployeesQuery,
  useGetAssignableEmployeesQuery,
  useAssignEmployeesTodepartmentMutation: useAssignEmployeesToDepartmentMutation,
  useRemoveEmployeeFromdepartmentMutation: useRemoveEmployeeFromDepartmentMutation,
} = departmentApi;

