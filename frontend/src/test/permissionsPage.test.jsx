import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { PermissionsPage } from '@/features/rbac/PermissionsPage';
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

describe('PermissionsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lists, filters, creates, and edits permissions', async () => {
    const permissions = [
      {
        id: '1',
        action: 'read',
        subject: 'Department',
        description: 'View departments',
        fields: null,
        conditions: null,
        inverted: false,
      },
      {
        id: '2',
        action: 'delete',
        subject: 'Salary',
        description: 'Block salary delete',
        fields: null,
        conditions: null,
        inverted: true,
      },
    ];

    let createdPayload = null;
    let updatedPayload = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const method = typeof input === 'string' ? 'GET' : input.method;

      if (url.includes('/api/rbac/constants')) {
        return new Response(
          JSON.stringify({
            success: true,
            actionList: ['manage', 'read', 'create', 'update', 'delete'],
            subjectList: ['all', 'Department', 'Salary'],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/rbac/permissions') && method === 'POST') {
        createdPayload = await input.clone().json();
        const created = { id: '3', ...createdPayload };
        permissions.push(created);
        return new Response(
          JSON.stringify({
            success: true,
            message: 'Permission created successfully',
            permission: created,
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.match(/\/api\/rbac\/permissions\/\d+/) && method === 'PUT') {
        updatedPayload = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            message: 'Permission updated successfully',
            permission: { id: '1', ...updatedPayload },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, permissions }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <PermissionsPage />
      </Provider>
    );

    expect(await screen.findByText('View departments')).toBeInTheDocument();
    expect(screen.getByText('Block salary delete')).toBeInTheDocument();

    // Filter by Deny effect
    fireEvent.change(screen.getByLabelText(/filter by effect/i), {
      target: { value: 'deny' },
    });
    expect(screen.queryByText('View departments')).not.toBeInTheDocument();
    expect(screen.getByText('Block salary delete')).toBeInTheDocument();

    // Reset filter
    fireEvent.change(screen.getByLabelText(/filter by effect/i), {
      target: { value: '' },
    });

    // Create permission
    fireEvent.click(screen.getByRole('button', { name: /add permission/i }));
    fireEvent.change(screen.getByLabelText(/^action/i), {
      target: { value: 'export' },
    });
    fireEvent.change(screen.getByLabelText(/^subject/i), {
      target: { value: 'Salary' },
    });
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: 'Export salary reports' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save permission/i }));

    await waitFor(() => {
      expect(createdPayload).toMatchObject({
        action: 'export',
        subject: 'Salary',
        description: 'Export salary reports',
        inverted: false,
      });
    });

    // Edit permission
    fireEvent.click(
      await screen.findByRole('button', {
        name: /edit permission read department/i,
      })
    );
    fireEvent.change(screen.getByLabelText(/description/i), {
      target: { value: 'Read all departments' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save permission/i }));

    await waitFor(() => {
      expect(updatedPayload).toMatchObject({
        action: 'read',
        subject: 'Department',
        description: 'Read all departments',
      });
    });
  });
});
