import {
  Download,
  Edit3,
  FileSpreadsheet,
  HardHat,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable, DataTablePagination } from '@/components/ui/table';
import {
  EMPLOYEE_STATUS,
  EMPLOYEE_STATUS_FILTERS,
} from '@/constants/appConstants';
import { resolveAssetUrl } from '@/utils/assetUrl';

function getInitials(name) {
  const parts = String(name || 'EM')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function EmployeeDirectoryTable({
  employees,
  stats,
  pagination = { total: 0, page: 1, limit: 10, totalPages: 1 },
  page = 1,
  pageSize = 10,
  isLoading,
  errorMessage,
  onRetry,
  isImporting,
  isDownloadingTemplate = false,
  searchQuery,
  statusFilter,
  selectedBulkIds,
  onSearchChange,
  onSearchSubmit,
  onStatusFilterChange,
  onPageChange,
  onPageSizeChange,
  onToggleBulkId,
  onToggleSelectAll,
  onOpenBulkModal,
  onTriggerImport,
  onDownloadTemplate,
  onOpenContractors,
  onStartAdd,
  onOpenMaster,
  onDeleteSingle,
}) {
  const allSelected =
    employees.length > 0 &&
    employees.every((e) => selectedBulkIds.includes(e.id));

  const columns = [
    {
      key: 'select',
      headerClassName: 'w-10',
      header: (
        <input
          type="checkbox"
          aria-label="Select all employees"
          checked={allSelected}
          onChange={onToggleSelectAll}
          className="h-4 w-4 accent-primary"
        />
      ),
      render: (emp) => (
        <input
          type="checkbox"
          aria-label={`Select ${emp.name}`}
          checked={selectedBulkIds.includes(emp.id)}
          onChange={() => onToggleBulkId(emp.id)}
          className="h-4 w-4 accent-primary"
        />
      ),
    },
    {
      key: 'employee',
      header: 'Employee',
      render: (emp) => (
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-gradient-to-br from-primary/15 to-secondary/15 text-xs font-bold text-brand-cyan-dark">
            {emp.photo ? (
              <img
                src={resolveAssetUrl(emp.photo)}
                alt={emp.name}
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(emp.name)
            )}
          </div>
          <div>
            <button
              type="button"
              onClick={() => onOpenMaster(emp, 'view')}
              className="cursor-pointer text-left font-semibold text-foreground hover:text-primary hover:underline"
            >
              {emp.name}
            </button>
            {emp.email && (
              <div className="text-xs text-muted-foreground">{emp.email}</div>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'code',
      header: 'Code',
      cellClassName: 'font-mono text-xs font-semibold text-brand-cyan-dark',
      render: (emp) => emp.employeeCode,
    },
    {
      key: 'dept',
      header: 'Department',
      cellClassName: 'text-xs font-medium text-foreground/85',
      render: (emp) => emp.departmentName,
    },
    {
      key: 'desig',
      header: 'Designation',
      cellClassName: 'text-xs text-muted-foreground',
      render: (emp) => (
        <>
          <div>{emp.designationName}</div>
          {emp.contractorName && (
            <div className="text-[11px] font-medium text-brand-cyan-dark">
              Contractor: {emp.contractorName}
            </div>
          )}
        </>
      ),
    },
    {
      key: 'mobile',
      header: 'Mobile',
      cellClassName: 'text-xs text-muted-foreground',
      render: (emp) => emp.mobile || '—',
    },
    {
      key: 'swipe',
      header: 'Swipe Card',
      cellClassName: 'font-mono text-xs text-muted-foreground',
      render: (emp) => emp.swipeCardNo || '—',
    },
    {
      key: 'status',
      header: 'Status',
      render: (emp) => (
        <Badge
          variant={
            emp.status === EMPLOYEE_STATUS.ACTIVE
              ? 'secondary'
              : emp.status === EMPLOYEE_STATUS.RESIGNED
                ? 'magenta'
                : 'gold'
          }
        >
          {emp.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (emp) => (
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Edit ${emp.name}`}
            title="Edit employee"
            onClick={() => onOpenMaster(emp, 'edit')}
            className="h-8 w-8"
          >
            <Edit3 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete ${emp.name}`}
            title="Delete employee"
            onClick={() => onDeleteSingle(emp.id)}
            className="h-8 w-8 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Employees</span>
            <Users className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.total}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Active Staff</span>
            <UserCheck className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.active}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Overtime Enabled</span>
            <Badge variant="gold">OT</Badge>
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.otEnabled}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Departments</span>
            <FileSpreadsheet className="h-4 w-4 text-brand-cyan-dark" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.departments}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <form
              onSubmit={onSearchSubmit}
              className="flex w-full min-w-0 items-center gap-2 sm:max-w-sm sm:flex-1"
            >
              <div className="relative min-w-0 flex-1">
                <label htmlFor="employee-directory-search" className="sr-only">
                  Search employees
                </label>
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="employee-directory-search"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search name, code, dept, card..."
                  className="pl-9"
                />
              </div>
              <Button type="submit" variant="outline" size="sm">
                Search
              </Button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              {selectedBulkIds.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenBulkModal}
                  className="border-brand-magenta/30 text-brand-magenta hover:bg-brand-magenta/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Selected ({selectedBulkIds.length})
                </Button>
              )}

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isImporting}
                onClick={onTriggerImport}
              >
                {isImporting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {isImporting ? 'Importing...' : 'Import Excel'}
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDownloadingTemplate}
                onClick={onDownloadTemplate}
              >
                {isDownloadingTemplate ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                {isDownloadingTemplate ? 'Preparing...' : 'Download Excel'}
              </Button>

              {onOpenContractors && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenContractors}
                >
                  <HardHat className="h-3.5 w-3.5" />
                  Contractor Master
                </Button>
              )}

              <Button type="button" size="sm" onClick={onStartAdd}>
                <Plus className="h-4 w-4" />
                Add Employee
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {EMPLOYEE_STATUS_FILTERS.map((status) => {
              const active = statusFilter === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => onStatusFilterChange(status)}
                  className={
                    active
                      ? 'cursor-pointer rounded-full border border-primary/30 bg-accent px-3 py-1 text-xs font-semibold text-accent-foreground'
                      : 'cursor-pointer rounded-full border border-transparent px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-card hover:text-foreground'
                  }
                >
                  {status}
                </button>
              );
            })}
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={employees}
          page={page}
          pageSize={pageSize}
          isLoading={isLoading}
          loadingText="Loading employees..."
          errorMessage={errorMessage}
          onRetry={onRetry}
          emptyText='No employee records found. Click "Add Employee" to create one.'
        />

        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={pagination.total || 0}
          totalPages={pagination.totalPages || 1}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          selectId="emp-page-size"
        />
      </div>
    </>
  );
}
