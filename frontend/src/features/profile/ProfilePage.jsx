import { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  Building2,
  CalendarDays,
  Clock,
  Eye,
  EyeOff,
  IdCard,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  Save,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { toast } from 'sonner';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SearchableDropdown } from '@/components/ui/searchable-dropdown';
import { Separator } from '@/components/ui/separator';
import {
  useChangePasswordMutation,
  useGetProfileQuery,
  useUpdateProfileMutation,
} from '@/features/auth/authApi';
import { useGetDepartmentsQuery } from '@/features/department/departmentApi';

function getInitials(name) {
  const parts = String(name || 'SG')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'SG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatRoleLabel(role) {
  const clean = String(role || '').toLowerCase();
  if (clean === 'admin') return 'Administrator';
  if (clean === 'hr') return 'HR Manager';
  if (clean === 'employee') return 'Employee';
  return role || 'Portal User';
}

function formatTimestamp(value) {
  if (!value) return 'First active session';
  const dt = new Date(value);
  if (Number.isNaN(dt.getTime())) return String(value);
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function resolvePhotoUrl(photo) {
  const clean = String(photo || '').trim();
  if (!clean) return '';
  if (clean.startsWith('http://') || clean.startsWith('https://') || clean.startsWith('data:')) {
    return clean;
  }
  return clean.startsWith('/') ? clean : `/${clean}`;
}

function InfoField({ icon: Icon, label, value }) {
  return (
    <div className="rounded-xl border border-border/80 bg-[#f9fcfe] px-3.5 py-2.5">
      <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
        {Icon && <Icon className="h-3.5 w-3.5 text-primary" />}
        <span>{label}</span>
      </div>
      <div className="mt-1 truncate text-sm font-semibold text-foreground">
        {value || '—'}
      </div>
    </div>
  );
}

export function ProfilePage() {
  const authUser = useSelector((state) => state.auth.user);
  const {
    data: profileData,
    isLoading,
    error: profileError,
    refetch,
  } = useGetProfileQuery();
  const { data: departmentData, isFetching: isLoadingDepartments } =
    useGetDepartmentsQuery({
      activeOnly: true,
      limit: 500,
    });

  const [updateProfile, { isLoading: isSavingProfile }] =
    useUpdateProfileMutation();
  const [changePassword, { isLoading: isChangingPassword }] =
    useChangePasswordMutation();

  const user = useMemo(
    () => profileData?.user || authUser || {},
    [profileData?.user, authUser]
  );
  const employee = profileData?.employee || null;

  const serverFormValues = useMemo(
    () => ({
      name: user?.name || '',
      department: user?.department || employee?.departmentName || '',
      mobile: employee?.mobile || '',
      city: employee?.city || '',
      state: employee?.state || '',
      pin: employee?.pin || '',
      localAddress: employee?.localAddress || '',
    }),
    [user, employee]
  );

  const [draft, setDraft] = useState(null);
  const [profileFormError, setProfileFormError] = useState('');
  const [profileFieldErrors, setProfileFieldErrors] = useState({});

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordError, setPasswordError] = useState('');
  const [passwordFieldErrors, setPasswordFieldErrors] = useState({});
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    next: false,
    confirm: false,
  });

  const formValues = draft ?? serverFormValues;
  const isDirty = draft !== null;

  const departmentOptions = useMemo(() => {
    const byName = new Map();
    for (const dept of departmentData?.departments || []) {
      const name = String(
        dept.DepartmentName || dept.departmentName || dept.name || ''
      ).trim();
      const code = String(
        dept.DepartmentCode || dept.departmentCode || ''
      ).trim();
      if (name && !byName.has(name)) {
        byName.set(name, code);
      }
    }

    const currentDept = String(formValues.department || '').trim();
    const list = Array.from(byName.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, code]) => ({
        value: name,
        label: name,
        sublabel: code || undefined,
        searchText: `${code} ${name}`.trim(),
      }));

    if (currentDept && !byName.has(currentDept)) {
      list.unshift({
        value: currentDept,
        label: currentDept,
        sublabel: 'Current',
        searchText: currentDept,
      });
    }

    return list;
  }, [departmentData, formValues.department]);

  const handleFieldChange = (field, value) => {
    setProfileFormError('');
    setProfileFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setDraft((prev) => ({
      ...(prev ?? serverFormValues),
      [field]: value,
    }));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileFormError('');

    const nextErrors = {};
    const cleanName = String(formValues.name || '').trim();
    if (!cleanName) {
      nextErrors.name = 'Full name is required.';
    } else if (cleanName.length < 2) {
      nextErrors.name = 'Full name must be at least 2 characters.';
    }

    const cleanDepartment = String(formValues.department || '').trim();
    if (!cleanDepartment) {
      nextErrors.department = 'Department is required.';
    }

    const payload = {
      name: cleanName,
      department: cleanDepartment,
    };

    if (employee) {
      const cleanMobile = String(formValues.mobile || '').trim();
      if (cleanMobile && !/^[0-9+\-\s()]{7,20}$/.test(cleanMobile)) {
        nextErrors.mobile = 'Enter a valid mobile number.';
      }
      const cleanPin = String(formValues.pin || '').trim();
      if (cleanPin && !/^\d{4,10}$/.test(cleanPin)) {
        nextErrors.pin = 'PIN code must be 4 to 10 digits.';
      }
      payload.mobile = cleanMobile;
      payload.city = String(formValues.city || '').trim();
      payload.state = String(formValues.state || '').trim();
      payload.pin = cleanPin;
      payload.localAddress = String(formValues.localAddress || '').trim();
    }

    if (Object.keys(nextErrors).length > 0) {
      setProfileFieldErrors(nextErrors);
      return;
    }

    setProfileFieldErrors({});

    try {
      await updateProfile(payload).unwrap();
      setDraft(null);
      toast.success('Profile updated successfully.');
    } catch (err) {
      setProfileFormError(
        err?.data?.message || err?.error || 'Failed to update profile.'
      );
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');

    const nextErrors = {};
    if (!passwordForm.currentPassword) {
      nextErrors.currentPassword = 'Current password is required.';
    }
    if (!passwordForm.newPassword) {
      nextErrors.newPassword = 'New password is required.';
    } else if (passwordForm.newPassword.length < 8) {
      nextErrors.newPassword = 'New password must be at least 8 characters long.';
    } else if (
      passwordForm.currentPassword &&
      passwordForm.newPassword === passwordForm.currentPassword
    ) {
      nextErrors.newPassword =
        'New password must be different from your current password.';
    }
    if (!passwordForm.confirmPassword) {
      nextErrors.confirmPassword = 'Please confirm your new password.';
    } else if (
      passwordForm.newPassword &&
      passwordForm.newPassword !== passwordForm.confirmPassword
    ) {
      nextErrors.confirmPassword = 'New password and confirmation do not match.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setPasswordFieldErrors(nextErrors);
      return;
    }

    setPasswordFieldErrors({});

    try {
      await changePassword(passwordForm).unwrap();
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      toast.success('Password updated successfully.');
    } catch (err) {
      setPasswordError(
        err?.data?.message || err?.error || 'Failed to update password.'
      );
    }
  };

  const photoUrl = resolvePhotoUrl(employee?.photo);
  const displayEmployeeCode = employee?.employeeCode || user?.employeeId || '—';

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            My Profile
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage your account details, contact information, and security settings.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setDraft(null);
            refetch();
          }}
          className="gap-2"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {profileError && (
        <AlertBanner
          type="error"
          message={
            profileError?.data?.message || 'Unable to load profile details.'
          }
        />
      )}

      {/* Profile Header Summary */}
      <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-xs">
        <div
          className="h-20 w-full"
          style={{
            background:
              'linear-gradient(135deg, rgba(14,165,233,0.16) 0%, rgba(16,185,129,0.12) 55%, rgba(217,70,239,0.10) 100%)',
          }}
        />
        <div className="px-4 pb-5 sm:px-6 sm:pb-6">
          <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={user?.name || 'Profile'}
                  className="h-20 w-20 rounded-2xl border-4 border-card bg-card object-cover shadow-sm"
                />
              ) : (
                <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-4 border-card bg-gradient-to-br from-primary to-secondary text-2xl font-bold tracking-wide text-white shadow-sm">
                  {getInitials(user?.name)}
                </div>
              )}

              <div className="pt-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h3 className="text-xl font-bold text-foreground">
                    {user?.name || 'Portal User'}
                  </h3>
                  <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
                    <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                    {formatRoleLabel(user?.role)}
                  </Badge>
                  <Badge
                    variant="outline"
                    className={
                      user?.isActive !== false
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-rose-200 bg-rose-50 text-rose-700'
                    }
                  >
                    <BadgeCheck className="mr-1 h-3.5 w-3.5" />
                    {user?.isActive !== false ? 'Active Account' : 'Inactive'}
                  </Badge>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-primary" />
                    {user?.email || '—'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-primary" />
                    {user?.department || employee?.departmentName || 'General'}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <IdCard className="h-3.5 w-3.5 text-primary" />
                    ID: {displayEmployeeCode}
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-border/80 bg-[#f8fcfe] px-3.5 py-2 text-xs">
              <div className="font-semibold text-muted-foreground">Last Sign In</div>
              <div className="mt-0.5 font-medium text-foreground">
                {formatTimestamp(user?.lastLoginAt)}
              </div>
            </div>
          </div>
        </div>
      </section>

      {isLoading && !profileData ? (
        <div className="flex items-center justify-center rounded-2xl border border-border bg-card p-12 text-sm text-muted-foreground">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
          Loading profile information...
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Account & Contact Form + Employment Card */}
          <div className="flex flex-col gap-6 lg:col-span-7">
            <form
              onSubmit={handleSaveProfile}
              noValidate
              className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-6"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <UserCircle2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-foreground">
                      Account & Contact Details
                    </h4>
                    <p className="text-xs text-muted-foreground">
                      Update your display name, department, and contact info.
                    </p>
                  </div>
                </div>
                {isDirty && (
                  <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700">
                    Unsaved changes
                  </Badge>
                )}
              </div>

              <Separator className="my-4" />

              {profileFormError && (
                <div className="mb-4">
                  <AlertBanner
                    type="error"
                    message={profileFormError}
                    onDismiss={() => setProfileFormError('')}
                  />
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-name"
                    className="mb-1.5 block text-xs font-semibold text-foreground"
                  >
                    Full Name <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    id="profile-name"
                    value={formValues.name}
                    aria-invalid={Boolean(profileFieldErrors.name)}
                    onChange={(e) => handleFieldChange('name', e.target.value)}
                    placeholder="Enter full name"
                    className={
                      profileFieldErrors.name
                        ? 'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
                        : undefined
                    }
                  />
                  {profileFieldErrors.name && (
                    <p role="alert" className="mt-1 text-xs text-brand-magenta">
                      {profileFieldErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="profile-department"
                    className="mb-1.5 block text-xs font-semibold text-foreground"
                  >
                    Department <span className="text-rose-500">*</span>
                  </label>
                  <SearchableDropdown
                    id="profile-department"
                    ariaLabel="Department"
                    value={formValues.department}
                    hasError={Boolean(profileFieldErrors.department)}
                    onChange={(val) => handleFieldChange('department', val)}
                    options={departmentOptions}
                    placeholder={
                      isLoadingDepartments
                        ? 'Loading departments...'
                        : 'Select department'
                    }
                    searchPlaceholder="Search department..."
                    emptyText="No active departments in Department Master."
                    clearable
                  />
                  {profileFieldErrors.department && (
                    <p role="alert" className="mt-1 text-xs text-brand-magenta">
                      {profileFieldErrors.department}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="profile-email"
                    className="mb-1.5 block text-xs font-semibold text-muted-foreground"
                  >
                    Login Email (Read-only)
                  </label>
                  <Input
                    id="profile-email"
                    value={user?.email || ''}
                    disabled
                    className="bg-muted/50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-emp-id"
                    className="mb-1.5 block text-xs font-semibold text-muted-foreground"
                  >
                    Employee Code / ID
                  </label>
                  <Input
                    id="profile-emp-id"
                    value={displayEmployeeCode}
                    disabled
                    className="bg-muted/50"
                  />
                </div>

                {employee && (
                  <>
                    <div>
                      <label
                        htmlFor="profile-mobile"
                        className="mb-1.5 block text-xs font-semibold text-foreground"
                      >
                        Mobile Number
                      </label>
                      <Input
                        id="profile-mobile"
                        value={formValues.mobile}
                        aria-invalid={Boolean(profileFieldErrors.mobile)}
                        onChange={(e) =>
                          handleFieldChange('mobile', e.target.value)
                        }
                        placeholder="e.g. 9876543210"
                        className={
                          profileFieldErrors.mobile
                            ? 'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
                            : undefined
                        }
                      />
                      {profileFieldErrors.mobile && (
                        <p
                          role="alert"
                          className="mt-1 text-xs text-brand-magenta"
                        >
                          {profileFieldErrors.mobile}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="profile-city"
                        className="mb-1.5 block text-xs font-semibold text-foreground"
                      >
                        City
                      </label>
                      <Input
                        id="profile-city"
                        value={formValues.city}
                        onChange={(e) =>
                          handleFieldChange('city', e.target.value)
                        }
                        placeholder="City"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="profile-state"
                        className="mb-1.5 block text-xs font-semibold text-foreground"
                      >
                        State
                      </label>
                      <Input
                        id="profile-state"
                        value={formValues.state}
                        onChange={(e) =>
                          handleFieldChange('state', e.target.value)
                        }
                        placeholder="State"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="profile-pin"
                        className="mb-1.5 block text-xs font-semibold text-foreground"
                      >
                        PIN Code
                      </label>
                      <Input
                        id="profile-pin"
                        value={formValues.pin}
                        aria-invalid={Boolean(profileFieldErrors.pin)}
                        onChange={(e) => handleFieldChange('pin', e.target.value)}
                        placeholder="e.g. 395006"
                        className={
                          profileFieldErrors.pin
                            ? 'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
                            : undefined
                        }
                      />
                      {profileFieldErrors.pin && (
                        <p
                          role="alert"
                          className="mt-1 text-xs text-brand-magenta"
                        >
                          {profileFieldErrors.pin}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="profile-address"
                        className="mb-1.5 block text-xs font-semibold text-foreground"
                      >
                        Local Address
                      </label>
                      <Input
                        id="profile-address"
                        value={formValues.localAddress}
                        onChange={(e) =>
                          handleFieldChange('localAddress', e.target.value)
                        }
                        placeholder="Local residential address"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
                {isDirty && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setDraft(null);
                      setProfileFormError('');
                      setProfileFieldErrors({});
                    }}
                  >
                    Discard Changes
                  </Button>
                )}
                <Button
                  type="submit"
                  disabled={isSavingProfile}
                  className="gap-2"
                >
                  {isSavingProfile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {isSavingProfile ? 'Saving...' : 'Save Profile'}
                </Button>
              </div>
            </form>

            {/* Employment & Shift Card */}
            <section className="rounded-2xl border border-border bg-card p-6 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary/10 text-secondary">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-foreground">
                    Employment & Shift Assignment
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Linked HR directory, work shift, and weekly off schedule.
                  </p>
                </div>
              </div>

              <Separator className="my-4" />

              {employee ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <InfoField
                    icon={Building2}
                    label="Company"
                    value={employee.companyName}
                  />
                  <InfoField
                    icon={Briefcase}
                    label="Designation"
                    value={employee.designationName}
                  />
                  <InfoField
                    icon={IdCard}
                    label="Category"
                    value={
                      employee.contractorName
                        ? `${employee.categoryName} (${employee.contractorName})`
                        : employee.categoryName
                    }
                  />
                  <InfoField
                    icon={IdCard}
                    label="Swipe Card No."
                    value={employee.swipeCardNo}
                  />
                  <InfoField
                    icon={CalendarDays}
                    label="Joining Date"
                    value={employee.joiningDate}
                  />
                  <InfoField
                    icon={Clock}
                    label="Assigned Shift"
                    value={
                      employee.shift1 && employee.shift1 !== 'NA'
                        ? `${employee.shift1} (${employee.shiftType || 'F'})`
                        : employee.shiftType || 'Fixed'
                    }
                  />
                  <InfoField
                    icon={CalendarDays}
                    label="Weekly Off"
                    value={
                      employee.weeklyOff2 && employee.weeklyOff2 !== 'NONE'
                        ? `${employee.weeklyOff1 || 'SUN'} / ${employee.weeklyOff2}`
                        : employee.weeklyOff1 || 'SUN'
                    }
                  />
                  <InfoField
                    icon={Phone}
                    label="Overtime Eligible"
                    value={employee.otAllowed === 'Y' ? 'Yes (Allowed)' : 'No'}
                  />
                  {employee.permanentAddress && (
                    <div className="sm:col-span-2">
                      <InfoField
                        icon={MapPin}
                        label="Permanent Address"
                        value={employee.permanentAddress}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-border bg-[#f9fcfe] p-4 text-sm text-muted-foreground">
                  This login account is not linked to an Employee Directory record.
                  Role access is governed by your portal role (
                  <span className="font-semibold text-foreground">
                    {formatRoleLabel(user?.role)}
                  </span>
                  ).
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Security / Change Password */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleChangePassword}
              noValidate
              className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-6"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-magenta/10 text-brand-magenta">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-base font-bold text-foreground">
                    Security & Password
                  </h4>
                  <p className="text-xs text-muted-foreground">
                    Use at least 8 characters to keep your account protected.
                  </p>
                </div>
              </div>

              <Separator className="my-4" />

              {passwordError && (
                <div className="mb-4">
                  <AlertBanner
                    type="error"
                    message={passwordError}
                    onDismiss={() => setPasswordError('')}
                  />
                </div>
              )}

              <div className="flex flex-col gap-4">
                <div>
                  <label
                    htmlFor="profile-current-password"
                    className="mb-1.5 block text-xs font-semibold text-foreground"
                  >
                    Current Password
                  </label>
                  <div className="relative">
                    <Input
                      id="profile-current-password"
                      type={showPasswords.current ? 'text' : 'password'}
                      value={passwordForm.currentPassword}
                      aria-invalid={Boolean(passwordFieldErrors.currentPassword)}
                      onChange={(e) => {
                        setPasswordError('');
                        setPasswordFieldErrors((prev) => ({
                          ...prev,
                          currentPassword: '',
                        }));
                        setPasswordForm((prev) => ({
                          ...prev,
                          currentPassword: e.target.value,
                        }));
                      }}
                      placeholder="Enter current password"
                      className={
                        passwordFieldErrors.currentPassword
                          ? 'pr-10 border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
                          : 'pr-10'
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((prev) => ({
                          ...prev,
                          current: !prev.current,
                        }))
                      }
                      aria-label={
                        showPasswords.current
                          ? 'Hide current password'
                          : 'Show current password'
                      }
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPasswords.current ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {passwordFieldErrors.currentPassword && (
                    <p role="alert" className="mt-1 text-xs text-brand-magenta">
                      {passwordFieldErrors.currentPassword}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="profile-new-password"
                    className="mb-1.5 block text-xs font-semibold text-foreground"
                  >
                    New Password
                  </label>
                  <div className="relative">
                    <Input
                      id="profile-new-password"
                      type={showPasswords.next ? 'text' : 'password'}
                      value={passwordForm.newPassword}
                      aria-invalid={Boolean(passwordFieldErrors.newPassword)}
                      onChange={(e) => {
                        setPasswordError('');
                        setPasswordFieldErrors((prev) => ({
                          ...prev,
                          newPassword: '',
                        }));
                        setPasswordForm((prev) => ({
                          ...prev,
                          newPassword: e.target.value,
                        }));
                      }}
                      placeholder="Minimum 8 characters"
                      className={
                        passwordFieldErrors.newPassword
                          ? 'pr-10 border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
                          : 'pr-10'
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((prev) => ({
                          ...prev,
                          next: !prev.next,
                        }))
                      }
                      aria-label={
                        showPasswords.next
                          ? 'Hide new password'
                          : 'Show new password'
                      }
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPasswords.next ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {passwordFieldErrors.newPassword && (
                    <p role="alert" className="mt-1 text-xs text-brand-magenta">
                      {passwordFieldErrors.newPassword}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="profile-confirm-password"
                    className="mb-1.5 block text-xs font-semibold text-foreground"
                  >
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <Input
                      id="profile-confirm-password"
                      type={showPasswords.confirm ? 'text' : 'password'}
                      value={passwordForm.confirmPassword}
                      aria-invalid={Boolean(passwordFieldErrors.confirmPassword)}
                      onChange={(e) => {
                        setPasswordError('');
                        setPasswordFieldErrors((prev) => ({
                          ...prev,
                          confirmPassword: '',
                        }));
                        setPasswordForm((prev) => ({
                          ...prev,
                          confirmPassword: e.target.value,
                        }));
                      }}
                      placeholder="Re-enter new password"
                      className={
                        passwordFieldErrors.confirmPassword
                          ? 'pr-10 border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20'
                          : 'pr-10'
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowPasswords((prev) => ({
                          ...prev,
                          confirm: !prev.confirm,
                        }))
                      }
                      aria-label={
                        showPasswords.confirm
                          ? 'Hide confirm password'
                          : 'Show confirm password'
                      }
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPasswords.confirm ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                  {passwordFieldErrors.confirmPassword && (
                    <p role="alert" className="mt-1 text-xs text-brand-magenta">
                      {passwordFieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              <Button
                type="submit"
                disabled={isChangingPassword}
                variant="outline"
                className="mt-5 w-full gap-2 border-primary/35 font-semibold text-primary hover:bg-primary/10"
              >
                {isChangingPassword ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                {isChangingPassword ? 'Updating Password...' : 'Update Password'}
              </Button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
