import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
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
});
