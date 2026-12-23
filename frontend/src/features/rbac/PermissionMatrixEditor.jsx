import { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  Eye,
  RotateCcw,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  getActionLabel,
  getModuleMeta,
  sortActions,
  sortSubjects,
} from './rbacLabels';

function MatrixCheckbox({ checked, indeterminate = false, onChange, ariaLabel, title, disabled = false }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={indeterminate ? 'mixed' : checked}
      aria-label={ariaLabel}
      title={title}
      disabled={disabled}
      onClick={onChange}
      className={`mx-auto flex h-5 w-5 cursor-pointer items-center justify-center rounded-md border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-40 ${
        checked || indeterminate
          ? 'border-primary bg-primary text-white shadow-xs hover:bg-brand-cyan-dark'
          : 'border-border bg-card text-transparent hover:border-primary/60 hover:bg-primary/5'
      }`}
    >
      {indeterminate ? (
        <span className="h-0.5 w-2.5 rounded-full bg-white" />
      ) : (
        <Check className="h-3.5 w-3.5 stroke-[2.8]" />
      )}
    </button>
  );
}

export function PermissionMatrixEditor({
  allPermissions = [],
  assignedPermissions = [],
  isLoading,
  isSaving,
  onSave,
}) {
  const initialIds = useMemo(
    () => assignedPermissions.map((p) => String(p.id)),
    [assignedPermissions]
  );
  const initialSet = useMemo(() => new Set(initialIds), [initialIds]);

  const [selectedIds, setSelectedIds] = useState(() => new Set(initialIds));
  const [moduleSearch, setModuleSearch] = useState('');

  // Separate super-admin rule, standard allow matrix rules, and advanced (deny/scoped) rules
  const { superAdminPerm, standardPerms, advancedPerms } = useMemo(() => {
    let superAdmin = null;
    const standard = [];
    const advanced = [];

    for (const perm of allPermissions) {
      const isScoped =
        Boolean(perm.conditions) ||
        (Array.isArray(perm.fields) && perm.fields.length > 0);
      if (perm.subject === 'all' && perm.action === 'manage' && !perm.inverted && !isScoped) {
        superAdmin = perm;
      } else if (perm.inverted || isScoped) {
        advanced.push(perm);
      } else {
        standard.push(perm);
      }
    }

    return {
      superAdminPerm: superAdmin,
      standardPerms: standard,
      advancedPerms: advanced,
    };
  }, [allPermissions]);

  // Build matrix: subjects x actions
  const { actionColumns, rowsBySubject, matrixMap } = useMemo(() => {
    const actionSet = new Set();
    const subjectSet = new Set();
    const map = new Map(); // `${subject}:${action}` -> perm

    for (const perm of standardPerms) {
      actionSet.add(perm.action);
      subjectSet.add(perm.subject);
      map.set(`${perm.subject}:${perm.action}`, perm);
    }

    const actions = sortActions(actionSet);
    const term = moduleSearch.trim().toLowerCase();
    const subjects = sortSubjects(subjectSet).filter((subject) => {
      if (!term) return true;
      const meta = getModuleMeta(subject);
      return (
        subject.toLowerCase().includes(term) ||
        meta.label.toLowerCase().includes(term) ||
        meta.description.toLowerCase().includes(term)
      );
    });

    return {
      actionColumns: actions,
      rowsBySubject: subjects,
      matrixMap: map,
    };
  }, [standardPerms, moduleSearch]);

  const { addedCount, removedCount, hasChanges } = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const id of selectedIds) {
      if (!initialSet.has(id)) added += 1;
    }
    for (const id of initialSet) {
      if (!selectedIds.has(id)) removed += 1;
    }
    return {
      addedCount: added,
      removedCount: removed,
      hasChanges: added > 0 || removed > 0,
    };
  }, [selectedIds, initialSet]);

  const isSuperAdminChecked = superAdminPerm
    ? selectedIds.has(String(superAdminPerm.id))
    : false;

  const toggleId = (id) => {
    const strId = String(id);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(strId)) next.delete(strId);
      else next.add(strId);
      return next;
    });
  };

  const toggleRow = (subject) => {
    const rowPerms = actionColumns
      .map((action) => matrixMap.get(`${subject}:${action}`))
      .filter(Boolean);
    const allChecked = rowPerms.every((p) => selectedIds.has(String(p.id)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const perm of rowPerms) {
        if (allChecked) next.delete(String(perm.id));
        else next.add(String(perm.id));
      }
      return next;
    });
  };

  const toggleColumn = (action) => {
    const colPerms = rowsBySubject
      .map((subject) => matrixMap.get(`${subject}:${action}`))
      .filter(Boolean);
    const allChecked = colPerms.every((p) => selectedIds.has(String(p.id)));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const perm of colPerms) {
        if (allChecked) next.delete(String(perm.id));
        else next.add(String(perm.id));
      }
      return next;
    });
  };

  const applyViewOnlyPreset = () => {
    const next = new Set();
    for (const perm of standardPerms) {
      if (perm.action === 'read') next.add(String(perm.id));
    }
    setSelectedIds(next);
  };

  const applyFullAccessPreset = () => {
    const next = new Set();
    if (superAdminPerm) next.add(String(superAdminPerm.id));
    for (const perm of standardPerms) {
      next.add(String(perm.id));
    }
    setSelectedIds(next);
  };

  const clearAll = () => {
    setSelectedIds(new Set());
  };

  const discardChanges = () => {
    setSelectedIds(new Set(initialIds));
  };

  const handleSave = () => {
    if (!hasChanges || isSaving) return;
    onSave([...selectedIds].map((id) => Number(id)));
  };

  if (isLoading) {
    return (
      <div className="py-16 text-center text-sm text-muted-foreground">
        Loading permissions matrix...
      </div>
    );
  }

  if (allPermissions.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-[#f8fcfe] py-12 text-center text-sm text-muted-foreground">
        No permissions exist yet. Run <code className="font-mono">npm run seed:rbac</code> or create permissions on the <strong>Permissions</strong> page.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Quick Presets & Search Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative w-full min-w-0 sm:min-w-[200px] sm:max-w-xs sm:flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={moduleSearch}
            onChange={(e) => setModuleSearch(e.target.value)}
            placeholder="Find module..."
            aria-label="Filter modules"
            className="h-9 pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
            Presets:
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={applyViewOnlyPreset}
            className="h-8 text-xs"
          >
            <Eye className="h-3.5 w-3.5 text-primary" />
            View Only
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={applyFullAccessPreset}
            className="h-8 text-xs"
          >
            <Sparkles className="h-3.5 w-3.5 text-secondary" />
            Full Access
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={clearAll}
            className="h-8 text-xs text-brand-magenta hover:border-brand-magenta/40 hover:bg-brand-magenta/5 hover:text-brand-magenta"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All
          </Button>
        </div>
      </div>

      {/* Super Admin One-Click Switch */}
      {superAdminPerm && (
        <div className="space-y-2">
          <label
            className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition-all sm:flex-nowrap sm:gap-4 sm:px-4 ${
              isSuperAdminChecked
                ? 'border-primary/40 bg-gradient-to-r from-primary/10 to-secondary/8 shadow-xs'
                : 'border-border bg-[#f8fcfe] hover:border-primary/30'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  isSuperAdminChecked
                    ? 'bg-primary text-white'
                    : 'bg-card text-primary border border-border'
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-bold text-foreground">
                  Super Admin (All Modules)
                </div>
                <div className="text-xs text-muted-foreground">
                  Overrides individual checkboxes and grants complete access to every module and action.
                </div>
              </div>
            </div>

            <input
              type="checkbox"
              checked={isSuperAdminChecked}
              onChange={() => toggleId(superAdminPerm.id)}
              aria-label="Super Admin all modules access"
              className="sr-only"
            />
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                isSuperAdminChecked ? 'bg-primary' : 'bg-border'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  isSuperAdminChecked ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </span>
          </label>

          {isSuperAdminChecked && (
            <div
              role="status"
              className="rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2 text-xs text-brand-cyan-dark"
            >
              <strong>Super Admin is ON</strong> — all actions below are granted
              automatically by <code className="font-mono">manage all</code>.
              Turn off Super Admin above (or click <strong>View Only</strong> /{' '}
              <strong>Clear All</strong>) to customize individual permissions.
            </div>
          )}
        </div>
      )}

      {/* Clean Aligned Matrix Table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-[#f8fcfe]">
              <th className="sticky left-0 z-10 bg-[#f8fcfe] px-4 py-3 text-xs font-bold tracking-wide text-secondary uppercase">
                Module
              </th>
              <th className="w-16 px-2 py-3 text-center text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
                All
              </th>
              {actionColumns.map((action) => {
                const colPerms = rowsBySubject
                  .map((subject) => matrixMap.get(`${subject}:${action}`))
                  .filter(Boolean);
                const checkedCount = colPerms.filter((p) =>
                  selectedIds.has(String(p.id))
                ).length;
                const allColChecked =
                  colPerms.length > 0 && checkedCount === colPerms.length;
                const someColChecked =
                  checkedCount > 0 && checkedCount < colPerms.length;

                return (
                  <th
                    key={action}
                    className="w-20 px-2 py-2.5 text-center"
                  >
                    <button
                      type="button"
                      disabled={isSuperAdminChecked}
                      onClick={() => toggleColumn(action)}
                      title={`Toggle ${getActionLabel(action)} for all modules`}
                      className="inline-flex cursor-pointer flex-col items-center gap-1 rounded-md px-2 py-1 text-[11px] font-bold tracking-wide text-foreground uppercase transition-colors hover:bg-primary/10 hover:text-primary disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <span>{getActionLabel(action)}</span>
                      <span
                        className={`h-1 w-6 rounded-full ${
                          isSuperAdminChecked || allColChecked
                            ? 'bg-primary'
                            : someColChecked
                              ? 'bg-primary/40'
                              : 'bg-border'
                        }`}
                      />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {rowsBySubject.length === 0 ? (
              <tr>
                <td
                  colSpan={actionColumns.length + 2}
                  className="py-10 text-center text-xs text-muted-foreground"
                >
                  No modules match &ldquo;{moduleSearch}&rdquo;.
                </td>
              </tr>
            ) : (
              rowsBySubject.map((subject) => {
                const meta = getModuleMeta(subject);
                const Icon = meta.icon;
                const rowPerms = actionColumns
                  .map((action) => matrixMap.get(`${subject}:${action}`))
                  .filter(Boolean);
                const rowCheckedCount = rowPerms.filter((p) =>
                  selectedIds.has(String(p.id))
                ).length;
                const allRowChecked =
                  rowPerms.length > 0 && rowCheckedCount === rowPerms.length;
                const someRowChecked =
                  rowCheckedCount > 0 && rowCheckedCount < rowPerms.length;

                return (
                  <tr
                    key={subject}
                    className="transition-colors hover:bg-[#f8fcfe]/80"
                  >
                    <td className="sticky left-0 z-10 bg-card px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-foreground">
                            {meta.label}
                          </div>
                          {meta.description && (
                            <div className="truncate text-[11px] text-muted-foreground">
                              {meta.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-2 py-3 text-center">
                      <MatrixCheckbox
                        checked={isSuperAdminChecked || allRowChecked}
                        indeterminate={!isSuperAdminChecked && someRowChecked}
                        disabled={isSuperAdminChecked}
                        onChange={() => toggleRow(subject)}
                        ariaLabel={`Toggle all permissions for ${meta.label}`}
                        title={
                          isSuperAdminChecked
                            ? 'Included via Super Admin'
                            : `Toggle all for ${meta.label}`
                        }
                      />
                    </td>

                    {actionColumns.map((action) => {
                      const perm = matrixMap.get(`${subject}:${action}`);
                      if (!perm) {
                        return (
                          <td
                            key={action}
                            className="px-2 py-3 text-center text-xs text-muted-foreground/40"
                          >
                            —
                          </td>
                        );
                      }

                      const idStr = String(perm.id);
                      const isChecked =
                        isSuperAdminChecked || selectedIds.has(idStr);
                      const isDirty =
                        !isSuperAdminChecked &&
                        initialSet.has(idStr) !== selectedIds.has(idStr);

                      return (
                        <td
                          key={action}
                          className={`px-2 py-3 text-center ${
                            isDirty ? 'bg-brand-gold/15' : ''
                          }`}
                        >
                          <MatrixCheckbox
                            checked={isChecked}
                            disabled={isSuperAdminChecked}
                            onChange={() => toggleId(idStr)}
                            ariaLabel={`${getActionLabel(action)} ${meta.label}`}
                            title={
                              isSuperAdminChecked
                                ? 'Included via Super Admin (turn off Super Admin to customize)'
                                : perm.description ||
                                  `${getActionLabel(action)} ${meta.label}`
                            }
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Advanced / Conditional / Deny Rules (only shown if any exist) */}
      {advancedPerms.length > 0 && (
        <div className="rounded-xl border border-border bg-[#f8fcfe] p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="text-xs font-bold tracking-wide text-foreground uppercase">
              Custom / Restricted Rules ({advancedPerms.length})
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {advancedPerms.map((perm) => {
              const idStr = String(perm.id);
              const isChecked = selectedIds.has(idStr);
              return (
                <label
                  key={idStr}
                  className={`inline-flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                    isChecked
                      ? perm.inverted
                        ? 'border-brand-magenta bg-brand-magenta text-white'
                        : 'border-primary bg-primary text-white'
                      : 'border-border bg-card text-foreground hover:border-primary/40'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleId(idStr)}
                    aria-label={`${perm.inverted ? 'Deny' : 'Allow'} ${perm.action} ${perm.subject}`}
                    className="sr-only"
                  />
                  {perm.inverted ? (
                    <Ban className="h-3.5 w-3.5" />
                  ) : (
                    <Check className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {perm.inverted ? 'Deny' : 'Allow'} {getActionLabel(perm.action)}{' '}
                    {getModuleMeta(perm.subject).label}
                  </span>
                  {perm.fields?.length > 0 && (
                    <Badge variant="outline" className="bg-white/80 text-[10px] text-foreground">
                      {perm.fields.join(', ')}
                    </Badge>
                  )}
                  {perm.conditions && (
                    <Badge variant="outline" className="bg-white/80 text-[10px] text-foreground font-mono">
                      {JSON.stringify(perm.conditions)}
                    </Badge>
                  )}
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Footer Bar (Sticky feel, clear feedback) */}
      <div
        className={`sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 shadow-sm transition-all ${
          hasChanges
            ? 'border-primary/40 bg-card ring-2 ring-primary/15'
            : 'border-border bg-[#f8fcfe]'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-foreground">
            {selectedIds.size} of {allPermissions.length} permissions enabled
          </span>
          {hasChanges ? (
            <span className="text-muted-foreground">
              —{' '}
              {addedCount > 0 && (
                <span className="font-semibold text-secondary">
                  +{addedCount} added
                </span>
              )}
              {addedCount > 0 && removedCount > 0 && ', '}
              {removedCount > 0 && (
                <span className="font-semibold text-brand-magenta">
                  −{removedCount} removed
                </span>
              )}
            </span>
          ) : (
            <span className="text-muted-foreground">All changes saved</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {hasChanges && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={discardChanges}
              disabled={isSaving}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Discard
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={!hasChanges || isSaving}
          >
            <Save className="h-3.5 w-3.5" />
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </div>
      </div>
    </div>
  );
}
