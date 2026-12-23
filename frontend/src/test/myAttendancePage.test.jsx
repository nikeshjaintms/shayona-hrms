import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { MyAttendancePage } from '@/features/attendance/MyAttendancePage';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: { id: '3', name: 'Aarav Mehta', role: 'employee' },
        roles: ['employee'],
        rules: [],
        isAuthenticated: true,
        isCheckingAuth: false,
      },
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('MyAttendancePage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders employee own attendance summary, punch chips, and month navigation', async () => {
    const requestedUrls = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      requestedUrls.push(url);

      return new Response(
        JSON.stringify({
          success: true,
          linked: true,
          employee: {
            id: '10',
            employeeCode: 'SHY-104',
            name: 'Aarav Mehta',
            departmentName: 'Production',
            shift1: 'Morning (06:00 - 14:00)',
          },
          month: '2026-12',
          fromDate: '2026-12-01',
          toDate: '2026-12-31',
          rows: [
            {
              date: '2026-12-10',
              firstPunch: '09:00:00',
              lastPunch: '18:00:00',
              punchCount: 2,
              punches: [
                { id: '1', time: '09:00:00', source: 'manual' },
                { id: '2', time: '18:00:00', source: 'manual' },
              ],
              workedMinutes: 540,
              workHours: '09:00',
              status: 'Present',
            },
          ],
          summary: {
            daysPresent: 1,
            totalPunches: 2,
            singlePunchDays: 0,
            totalMinutes: 540,
            totalWorkHours: '09:00',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <MyAttendancePage />
      </Provider>
    );

    expect(
      await screen.findByText(/Aarav Mehta \(SHY-104\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText('IN 09:00 AM')).toBeInTheDocument();
    expect(screen.getByText('OUT 06:00 PM')).toBeInTheDocument();
    expect(screen.getByText('Present')).toBeInTheDocument();
    expect(
      requestedUrls.some((url) => url.includes('/api/attendance/me?month='))
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /previous month/i }));
    await waitFor(() => {
      expect(requestedUrls.length).toBeGreaterThanOrEqual(2);
    });
  });

  it('shows a helpful notice when user account is not linked to an employee record', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(
        JSON.stringify({
          success: true,
          linked: false,
          employee: null,
          month: '2026-12',
          rows: [],
          summary: {
            daysPresent: 0,
            totalPunches: 0,
            singlePunchDays: 0,
            totalMinutes: 0,
            totalWorkHours: '00:00',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <MyAttendancePage />
      </Provider>
    );

    expect(
      await screen.findByText(/not linked to an employee record/i)
    ).toBeInTheDocument();
  });
});
