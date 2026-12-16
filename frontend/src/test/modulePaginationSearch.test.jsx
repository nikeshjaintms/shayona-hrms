import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { ContractorsPage } from '@/features/contractors/ContractorsPage';
import { DepartmentsPage } from '@/features/department/DepartmentsPage';
import { DesignationsPage } from '@/features/designation/DesignationPage';
import { ShiftDashboardPage } from '@/features/rosters/ShiftDashboardPage';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('Backend pagination and search across all modules', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('requests page/limit/search from backend in ContractorsPage', async () => {
    const requestedUrls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      requestedUrls.push(url);

      return new Response(
        JSON.stringify({
          success: true,
          contractors: [
            {
              id: '1',
              contractorCode: 'CON-001',
              contractorName: 'Alpha Labour',
              contactPerson: 'Raj',
              mobile: '9876543210',
              status: 'Active',
              employeeCount: 2,
            },
          ],
          pagination: { total: 12, page: 1, limit: 10, totalPages: 2 },
          stats: { total: 12, active: 10, totalAssigned: 24 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <ContractorsPage />
      </Provider>
    );

    expect(await screen.findByText('Alpha Labour')).toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(requestedUrls.some((u) => u.includes('/api/contractors?page=1&limit=10'))).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /next page/i }));
    await waitFor(() => {
      expect(requestedUrls.some((u) => u.includes('/api/contractors?page=2&limit=10'))).toBe(true);
    });

    fireEvent.change(screen.getByLabelText(/search contractors/i), {
      target: { value: 'Alpha' },
    });
    await waitFor(() => {
      expect(
        requestedUrls.some((u) => u.includes('/api/contractors?search=Alpha&page=1&limit=10'))
      ).toBe(true);
    });
  });

  it('requests page/limit from backend in DepartmentsPage and DesignationsPage', async () => {
    const requestedUrls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      requestedUrls.push(url);

      if (url.includes('/api/departments')) {
        return new Response(
          JSON.stringify({
            success: true,
            departments: [
              {
                id: '1',
                DepartmentCode: 'DEP-001',
                DepartmentName: 'Production',
                status: 'Active',
                employeeCount: 5,
              },
            ],
            pagination: { total: 15, page: 1, limit: 10, totalPages: 2 },
            stats: { total: 15, active: 15, totalAssigned: 5 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          designations: [
            {
              id: '1',
              DesignationCode: 'DES-001',
              DesignationName: 'Operator',
              status: 'Active',
              employeeCount: 3,
            },
          ],
          pagination: { total: 11, page: 1, limit: 10, totalPages: 2 },
          stats: { total: 11, active: 11, totalAssigned: 3 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <DepartmentsPage />
        <DesignationsPage />
      </Provider>
    );

    expect(await screen.findByText('Production')).toBeInTheDocument();
    expect(await screen.findByText('Operator')).toBeInTheDocument();
    expect(requestedUrls.some((u) => u.includes('/api/departments?page=1&limit=10'))).toBe(true);
    expect(requestedUrls.some((u) => u.includes('/api/designations?page=1&limit=10'))).toBe(true);
  });

  it('renders MonthlyShiftMatrix using DataTable and backend search/pagination', async () => {
    const requestedUrls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      requestedUrls.push(url);

      if (url.includes('/api/rosters')) {
        return new Response(
          JSON.stringify({ success: true, rosters: [] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/employees/master-options')) {
        return new Response(
          JSON.stringify({ success: true, options: { departments: [] } }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          employees: [
            {
              id: '1',
              employeeCode: '0001',
              name: 'Aarav Mehta',
              departmentName: 'STAFF',
              swipeCardNo: '1001',
              shiftType: 'F',
              shift1: 'NA',
              weeklyOff1: 'SUN',
              weeklyOff2: 'SUN',
              saturdayOff: [],
              saturdayHalfDay: [],
              status: 'Active',
            },
          ],
          pagination: { total: 14, page: 1, limit: 10, totalPages: 2 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <ShiftDashboardPage />
      </Provider>
    );

    fireEvent.click(screen.getByRole('button', { name: /monthly matrix/i }));

    expect(await screen.findByText('Aarav Mehta')).toBeInTheDocument();
    expect(screen.getByText('14 records')).toBeInTheDocument();
    expect(
      requestedUrls.some((u) => u.includes('/api/employees?page=1&limit=10'))
    ).toBe(true);

    fireEvent.change(screen.getByLabelText(/search matrix employees/i), {
      target: { value: 'Aarav' },
    });
    await waitFor(() => {
      expect(
        requestedUrls.some((u) => u.includes('/api/employees?search=Aarav&page=1&limit=10'))
      ).toBe(true);
    });
  });
});
