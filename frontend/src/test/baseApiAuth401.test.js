import { toast } from 'sonner';
import { createBaseQueryWithAuth } from '@/services/baseApi';

describe('baseApi 401 redirect behavior', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/employees');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('clears auth, resets cache, and redirects to "/" on non-auth 401', async () => {
    const toastSpy = vi.spyOn(toast, 'error').mockImplementation(() => {});
    const mockRawBaseQuery = vi.fn().mockResolvedValue({
      error: { status: 401, data: { message: 'Invalid or expired session' } },
    });
    const dispatch = vi.fn();

    const baseQuery = createBaseQueryWithAuth(mockRawBaseQuery);
    await baseQuery('/api/employees', { dispatch }, {});

    expect(dispatch).toHaveBeenCalledWith({ type: 'auth/clearAuth' });
    expect(dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'api/resetApiState' })
    );
    expect(window.location.pathname).toBe('/');
    expect(toastSpy).toHaveBeenCalled();
  });

  it('does not redirect or reset API state on 401 from /api/auth/me or /api/auth/login', async () => {
    const toastSpy = vi.spyOn(toast, 'error').mockImplementation(() => {});
    const mockRawBaseQuery = vi.fn().mockResolvedValue({
      error: { status: 401, data: { message: 'Authentication required' } },
    });
    const dispatch = vi.fn();

    const baseQuery = createBaseQueryWithAuth(mockRawBaseQuery);
    await baseQuery('/api/auth/me', { dispatch }, {});
    await baseQuery({ url: '/api/auth/login', method: 'POST' }, { dispatch }, {});

    expect(dispatch).not.toHaveBeenCalled();
    expect(window.location.pathname).toBe('/employees');
    expect(toastSpy).not.toHaveBeenCalled();
  });
});
