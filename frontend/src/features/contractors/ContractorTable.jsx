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

export function ContractorTable({
  contractors,
  stats,
  pagination = { total: 0, page: 1, limit: 10, totalPages: 1 },
  page = 1,
  pageSize = 10,
  isLoading,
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
  const columns = [
    {
      key: 'code',
      header: 'Code',
      cellClassName: 'font-mono text-xs font-semibold text-brand-cyan-dark',
      render: (item) => item.contractorCode,
    },
    {
      key: 'name',
      header: 'Contractor Name',
      render: (item) => (
        <>
          <button
            type="button"
            onClick={() => onOpenEmployees(item)}
            className="cursor-pointer text-left font-semibold text-foreground hover:text-primary hover:underline"
          >
            {item.contractorName}
          </button>
          {item.address && (
            <div className="text-xs text-muted-foreground">{item.address}</div>
          )}
        </>
      ),
    },
    {
      key: 'contact',
      header: 'Contact Person',
      cellClassName: 'text-xs text-foreground/85',
      render: (item) => item.contactPerson || '—',
    },
    {
      key: 'mobile',
      header: 'Mobile',
      cellClassName: 'text-xs text-muted-foreground',
      render: (item) => item.mobile || '—',
    },
    {
      key: 'employees',
      header: 'Employees',
      render: (item) => (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onOpenEmployees(item)}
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
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (item) => (
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Edit ${item.contractorName}`}
            onClick={() => onOpenEdit(item)}
            className="h-8 w-8"
          >
            <Edit3 className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Delete ${item.contractorName}`}
            onClick={() => onDelete(item)}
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
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Contractors</span>
            <HardHat className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.total}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Active Contractors</span>
            <UserCheck className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {stats.active}
          </div>
        </div>

        <div className="col-span-2 rounded-xl border border-border bg-card p-4 shadow-xs sm:col-span-1">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Contract Employees</span>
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
              <label htmlFor="contractor-table-search" className="sr-only">
                Search contractors
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="contractor-table-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search code, contractor, contact..."
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="outline" size="sm">
              Search
            </Button>
          </form>

          <Button type="button" size="sm" onClick={onOpenAdd}>
            <Plus className="h-4 w-4" />
            Add Contractor
          </Button>
        </div>

        <DataTable
          columns={columns}
          rows={contractors}
          page={page}
          pageSize={pageSize}
          isLoading={isLoading}
          loadingText="Loading contractors..."
          errorMessage={errorMessage}
          onRetry={onRetry}
          emptyText='No contractors found. Click "Add Contractor" to create one.'
        />

        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={pagination.total || 0}
          totalPages={pagination.totalPages || 1}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          selectId="contractor-page-size"
        />
      </div>
    </>
  );
}
