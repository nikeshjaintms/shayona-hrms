import {
  ArrowLeft,
  Plus,
  Search,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable, DataTablePagination } from '@/components/ui/table';

export function ContractorEmployeesView({
  contractor,
  employees,
  pagination = { total: 0, page: 1, limit: 10, totalPages: 1 },
  page = 1,
  pageSize = 10,
  searchQuery = '',
  isLoading,
  errorMessage,
  onRetry,
  onSearchChange,
  onPageChange,
  onPageSizeChange,
  onBack,
  onOpenAssignModal,
  onAddNewEmployee,
  onRemoveEmployee,
}) {

  const columns = [
    {
      key: 'code',
      header: 'Code',
      cellClassName: 'font-mono text-xs font-semibold text-brand-cyan-dark',
      render: (emp) => emp.employeeCode,
    },
    {
      key: 'name',
      header: 'Employee Name',
      render: (emp) => (
        <>
          <div className="font-semibold text-foreground">{emp.name}</div>
          {emp.email && (
            <div className="text-xs text-muted-foreground">{emp.email}</div>
          )}
        </>
      ),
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
      render: (emp) => emp.designationName,
    },
    {
      key: 'mobile',
      header: 'Mobile',
      cellClassName: 'text-xs text-muted-foreground',
      render: (emp) => emp.mobile || '—',
    },
    {
      key: 'shift',
      header: 'Shift',
      cellClassName: 'text-xs text-muted-foreground',
      render: (emp) =>
        emp.shift1 && emp.shift1 !== 'NA'
          ? emp.shift1
          : `Type ${emp.shiftType}`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (emp) => (
        <Badge
          variant={
            emp.status === 'Active'
              ? 'secondary'
              : emp.status === 'Resigned'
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
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onRemoveEmployee(emp)}
          className="h-8 text-xs text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
        >
          <UserMinus className="h-3.5 w-3.5" />
          Remove
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:px-6">
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4" />
            Back to Contractors
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-foreground">
                {contractor.contractorName}
              </h2>
              <Badge variant="outline">{contractor.contractorCode}</Badge>
              <Badge
                variant={contractor.status === 'Active' ? 'secondary' : 'gold'}
              >
                {contractor.status}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {contractor.contactPerson
                ? `Contact: ${contractor.contactPerson}`
                : 'Contractor'}
              {contractor.mobile ? ` · ${contractor.mobile}` : ''}
              {contractor.gstNo ? ` · GST: ${contractor.gstNo}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenAssignModal}
          >
            <UserPlus className="h-4 w-4" />
            Assign Existing Employees
          </Button>
          {onAddNewEmployee && (
            <Button
              type="button"
              size="sm"
              onClick={() => onAddNewEmployee(contractor)}
            >
              <Plus className="h-4 w-4" />
              Add New Employee
            </Button>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#f8fcfe] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-bold text-foreground">
              Assigned Employees ({contractor.employeeCount ?? employees.length})
            </h3>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange?.(e.target.value)}
              placeholder="Filter assigned employees..."
              className="h-9 pl-9"
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={employees}
          page={page}
          pageSize={pageSize}
          isLoading={isLoading}
          loadingText="Loading assigned employees..."
          errorMessage={errorMessage}
          onRetry={onRetry}
          emptyText='No employees assigned to this contractor yet. Click "Assign Existing Employees" or "Add New Employee".'
        />

        <DataTablePagination
          page={page}
          pageSize={pageSize}
          total={pagination.total || 0}
          totalPages={pagination.totalPages || 1}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          selectId="contractor-emp-page-size"
        />
      </div>
    </div>
  );
}
