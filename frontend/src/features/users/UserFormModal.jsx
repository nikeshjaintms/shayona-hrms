import { useEffect, useMemo } from 'react';
import { Check } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { SearchableDropdown } from '@/components/ui/searchable-dropdown';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { zodResolver } from '@/utils/zodResolver';
import { createUserSchema, editUserSchema } from './userSchema';

export function UserFormModal({
  open,
  isEditing,
  isSelf = false,
  initialData,
  roleOptions = [],
  departmentOptions = [],
  isLoadingDepartments = false,
  canAssignRoles = false,
  isSaving,
  serverError,
  onClearServerError,
  onSubmit,
  onClose,
}) {
  const {
    control,
    setValue,
    trigger,
    reset,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm({
    defaultValues: initialData,
    resolver: zodResolver(isEditing ? editUserSchema : createUserSchema),
    mode: 'onBlur',
  });

  useEffect(() => {
    if (open) {
      reset(initialData);
    }
  }, [open, initialData, reset]);

  const formData = useWatch({ control });
  const selectedRoleIds = formData.roleIds || [];

  const accountTypeOptions = useMemo(() => {
    const byName = new Map();
    for (const role of roleOptions) {
      const key = String(role.name || '').trim().toLowerCase();
      if (!key || byName.has(key)) continue;
      byName.set(key, {
        value: key,
        label: role.displayName || role.name,
        isActive: role.isActive !== false,
      });
    }

    if (byName.size === 0) {
      byName.set('employee', { value: 'employee', label: 'Employee', isActive: true });
      byName.set('hr', { value: 'hr', label: 'HR Manager', isActive: true });
      byName.set('admin', { value: 'admin', label: 'Admin', isActive: true });
    }

    const current = String(formData.role || '').trim().toLowerCase();
    if (current && !byName.has(current)) {
      byName.set(current, {
        value: current,
        label: current.charAt(0).toUpperCase() + current.slice(1),
        isActive: true,
      });
    }

    return [...byName.values()];
  }, [roleOptions, formData.role]);

  const handleAccountTypeChange = (nextRoleName) => {
    const clean = String(nextRoleName || '').trim().toLowerCase();
    handleFieldChange('role', clean);
    if (canAssignRoles) {
      const matched = roleOptions.find(
        (r) => String(r.name || '').trim().toLowerCase() === clean
      );
      if (matched && !selectedRoleIds.includes(Number(matched.id))) {
        handleFieldChange('roleIds', [...selectedRoleIds, Number(matched.id)]);
      }
    }
  };

  const mergedDepartmentOptions = useMemo(() => {
    const current = String(formData.department || '').trim();
    if (
      !current ||
      departmentOptions.some(
        (opt) => String(opt.value).toLowerCase() === current.toLowerCase()
      )
    ) {
      return departmentOptions;
    }
    return [
      { value: current, label: current, searchText: current },
      ...departmentOptions,
    ];
  }, [departmentOptions, formData.department]);

  const handleFieldChange = (field, value) => {
    setValue(field, value, {
      shouldDirty: true,
      shouldValidate: Boolean(errors[field]),
    });
    onClearServerError?.();
  };

  const toggleRoleId = (roleId) => {
    const numId = Number(roleId);
    const next = selectedRoleIds.includes(numId)
      ? selectedRoleIds.filter((id) => id !== numId)
      : [...selectedRoleIds, numId];
    handleFieldChange('roleIds', next);
  };

  const handleRequestClose = async () => {
    if (isSaving) return;
    if (!(await confirmDiscardChanges(isDirty))) return;
    onClose();
  };

  const handleFormSubmit = handleSubmit((validData) => {
    const payload = {
      name: validData.name,
      email: validData.email,
      role: validData.role,
      department: validData.department || 'General',
      employeeId: validData.employeeId || null,
      isActive: validData.isActive,
    };
    if (validData.password) {
      payload.password = validData.password;
    }
    if (canAssignRoles) {
      payload.roleIds = validData.roleIds || [];
    }
    onSubmit(payload);
  });

  return (
    <Modal
      open={open}
      onClose={handleRequestClose}
      maxWidthClass="max-w-2xl"
      title={isEditing ? 'Edit User' : 'Add User'}
      subtitle={
        isEditing
          ? 'Update account details, status, and assigned RBAC roles.'
          : 'Create a new HRMS login account and optionally assign roles.'
      }
      titleId="user-form-modal-title"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRequestClose}
          >
            Cancel
          </Button>
          <Button type="submit" form="user-form" size="sm" disabled={isSaving}>
            {isSaving ? 'Saving...' : isEditing ? 'Update User' : 'Create User'}
          </Button>
        </>
      }
    >
      <form
        id="user-form"
        onSubmit={handleFormSubmit}
        noValidate
        autoComplete="off"
        className="grid gap-4 p-5 sm:grid-cols-2"
      >
        {/* Prevent browsers from autofilling saved login email/password into Add/Edit User */}
        <input
          type="text"
          name="prevent_autofill_username"
          autoComplete="username"
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
        />
        <input
          type="password"
          name="prevent_autofill_password"
          autoComplete="current-password"
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
        />
        {serverError && (
          <AlertBanner
            type="error"
            message={serverError}
            className="sm:col-span-2 text-xs"
          />
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="user-name"
            className="text-xs font-semibold text-foreground"
          >
            Full Name <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="user-name"
            value={formData.name || ''}
            aria-invalid={Boolean(errors.name)}
            onChange={(e) => handleFieldChange('name', e.target.value)}
            onBlur={() => trigger('name')}
            placeholder="e.g. Rajesh Patel"
            className={errors.name ? 'border-brand-magenta' : ''}
          />
          {errors.name && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="user-email"
            className="text-xs font-semibold text-foreground"
          >
            Email <span className="text-brand-magenta">*</span>
          </label>
          <Input
            id="user-email"
            name="new_user_email"
            type="email"
            autoComplete="off"
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            value={formData.email || ''}
            aria-invalid={Boolean(errors.email)}
            onChange={(e) => handleFieldChange('email', e.target.value)}
            onBlur={() => trigger('email')}
            placeholder="rajesh@shayonaglass.com"
            className={errors.email ? 'border-brand-magenta' : ''}
          />
          {errors.email && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="user-password"
            className="text-xs font-semibold text-foreground"
          >
            Password{' '}
            {!isEditing && <span className="text-brand-magenta">*</span>}
          </label>
          <Input
            id="user-password"
            name="new_user_password"
            type="password"
            autoComplete="new-password"
            data-lpignore="true"
            data-1p-ignore="true"
            data-form-type="other"
            value={formData.password || ''}
            aria-invalid={Boolean(errors.password)}
            onChange={(e) => handleFieldChange('password', e.target.value)}
            onBlur={() => trigger('password')}
            placeholder={
              isEditing ? 'Leave blank to keep current' : 'Minimum 8 characters'
            }
            className={errors.password ? 'border-brand-magenta' : ''}
          />
          {errors.password && (
            <p role="alert" className="text-xs text-brand-magenta">
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="user-role"
            className="text-xs font-semibold text-foreground"
          >
            Account Type
          </label>
          <select
            id="user-role"
            value={String(formData.role || 'employee').toLowerCase()}
            onChange={(e) => handleAccountTypeChange(e.target.value)}
            className="flex h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground"
          >
            {accountTypeOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
                {!opt.isActive ? ' (inactive)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="user-department"
            className="text-xs font-semibold text-foreground"
          >
            Department
          </label>
          <SearchableDropdown
            id="user-department"
            ariaLabel="Department"
            value={formData.department || ''}
            onChange={(val) => handleFieldChange('department', val)}
            options={mergedDepartmentOptions}
            clearable
            placeholder={
              isLoadingDepartments
                ? 'Loading departments...'
                : 'Select department'
            }
            searchPlaceholder="Search department..."
            emptyText="No departments found."
          />
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="user-emp-id"
            className="text-xs font-semibold text-foreground"
          >
            Employee ID
          </label>
          <Input
            id="user-emp-id"
            value={formData.employeeId || ''}
            onChange={(e) => handleFieldChange('employeeId', e.target.value)}
            placeholder="e.g. SHY-005"
            className="font-mono"
          />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label
            htmlFor="user-status"
            className="text-xs font-semibold text-foreground"
          >
            Status
          </label>
          <select
            id="user-status"
            value={formData.isActive === false ? 'inactive' : 'active'}
            disabled={isSelf}
            onChange={(e) =>
              handleFieldChange('isActive', e.target.value === 'active')
            }
            className="flex h-9 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground disabled:opacity-60"
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          {isSelf && (
            <p className="text-[11px] text-muted-foreground">
              You cannot deactivate your own logged-in account.
            </p>
          )}
        </div>

        {canAssignRoles && (
          <div className="space-y-2 sm:col-span-2">
            <div className="text-xs font-semibold text-foreground">
              Assigned Roles (CASL Permissions)
            </div>
            {roleOptions.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border bg-[#f8fcfe] px-3 py-2 text-xs text-muted-foreground">
                No RBAC roles created yet.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {roleOptions.map((role) => {
                  const numId = Number(role.id);
                  const isChecked = selectedRoleIds.includes(numId);
                  return (
                    <button
                      key={role.id}
                      type="button"
                      role="checkbox"
                      aria-checked={isChecked}
                      onClick={() => toggleRoleId(numId)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
                        isChecked
                          ? 'border-primary bg-primary text-white shadow-xs'
                          : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-primary/5'
                      }`}
                    >
                      <span
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          isChecked
                            ? 'border-white/50 bg-white/20 text-white'
                            : 'border-border bg-background text-transparent'
                        }`}
                      >
                        <Check className="h-3 w-3" />
                      </span>
                      <span>{role.displayName || role.name}</span>
                      {!role.isActive && (
                        <span className="text-[10px] opacity-75">
                          (inactive)
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </form>
    </Modal>
  );
}
