import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { AppAbilityProvider } from '@/ability';
import authReducer from '@/features/auth/authSlice';
import { LockerPage } from '@/features/locker/LockerPage';
import { baseApi } from '@/services/baseApi';

function createStore(role = 'admin', rules = []) {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: { id: '1', name: 'Test User', role },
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

function renderLocker(role, rules) {
  return render(
    <Provider store={createStore(role, rules)}>
      <AppAbilityProvider>
        <LockerPage />
      </AppAbilityProvider>
    </Provider>
  );
}

describe('LockerPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders encrypted documents and verifies the audit chain for admin', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async (input) => {
        const url = typeof input === 'string' ? input : input.url;
        const body = url.includes('/api/locker/audit/verify')
          ? {
              success: true,
              verification: {
                valid: true,
                total: 3,
                brokenAtId: null,
                reason: null,
              },
            }
          : {
              success: true,
              documents: [
                {
                  id: '10',
                  title: 'Aadhaar Card - Aarav',
                  originalFilename: 'aadhaar.pdf',
                  mimeType: 'application/pdf',
                  fileSizeBytes: 2048,
                  passwordHint: 'HR pass',
                  createdAt: '2026-12-19T08:00:00.000Z',
                },
              ],
              pagination: { total: 1, page: 1, limit: 10, totalPages: 1 },
              stats: { total: 1, totalBytes: 2048 },
            };
        return new Response(JSON.stringify(body), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      });

    renderLocker('admin', [{ action: 'manage', subject: 'Locker' }]);

    expect(
      await screen.findByText('Aadhaar Card - Aarav')
    ).toBeInTheDocument();
    expect(screen.getByText('AES-256-GCM')).toBeInTheDocument();
    expect(
      fetchSpy.mock.calls.some(([input]) => {
        const url = typeof input === 'string' ? input : input.url;
        return url.includes('/api/locker/documents?page=1&limit=10');
      })
    ).toBe(true);

    fireEvent.click(
      screen.getByRole('button', { name: /Verify Audit Chain/i })
    );
    expect(
      await screen.findByText(/All 3 block\(s\) are intact/i)
    ).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Delete Aadhaar Card - Aarav/i })
    );
    expect(
      await screen.findByText('Delete Encrypted Document')
    ).toBeInTheDocument();
    expect(
      screen.getByLabelText('Confirm with Document Password')
    ).toBeInTheDocument();
  });

  it('hides Verify Audit Chain button for employee role and opens upload modal', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      return new Response(JSON.stringify({ success: true, documents: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    renderLocker('employee', [
      { action: 'read', subject: 'Locker' },
      { action: 'create', subject: 'Locker' },
      { action: 'update', subject: 'Locker' },
      { action: 'delete', subject: 'Locker' },
    ]);

    expect(
      await screen.findByText('No encrypted documents yet')
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Verify Audit Chain/i })
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Upload Document/i }));
    expect(
      await screen.findByText('Upload Encrypted Document')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Encrypt & Upload/i }));
    expect(
      await screen.findByText(
        'Please select a document file to encrypt and upload.'
      )
    ).toBeInTheDocument();
    expect(screen.getByText('Document title is required')).toBeInTheDocument();
    expect(
      screen.getByText('Encryption password is required')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Please confirm the encryption password')
    ).toBeInTheDocument();
  });

  it('blocks access when user has no Locker permissions', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    renderLocker('hr', []);

    expect(
      screen.getByText('You do not have permission to view DigiLocker.')
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
