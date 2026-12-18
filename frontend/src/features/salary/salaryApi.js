import { baseApi } from '@/services/baseApi';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

async function fetchAndTriggerBlobDownload(
  url,
  filename,
  fallbackError = 'Unable to download file.'
) {
  const response = await fetch(url, { credentials: 'include' });
  if (!response.ok) {
    let message = fallbackError;
    try {
      const errJson = await response.json();
      if (errJson?.message) message = errJson.message;
    } catch {
      // keep fallback message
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

export async function downloadSalarySlipPdfFile({
  employeeId,
  month,
  employeeCode = '',
}) {
  const params = new URLSearchParams({
    employeeId: String(employeeId),
    month: String(month),
  });
  const safeCode = String(employeeCode || employeeId).replace(/[^A-Za-z0-9_-]/g, '');
  return fetchAndTriggerBlobDownload(
    `${API_BASE_URL}/api/salary/slip/pdf?${params.toString()}`,
    `Salary-Slip-${safeCode}-${month}.pdf`,
    'Unable to download salary slip PDF.'
  );
}

export async function downloadMonthlySalarySlipsPdfFile({
  month = '',
  fromMonth = '',
  toMonth = '',
  department = '',
  search = '',
  source = 'auto',
}) {
  const params = new URLSearchParams();
  if (fromMonth) params.set('fromMonth', fromMonth);
  if (toMonth) params.set('toMonth', toMonth);
  if (!fromMonth && !toMonth && month) params.set('month', month);
  if (department && department !== 'ALL') params.set('department', department);
  if (search) params.set('search', search);
  if (source) params.set('source', source);

  const label =
    fromMonth && toMonth && fromMonth !== toMonth
      ? `${fromMonth}_to_${toMonth}`
      : fromMonth || toMonth || month || 'monthly';

  return fetchAndTriggerBlobDownload(
    `${API_BASE_URL}/api/salary/slip/monthly-pdf?${params.toString()}`,
    `Salary-Slips-${label}.pdf`,
    'Unable to download monthly salary slips PDF.'
  );
}

function buildSalaryExcelReportParams({
  month = '',
  fromMonth = '',
  toMonth = '',
  year = '',
  department = '',
  search = '',
} = {}) {
  const params = new URLSearchParams();
  if (fromMonth) params.set('fromMonth', fromMonth);
  if (toMonth) params.set('toMonth', toMonth);
  if (!fromMonth && !toMonth && month && month !== 'ALL') {
    params.set('month', month);
  }
  if (!fromMonth && !toMonth && (!month || month === 'ALL') && year) {
    params.set('year', String(year));
  }
  if (department && department !== 'ALL') params.set('department', department);
  if (search) params.set('search', search);

  const label =
    fromMonth && toMonth && fromMonth !== toMonth
      ? `${fromMonth}_to_${toMonth}`
      : fromMonth || toMonth || (month && month !== 'ALL' ? month : '') || year || 'all';

  return { params, label };
}

export async function downloadFullSalaryExcelReportFile(options = {}) {
  const { params, label } = buildSalaryExcelReportParams(options);
  return fetchAndTriggerBlobDownload(
    `${API_BASE_URL}/api/salary/report/excel?${params.toString()}`,
    `All-Employees-Full-Report-${label}.xlsx`,
    'Unable to download Excel salary report.'
  );
}

export async function downloadMonthlySalaryExcelReportFile(options = {}) {
  const { params, label } = buildSalaryExcelReportParams(options);
  return fetchAndTriggerBlobDownload(
    `${API_BASE_URL}/api/salary/report/monthly-excel?${params.toString()}`,
    `Monthly-Salary-Report-${label}.xlsx`,
    'Unable to download monthly Excel report.'
  );
}

export const salaryApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSalaries: builder.query({
      query: ({
        search = '',
        department = '',
        status = '',
        salaryMonth = '',
        year = '',
        month = '',
        page = 1,
        limit = 10,
      } = {}) => {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
        });
        if (search) params.set('search', search);
        if (department && department !== 'ALL') {
          params.set('department', department);
        }
        if (status) params.set('status', status);
        if (salaryMonth) params.set('salaryMonth', salaryMonth);
        else if (year && month) {
          params.set('year', String(year));
          params.set('month', String(month));
        }
        return `/api/salary?${params.toString()}`;
      },
      providesTags: ['Salary'],
    }),
    calculateSalaries: builder.query({
      query: ({
        mode = 'monthly',
        date = '',
        month = '',
        department = '',
        search = '',
        page = 1,
        limit = 10,
      } = {}) => {
        const params = new URLSearchParams({
          mode,
          page: String(page),
          limit: String(limit),
        });
        if (mode === 'daily' && date) params.set('date', date);
        if (mode === 'monthly' && month) params.set('month', month);
        if (department && department !== 'ALL') {
          params.set('department', department);
        }
        if (search) params.set('search', search);
        return `/api/salary/calculate?${params.toString()}`;
      },
      providesTags: ['Salary'],
    }),
    getSalaryTransfers: builder.query({
      query: ({
        month = '',
        fromMonth = '',
        toMonth = '',
        department = '',
        search = '',
        page = 1,
        limit = 10,
      } = {}) => {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
        });
        if (fromMonth) params.set('fromMonth', fromMonth);
        if (toMonth) params.set('toMonth', toMonth);
        if (!fromMonth && !toMonth && month) params.set('month', month);
        if (department && department !== 'ALL') {
          params.set('department', department);
        }
        if (search) params.set('search', search);
        return `/api/salary/transfers?${params.toString()}`;
      },
      providesTags: ['Salary'],
    }),
    transferMonthlySalaries: builder.mutation({
      query: (payload) => ({
        url: '/api/salary/transfers',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Salary'],
    }),
    deleteSalaryTransfer: builder.mutation({
      query: (id) => ({
        url: `/api/salary/transfers/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Salary'],
    }),
    createSalary: builder.mutation({
      query: (payload) => ({ url: '/api/salary', method: 'POST', body: payload }),
      invalidatesTags: ['Salary'],
    }),
    updateSalary: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/salary/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: ['Salary'],
    }),
    deleteSalary: builder.mutation({
      query: (id) => ({ url: `/api/salary/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: ['Salary'],
    }),
    getBonuses: builder.query({
      query: ({
        year = '',
        department = '',
        search = '',
        page = 1,
        limit = 10,
      } = {}) => {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
        });
        if (year && year !== 'ALL') params.set('year', String(year));
        if (department && department !== 'ALL') {
          params.set('department', department);
        }
        if (search) params.set('search', search);
        return `/api/salary/bonuses?${params.toString()}`;
      },
      providesTags: ['Salary'],
    }),
    getBonusHistory: builder.query({
      query: ({ employeeId, year }) => {
        const params = new URLSearchParams({
          employeeId: String(employeeId),
        });
        if (year) params.set('year', String(year));
        return `/api/salary/bonuses/history?${params.toString()}`;
      },
      providesTags: ['Salary'],
    }),
    createBonus: builder.mutation({
      query: (payload) => ({
        url: '/api/salary/bonuses',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Salary'],
    }),
    deleteBonus: builder.mutation({
      query: (id) => ({
        url: `/api/salary/bonuses/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Salary'],
    }),
    getIncrements: builder.query({
      query: ({
        effectiveMonth = '',
        department = '',
        search = '',
        page = 1,
        limit = 10,
      } = {}) => {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
        });
        if (effectiveMonth && effectiveMonth !== 'ALL') {
          params.set('effectiveMonth', effectiveMonth);
        }
        if (department && department !== 'ALL') {
          params.set('department', department);
        }
        if (search) params.set('search', search);
        return `/api/salary/increments?${params.toString()}`;
      },
      providesTags: ['Salary'],
    }),
    getIncrementHistory: builder.query({
      query: ({ employeeId }) =>
        `/api/salary/increments/history?employeeId=${encodeURIComponent(employeeId)}`,
      providesTags: ['Salary'],
    }),
    createIncrement: builder.mutation({
      query: (payload) => ({
        url: '/api/salary/increments',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Salary'],
    }),
    deleteIncrement: builder.mutation({
      query: (id) => ({
        url: `/api/salary/increments/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Salary'],
    }),
    getSalarySlip: builder.query({
      query: ({ employeeId, month }) => {
        const params = new URLSearchParams({
          employeeId: String(employeeId),
          month: String(month),
        });
        return `/api/salary/slip?${params.toString()}`;
      },
      providesTags: ['Salary'],
    }),
  }),
});

export const {
  useGetSalariesQuery,
  useCalculateSalariesQuery,
  useGetSalaryTransfersQuery,
  useTransferMonthlySalariesMutation,
  useDeleteSalaryTransferMutation,
  useCreateSalaryMutation,
  useUpdateSalaryMutation,
  useDeleteSalaryMutation,
  useGetBonusesQuery,
  useGetBonusHistoryQuery,
  useCreateBonusMutation,
  useDeleteBonusMutation,
  useGetIncrementsQuery,
  useGetIncrementHistoryQuery,
  useCreateIncrementMutation,
  useDeleteIncrementMutation,
  useGetSalarySlipQuery,
} = salaryApi;
