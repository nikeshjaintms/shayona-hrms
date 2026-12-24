import { baseApi } from '@/services/baseApi';

export const contractorApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getContractors: builder.query({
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
        return `/api/contractors${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['Contractor'],
    }),

    createContractor: builder.mutation({
      query: (payload) => ({
        url: '/api/contractors',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Contractor', 'MasterOptions'],
    }),

    updateContractor: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/contractors/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        'Contractor',
        { type: 'Contractor', id: String(id) },
        'Employee',
        'Salary',
        'MasterOptions',
      ],
    }),

    deleteContractor: builder.mutation({
      query: (id) => ({
        url: `/api/contractors/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Contractor', 'MasterOptions'],
    }),

    getContractorEmployees: builder.query({
      query: (arg) => {
        const contractorId =
          typeof arg === 'object' && arg !== null ? arg.contractorId : arg;
        const params = new URLSearchParams();
        if (typeof arg === 'object' && arg !== null) {
          if (arg.search) params.set('search', arg.search);
          if (arg.page) params.set('page', String(arg.page));
          if (arg.limit) params.set('limit', String(arg.limit));
        }
        const qs = params.toString();
        return `/api/contractors/${encodeURIComponent(contractorId)}/employees${qs ? `?${qs}` : ''}`;
      },
      providesTags: (_res, _err, arg) => {
        const contractorId =
          typeof arg === 'object' && arg !== null ? arg.contractorId : arg;
        return [{ type: 'Contractor', id: String(contractorId) }];
      },
    }),

    getAssignableEmployees: builder.query({
      query: (search = '') => {
        const params = new URLSearchParams();
        if (search) params.set('search', search);
        const qs = params.toString();
        return `/api/employees${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['Employee'],
    }),

    assignEmployeesToContractor: builder.mutation({
      query: ({ contractorId, employeeIds }) => ({
        url: `/api/contractors/${encodeURIComponent(contractorId)}/employees`,
        method: 'POST',
        body: { employeeIds },
      }),
      invalidatesTags: (_res, _err, { contractorId }) => [
        'Contractor',
        { type: 'Contractor', id: String(contractorId) },
        'Employee',
      ],
    }),

    removeEmployeeFromContractor: builder.mutation({
      query: ({ contractorId, employeeId }) => ({
        url: `/api/contractors/${encodeURIComponent(contractorId)}/employees/${encodeURIComponent(employeeId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { contractorId }) => [
        'Contractor',
        { type: 'Contractor', id: String(contractorId) },
        'Employee',
      ],
    }),
  }),
});

export const {
  useGetContractorsQuery,
  useCreateContractorMutation,
  useUpdateContractorMutation,
  useDeleteContractorMutation,
  useGetContractorEmployeesQuery,
  useGetAssignableEmployeesQuery,
  useAssignEmployeesToContractorMutation,
  useRemoveEmployeeFromContractorMutation,
} = contractorApi;
