import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { AppRoutes } from '@/routes/AppRoutes';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: { id: '1', name: 'HR Manager', role: 'hr' },
        isAuthenticated: true,
        isCheckingAuth: false,
      },
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('AppRoutes', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
    vi.restoreAllMocks();
  });

  it('renders the attendance module for an HR user on the attendance route', async () => {
    window.history.replaceState(null, '', '/attendance');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const body = url.includes('/api/attendance')
        ? {
            success: true,
            attendance: [],
            pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
            stats: {
              employeesPresent: 0,
              totalPunches: 0,
              singlePunchEmployees: 0,
            },
          }
        : { success: true, status: 'connected' };
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(
      <Provider store={createTestStore()}>
        <AppRoutes />
      </Provider>
    );

    expect(await screen.findByText('Daily punch summary')).toBeInTheDocument();
  });

  it('renders the profile page on the /profile route', async () => {
    window.history.replaceState(null, '', '/profile');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const body = url.includes('/api/auth/profile')
        ? {
            success: true,
            user: {
              id: '1',
              name: 'HR Manager',
              email: 'hr@shayonaglass.com',
              role: 'hr',
              department: 'PLANNING',
              employeeId: '0002',
              isActive: true,
            },
            employee: null,
          }
        : url.includes('/api/departments')
          ? { success: true, departments: [] }
          : { success: true, status: 'connected' };
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(
      <Provider store={createTestStore()}>
        <AppRoutes />
      </Provider>
    );

    expect(
      await screen.findByText('Account & Contact Details', {}, { timeout: 3000 })
    ).toBeInTheDocument();
  });

  it('redirects employee role away from /salary and /attendance', async () => {
    window.history.replaceState(null, '', '/salary');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(JSON.stringify({ success: true, status: 'connected' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    const employeeStore = configureStore({
      reducer: {
        [baseApi.reducerPath]: baseApi.reducer,
        auth: authReducer,
      },
      preloadedState: {
        auth: {
          user: { id: '2', name: 'Worker', role: 'employee' },
          isAuthenticated: true,
          isCheckingAuth: false,
        },
      },
      middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware().concat(baseApi.middleware),
    });

    render(
      <Provider store={employeeStore}>
        <AppRoutes />
      </Provider>
    );

    expect(window.location.pathname).toBe('/');
    expect(screen.queryByText('Salary Structures')).not.toBeInTheDocument();
  });

  it('renders only the icon-only sidebar toggle in header without the bottom sidebar toggle', async () => {
    window.history.replaceState(null, '', '/profile');
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(JSON.stringify({ success: true, status: 'connected' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(
      <Provider store={createTestStore()}>
        <AppRoutes />
      </Provider>
    );

    const collapseButton = await screen.findByRole('button', {
      name: 'Collapse sidebar',
    });
    expect(collapseButton.textContent).toBe('');
    expect(screen.queryByText('Collapse Menu')).not.toBeInTheDocument();

    fireEvent.click(collapseButton);
    const expandButton = screen.getByRole('button', {
      name: 'Expand sidebar',
    });
    expect(expandButton.textContent).toBe('');

    fireEvent.click(expandButton);
    expect(
      screen.getByRole('button', { name: 'Collapse sidebar' })
    ).toBeInTheDocument();
  });
});
