import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { AppAbilityProvider } from '@/ability';
import authReducer from '@/features/auth/authSlice';
import { DepartmentsPage } from '@/features/department/DepartmentsPage';
import { baseApi } from '@/services/baseApi';

function createTestStore(rules = []) {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: { id: '1', name: 'Tester', role: 'employee' },
        roles: rules.length > 0 ? ['dept_role'] : [],
        rules,
        isAuthenticated: true,
        isCheckingAuth: false,
      },
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

function renderWithAbility(rules = []) {
  const store = createTestStore(rules);
  return render(
    <Provider store={store}>
      <AppAbilityProvider>
        <DepartmentsPage />
      </AppAbilityProvider>
    </Provider>
  );
}

describe('DepartmentsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks access when user lacks read Department permission', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    renderWithAbility([]);

    expect(
      screen.getByText('You do not have permission to view Department Master.')
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('renders department rows and hides write buttons for read-only users', async () => {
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

    renderWithAbility([{ action: 'read', subject: 'Department' }]);

    expect(await screen.findByText('Glass Production')).toBeInTheDocument();
    expect(screen.getByText('2', { selector: 'div' })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /add department/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /edit glass production/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /delete glass production/i })
    ).not.toBeInTheDocument();
  });

  it('submits a department with all required form fields when create permission is granted', async () => {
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

    renderWithAbility([
      { action: 'read', subject: 'Department' },
      { action: 'create', subject: 'Department' },
    ]);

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
