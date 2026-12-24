import { baseApi } from '@/services/baseApi';

export const userApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getUsers: builder.query({
      query: ({ search = '', status = '', role = '', page, limit } = {}) => {
        const params = new URLSearchParams();
        if (search) params.set('search', search);
        if (status) params.set('status', status);
        if (role) params.set('role', role);
        if (page) params.set('page', String(page));
        if (limit) params.set('limit', String(limit));
        const qs = params.toString();
        return `/api/users${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['User'],
    }),

    getUserRoleOptions: builder.query({
      query: () => '/api/users/roles',
      providesTags: ['Rbac'],
    }),

    createUser: builder.mutation({
      query: (payload) => ({
        url: '/api/users',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['User', 'Rbac', 'Dashboard'],
    }),

    updateUser: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/users/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: ['User', 'Rbac', 'Auth', 'Dashboard'],
    }),

    resetUserPassword: builder.mutation({
      query: ({ id, newPassword }) => ({
        url: `/api/users/${encodeURIComponent(id)}/password`,
        method: 'PUT',
        body: { newPassword },
      }),
      invalidatesTags: ['User'],
    }),

    assignUserRoles: builder.mutation({
      query: ({ id, roleIds }) => ({
        url: `/api/users/${encodeURIComponent(id)}/roles`,
        method: 'PUT',
        body: { roleIds },
      }),
      invalidatesTags: ['User', 'Rbac', 'Auth', 'Dashboard'],
    }),

    deleteUser: builder.mutation({
      query: (id) => ({
        url: `/api/users/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['User', 'Rbac', 'Dashboard'],
    }),
  }),
});

export const {
  useGetUsersQuery,
  useGetUserRoleOptionsQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useResetUserPasswordMutation,
  useAssignUserRolesMutation,
  useDeleteUserMutation,
} = userApi;
