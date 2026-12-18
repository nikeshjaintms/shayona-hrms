import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { SalaryPage } from '@/features/salary/SalaryPage';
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

describe('SalaryPage department-wise searchable employee selection & validation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('filters employees by department with searchable dropdown and validates salary fields', async () => {
    const requestedUrls = [];
    let createdPayload = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const method = typeof input === 'string' ? 'GET' : input.method;
      requestedUrls.push(`${method} ${url}`);

      if (url.includes('/api/departments')) {
        return new Response(
          JSON.stringify({
            success: true,
            departments: [
              { id: '1', DepartmentCode: 'DEP-01', DepartmentName: 'Production', status: 'Active' },
              { id: '2', DepartmentCode: 'DEP-02', DepartmentName: 'Quality', status: 'Active' },
            ],
            pagination: { total: 2, page: 1, limit: 500, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/employees')) {
        const parsed = new URL(url, 'http://localhost');
        const dept = parsed.searchParams.get('department');
        const employees =
          dept === 'Production'
            ? [
                { id: '10', employeeCode: '0001', name: 'Aarav Mehta', departmentName: 'Production' },
                { id: '11', employeeCode: '0002', name: 'Ramesh Patel', departmentName: 'Production' },
              ]
            : [
                { id: '10', employeeCode: '0001', name: 'Aarav Mehta', departmentName: 'Production' },
                { id: '11', employeeCode: '0002', name: 'Ramesh Patel', departmentName: 'Production' },
                { id: '12', employeeCode: '0003', name: 'Priya Sharma', departmentName: 'Quality' },
              ];
        return new Response(
          JSON.stringify({
            success: true,
            employees,
            pagination: { total: employees.length, page: 1, limit: 500, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary') && method === 'POST') {
        createdPayload = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            salary: { id: '99', ...createdPayload },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          salaries: [],
          pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <SalaryPage />
      </Provider>
    );

    fireEvent.click(await screen.findByRole('button', { name: /add salary/i }));

    // Submitting empty form shows validation errors
    fireEvent.click(screen.getByRole('button', { name: /save salary/i }));
    expect(await screen.findByText('Please select an employee.')).toBeInTheDocument();
    expect(screen.getByText('Per hour charge is required.')).toBeInTheDocument();

    // Select Department = Production using searchable dropdown
    fireEvent.click(screen.getByRole('combobox', { name: 'Department' }));
    fireEvent.change(screen.getByLabelText('Search department...'), {
      target: { value: 'Prod' },
    });
    fireEvent.click(screen.getByRole('option', { name: /Production/i }));

    await waitFor(() => {
      expect(
        requestedUrls.some((u) => u.includes('/api/employees?') && u.includes('department=Production'))
      ).toBe(true);
    });

    // Open Employee searchable dropdown -> Priya (Quality) is absent, search for Ramesh
    fireEvent.click(screen.getByRole('combobox', { name: 'Employee' }));
    expect(screen.queryByRole('option', { name: /Priya Sharma/i })).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Search employee name or code...'), {
      target: { value: 'Ramesh' },
    });
    expect(screen.queryByRole('option', { name: /Aarav Mehta/i })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /0002 - Ramesh Patel/i }));

    // Test deductions > gross validation & Medical = Yes validation
    fireEvent.change(screen.getByLabelText(/per hour charges/i), {
      target: { value: '100' },
    });
    fireEvent.change(screen.getByLabelText(/deductions/i), {
      target: { value: '30000' },
    });
    fireEvent.change(screen.getByLabelText(/^medical$/i), {
      target: { value: 'Yes' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save salary/i }));

    expect(
      await screen.findByText('Medical amount is required when Medical is Yes.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Deductions and PF amount cannot exceed monthly gross equivalent.')
    ).toBeInTheDocument();

    // Fix values and submit
    fireEvent.change(screen.getByLabelText(/medical amount/i), {
      target: { value: '1500' },
    });
    fireEvent.change(screen.getByLabelText(/deductions/i), {
      target: { value: '1000' },
    });
    fireEvent.change(screen.getByLabelText(/pf amount/i), {
      target: { value: '500' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save salary/i }));

    await waitFor(() => {
      expect(createdPayload).toMatchObject({
        department: 'Production',
        employeeId: 11,
        salaryType: 'Per Hour',
        perHourCharge: 100,
        deductions: 1000,
        pfAmount: 500,
        medicalOption: 'Yes',
        medicalAmount: 1500,
      });
    });

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /save salary/i })
      ).not.toBeInTheDocument();
    });
  });
});
