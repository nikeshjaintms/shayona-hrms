import { baseApi } from '@/services/baseApi';

const API_BASE_URL = import.meta.env.VITE_API_URL || '';

export const lockerApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getLockerDocuments: builder.query({
      query: ({ search = '', employeeId = '', page, limit, offset } = {}) => {
        const params = new URLSearchParams();
        if (search) params.set('search', search);
        if (employeeId) params.set('employeeId', String(employeeId));
        if (page) params.set('page', String(page));
        if (limit) params.set('limit', String(limit));
        if (offset !== undefined && offset !== null) {
          params.set('offset', String(offset));
        }
        const qs = params.toString();
        return `/api/locker/documents${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['Locker'],
    }),

    uploadLockerDocument: builder.mutation({
      query: (formData) => ({
        url: '/api/locker/documents',
        method: 'POST',
        body: formData,
      }),
      invalidatesTags: ['Locker'],
    }),

    updateLockerDocument: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/locker/documents/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body: payload,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        'Locker',
        { type: 'Locker', id: `logs-${id}` },
      ],
    }),

    getLockerDocumentLogs: builder.query({
      query: (id) => `/api/locker/documents/${encodeURIComponent(id)}/logs`,
      providesTags: (_res, _err, id) => [{ type: 'Locker', id: `logs-${id}` }],
    }),

    verifyLockerAuditChain: builder.query({
      query: () => '/api/locker/audit/verify',
      keepUnusedDataFor: 0,
    }),
  }),
});

/**
 * Uses fetch directly (not baseApi) so a 401 "Invalid document password"
 * response never triggers the app-wide session-expired logout handler.
 */
export async function unlockLockerDocument({
  id,
  password,
  disposition = 'attachment',
}) {
  const response = await fetch(
    `${API_BASE_URL}/api/locker/documents/${encodeURIComponent(id)}/unlock`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password, disposition }),
    }
  );

  if (!response.ok) {
    let message = 'Unable to unlock document.';
    try {
      const json = await response.json();
      if (json?.message) message = json.message;
    } catch {
      // ignore non-JSON error bodies
    }
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  const blob = await response.blob();
  const filename = response.headers.get('X-Document-Filename') || 'document';
  const mimeType =
    response.headers.get('Content-Type') ||
    blob.type ||
    'application/octet-stream';

  return { blob, filename, mimeType };
}

export async function sendLockerUploadOtp({ email }) {
  const response = await fetch(`${API_BASE_URL}/api/locker/email/send-otp`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(json?.message || 'Unable to send OTP.');
    err.status = response.status;
    throw err;
  }
  return json;
}

export async function verifyLockerUploadOtp({ email, otp }) {
  const response = await fetch(`${API_BASE_URL}/api/locker/email/verify-otp`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, otp }),
  });

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(json?.message || 'Invalid OTP.');
    err.status = response.status;
    throw err;
  }
  return json;
}

export async function sendLockerChangePasswordOtp({ id }) {
  const response = await fetch(
    `${API_BASE_URL}/api/locker/documents/${encodeURIComponent(id)}/change-password/send-otp`,
    {
      method: 'POST',
      credentials: 'include',
    }
  );

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(json?.message || 'Unable to send OTP.');
    err.status = response.status;
    throw err;
  }
  return json;
}

export async function resendLockerRecoveryEmail({ id }) {
  const response = await fetch(
    `${API_BASE_URL}/api/locker/documents/${encodeURIComponent(id)}/send-recovery`,
    {
      method: 'POST',
      credentials: 'include',
    }
  );

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(json?.message || 'Unable to resend recovery email.');
    err.status = response.status;
    throw err;
  }
  return json;
}

/**
 * Uses fetch directly (not baseApi) so a 401 wrong current password
 * does not log the user out of their HRMS session.
 */
export async function changeLockerDocumentPassword({
  id,
  currentPassword,
  newPassword,
  otp = '',
}) {
  const response = await fetch(
    `${API_BASE_URL}/api/locker/documents/${encodeURIComponent(id)}/change-password`,
    {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword, otp }),
    }
  );

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(json?.message || 'Unable to change password.');
    err.status = response.status;
    throw err;
  }

  return json;
}

/**
 * Uses fetch directly (not baseApi) so a 401 wrong document password
 * does not log the user out of their HRMS session.
 */
export async function deleteLockerDocumentWithPassword({ id, password }) {
  const response = await fetch(
    `${API_BASE_URL}/api/locker/documents/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    }
  );

  const json = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(json?.message || 'Unable to delete document.');
    err.status = response.status;
    throw err;
  }

  return json;
}

export const {
  useGetLockerDocumentsQuery,
  useUploadLockerDocumentMutation,
  useUpdateLockerDocumentMutation,
  useGetLockerDocumentLogsQuery,
  useLazyVerifyLockerAuditChainQuery,
} = lockerApi;
