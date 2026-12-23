import {
  Edit3,
  HardHat,
  Plus,
  Search,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable, DataTablePagination } from '@/components/ui/table';

export function DepartmentTable({
  departments = [],
  stats,
  pagination = { total: 0, page: 1, limit: 10, totalPages: 1 },
  page = 1,
  pageSize = 10,
  isLoading,
  canCreate = false,
  canUpdate = false,
  canDelete = false,
  errorMessage,
  onRetry,
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  onPageChange,
  onPageSizeChange,
  onOpenAdd,
  onOpenEdit,
  onDelete,
  onOpenEmployees,
}) {
  const showActions = canUpdate || canDelete;

  const columns = [
    {
      key: 'code',
      header: 'Code',
      cellClassName: 'font-mono text-xs font-semibold text-brand-cyan-dark',
      render: (item) => item.DepartmentCode,
    },
    {
      key: 'name',
      header: 'Department Name',
      render: (item) => (
        <>
          <button
            type="button"
            onClick={() => onOpenEmployees?.(item)}
            className="cursor-pointer text-left font-semibold text-foreground hover:text-primary hover:underline"
          >
            {item.DepartmentName}
          </button>
          {item.address && (
            <div className="text-xs text-muted-foreground">{item.address}</div>
          )}
        </>
      ),
    },
    {
      key: 'employees',
      header: 'Employees',
      render: (item) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpenEmployees?.(item)}
          className="h-7 rounded-full px-2.5 text-xs"
        >
          <Users className="h-3.5 w-3.5 text-primary" />
          <span>
            {item.employeeCount || 0}{' '}
            {(item.employeeCount || 0) === 1 ? 'Employee' : 'Employees'}
          </span>
        </Button>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <Badge variant={item.status === 'Active' ? 'secondary' : 'gold'}>
          {item.status}
        </Badge>
      ),
    },
    ...(showActions
      ? [
          {
            key: 'actions',
            header: 'Actions',
            headerClassName: 'text-right',
            cellClassName: 'text-right',
            render: (item) => (
              <div className="inline-flex items-center gap-1">
                {canUpdate && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${item.DepartmentName}`}
                    onClick={() => onOpenEdit(item)}
                    className="h-8 w-8"
                  >
                    <Edit3 className="h-4 w-4" />
                  </Button>
                )}
                {canDelete && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${item.DepartmentName}`}
                    onClick={() => onDelete(item)}
                    className="h-8 w-8 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Departments</span>
            <HardHat className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.total}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Active Departments</span>
            <UserCheck className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.active}
          </div>
        </div>

        <div className="col-span-2 rounded-xl border border-border bg-card p-4 shadow-xs sm:col-span-1">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Assigned Employees</span>
            <Users className="h-4 w-4 text-brand-cyan-dark" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.totalAssigned}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <form
            onSubmit={onSearchSubmit}
            className="flex w-full min-w-0 items-center gap-2 sm:max-w-sm sm:flex-1"
          >
            <div className="relative min-w-0 flex-1">
              <label htmlFor="Department-table-search" className="sr-only">
                Search Departments
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="Department-table-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search department code or name..."
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="outline" size="sm">
              Search
            </Button>
          </form>

          {canCreate && (
            <Button type="button" size="sm" onClick={onOpenAdd}>
              <Plus className="h-4 w-4" />
              Add Department
            </Button>
          )}
        </div>

        <DataTable
          columns={columns}
          rows={departments}
          page={page}
          pageSize={pageSize}
          isLoading={isLoading}
          loadingText="Loading Departments..."
          errorMessage={errorMessage}
          onRetry={onRetry}
          emptyText={
            canCreate
              ? 'No Departments found. Click "Add Department" to create one.'
              : 'No Departments found.'
          }
        />

        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={pagination.total || 0}
          totalPages={pagination.totalPages || 1}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          selectId="department-page-size"
        />
      </div>
    </>
  );
}
