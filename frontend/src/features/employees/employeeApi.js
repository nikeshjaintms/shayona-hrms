import { baseApi } from '@/services/baseApi';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

async function triggerExcelDownload(url, options, fallbackError, filename) {
  const response = await fetch(url, {
    credentials: 'include',
    ...options,
  });
  if (!response.ok) {
    let message = fallbackError;
    try {
      const errJson = await response.json();
      if (errJson?.message) message = errJson.message;
    } catch {
      // keep fallback error message
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
}

export async function downloadEmployeeTemplateWorkbookFile() {
  return triggerExcelDownload(
    `${API_BASE_URL}/api/employees/template`,
    { method: 'GET' },
    'Unable to download the employee Excel template.',
    'shayona-emp-upload-template.xlsx'
  );
}

export async function downloadEmployeeImportErrorsWorkbookFile(errorRows = []) {
  if (!Array.isArray(errorRows) || errorRows.length === 0) return;
  const dateTag = new Date().toISOString().slice(0, 10);
  return triggerExcelDownload(
    `${API_BASE_URL}/api/employees/import-errors-workbook`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ errorRows }),
    },
    'Unable to download employee import error workbook.',
    `employee-import-errors-${dateTag}.xlsx`
  );
}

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
      invalidatesTags: [
        'Employee',
        'Contractor',
        'department',
        'Designation',
        'Roster',
        'Salary',
        'Attendance',
      ],
    }),

    updateEmployee: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/employees/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: buildEmployeeRequestBody(payload),
      }),
      invalidatesTags: [
        'Employee',
        'Contractor',
        'department',
        'Designation',
        'Roster',
        'Salary',
        'Attendance',
      ],
    }),

    deleteEmployee: builder.mutation({
      query: (id) => ({
        url: `/api/employees/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: [
        'Employee',
        'Contractor',
        'department',
        'Designation',
        'Roster',
        'Salary',
        'Attendance',
      ],
    }),

    bulkDeleteEmployees: builder.mutation({
      query: (ids) => ({
        url: '/api/employees/bulk-delete',
        method: 'POST',
        body: { ids },
      }),
      invalidatesTags: [
        'Employee',
        'Contractor',
        'department',
        'Designation',
        'Roster',
        'Salary',
        'Attendance',
      ],
    }),

    importEmployees: builder.mutation({
      query: (employees) => ({
        url: '/api/employees/import',
        method: 'POST',
        body: { employees },
      }),
      invalidatesTags: [
        'Employee',
        'Contractor',
        'department',
        'Designation',
        'Roster',
        'Salary',
        'Attendance',
      ],
    }),

    importEmployeeWorkbook: builder.mutation({
      query: (file) => {
        const body = new FormData();
        body.append('employeeWorkbook', file);
        return {
          url: '/api/employees/import-workbook',
          method: 'POST',
          body,
        };
      },
      invalidatesTags: [
        'Employee',
        'Contractor',
        'department',
        'Designation',
        'Roster',
        'Salary',
        'Attendance',
      ],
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
  useImportEmployeeWorkbookMutation,
} = employeeApi;
