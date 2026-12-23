import { useMemo, useState } from 'react';
import {
  Award,
  Calculator,
  Calendar,
  Clock,
  FileSpreadsheet,
  Filter,
  Loader2,
  Pencil,
  Plus,
  Search,
  Send,
  Trash2,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { toast } from 'sonner';
import { confirmDialog } from '@/utils/confirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SearchableDropdown } from '@/components/ui/searchable-dropdown';
import { DataTable, DataTablePagination } from '@/components/ui/table';
import { useGetDepartmentsQuery } from '@/features/department/departmentApi';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import { BonusTab } from './BonusTab';
import { IncrementTab } from './IncrementTab';
import { SalaryCalculationTab } from './SalaryCalculationTab';
import { SalaryFormModal } from './SalaryFormModal';
import { SalaryTransferTab } from './SalaryTransferTab';
import {
  downloadFullSalaryExcelReportFile,
  useCreateSalaryMutation,
  useDeleteSalaryMutation,
  useGetSalariesQuery,
  useUpdateSalaryMutation,
} from './salaryApi';
import { EMPTY_SALARY_FORM } from './salarySchema';

const currency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const PERIOD_MONTHS = [
  { value: '01', label: '01 - January' },
  { value: '02', label: '02 - February' },
  { value: '03', label: '03 - March' },
  { value: '04', label: '04 - April' },
  { value: '05', label: '05 - May' },
  { value: '06', label: '06 - June' },
  { value: '07', label: '07 - July' },
  { value: '08', label: '08 - August' },
  { value: '09', label: '09 - September' },
  { value: '10', label: '10 - October' },
  { value: '11', label: '11 - November' },
  { value: '12', label: '12 - December' },
];

export function SalaryPage() {
  const [activeView, setActiveView] = useState('structures');
  const [selectedYear, setSelectedYear] = useState(() =>
    String(new Date().getFullYear())
  );
  const [selectedMonth, setSelectedMonth] = useState(() =>
    String(new Date().getMonth() + 1).padStart(2, '0')
  );
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSalary, setEditingSalary] = useState(null);
  const [modalInitialData, setModalInitialData] = useState(EMPTY_SALARY_FORM);
  const [modalError, setModalError] = useState('');
  const [isDownloadingFullExcel, setIsDownloadingFullExcel] = useState(false);

  const salaryMonthFilter =
    selectedYear && selectedMonth && selectedMonth !== 'ALL'
      ? `${selectedYear}-${selectedMonth}`
      : '';

  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 7 }, (_, i) => String(current + 1 - i));
  }, []);

  const {
    data: salaryData,
    isFetching,
    error: salaryError,
    refetch,
  } = useGetSalariesQuery({
    search: debouncedSearch,
    department: departmentFilter,
    status,
    salaryMonth: salaryMonthFilter,
    page,
    limit: pageSize,
  });

  const { data: departmentData } = useGetDepartmentsQuery({
    activeOnly: true,
    limit: 500,
  });

  const [createSalary, { isLoading: creating }] = useCreateSalaryMutation();
  const [updateSalary, { isLoading: updating }] = useUpdateSalaryMutation();
  const [deleteSalary] = useDeleteSalaryMutation();

  const salaries = salaryData?.salaries || [];
  const pagination = salaryData?.pagination || {
    page,
    limit: pageSize,
    totalPages: 1,
    total: salaries.length,
  };

  const departmentFilterOptions = useMemo(() => {
    const byName = new Map();
    for (const dept of departmentData?.departments || []) {
      const name = String(
        dept.DepartmentName || dept.departmentName || ''
      ).trim();
      const code = String(
        dept.DepartmentCode || dept.departmentCode || ''
      ).trim();
      if (name && !byName.has(name)) {
        byName.set(name, code);
      }
    }
    return [
      { value: '', label: 'All Departments' },
      ...Array.from(byName.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, code]) => ({
          value: name,
          label: name,
          sublabel: code || undefined,
          searchText: `${code} ${name}`.trim(),
        })),
    ];
  }, [departmentData]);

  const openAdd = () => {
    const now = new Date();
    const todayMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const todayIso = `${todayMonth}-${String(now.getDate()).padStart(2, '0')}`;
    const targetMonth = salaryMonthFilter || todayMonth;
    setEditingSalary(null);
    setModalInitialData({
      ...EMPTY_SALARY_FORM,
      salaryMonth: targetMonth,
      effectiveDate: targetMonth === todayMonth ? todayIso : `${targetMonth}-01`,
      department: departmentFilter || '',
    });
    setModalError('');
    setModalOpen(true);
  };

  const openEdit = (salary) => {
    const fallbackMonth =
      salary.salaryMonth ||
      salaryMonthFilter ||
      EMPTY_SALARY_FORM.salaryMonth;
    setEditingSalary(salary);
    setModalInitialData({
      salaryMonth: fallbackMonth,
      effectiveDate: salary.effectiveDate || `${fallbackMonth}-01`,
      department: salary.departmentName || '',
      employeeId: String(salary.employeeId),
      perHourCharge:
        salary.computedPerHourCharge || salary.perHourCharge
          ? String(salary.computedPerHourCharge || salary.perHourCharge)
          : '',
      workingDaysPerMonth: String(salary.workingDaysPerMonth ?? 26),
      workingHoursPerDay: String(salary.workingHoursPerDay ?? 8),
      hra: String(salary.hra ?? ''),
      allowances: String(salary.allowances ?? ''),
      deductions: String(salary.deductions ?? ''),
      medicalOption: salary.medicalOption || 'No',
      medicalAmount:
        salary.medicalOption === 'Yes'
          ? String(salary.medicalAmount ?? '')
          : '',
      pfAmount: salary.pfAmount ? String(salary.pfAmount) : '',
      status: salary.status || 'Active',
    });
    setModalError('');
    setModalOpen(true);
  };

  const handleDownloadFullExcel = async () => {
    setIsDownloadingFullExcel(true);
    try {
      await downloadFullSalaryExcelReportFile({
        month: salaryMonthFilter || '',
        year: salaryMonthFilter ? '' : selectedYear,
        department: departmentFilter,
        search: debouncedSearch,
      });
      toast.success('Downloaded full employees Excel report.');
    } catch (error) {
      toast.error(error?.message || 'Unable to download full Excel report.');
    } finally {
      setIsDownloadingFullExcel(false);
    }
  };

  const handleSaveSalary = async (payload) => {
    setModalError('');
    try {
      if (editingSalary) {
        await updateSalary({ id: editingSalary.id, ...payload }).unwrap();
      } else {
        await createSalary(payload).unwrap();
      }
      toast.success(
        editingSalary
          ? 'Salary structure updated.'
          : 'Salary structure created.'
      );
      setModalOpen(false);
    } catch (error) {
      const msg = error?.data?.message || 'Unable to save salary structure.';
      setModalError(msg);
      toast.error(msg);
    }
  };

  const remove = async (salary) => {
    const ok = await confirmDialog({
      title: 'Delete Salary Structure',
      message: `Delete salary structure for ${salary.employeeName}?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) {
      return;
    }
    try {
      await deleteSalary(salary.id).unwrap();
      toast.success('Salary structure deleted.');
    } catch (error) {
      toast.error(
        error?.data?.message || 'Unable to delete salary structure.'
      );
    }
  };

  const columns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (salary) => (
        <div>
          <div className="font-semibold text-foreground">
            {salary.employeeName}
          </div>
          <div className="text-xs text-muted-foreground">
            {salary.employeeCode}
            {salary.departmentName ? ` · ${salary.departmentName}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'period',
      header: 'Month / Date',
      render: (salary) => (
        <div className="text-xs">
          <div className="font-mono font-semibold text-brand-cyan-dark">
            {salary.salaryMonth || '—'}
          </div>
          {salary.effectiveDate && (
            <div className="text-muted-foreground">{salary.effectiveDate}</div>
          )}
        </div>
      ),
    },
    {
      key: 'perHourCharge',
      header: 'Per Hour Charges',
      cellClassName: 'font-semibold text-primary',
      render: (salary) =>
        `${currency(salary.computedPerHourCharge ?? salary.perHourCharge)} / hr`,
    },
    {
      key: 'perDaySalary',
      header: 'Per Day Eq.',
      render: (salary) =>
        currency(salary.computedPerDaySalary ?? salary.perDaySalary),
    },
    {
      key: 'allowances',
      header: 'Allowances',
      render: (salary) => currency(salary.allowances),
    },
    {
      key: 'medical',
      header: 'Medical',
      render: (salary) =>
        salary.medicalOption === 'Yes'
          ? `Yes · ${currency(salary.medicalAmount)}`
          : 'No',
    },
    {
      key: 'pfAmount',
      header: 'PF Amount',
      render: (salary) => currency(salary.pfAmount),
    },
    {
      key: 'netSalary',
      header: 'Monthly Eq.',
      cellClassName: 'font-semibold text-foreground',
      render: (salary) => currency(salary.netSalary),
    },
    {
      key: 'status',
      header: 'Status',
      render: (salary) => (
        <Badge variant={salary.status === 'Active' ? 'secondary' : 'gold'}>
          {salary.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (salary) => (
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => openEdit(salary)}
            aria-label="Edit salary"
            className="h-8 w-8"
          >
            <Pencil className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => remove(salary)}
            aria-label="Delete salary"
            className="h-8 w-8 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-foreground">
            <WalletCards className="h-5 w-5 text-primary" />
            Salary
          </h1>
          <p className="text-xs text-muted-foreground">
            Manage per-hour salary charges and count day-wise / month-wise salary from attendance hours.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2">
          <div
            role="tablist"
            aria-label="Salary views"
            className="flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-border bg-card p-1 shadow-xs sm:inline-flex sm:flex-nowrap sm:overflow-x-auto sm:rounded-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'structures'}
              onClick={() => setActiveView('structures')}
              className={
                activeView === 'structures'
                  ? 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white sm:px-3.5'
                  : 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:px-3.5'
              }
            >
              <WalletCards className="h-3.5 w-3.5" />
              Salary Structures
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'calculate'}
              onClick={() => setActiveView('calculate')}
              className={
                activeView === 'calculate'
                  ? 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white sm:px-3.5'
                  : 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:px-3.5'
              }
            >
              <Calculator className="h-3.5 w-3.5" />
              Salary Count (Day / Month)
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'transfer'}
              onClick={() => setActiveView('transfer')}
              className={
                activeView === 'transfer'
                  ? 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white sm:px-3.5'
                  : 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:px-3.5'
              }
            >
              <Send className="h-3.5 w-3.5" />
              Salary Transfer
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'bonus'}
              onClick={() => setActiveView('bonus')}
              className={
                activeView === 'bonus'
                  ? 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white sm:px-3.5'
                  : 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:px-3.5'
              }
            >
              <Award className="h-3.5 w-3.5" />
              Bonus
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeView === 'increment'}
              onClick={() => setActiveView('increment')}
              className={
                activeView === 'increment'
                  ? 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-white sm:px-3.5'
                  : 'inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground sm:px-3.5'
              }
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Increments
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDownloadingFullExcel}
              onClick={handleDownloadFullExcel}
            >
              {isDownloadingFullExcel ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" />
              )}
              {isDownloadingFullExcel ? 'Preparing Excel...' : 'Download Full Excel'}
            </Button>

            <Button type="button" size="sm" onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Add Salary
            </Button>
          </div>
        </div>
      </div>

      {activeView === 'calculate' ? (
        <SalaryCalculationTab departmentFilterOptions={departmentFilterOptions} />
      ) : activeView === 'transfer' ? (
        <SalaryTransferTab departmentFilterOptions={departmentFilterOptions} />
      ) : activeView === 'bonus' ? (
        <BonusTab departmentFilterOptions={departmentFilterOptions} />
      ) : activeView === 'increment' ? (
        <IncrementTab departmentFilterOptions={departmentFilterOptions} />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-xs sm:px-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
              <Filter className="h-4 w-4 text-primary" />
              <span>Filter Salary Structures By Period:</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex items-center">
                <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <select
                  aria-label="Filter by Year"
                  value={selectedYear}
                  onChange={(e) => {
                    setSelectedYear(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 rounded-lg border border-input bg-card pr-3 pl-8 text-xs font-semibold text-foreground focus-visible:border-primary focus-visible:outline-none"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <div className="relative flex items-center">
                <Clock className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground" />
                <select
                  aria-label="Filter by Month"
                  value={selectedMonth}
                  onChange={(e) => {
                    setSelectedMonth(e.target.value);
                    setPage(1);
                  }}
                  className="h-9 rounded-lg border border-input bg-card pr-3 pl-8 text-xs font-semibold text-foreground focus-visible:border-primary focus-visible:outline-none"
                >
                  <option value="ALL">All Months</option>
                  {PERIOD_MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center gap-3 rounded-t-2xl border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <div className="relative flex-1 sm:max-w-xs">
            <label htmlFor="salary-search-input" className="sr-only">
              Search salary structures
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="salary-search-input"
              type="search"
              placeholder="Search employee or department"
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>

          <div className="w-full sm:w-56">
            <SearchableDropdown
              id="salary-dept-filter"
              ariaLabel="Filter by department"
              value={departmentFilter}
              options={departmentFilterOptions}
              placeholder="All Departments"
              searchPlaceholder="Search department..."
              clearable
              onChange={(val) => {
                setDepartmentFilter(val);
                setPage(1);
              }}
            />
          </div>

          <select
            aria-label="Filter by status"
            className="h-10 rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-primary focus-visible:outline-none"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
          >
            <option value="">All statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        <DataTable
          columns={columns}
          rows={salaries}
          page={page}
          pageSize={pageSize}
          isLoading={isFetching}
          loadingText="Loading salary structures..."
          errorMessage={
            salaryError?.data?.message ||
            (salaryError ? 'Unable to load salary structures.' : '')
          }
          onRetry={refetch}
          emptyText="No salary structures found for selected month & year. Click 'Add Salary' or 'Salary Transfer' to add structures."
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
          selectId="salary-page-size"
        />
          </div>
        </div>
      )}

      <SalaryFormModal
        open={modalOpen}
        editingSalary={editingSalary}
        initialData={modalInitialData}
        isSaving={creating || updating}
        serverError={modalError}
        onClearServerError={() => setModalError('')}
        onSubmit={handleSaveSalary}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
