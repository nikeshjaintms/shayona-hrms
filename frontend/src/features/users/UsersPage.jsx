import { useMemo, useState } from 'react';
import {
  Edit3,
  KeyRound,
  Plus,
  Search,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import { ACTIONS, SUBJECTS, useAbility } from '@/ability';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable, DataTablePagination } from '@/components/ui/table';
import { useGetDepartmentsQuery } from '@/features/department/departmentApi';
import { confirmDialog } from '@/utils/confirmDialog';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import { ResetPasswordModal } from './ResetPasswordModal';
import {
  useCreateUserMutation,
  useDeleteUserMutation,
  useGetUserRoleOptionsQuery,
  useGetUsersQuery,
  useResetUserPasswordMutation,
  useUpdateUserMutation,
} from './userApi';
import { UserFormModal } from './UserFormModal';
import { EMPTY_USER_FORM } from './userSchema';

function getInitials(name) {
  const parts = String(name || 'U')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatLastLogin(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function UsersPage() {
  const currentUser = useSelector((state) => state.auth.user);
  const ability = useAbility();
  const canRead = ability.can(ACTIONS.READ, SUBJECTS.USER);
  const canCreate = ability.can(ACTIONS.CREATE, SUBJECTS.USER);
  const canUpdate = ability.can(ACTIONS.UPDATE, SUBJECTS.USER);
  const canDelete = ability.can(ACTIONS.DELETE, SUBJECTS.USER);
  const canAssign = ability.can(ACTIONS.ASSIGN, SUBJECTS.USER);
  const canReadDepartments = ability.can(ACTIONS.READ, SUBJECTS.DEPARTMENT);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [modalInitialData, setModalInitialData] = useState(EMPTY_USER_FORM);
  const [modalError, setModalError] = useState('');

  const [resetTarget, setResetTarget] = useState(null);
  const [resetError, setResetError] = useState('');

  const {
    data: usersData,
    isFetching: isLoadingUsers,
    error: usersError,
    refetch: refetchUsers,
  } = useGetUsersQuery(
    {
      search: debouncedSearch,
      status: statusFilter,
      role: roleFilter,
      page,
      limit: pageSize,
    },
    { skip: !canRead }
  );

  const { data: roleOptionsData } = useGetUserRoleOptionsQuery(undefined, {
    skip: !canRead,
  });

  const { data: departmentsData, isFetching: isLoadingDepartments } =
    useGetDepartmentsQuery(
      { activeOnly: true, limit: 500 },
      { skip: !canRead || !canReadDepartments }
    );

  const [createUser, { isLoading: isCreating }] = useCreateUserMutation();
  const [updateUser, { isLoading: isUpdating }] = useUpdateUserMutation();
  const [resetPassword, { isLoading: isResetting }] =
    useResetUserPasswordMutation();
  const [deleteUser] = useDeleteUserMutation();

  const users = usersData?.users || [];
  const roleOptions = useMemo(
    () => roleOptionsData?.roles || [],
    [roleOptionsData]
  );
  const accountTypeFilterOptions = useMemo(() => {
    const byName = new Map();
    for (const role of roleOptions) {
      const key = String(role.name || '').trim().toLowerCase();
      if (!key || byName.has(key)) continue;
      byName.set(key, {
        value: key,
        label: role.displayName || role.name,
      });
    }
    if (byName.size === 0) {
      return [
        { value: 'admin', label: 'Admin' },
        { value: 'hr', label: 'HR' },
        { value: 'employee', label: 'Employee' },
      ];
    }
    return [...byName.values()];
  }, [roleOptions]);
  const departmentOptions = useMemo(() => {
    const byName = new Map();
    for (const dept of departmentsData?.departments || []) {
      const name = String(
        dept.DepartmentName || dept.departmentName || dept.name || ''
      ).trim();
      const code = String(
        dept.DepartmentCode || dept.departmentCode || ''
      ).trim();
      if (!name || byName.has(name.toLowerCase())) continue;
      byName.set(name.toLowerCase(), {
        value: name,
        label: code ? `${code} - ${name}` : name,
        searchText: `${code} ${name}`,
      });
    }
    return [...byName.values()];
  }, [departmentsData]);
  const pagination = usersData?.pagination || {
    total: users.length,
    page,
    limit: pageSize,
    totalPages: 1,
  };
  const stats = usersData?.stats || {
    total: users.length,
    active: users.filter((u) => u.isActive).length,
    inactive: users.filter((u) => !u.isActive).length,
  };

  const openAddModal = () => {
    if (!canCreate) return;
    setEditingUser(null);
    setModalInitialData({ ...EMPTY_USER_FORM });
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (user) => {
    if (!canUpdate) return;
    setEditingUser(user);
    setModalInitialData({
      name: user.name || '',
      email: user.email || '',
      password: '',
      role: user.role || 'employee',
      department: user.department || 'General',
      employeeId: user.employeeId || '',
      isActive: user.isActive !== false,
      roleIds: (user.assignedRoles || []).map((r) => Number(r.id)),
    });
    setModalError('');
    setModalOpen(true);
  };

  const handleSaveUser = async (payload) => {
    setModalError('');
    try {
      const res = editingUser
        ? await updateUser({ id: editingUser.id, ...payload }).unwrap()
        : await createUser(payload).unwrap();
      setModalOpen(false);
      toast.success(res.message || 'User saved successfully.');
    } catch (err) {
      const msg = err?.data?.message || 'Unable to save user.';
      setModalError(msg);
      toast.error(msg);
    }
  };

  const handleResetPassword = async (newPassword) => {
    if (!resetTarget) return;
    setResetError('');
    try {
      const res = await resetPassword({
        id: resetTarget.id,
        newPassword,
      }).unwrap();
      setResetTarget(null);
      toast.success(res.message || 'Password reset successfully.');
    } catch (err) {
      const msg = err?.data?.message || 'Unable to reset password.';
      setResetError(msg);
      toast.error(msg);
    }
  };

  const handleDeleteUser = async (user) => {
    if (!canDelete) return;
    const ok = await confirmDialog({
      title: 'Delete User',
      message: `Delete user "${user.name}" (${user.email})? This action cannot be undone.`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await deleteUser(user.id).unwrap();
      toast.success(`Deleted user ${user.name}.`);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete user.');
    }
  };

  if (!canRead) {
    return (
      <AlertBanner
        type="error"
        message="You do not have permission to view Users."
      />
    );
  }

  const showActions = canUpdate || canDelete;

  const columns = [
    {
      key: 'user',
      header: 'User',
      render: (user) => (
        <div className="flex items-center gap-2.5">
          <div
            aria-hidden="true"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-xs font-bold text-white"
          >
            {getInitials(user.name)}
          </div>
          <div className="min-w-0">
            <div className="truncate font-semibold text-foreground">
              {user.name}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {user.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'empId',
      header: 'Emp ID',
      cellClassName: 'font-mono text-xs text-brand-cyan-dark',
      render: (user) => user.employeeId || '—',
    },
    {
      key: 'department',
      header: 'Department',
      cellClassName: 'text-xs text-muted-foreground',
      render: (user) => user.department || '—',
    },
    {
      key: 'accountType',
      header: 'Account Type',
      render: (user) => (
        <Badge variant="outline" className="capitalize">
          {user.role}
        </Badge>
      ),
    },
    {
      key: 'roles',
      header: 'Assigned Roles',
      render: (user) => {
        const assigned = user.assignedRoles || [];
        if (assigned.length === 0) {
          return <span className="text-xs text-muted-foreground">None</span>;
        }
        return (
          <div className="flex flex-wrap gap-1">
            {assigned.map((role) => (
              <Badge
                key={role.id}
                variant={role.isActive ? 'default' : 'gold'}
                className="text-[11px]"
              >
                {role.displayName || role.name}
              </Badge>
            ))}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (user) => (
        <Badge variant={user.isActive ? 'secondary' : 'gold'}>
          {user.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'lastLogin',
      header: 'Last Login',
      cellClassName: 'text-xs text-muted-foreground whitespace-nowrap',
      render: (user) => formatLastLogin(user.lastLoginAt),
    },
    ...(showActions
      ? [
          {
            key: 'actions',
            header: 'Actions',
            headerClassName: 'text-right',
            cellClassName: 'text-right',
            render: (user) => {
              const isSelf = String(user.id) === String(currentUser?.id);
              return (
                <div className="inline-flex items-center gap-1">
                  {canUpdate && (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Reset password for ${user.name}`}
                        title="Reset password"
                        onClick={() => {
                          setResetError('');
                          setResetTarget(user);
                        }}
                        className="h-8 w-8"
                      >
                        <KeyRound className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${user.name}`}
                        title="Edit user"
                        onClick={() => openEditModal(user)}
                        className="h-8 w-8"
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                    </>
                  )}
                  {canDelete && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={isSelf}
                      aria-label={`Delete ${user.name}`}
                      title={
                        isSelf
                          ? 'Cannot delete your own account'
                          : 'Delete user'
                      }
                      onClick={() => handleDeleteUser(user)}
                      className="h-8 w-8 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta disabled:opacity-35"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Users</span>
            <Users className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.total}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Active Users</span>
            <UserCheck className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.active}
          </div>
        </div>

        <div className="col-span-2 rounded-xl border border-border bg-card p-4 shadow-xs sm:col-span-1">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Inactive Users</span>
            <UserX className="h-4 w-4 text-brand-gold" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.inactive}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <div className="flex w-full flex-1 flex-wrap items-center gap-2 sm:max-w-2xl">
            <div className="relative w-full min-w-0 sm:min-w-[200px] sm:flex-1">
              <label htmlFor="users-table-search" className="sr-only">
                Search Users
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="users-table-search"
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Search name, email, department, or employee ID..."
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="flex h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground sm:w-auto"
            >
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <select
              aria-label="Filter by account type"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(1);
              }}
              className="flex h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground sm:w-auto"
            >
              <option value="">All Types</option>
              {accountTypeFilterOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {canCreate && (
            <Button type="button" size="sm" onClick={openAddModal}>
              <Plus className="h-4 w-4" />
              Add User
            </Button>
          )}
        </div>

        <DataTable
          columns={columns}
          rows={users}
          page={page}
          pageSize={pageSize}
          isLoading={isLoadingUsers}
          loadingText="Loading users..."
          errorMessage={
            usersError?.data?.message ||
            (usersError ? 'Failed to load users.' : '')
          }
          onRetry={refetchUsers}
          emptyText={
            canCreate
              ? 'No users found. Click "Add User" to create one.'
              : 'No users found.'
          }
        />

        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={pagination.total || 0}
          totalPages={pagination.totalPages || 1}
          onPageChange={setPage}
          onPageSizeChange={(nextLimit) => {
            setPageSize(nextLimit);
            setPage(1);
          }}
          selectId="users-page-size"
        />
      </div>

      <UserFormModal
        open={modalOpen}
        isEditing={Boolean(editingUser)}
        isSelf={
          Boolean(editingUser) &&
          String(editingUser.id) === String(currentUser?.id)
        }
        initialData={modalInitialData}
        roleOptions={roleOptions}
        departmentOptions={departmentOptions}
        isLoadingDepartments={isLoadingDepartments}
        canAssignRoles={canAssign}
        isSaving={isCreating || isUpdating}
        serverError={modalError}
        onClearServerError={() => setModalError('')}
        onSubmit={handleSaveUser}
        onClose={() => setModalOpen(false)}
      />

      <ResetPasswordModal
        open={Boolean(resetTarget)}
        user={resetTarget}
        isSaving={isResetting}
        serverError={resetError}
        onClearServerError={() => setResetError('')}
        onSubmit={handleResetPassword}
        onClose={() => setResetTarget(null)}
      />
    </div>
  );
}
