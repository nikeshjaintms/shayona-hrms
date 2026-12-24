import { baseApi } from '@/services/baseApi';

export const rbacApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRbacConstants: builder.query({
      query: () => '/api/rbac/constants',
      providesTags: ['Rbac'],
    }),

    getRbacUsers: builder.query({
      query: (search = '') => {
        const params = new URLSearchParams();
        if (search) params.set('search', search);
        const qs = params.toString();
        return `/api/rbac/users${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['Rbac'],
    }),

    // Roles CRUD
    getRoles: builder.query({
      query: () => '/api/rbac/roles',
      providesTags: ['Rbac'],
    }),

    getRoleById: builder.query({
      query: (id) => `/api/rbac/roles/${encodeURIComponent(id)}`,
      providesTags: (_res, _err, id) => [
        'Rbac',
        { type: 'Rbac', id: `role-${id}` },
      ],
    }),

    createRole: builder.mutation({
      query: (payload) => ({
        url: '/api/rbac/roles',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Rbac'],
    }),

    updateRole: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/rbac/roles/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: (_res, _err, { id }) => [
        'Rbac',
        { type: 'Rbac', id: `role-${id}` },
        'Auth',
        'Dashboard',
      ],
    }),

    deleteRole: builder.mutation({
      query: (id) => ({
        url: `/api/rbac/roles/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Rbac', 'Auth', 'Dashboard'],
    }),

    // Role <-> Permission assignments
    assignPermissionsToRole: builder.mutation({
      query: ({ roleId, permissionIds }) => ({
        url: `/api/rbac/roles/${encodeURIComponent(roleId)}/permissions`,
        method: 'POST',
        body: { permissionIds },
      }),
      invalidatesTags: (_res, _err, { roleId }) => [
        'Rbac',
        { type: 'Rbac', id: `role-${roleId}` },
        'Auth',
        'Dashboard',
      ],
    }),

    syncRolePermissions: builder.mutation({
      query: ({ roleId, permissionIds }) => ({
        url: `/api/rbac/roles/${encodeURIComponent(roleId)}/permissions`,
        method: 'PUT',
        body: { permissionIds },
      }),
      invalidatesTags: (_res, _err, { roleId }) => [
        'Rbac',
        { type: 'Rbac', id: `role-${roleId}` },
        'Auth',
        'Dashboard',
      ],
    }),

    removePermissionFromRole: builder.mutation({
      query: ({ roleId, permissionId }) => ({
        url: `/api/rbac/roles/${encodeURIComponent(roleId)}/permissions/${encodeURIComponent(permissionId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { roleId }) => [
        'Rbac',
        { type: 'Rbac', id: `role-${roleId}` },
        'Auth',
        'Dashboard',
      ],
    }),

    // Role <-> User assignments
    assignUsersToRole: builder.mutation({
      query: ({ roleId, userIds }) => ({
        url: `/api/rbac/roles/${encodeURIComponent(roleId)}/users`,
        method: 'POST',
        body: { userIds },
      }),
      invalidatesTags: (_res, _err, { roleId }) => [
        'Rbac',
        { type: 'Rbac', id: `role-${roleId}` },
        'Auth',
        'Dashboard',
      ],
    }),

    removeUserFromRole: builder.mutation({
      query: ({ roleId, userId }) => ({
        url: `/api/rbac/roles/${encodeURIComponent(roleId)}/users/${encodeURIComponent(userId)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_res, _err, { roleId }) => [
        'Rbac',
        { type: 'Rbac', id: `role-${roleId}` },
        'Auth',
        'Dashboard',
      ],
    }),

    // Permissions CRUD
    getPermissions: builder.query({
      query: ({ subject = '', action = '' } = {}) => {
        const params = new URLSearchParams();
        if (subject) params.set('subject', subject);
        if (action) params.set('action', action);
        const qs = params.toString();
        return `/api/rbac/permissions${qs ? `?${qs}` : ''}`;
      },
      providesTags: ['Rbac'],
    }),

    createPermission: builder.mutation({
      query: (payload) => ({
        url: '/api/rbac/permissions',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: ['Rbac'],
    }),

    updatePermission: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/api/rbac/permissions/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: ['Rbac', 'Auth', 'Dashboard'],
    }),

    deletePermission: builder.mutation({
      query: (id) => ({
        url: `/api/rbac/permissions/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Rbac', 'Auth', 'Dashboard'],
    }),
  }),
});

export const {
  useGetRbacConstantsQuery,
  useGetRbacUsersQuery,
  useGetRolesQuery,
  useGetRoleByIdQuery,
  useCreateRoleMutation,
  useUpdateRoleMutation,
  useDeleteRoleMutation,
  useAssignPermissionsToRoleMutation,
  useSyncRolePermissionsMutation,
  useRemovePermissionFromRoleMutation,
  useAssignUsersToRoleMutation,
  useRemoveUserFromRoleMutation,
  useGetPermissionsQuery,
  useCreatePermissionMutation,
  useUpdatePermissionMutation,
  useDeletePermissionMutation,
} = rbacApi;
