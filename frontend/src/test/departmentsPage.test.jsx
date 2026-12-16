import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { DepartmentsPage } from '@/features/department/DepartmentsPage';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('DepartmentsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders department rows and employee totals from the API response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          departments: [
            {
              id: '1',
              DepartmentCode: 'DEP-001',
              DepartmentName: 'Glass Production',
              status: 'Active',
              employeeCount: 2,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <Provider store={createTestStore()}>
        <DepartmentsPage />
      </Provider>
    );

    expect(await screen.findByText('Glass Production')).toBeInTheDocument();
    expect(screen.getByText('2', { selector: 'div' })).toBeInTheDocument();
  });

  it('submits a department with all required form fields', async () => {
    let submittedBody;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const method = typeof input === 'string' ? 'GET' : input.method;

      if (url.includes('/api/departments') && method === 'POST') {
        submittedBody = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            message: 'department created successfully',
            department: {
              id: '1',
              DepartmentCode: 'DEP-001',
              DepartmentName: 'Glass Production',
              status: 'Active',
              employeeCount: 0,
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, departments: [] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <DepartmentsPage />
      </Provider>
    );

    fireEvent.click(
      await screen.findByRole('button', { name: /add department/i })
    );

    const values = { 'Department Name': 'Glass Production' };

    for (const [label, value] of Object.entries(values)) {
      fireEvent.change(screen.getByLabelText(new RegExp(label, 'i')), {
        target: { value },
      });
    }

    fireEvent.click(screen.getByRole('button', { name: /save department/i }));

    await waitFor(() => {
      expect(submittedBody).toMatchObject({
        DepartmentCode: 'DEP-001',
        DepartmentName: 'Glass Production',
      });
    });
  });
});
