import { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Edit3,
  KeyRound,
  Layers,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ACTION_LIST, SUBJECT_LIST } from '@/ability';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable, DataTablePagination } from '@/components/ui/table';
import { confirmDialog } from '@/utils/confirmDialog';
import { PermissionFormModal } from './PermissionFormModal';
import {
  useCreatePermissionMutation,
  useDeletePermissionMutation,
  useGetPermissionsQuery,
  useGetRbacConstantsQuery,
  useUpdatePermissionMutation,
} from './rbacApi';
import { getActionLabel, getModuleMeta } from './rbacLabels';
import { EMPTY_PERMISSION_FORM, toPermissionForm } from './rbacSchema';

export function PermissionsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [effectFilter, setEffectFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPermId, setEditingPermId] = useState(null);
  const [formInitial, setFormInitial] = useState(EMPTY_PERMISSION_FORM);
  const [modalError, setModalError] = useState('');

  const { data: constantsData } = useGetRbacConstantsQuery();
  const {
    data: permissionsData,
    isFetching: isLoading,
    error,
    refetch,
  } = useGetPermissionsQuery();

  const [createPermission, { isLoading: isCreating }] =
    useCreatePermissionMutation();
  const [updatePermission, { isLoading: isUpdating }] =
    useUpdatePermissionMutation();
  const [deletePermission] = useDeletePermissionMutation();

  const actionOptions = constantsData?.actionList || ACTION_LIST;
  const subjectOptions = constantsData?.subjectList || SUBJECT_LIST;

  const permissions = useMemo(
    () => permissionsData?.permissions || [],
    [permissionsData]
  );

  const stats = useMemo(() => {
    let allowCount = 0;
    let denyCount = 0;
    const subjects = new Set();

    for (const perm of permissions) {
      if (perm.inverted) denyCount += 1;
      else allowCount += 1;
      if (perm.subject) subjects.add(perm.subject);
    }

    return {
      total: permissions.length,
      allow: allowCount,
      deny: denyCount,
      modules: subjects.size,
    };
  }, [permissions]);

  const filteredPermissions = useMemo(() => {
    const term = searchInput.trim().toLowerCase();
    return permissions.filter((perm) => {
      if (subjectFilter && perm.subject !== subjectFilter) return false;
      if (effectFilter === 'allow' && perm.inverted) return false;
      if (effectFilter === 'deny' && !perm.inverted) return false;
      if (!term) return true;

      const moduleLabel = getModuleMeta(perm.subject).label.toLowerCase();
      const actionLabel = getActionLabel(perm.action).toLowerCase();
      return (
        String(perm.action || '').toLowerCase().includes(term) ||
        String(perm.subject || '').toLowerCase().includes(term) ||
        String(perm.description || '').toLowerCase().includes(term) ||
        moduleLabel.includes(term) ||
        actionLabel.includes(term)
      );
    });
  }, [permissions, searchInput, subjectFilter, effectFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredPermissions.length / pageSize)
  );
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredPermissions.slice(start, start + pageSize);
  }, [filteredPermissions, safePage, pageSize]);

  const openAddModal = () => {
    setEditingPermId(null);
    setFormInitial({ ...EMPTY_PERMISSION_FORM });
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (perm) => {
    setEditingPermId(perm.id);
    setFormInitial(toPermissionForm(perm));
    setModalError('');
    setModalOpen(true);
  };

  const handleSave = async (payload) => {
    setModalError('');
    try {
      const res = editingPermId
        ? await updatePermission({ id: editingPermId, ...payload }).unwrap()
        : await createPermission(payload).unwrap();
      setModalOpen(false);
      toast.success(
        res.message ||
          (editingPermId
            ? 'Permission updated successfully.'
            : 'Permission created successfully.')
      );
    } catch (err) {
      const msg = err?.data?.message || 'Unable to save permission.';
      setModalError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (perm) => {
    const ok = await confirmDialog({
      title: 'Delete Permission',
      message: `Delete permission "${getActionLabel(perm.action)}" on "${perm.subject === 'all' ? 'All Modules' : getModuleMeta(perm.subject).label}"? Any roles using it will lose this rule.`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await deletePermission(perm.id).unwrap();
      toast.success(`Deleted permission ${perm.action} on ${perm.subject}.`);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete permission.');
    }
  };

  const columns = [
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
        <div>
          <div className="font-semibold text-brand-cyan-dark">
            {perm.subject === 'all'
              ? 'All Modules'
              : getModuleMeta(perm.subject).label}
          </div>
          <div className="font-mono text-[11px] text-muted-foreground">
            {perm.subject}
          </div>
        </div>
      ),
    },
    {
      key: 'fields',
      header: 'Fields',
      cellClassName: 'font-mono text-xs text-muted-foreground',
      render: (perm) =>
        Array.isArray(perm.fields) && perm.fields.length > 0
          ? perm.fields.join(', ')
          : 'All fields',
    },
    {
      key: 'conditions',
      header: 'Conditions',
      cellClassName:
        'font-mono text-[11px] text-muted-foreground max-w-[200px] truncate',
      render: (perm) =>
        perm.conditions ? JSON.stringify(perm.conditions) : '—',
    },
    {
      key: 'description',
      header: 'Description',
      cellClassName: 'text-xs text-muted-foreground max-w-[240px]',
      render: (perm) => perm.description || '—',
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
            title="Edit permission"
            onClick={() => openEditModal(perm)}
            className="h-8 w-8"
          >
            <Edit3 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete permission ${perm.action} ${perm.subject}`}
            title="Delete permission"
            onClick={() => handleDelete(perm)}
            className="h-8 w-8 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Permissions</span>
            <KeyRound className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.total}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Allow Rules</span>
            <CheckCircle2 className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.allow}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Deny Rules</span>
            <Ban className="h-4 w-4 text-brand-magenta" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.deny}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Modules Covered</span>
            <Layers className="h-4 w-4 text-brand-cyan-dark" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.modules}
          </div>
        </div>
      </div>

      {error && (
        <AlertBanner
          type="error"
          message={error?.data?.message || 'Failed to load permissions.'}
        />
      )}

      {/* CRUD Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <div className="flex flex-1 flex-wrap items-center gap-2 sm:max-w-2xl">
            <div className="relative w-full min-w-0 sm:min-w-[200px] sm:flex-1">
              <label htmlFor="permissions-table-search" className="sr-only">
                Search Permissions
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="permissions-table-search"
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Search action, module, or description..."
                className="pl-9"
              />
            </div>

            <select
              aria-label="Filter by module"
              value={subjectFilter}
              onChange={(e) => {
                setSubjectFilter(e.target.value);
                setPage(1);
              }}
              className="flex h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="">All Modules</option>
              {subjectOptions.map((subj) => (
                <option key={subj} value={subj}>
                  {subj === 'all' ? 'All Modules' : getModuleMeta(subj).label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by effect"
              value={effectFilter}
              onChange={(e) => {
                setEffectFilter(e.target.value);
                setPage(1);
              }}
              className="flex h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground"
            >
              <option value="">All Effects</option>
              <option value="allow">Allow (can)</option>
              <option value="deny">Deny (cannot)</option>
            </select>
          </div>

          <Button type="button" size="sm" onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Add Permission
          </Button>
        </div>

        <DataTable
          columns={columns}
          rows={paginatedRows}
          page={safePage}
          pageSize={pageSize}
          isLoading={isLoading}
          loadingText="Loading permissions..."
          errorMessage={
            error?.data?.message || (error ? 'Failed to load permissions.' : '')
          }
          onRetry={refetch}
          emptyText='No permissions found. Click "Add Permission" to create one.'
        />

        <DataTablePagination
          page={safePage}
          pageSize={pageSize}
          total={filteredPermissions.length}
          totalPages={totalPages}
          onPageChange={setPage}
          onPageSizeChange={(nextLimit) => {
            setPageSize(nextLimit);
            setPage(1);
          }}
          selectId="permissions-page-size"
        />
      </div>

      <PermissionFormModal
        open={modalOpen}
        isEditing={Boolean(editingPermId)}
        initialData={formInitial}
        actionOptions={actionOptions}
        subjectOptions={subjectOptions}
        isSaving={isCreating || isUpdating}
        serverError={modalError}
        onClearServerError={() => setModalError('')}
        onSubmit={handleSave}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
