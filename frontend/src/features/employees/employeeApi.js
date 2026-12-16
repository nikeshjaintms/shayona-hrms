import { baseApi } from '@/services/baseApi';

function buildEmployeeListUrl(arg = '') {
  if (typeof arg === 'string') {
    const qs = arg ? `?search=${encodeURIComponent(arg)}` : '';
    return `/api/employees${qs}`;
  }

  const params = new URLSearchParams();
  if (arg?.search) params.set('search', arg.search);
  if (arg?.status && arg.status !== 'All') params.set('status', arg.status);
  if (arg?.department && arg.department !== 'ALL') {
    params.set('department', arg.department);
  }
  if (arg?.employeeId && arg.employeeId !== 'ALL') {
    params.set('employeeId', String(arg.employeeId));
  }
  if (arg?.page) params.set('page', String(arg.page));
  if (arg?.limit) params.set('limit', String(arg.limit));
  if (arg?.offset !== undefined && arg?.offset !== null) {
    params.set('offset', String(arg.offset));
  }
  const qs = params.toString();
  return qs ? `/api/employees?${qs}` : '/api/employees';
}

function buildEmployeeRequestBody(payload) {
  const { photoFile, ...rest } = payload;

  if (photoFile instanceof File) {
    const formData = new FormData();
    for (const [key, val] of Object.entries(rest)) {
      if (val === undefined || val === null || key === 'photo') continue;
      if (Array.isArray(val)) {
        formData.append(key, JSON.stringify(val));
      } else {
        formData.append(key, String(val));
      }
    }
    formData.append('photo', photoFile);
    return formData;
  }

  return rest;
}

export const employeeApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getEmployees: builder.query({
      query: (arg = '') => buildEmployeeListUrl(arg),
      providesTags: ['Employee'],
    }),

    getEmployeeById: builder.query({
      query: (id) => `/api/employees/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'Employee', id }],
    }),

    getEmployeeMasterOptions: builder.query({
      query: () => '/api/employees/master-options',
      providesTags: ['MasterOptions'],
      keepUnusedDataFor: 3600,
    }),

    createEmployee: builder.mutation({
      query: (payload) => ({
        url: '/api/employees',
        method: 'POST',
        body: buildEmployeeRequestBody(payload),
      }),
      invalidatesTags: ['Employee', 'Contractor', 'Roster'],
    }),

    updateEmployee: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/employees/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: buildEmployeeRequestBody(payload),
      }),
      invalidatesTags: ['Employee', 'Contractor', 'Roster'],
    }),

    deleteEmployee: builder.mutation({
      query: (id) => ({
        url: `/api/employees/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Employee', 'Contractor', 'Roster'],
    }),

    bulkDeleteEmployees: builder.mutation({
      query: (ids) => ({
        url: '/api/employees/bulk-delete',
        method: 'POST',
        body: { ids },
      }),
      invalidatesTags: ['Employee', 'Contractor', 'Roster'],
    }),

    importEmployees: builder.mutation({
      query: (employees) => ({
        url: '/api/employees/import',
        method: 'POST',
        body: { employees },
      }),
      invalidatesTags: ['Employee', 'Contractor', 'Roster'],
    }),
  }),
});

export const {
  useGetEmployeesQuery,
  useGetEmployeeByIdQuery,
  useGetEmployeeMasterOptionsQuery,
  useCreateEmployeeMutation,
  useUpdateEmployeeMutation,
  useDeleteEmployeeMutation,
  useBulkDeleteEmployeesMutation,
  useImportEmployeesMutation,
} = employeeApi;
