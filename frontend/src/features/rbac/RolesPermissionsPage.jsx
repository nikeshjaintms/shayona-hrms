import { useMemo, useState } from 'react';
import {
  Edit3,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { ACTION_LIST, SUBJECT_LIST } from '@/ability';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable } from '@/components/ui/table';
import { confirmDialog } from '@/utils/confirmDialog';
import { AssignRoleUsersModal } from './AssignRoleUsersModal';
import { PermissionFormModal } from './PermissionFormModal';
import { PermissionMatrixEditor } from './PermissionMatrixEditor';
import {
  useAssignUsersToRoleMutation,
  useCreatePermissionMutation,
  useCreateRoleMutation,
  useDeletePermissionMutation,
  useDeleteRoleMutation,
  useGetPermissionsQuery,
  useGetRbacConstantsQuery,
  useGetRbacUsersQuery,
  useGetRoleByIdQuery,
  useGetRolesQuery,
  useRemoveUserFromRoleMutation,
  useSyncRolePermissionsMutation,
  useUpdatePermissionMutation,
  useUpdateRoleMutation,
} from './rbacApi';
import { getActionLabel, getModuleMeta } from './rbacLabels';
import {
  EMPTY_PERMISSION_FORM,
  EMPTY_ROLE_FORM,
  toPermissionForm,
} from './rbacSchema';
import { RoleFormModal } from './RoleFormModal';

export function RolesPermissionsPage() {
  const [activeTab, setActiveTab] = useState('matrix');
  const [roleSubTab, setRoleSubTab] = useState('permissions');
  const [selectedRoleId, setSelectedRoleId] = useState(null);

  const [permSearch, setPermSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState(null);
  const [roleFormInitial, setRoleFormInitial] = useState(EMPTY_ROLE_FORM);
  const [roleModalError, setRoleModalError] = useState('');

  const [permModalOpen, setPermModalOpen] = useState(false);
  const [editingPermId, setEditingPermId] = useState(null);
  const [permFormInitial, setPermFormInitial] = useState(EMPTY_PERMISSION_FORM);
  const [permModalError, setPermModalError] = useState('');

  const [assignUsersOpen, setAssignUsersOpen] = useState(false);

  const { data: constantsData } = useGetRbacConstantsQuery();
  const {
    data: rolesData,
    isFetching: isLoadingRoles,
    error: rolesError,
    refetch: refetchRoles,
  } = useGetRolesQuery();
  const {
    data: permissionsData,
    isFetching: isLoadingPermissions,
    error: permissionsError,
    refetch: refetchPermissions,
  } = useGetPermissionsQuery();
  const { data: usersData } = useGetRbacUsersQuery();

  const roles = useMemo(() => rolesData?.roles || [], [rolesData]);
  const permissions = useMemo(
    () => permissionsData?.permissions || [],
    [permissionsData]
  );
  const allUsers = useMemo(() => usersData?.users || [], [usersData]);

  // Automatically select first role so the matrix is immediately usable
  const effectiveRoleId = useMemo(() => {
    if (
      selectedRoleId &&
      roles.some((r) => String(r.id) === String(selectedRoleId))
    ) {
      return String(selectedRoleId);
    }
    return roles[0] ? String(roles[0].id) : null;
  }, [selectedRoleId, roles]);

  const { data: roleDetailData, isFetching: isLoadingRoleDetail } =
    useGetRoleByIdQuery(effectiveRoleId, { skip: !effectiveRoleId });

  const [createRole, { isLoading: isCreatingRole }] = useCreateRoleMutation();
  const [updateRole, { isLoading: isUpdatingRole }] = useUpdateRoleMutation();
  const [deleteRole] = useDeleteRoleMutation();

  const [createPermission, { isLoading: isCreatingPerm }] =
    useCreatePermissionMutation();
  const [updatePermission, { isLoading: isUpdatingPerm }] =
    useUpdatePermissionMutation();
  const [deletePermission] = useDeletePermissionMutation();

  const [syncRolePermissions, { isLoading: isSyncingPerms }] =
    useSyncRolePermissionsMutation();
  const [assignUsersToRole, { isLoading: isAssigningUsers }] =
    useAssignUsersToRoleMutation();
  const [removeUserFromRole] = useRemoveUserFromRoleMutation();

  const actionOptions = constantsData?.actionList || ACTION_LIST;
  const subjectOptions = constantsData?.subjectList || SUBJECT_LIST;

  const activeRole = effectiveRoleId
    ? (roleDetailData?.role &&
      String(roleDetailData.role.id) === String(effectiveRoleId)
        ? roleDetailData.role
        : roles.find((r) => String(r.id) === String(effectiveRoleId))) || null
    : null;

  const activeRolePermissions =
    roleDetailData?.role &&
    String(roleDetailData.role.id) === String(effectiveRoleId)
      ? roleDetailData.role.permissions || []
      : [];
  const activeRoleUsers =
    roleDetailData?.role &&
    String(roleDetailData.role.id) === String(effectiveRoleId)
      ? roleDetailData.role.users || []
      : [];

  const matrixKey = `${effectiveRoleId || 'none'}-${activeRolePermissions
    .map((p) => p.id)
    .sort()
    .join(',')}`;

  const filteredPermissions = useMemo(() => {
    const term = permSearch.trim().toLowerCase();
    return permissions.filter((perm) => {
      if (subjectFilter && perm.subject !== subjectFilter) return false;
      if (!term) return true;
      return (
        String(perm.action || '').toLowerCase().includes(term) ||
        String(perm.subject || '').toLowerCase().includes(term) ||
        String(perm.description || '').toLowerCase().includes(term)
      );
    });
  }, [permissions, permSearch, subjectFilter]);

  // ---------- Handlers ----------

  const openAddRole = () => {
    setEditingRoleId(null);
    setRoleFormInitial({ ...EMPTY_ROLE_FORM });
    setRoleModalError('');
    setRoleModalOpen(true);
  };

  const openEditRole = (role) => {
    setEditingRoleId(role.id);
    setRoleFormInitial({
      name: role.name || '',
      displayName: role.displayName || '',
      description: role.description || '',
      isActive: role.isActive !== false,
    });
    setRoleModalError('');
    setRoleModalOpen(true);
  };

  const handleSaveRole = async (formData) => {
    setRoleModalError('');
    try {
      const res = editingRoleId
        ? await updateRole({ id: editingRoleId, ...formData }).unwrap()
        : await createRole(formData).unwrap();
      setRoleModalOpen(false);
      if (!editingRoleId && res.role?.id) {
        setSelectedRoleId(String(res.role.id));
        setActiveTab('matrix');
      }
      toast.success(res.message || 'Role saved successfully.');
    } catch (err) {
      const msg = err?.data?.message || 'Unable to save role.';
      setRoleModalError(msg);
      toast.error(msg);
    }
  };

  const handleDeleteRole = async (role) => {
    const ok = await confirmDialog({
      title: 'Delete Role',
      message: `Delete role "${role.displayName || role.name}"? Assigned users will lose permissions from this role.`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await deleteRole(role.id).unwrap();
      if (String(selectedRoleId) === String(role.id)) {
        setSelectedRoleId(null);
      }
      toast.success(`Deleted role ${role.displayName || role.name}.`);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete role.');
    }
  };

  const handleSaveRolePermissions = async (permissionIds) => {
    if (!activeRole) return;
    try {
      const res = await syncRolePermissions({
        roleId: activeRole.id,
        permissionIds,
      }).unwrap();
      toast.success(
        res.message ||
          `Permissions saved for ${activeRole.displayName || activeRole.name}.`
      );
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to save role permissions.');
    }
  };

  const handleAssignUsers = async (userIds) => {
    if (!activeRole || userIds.length === 0) return;
    try {
      const res = await assignUsersToRole({
        roleId: activeRole.id,
        userIds,
      }).unwrap();
      setAssignUsersOpen(false);
      toast.success(res.message || 'Users assigned to role.');
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to assign users.');
    }
  };

  const handleRemoveUser = async (user) => {
    if (!activeRole) return;
    const ok = await confirmDialog({
      title: 'Remove User',
      message: `Remove "${user.name}" from ${activeRole.displayName || activeRole.name}?`,
      confirmLabel: 'Remove',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await removeUserFromRole({
        roleId: activeRole.id,
        userId: user.id,
      }).unwrap();
      toast.success(`Removed ${user.name} from role.`);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to remove user.');
    }
  };

  const openAddPermission = () => {
    setEditingPermId(null);
    setPermFormInitial({ ...EMPTY_PERMISSION_FORM });
    setPermModalError('');
    setPermModalOpen(true);
  };

  const openEditPermission = (perm) => {
    setEditingPermId(perm.id);
    setPermFormInitial(toPermissionForm(perm));
    setPermModalError('');
    setPermModalOpen(true);
  };

  const handleSavePermission = async (payload) => {
    setPermModalError('');
    try {
      const res = editingPermId
        ? await updatePermission({ id: editingPermId, ...payload }).unwrap()
        : await createPermission(payload).unwrap();
      setPermModalOpen(false);
      toast.success(res.message || 'Permission rule saved.');
    } catch (err) {
      const msg = err?.data?.message || 'Unable to save permission rule.';
      setPermModalError(msg);
      toast.error(msg);
    }
  };

  const handleDeletePermission = async (perm) => {
    const ok = await confirmDialog({
      title: 'Delete Permission',
      message: `Delete rule "${perm.action}" on "${perm.subject}"?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await deletePermission(perm.id).unwrap();
      toast.success(`Deleted permission rule.`);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete permission.');
    }
  };

  // ---------- Table Columns ----------

  const assignedUserColumns = [
    {
      key: 'name',
      header: 'User',
      render: (user) => (
        <div>
          <div className="font-semibold text-foreground">{user.name}</div>
          <div className="text-xs text-muted-foreground">{user.email}</div>
        </div>
      ),
    },
    {
      key: 'department',
      header: 'Department',
      cellClassName: 'text-xs text-muted-foreground',
      render: (user) => user.department || '—',
    },
    {
      key: 'baseRole',
      header: 'Account Type',
      render: (user) => <Badge variant="outline">{user.role}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (user) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => handleRemoveUser(user)}
          className="h-8 text-xs text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Remove
        </Button>
      ),
    },
  ];

  const roleTableColumns = [
    {
      key: 'displayName',
      header: 'Role',
      render: (role) => (
        <div>
          <div className="font-semibold text-foreground">
            {role.displayName || role.name}
          </div>
          <div className="font-mono text-[11px] text-muted-foreground">
            {role.name}
          </div>
        </div>
      ),
    },
    {
      key: 'permissions',
      header: 'Permissions',
      render: (role) => (
        <Badge variant="default">{role.permissionCount || 0} assigned</Badge>
      ),
    },
    {
      key: 'users',
      header: 'Users',
      render: (role) => (
        <Badge variant="outline">{role.userCount || 0} users</Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (role) => (
        <Badge variant={role.isActive ? 'secondary' : 'gold'}>
          {role.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (role) => (
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedRoleId(String(role.id));
              setActiveTab('matrix');
              setRoleSubTab('permissions');
            }}
            className="h-8 text-xs"
          >
            Edit Access
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Edit role ${role.name}`}
            onClick={() => openEditRole(role)}
            className="h-8 w-8"
          >
            <Edit3 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete role ${role.name}`}
            onClick={() => handleDeleteRole(role)}
            className="h-8 w-8 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const permissionColumns = [
    {
      key: 'effect',
      header: 'Effect',
      render: (perm) => (
        <Badge variant={perm.inverted ? 'magenta' : 'secondary'}>
          {perm.inverted ? 'Deny' : 'Allow'}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (perm) => (
        <div>
          <div className="font-semibold text-foreground">
            {getActionLabel(perm.action)}
          </div>
          <div className="font-mono text-[11px] text-muted-foreground">
            {perm.action}
          </div>
        </div>
      ),
    },
    {
      key: 'subject',
      header: 'Module',
      render: (perm) => (
        <span className="font-semibold text-brand-cyan-dark">
          {perm.subject === 'all'
            ? 'All Modules'
            : getModuleMeta(perm.subject).label}
        </span>
      ),
    },
    {
      key: 'fields',
      header: 'Fields',
      cellClassName: 'font-mono text-xs text-muted-foreground',
      render: (perm) =>
        Array.isArray(perm.fields) && perm.fields.length > 0
          ? perm.fields.join(', ')
          : 'All',
    },
    {
      key: 'conditions',
      header: 'Conditions',
      cellClassName:
        'font-mono text-[11px] text-muted-foreground max-w-[180px] truncate',
      render: (perm) =>
        perm.conditions ? JSON.stringify(perm.conditions) : '—',
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (perm) => (
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Edit permission ${perm.action} ${perm.subject}`}
            onClick={() => openEditPermission(perm)}
            className="h-8 w-8"
          >
            <Edit3 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete permission ${perm.action} ${perm.subject}`}
            onClick={() => handleDeletePermission(perm)}
            className="h-8 w-8 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  const loadError = rolesError || permissionsError;

  return (
    <div className="space-y-4">
      {loadError && (
        <AlertBanner
          type="error"
          message={
            loadError?.data?.message || 'Failed to load roles and permissions.'
          }
        />
      )}

      {/* Clean Page Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1 shadow-xs sm:inline-flex">
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === 'matrix'}
            variant={activeTab === 'matrix' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('matrix')}
            className="h-8 text-xs"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Role Permissions
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === 'roles'}
            variant={activeTab === 'roles' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('roles')}
            className="h-8 text-xs"
          >
            <Users className="h-3.5 w-3.5" />
            Roles ({roles.length})
          </Button>
          <Button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rules'}
            variant={activeTab === 'rules' ? 'default' : 'ghost'}
            size="sm"
            onClick={() => setActiveTab('rules')}
            className="h-8 text-xs"
          >
            <KeyRound className="h-3.5 w-3.5" />
            Permissions ({permissions.length})
          </Button>
        </div>

        <Button type="button" size="sm" onClick={openAddRole}>
          <Plus className="h-4 w-4" />
          New Role
        </Button>
      </div>

      {/* TAB 1: Side-by-side Role Switcher + Inline Permission Matrix */}
      {activeTab === 'matrix' && (
        <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
          {/* Left Role Picker */}
          <aside className="rounded-2xl border border-border bg-card p-3 shadow-sm">
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-bold tracking-wider text-secondary uppercase">
                Select Role
              </span>
              <span className="text-[11px] text-muted-foreground">
                {roles.length} total
              </span>
            </div>

            {isLoadingRoles ? (
              <div className="py-8 text-center text-xs text-muted-foreground">
                Loading roles...
              </div>
            ) : roles.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-[#f8fcfe] p-4 text-center text-xs text-muted-foreground">
                No roles yet. Click <strong>New Role</strong> to start.
              </div>
            ) : (
              <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1.5 lg:overflow-x-visible lg:pb-0">
                {roles.map((role) => {
                  const isSelected =
                    String(role.id) === String(effectiveRoleId);
                  return (
                    <button
                      key={role.id}
                      type="button"
                      onClick={() => setSelectedRoleId(String(role.id))}
                      className={`flex min-w-[160px] shrink-0 cursor-pointer items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-left transition-all lg:w-full lg:min-w-0 lg:shrink ${
                        isSelected
                          ? 'border-primary/40 bg-gradient-to-r from-primary/12 to-secondary/6 shadow-xs'
                          : 'border-transparent hover:border-border hover:bg-[#f8fcfe]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              role.isActive ? 'bg-secondary' : 'bg-brand-gold'
                            }`}
                          />
                          <span className="truncate text-sm font-bold text-foreground">
                            {role.displayName || role.name}
                          </span>
                        </div>
                        <div className="mt-1 flex items-center gap-2 pl-3.5 text-[11px] text-muted-foreground">
                          <span>{role.permissionCount || 0} perms</span>
                          <span>·</span>
                          <span>
                            {role.userCount || 0}{' '}
                            {(role.userCount || 0) === 1 ? 'user' : 'users'}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          {/* Right Inline Editor Panel */}
          <section className="min-w-0 rounded-2xl border border-border bg-card shadow-sm">
            {!activeRole ? (
              <div className="py-16 text-center text-sm text-muted-foreground">
                Select or create a role to configure its permissions.
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f8fcfe] px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-foreground">
                        {activeRole.displayName || activeRole.name}
                      </h2>
                      <Badge variant="outline" className="font-mono text-[11px]">
                        {activeRole.name}
                      </Badge>
                      <Badge
                        variant={activeRole.isActive ? 'secondary' : 'gold'}
                      >
                        {activeRole.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </div>
                    {activeRole.description && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {activeRole.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="inline-flex rounded-lg border border-border bg-card p-0.5">
                      <button
                        type="button"
                        onClick={() => setRoleSubTab('permissions')}
                        className={`cursor-pointer rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                          roleSubTab === 'permissions'
                            ? 'bg-primary text-white'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Permissions
                      </button>
                      <button
                        type="button"
                        onClick={() => setRoleSubTab('users')}
                        className={`cursor-pointer rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                          roleSubTab === 'users'
                            ? 'bg-primary text-white'
                            : 'text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        Users ({activeRoleUsers.length})
                      </button>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Edit role ${activeRole.name}`}
                      onClick={() => openEditRole(activeRole)}
                      className="h-8 w-8"
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="p-4 sm:p-5">
                  {roleSubTab === 'permissions' ? (
                    <PermissionMatrixEditor
                      key={matrixKey}
                      allPermissions={permissions}
                      assignedPermissions={activeRolePermissions}
                      isLoading={isLoadingPermissions || isLoadingRoleDetail}
                      isSaving={isSyncingPerms}
                      onSave={handleSaveRolePermissions}
                    />
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs text-muted-foreground">
                          Users assigned to{' '}
                          <strong>
                            {activeRole.displayName || activeRole.name}
                          </strong>{' '}
                          automatically receive its permissions.
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => setAssignUsersOpen(true)}
                        >
                          <UserPlus className="h-4 w-4" />
                          Assign Users
                        </Button>
                      </div>

                      <div className="overflow-hidden rounded-xl border border-border">
                        <DataTable
                          columns={assignedUserColumns}
                          rows={activeRoleUsers}
                          page={1}
                          pageSize={Math.max(activeRoleUsers.length, 10)}
                          isLoading={isLoadingRoleDetail}
                          loadingText="Loading assigned users..."
                          emptyText='No users assigned to this role yet. Click "Assign Users".'
                        />
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: Manage Roles Table */}
      {activeTab === 'roles' && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border bg-[#f8fcfe] px-5 py-3.5">
            <h2 className="text-sm font-bold text-foreground">All Roles</h2>
            <Button type="button" size="sm" onClick={openAddRole}>
              <Plus className="h-4 w-4" />
              Add Role
            </Button>
          </div>
          <DataTable
            columns={roleTableColumns}
            rows={roles}
            page={1}
            pageSize={Math.max(roles.length, 10)}
            isLoading={isLoadingRoles}
            loadingText="Loading roles..."
            errorMessage={rolesError?.data?.message}
            onRetry={refetchRoles}
            emptyText='No roles created yet. Click "Add Role" to create one.'
          />
        </div>
      )}

      {/* TAB 3: Advanced Rules CRUD (for custom/field/condition/deny rules) */}
      {activeTab === 'rules' && (
        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
            <div className="flex flex-1 flex-wrap items-center gap-2 sm:max-w-xl">
              <div className="relative w-full min-w-0 sm:min-w-[200px] sm:flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  placeholder="Search action, module, or description..."
                  aria-label="Search permission rules"
                  className="pl-9"
                />
              </div>
              <select
                aria-label="Filter by module"
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="flex h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
              >
                <option value="">All Modules</option>
                {subjectOptions.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj === 'all' ? 'All Modules' : getModuleMeta(subj).label}
                  </option>
                ))}
              </select>
            </div>

            <Button type="button" size="sm" onClick={openAddPermission}>
              <Plus className="h-4 w-4" />
              Add Permission
            </Button>
          </div>

          <DataTable
            columns={permissionColumns}
            rows={filteredPermissions}
            page={1}
            pageSize={Math.max(filteredPermissions.length, 10)}
            isLoading={isLoadingPermissions}
            loadingText="Loading permission rules..."
            errorMessage={permissionsError?.data?.message}
            onRetry={refetchPermissions}
            emptyText='No permission rules yet. Click "Add Rule" to create one.'
          />
        </div>
      )}

      <RoleFormModal
        open={roleModalOpen}
        isEditing={Boolean(editingRoleId)}
        initialData={roleFormInitial}
        isSaving={isCreatingRole || isUpdatingRole}
        serverError={roleModalError}
        onClearServerError={() => setRoleModalError('')}
        onSubmit={handleSaveRole}
        onClose={() => setRoleModalOpen(false)}
      />

      <PermissionFormModal
        open={permModalOpen}
        isEditing={Boolean(editingPermId)}
        initialData={permFormInitial}
        actionOptions={actionOptions}
        subjectOptions={subjectOptions}
        isSaving={isCreatingPerm || isUpdatingPerm}
        serverError={permModalError}
        onClearServerError={() => setPermModalError('')}
        onSubmit={handleSavePermission}
        onClose={() => setPermModalOpen(false)}
      />

      <AssignRoleUsersModal
        key={`assign-users-${activeRole?.id || 'idle'}-${assignUsersOpen}`}
        open={assignUsersOpen && Boolean(activeRole)}
        role={activeRole}
        allUsers={allUsers}
        assignedUsers={activeRoleUsers}
        isAssigning={isAssigningUsers}
        onAssign={handleAssignUsers}
        onClose={() => setAssignUsersOpen(false)}
      />
    </div>
  );
}
