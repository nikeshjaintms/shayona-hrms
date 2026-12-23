import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { RolesPermissionsPage } from '@/features/rbac/RolesPermissionsPage';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    preloadedState: {
      auth: {
        user: { id: '1', name: 'HR Admin', role: 'admin' },
        roles: [],
        rules: [],
        isAuthenticated: true,
        isCheckingAuth: false,
      },
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('RolesPermissionsPage (Inline Permission Matrix)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('allows toggling module permissions inline with presets and saving atomically', async () => {
    let syncedPayload = null;
    let assignedUserPayload = null;

    const roles = [
      {
        id: '1',
        name: 'hr',
        displayName: 'HR Manager',
        description: 'Manage HR modules',
        isActive: true,
        permissionCount: 1,
        userCount: 0,
      },
    ];

    const permissions = [
      {
        id: '10',
        action: 'read',
        subject: 'Department',
        description: 'View departments',
        inverted: false,
        fields: null,
        conditions: null,
      },
      {
        id: '11',
        action: 'create',
        subject: 'Department',
        description: 'Create departments',
        inverted: false,
        fields: null,
        conditions: null,
      },
      {
        id: '12',
        action: 'manage',
        subject: 'all',
        description: 'Full access',
        inverted: false,
        fields: null,
        conditions: null,
      },
    ];

    let roleAssignedPerms = [permissions[0]];
    const users = [
      {
        id: '2',
        name: 'Priya Sharma',
        email: 'hr@shayonaglass.com',
        role: 'hr',
        department: 'Human Resources',
      },
    ];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const method = typeof input === 'string' ? 'GET' : input.method;

      if (url.includes('/api/rbac/constants')) {
        return new Response(
          JSON.stringify({
            success: true,
            actionList: ['manage', 'read', 'create', 'update', 'delete'],
            subjectList: ['all', 'Department'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/rbac/users')) {
        return new Response(
          JSON.stringify({ success: true, users }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.match(/\/api\/rbac\/roles\/\d+\/permissions/) && method === 'PUT') {
        syncedPayload = await input.clone().json();
        roleAssignedPerms = permissions.filter((p) =>
          syncedPayload.permissionIds.includes(Number(p.id))
        );
        return new Response(
          JSON.stringify({
            success: true,
            message: 'Role permissions updated successfully',
            permissions: roleAssignedPerms,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.match(/\/api\/rbac\/roles\/\d+\/users/) && method === 'POST') {
        assignedUserPayload = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            message: 'Users assigned to role successfully',
            users,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.match(/\/api\/rbac\/roles\/\d+$/) && method === 'GET') {
        return new Response(
          JSON.stringify({
            success: true,
            role: {
              ...roles[0],
              permissions: roleAssignedPerms,
              users: assignedUserPayload ? users : [],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/rbac/roles') && method === 'GET') {
        return new Response(
          JSON.stringify({ success: true, roles }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/rbac/permissions') && method === 'GET') {
        return new Response(
          JSON.stringify({ success: true, permissions }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    });

    render(
      <Provider store={createTestStore()}>
        <RolesPermissionsPage />
      </Provider>
    );

    // Inline matrix loads immediately for first role (no modal click!)
    expect(await screen.findByText('Department Master')).toBeInTheDocument();
    expect(screen.getByText('Super Admin (All Modules)')).toBeInTheDocument();

    // Toggle "Add Department Master" checkbox directly in the table grid
    const addDeptCheckbox = screen.getByRole('checkbox', {
      name: 'Add Department Master',
    });
    expect(addDeptCheckbox).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(addDeptCheckbox);
    expect(addDeptCheckbox).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('+1 added')).toBeInTheDocument();

    // Save changes directly from the sticky bar
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));
    await waitFor(() => {
      expect(syncedPayload).toEqual({ permissionIds: [10, 11] });
    });

    // Switch to Users sub-tab and assign a user
    fireEvent.click(screen.getByRole('button', { name: /^users \(/i }));
    fireEvent.click(screen.getByRole('button', { name: /assign users/i }));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(
      screen.getByRole('button', { name: /assign selected \(1\)/i })
    );
    await waitFor(() => {
      expect(assignedUserPayload).toEqual({ userIds: [2] });
    });
  });
});
