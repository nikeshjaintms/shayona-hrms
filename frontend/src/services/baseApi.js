import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { toast } from 'sonner';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: API_BASE_URL,
  credentials: 'include',
});

function getRequestUrl(args) {
  if (typeof args === 'string') return args;
  return args?.url || '';
}

export function createBaseQueryWithAuth(baseQueryFn = rawBaseQuery) {
  return async (args, api, extraOptions) => {
    const result = await baseQueryFn(args, api, extraOptions);

    if (result.error?.status === 401) {
      const url = getRequestUrl(args);
      const isAuthEndpoint =
        url.includes('/api/auth/login') ||
        url.includes('/api/auth/me') ||
        url.includes('/api/auth/logout');

      if (!isAuthEndpoint) {
        api.dispatch({ type: 'auth/clearAuth' });
        api.dispatch(baseApi.util.resetApiState());
        if (
          typeof window !== 'undefined' &&
          window.location.pathname !== '/'
        ) {
          window.history.replaceState(null, '', '/');
        }
        toast.error('Your session has expired. Please sign in again.');
      }
    }

    return result;
  };
}

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: createBaseQueryWithAuth(),
  tagTypes: [
    'Auth',
    'Employee',
    'Contractor',
    'Roster',
    'Attendance',
    'MasterOptions',
    'department',
    'Designation',
    'Salary',
    'Locker',
    'Rbac',
    'User',
    'Dashboard',
  ],
  endpoints: () => ({}),
});
