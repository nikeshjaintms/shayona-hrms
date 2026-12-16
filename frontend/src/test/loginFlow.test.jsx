import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { LoginPage } from '@/features/auth/LoginPage';
import authReducer from '@/features/auth/authSlice';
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

describe('Login Flow (LoginPage)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows validation error when submitted empty and toggles password visibility', () => {
    const store = createTestStore();
    render(
      <Provider store={store}>
        <LoginPage />
      </Provider>
    );

    const passwordInput = screen.getByLabelText('Password');
    expect(passwordInput).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(passwordInput).toHaveAttribute('type', 'text');

    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Please enter both your email address and password.'
    );
  });

  it('displays server error on 401 and authenticates state on 200', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ success: false, message: 'Invalid email or password' }),
          { status: 401, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            success: true,
            user: {
              id: '1',
              name: 'HR Admin',
              email: 'admin@shayonaglass.com',
              role: 'admin',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );

    const store = createTestStore();
    render(
      <Provider store={store}>
        <LoginPage />
      </Provider>
    );

    fireEvent.change(screen.getByLabelText('Work email'), {
      target: { value: 'admin@shayonaglass.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'wrong-pass' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Invalid email or password'
      );
    });
    expect(store.getState().auth.isAuthenticated).toBe(false);

    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'Admin@123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(store.getState().auth.isAuthenticated).toBe(true);
    });
    expect(store.getState().auth.user.email).toBe('admin@shayonaglass.com');
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });
});
