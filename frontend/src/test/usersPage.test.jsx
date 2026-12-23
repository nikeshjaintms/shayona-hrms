import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { AppAbilityProvider } from '@/ability';
import authReducer from '@/features/auth/authSlice';
import { UsersPage } from '@/features/users/UsersPage';
import { baseApi } from '@/services/baseApi';

function createTestStore(rules = []) {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: { id: '1', name: 'HR Admin', role: 'admin' },
        roles: [],
        rules,
        isAuthenticated: true,
        isCheckingAuth: false,
      },
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

function renderWithRules(rules = []) {
  return render(
    <Provider store={createTestStore(rules)}>
      <AppAbilityProvider>
        <UsersPage />
      </AppAbilityProvider>
    </Provider>
  );
}

describe('UsersPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks access when user lacks read User permission', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    renderWithRules([]);

    expect(
      screen.getByText('You do not have permission to view Users.')
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('renders users and hides write buttons for read-only users', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(
        JSON.stringify({
          success: true,
          roles: [],
          users: [
            {
              id: '2',
              name: 'Priya Sharma',
              email: 'hr@shayonaglass.com',
              role: 'hr',
              department: 'Human Resources',
              employeeId: 'SHY-002',
              isActive: true,
              lastLoginAt: null,
              assignedRoles: [
                { id: '2', name: 'hr', displayName: 'HR Manager', isActive: true },
              ],
            },
          ],
          pagination: { total: 1, page: 1, limit: 10, totalPages: 1 },
          stats: { total: 1, active: 1, inactive: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    renderWithRules([{ action: 'read', subject: 'User' }]);

    expect(await screen.findByText('Priya Sharma')).toBeInTheDocument();
    expect(screen.getByText('HR Manager')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /add user/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /edit priya sharma/i })
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /delete priya sharma/i })
    ).not.toBeInTheDocument();
  });

  it('creates a new user with assigned RBAC role when create and assign permissions exist', async () => {
    let createdPayload = null;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const method = typeof input === 'string' ? 'GET' : input.method;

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
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/users/roles')) {
        return new Response(
          JSON.stringify({
            success: true,
            roles: [
              { id: '2', name: 'hr', displayName: 'HR Manager', isActive: true },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/users') && method === 'POST') {
        createdPayload = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            message: 'User created successfully',
            user: { id: '10', ...createdPayload, assignedRoles: [] },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          users: [],
          pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
          stats: { total: 0, active: 0, inactive: 0 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    renderWithRules([
      { action: 'manage', subject: 'User' },
      { action: 'read', subject: 'Department' },
    ]);

    fireEvent.click(await screen.findByRole('button', { name: /add user/i }));
    fireEvent.change(screen.getByLabelText(/full name/i), {
      target: { value: 'Kiran Patel' },
    });
    const emailInput = screen.getByLabelText(/^email/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    expect(emailInput).toHaveAttribute('autocomplete', 'off');
    expect(passwordInput).toHaveAttribute('autocomplete', 'new-password');

    fireEvent.change(emailInput, {
      target: { value: 'kiran@shayonaglass.com' },
    });
    fireEvent.change(passwordInput, {
      target: { value: 'Password@123' },
    });
    fireEvent.click(screen.getByRole('combobox', { name: 'Department' }));
    fireEvent.click(
      await screen.findByRole('option', { name: /DEP-001 - Production/i })
    );
    fireEvent.change(screen.getByLabelText(/^account type$/i), {
      target: { value: 'hr' },
    });
    fireEvent.click(screen.getByRole('button', { name: /create user/i }));

    await waitFor(() => {
      expect(createdPayload).toMatchObject({
        name: 'Kiran Patel',
        email: 'kiran@shayonaglass.com',
        password: 'Password@123',
        department: 'Production',
        role: 'hr',
        isActive: true,
        roleIds: [2],
      });
    });
  });
});
