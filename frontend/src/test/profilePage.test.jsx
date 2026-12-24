import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: {
          id: '2',
          name: 'Priya Sharma',
          email: 'hr@shayonaglass.com',
          role: 'hr',
          department: 'PLANNING',
          employeeId: '0002',
          isActive: true,
        },
        isAuthenticated: true,
        isCheckingAuth: false,
      },
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('ProfilePage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads linked profile details, saves profile edits, and changes password', async () => {
    const requests = [];
    let currentName = 'Priya Sharma';
    let currentMobile = '9825011223';

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      const method = (init?.method || (typeof input !== 'string' ? input.method : 'GET')).toUpperCase();
      let payload = null;
      if (init?.body) {
        payload = JSON.parse(init.body);
      } else if (typeof input !== 'string' && input.body) {
        payload = await input.clone().json();
      }
      requests.push({ url, method, payload });

      if (url.includes('/api/employees/master-options')) {
        return new Response(
          JSON.stringify({
            success: true,
            options: {
              departments: [
                { id: '1', label: 'DEP-001 - PRODUCTION' },
                { id: '2', label: 'DEP-002 - PLANNING' },
              ],
              designations: [],
              contractors: [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/auth/profile') && method === 'PATCH') {
        currentName = payload.name;
        currentMobile = payload.mobile ?? currentMobile;
        return new Response(
          JSON.stringify({
            success: true,
            message: 'Profile updated successfully',
            user: {
              id: '2',
              name: currentName,
              email: 'hr@shayonaglass.com',
              role: 'hr',
              department: payload.department,
              employeeId: '0002',
              isActive: true,
            },
            employee: {
              id: '2',
              employeeCode: '0002',
              name: currentName,
              mobile: currentMobile,
              companyName: 'Shayona Glass Decor Pvt Ltd',
              departmentName: 'PLANNING',
              designationName: 'Production Engnieer',
              categoryName: 'PERMANENT',
              swipeCardNo: '11620671',
              joiningDate: '2022-03-15',
              shift1: 'General (09:00 - 18:00)',
              shiftType: 'G',
              weeklyOff1: 'SUN',
              weeklyOff2: 'NONE',
              otAllowed: 'N',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/auth/password') && method === 'PUT') {
        return new Response(
          JSON.stringify({ success: true, message: 'Password updated successfully' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          user: {
            id: '2',
            name: currentName,
            email: 'hr@shayonaglass.com',
            role: 'hr',
            department: 'PLANNING',
            employeeId: '0002',
            isActive: true,
          },
          employee: {
            id: '2',
            employeeCode: '0002',
            name: currentName,
            mobile: currentMobile,
            city: 'Surat',
            state: 'Gujarat',
            pin: '395007',
            localAddress: 'Surat, Gujarat',
            companyName: 'Shayona Glass Decor Pvt Ltd',
            departmentName: 'PLANNING',
            designationName: 'Production Engnieer',
            categoryName: 'PERMANENT',
            swipeCardNo: '11620671',
            joiningDate: '2022-03-15',
            shift1: 'General (09:00 - 18:00)',
            shiftType: 'G',
            weeklyOff1: 'SUN',
            weeklyOff2: 'NONE',
            otAllowed: 'N',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <ProfilePage />
      </Provider>
    );

    expect(await screen.findByText('Production Engnieer')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Priya Sharma')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Full Name/i), {
      target: { value: 'Priya S. Sharma' },
    });
    fireEvent.click(screen.getByRole('combobox', { name: 'Department' }));
    fireEvent.click(await screen.findByText('PRODUCTION'));
    fireEvent.change(screen.getByLabelText(/Mobile Number/i), {
      target: { value: '9825099887' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Profile/i }));

    await waitFor(() => {
      expect(
        requests.some(
          (r) =>
            r.url.includes('/api/auth/profile') &&
            r.method === 'PATCH' &&
            r.payload?.name === 'Priya S. Sharma' &&
            r.payload?.department === 'PRODUCTION' &&
            r.payload?.mobile === '9825099887'
        )
      ).toBe(true);
    });

    fireEvent.change(screen.getByLabelText('Current Password'), {
      target: { value: 'Hr@12345' },
    });
    fireEvent.change(screen.getByLabelText('New Password'), {
      target: { value: 'NewHr@12345' },
    });
    fireEvent.change(screen.getByLabelText('Confirm New Password'), {
      target: { value: 'NewHr@12345' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Password/i }));

    await waitFor(() => {
      expect(
        requests.some(
          (r) =>
            r.url.includes('/api/auth/password') &&
            r.method === 'PUT' &&
            r.payload?.newPassword === 'NewHr@12345'
        )
      ).toBe(true);
    });
  });
});
