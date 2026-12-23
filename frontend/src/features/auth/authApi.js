import { baseApi } from '@/services/baseApi';

export const authApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getMe: builder.query({
      query: () => '/api/auth/me',
      providesTags: ['Auth'],
    }),
    getMyPermissions: builder.query({
      query: () => '/api/auth/permissions',
      providesTags: ['Auth'],
    }),
    getProfile: builder.query({
      query: () => '/api/auth/profile',
      providesTags: ['Auth'],
    }),
    updateProfile: builder.mutation({
      query: (payload) => ({
        url: '/api/auth/profile',
        method: 'PATCH',
        body: payload,
      }),
      invalidatesTags: ['Auth'],
    }),
    changePassword: builder.mutation({
      query: (payload) => ({
        url: '/api/auth/password',
        method: 'PUT',
        body: payload,
      }),
    }),
    getHealth: builder.query({
      query: () => '/api/health',
    }),
    login: builder.mutation({
      query: (credentials) => ({
        url: '/api/auth/login',
        method: 'POST',
        body: credentials,
      }),
    }),
    logout: builder.mutation({
      query: () => ({
        url: '/api/auth/logout',
        method: 'POST',
      }),
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
        } catch {
          // Always clear cached API data even if logout network call fails
        } finally {
          dispatch(baseApi.util.resetApiState());
        }
      },
    }),
  }),
});

export const {
  useGetMeQuery,
  useGetMyPermissionsQuery,
  useGetProfileQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useGetHealthQuery,
  useLoginMutation,
  useLogoutMutation,
} = authApi;
