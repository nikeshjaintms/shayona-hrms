import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { ContractorsPage } from '@/features/contractors/ContractorsPage';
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

describe('ContractorsPage drilldown navigation', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns to contractor list when clicking Back to Contractors', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      if (url.includes('/api/contractors/1/employees')) {
        return new Response(
          JSON.stringify({
            success: true,
            contractor: {
              id: '1',
              contractorCode: 'CON-001',
              contractorName: 'Shree Sai Manpower Services',
              contactPerson: 'Rameshbhai Patel',
              mobile: '9825100111',
              gstNo: '24AABCS1429B1Z5',
              status: 'Active',
              employeeCount: 1,
            },
            employees: [
              {
                id: '10',
                employeeCode: '0001',
                name: 'SACHIN THAKORBHAI PATEL',
                email: 'support@rssolutionsindia.com',
                departmentName: 'STAFF',
                designationName: 'STAFF',
                mobile: '9876543210',
                shiftType: 'F',
                shift1: 'NA',
                status: 'Active',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          contractors: [
            {
              id: '1',
              contractorCode: 'CON-001',
              contractorName: 'Shree Sai Manpower Services',
              contactPerson: 'Rameshbhai Patel',
              mobile: '9825100111',
              email: 'sai@example.com',
              gstNo: '24AABCS1429B1Z5',
              address: 'Surat',
              status: 'Active',
              employeeCount: 1,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    const store = createTestStore();
    render(
      <Provider store={store}>
        <ContractorsPage />
      </Provider>
    );

    const viewEmpBtn = await screen.findByRole('button', {
      name: /1 employee/i,
    });
    fireEvent.click(viewEmpBtn);

    const backBtn = await screen.findByRole('button', {
      name: /back to contractors/i,
    });
    expect(screen.getByText('SACHIN THAKORBHAI PATEL')).toBeInTheDocument();

    fireEvent.click(backBtn);

    await waitFor(() => {
      expect(
        screen.queryByRole('button', { name: /back to contractors/i })
      ).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', { name: /add contractor/i })
    ).toBeInTheDocument();
  });
});
