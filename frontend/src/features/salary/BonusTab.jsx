import { useMemo, useState } from 'react';
import { Award, History, IndianRupee, Plus, Search, Trash2, Users } from 'lucide-react';
import { toast } from 'sonner';
import { confirmDialog } from '@/utils/confirmDialog';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { SearchableDropdown } from '@/components/ui/searchable-dropdown';
import { DataTable, DataTablePagination } from '@/components/ui/table';
import { useGetEmployeesQuery } from '@/features/employees/employeeApi';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import {
  useCreateBonusMutation,
  useDeleteBonusMutation,
  useGetBonusesQuery,
  useGetBonusHistoryQuery,
} from './salaryApi';

const currency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function getTodayIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function BonusTab({ departmentFilterOptions }) {
  const currentYear = new Date().getFullYear();
  const [yearFilter, setYearFilter] = useState(() => String(currentYear));
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [formDept, setFormDept] = useState('');
  const [formEmpId, setFormEmpId] = useState('');
  const [formYear, setFormYear] = useState(() => String(currentYear));
  const [formDate, setFormDate] = useState(getTodayIso);
  const [formAmount, setFormAmount] = useState('');
  const [formRemarks, setFormRemarks] = useState('');
  const [formError, setFormError] = useState('');

  const yearOptions = useMemo(
    () => Array.from({ length: 8 }, (_, i) => String(currentYear + 1 - i)),
    [currentYear]
  );

  const { data, isFetching, error, refetch } = useGetBonusesQuery({
    year: yearFilter,
    department: departmentFilter,
    search: debouncedSearch,
    page,
    limit: pageSize,
  });

  const { data: employeeData, isFetching: isLoadingEmployees } =
    useGetEmployeesQuery(
      {
        department: formDept || undefined,
        status: 'Active',
        limit: 500,
      },
      { skip: !modalOpen }
    );

  const { data: historyData, isFetching: isLoadingHistory } =
    useGetBonusHistoryQuery(
      { employeeId: formEmpId, year: formYear },
      { skip: !modalOpen || !formEmpId }
    );

  const [createBonus, { isLoading: isSaving }] = useCreateBonusMutation();
  const [deleteBonus] = useDeleteBonusMutation();

  const bonuses = data?.bonuses || [];
  const pagination = data?.pagination || {
    page,
    limit: pageSize,
    totalPages: 1,
    total: bonuses.length,
  };
  const summary = data?.summary || {
    totalEmployees: 0,
    totalBonusAmount: 0,
  };

  const employeeOptions = useMemo(
    () =>
      (employeeData?.employees || []).map((emp) => ({
        value: String(emp.id),
        label: `${emp.employeeCode} - ${emp.name}`,
        sublabel: emp.departmentName || '',
        searchText: `${emp.employeeCode} ${emp.name} ${emp.departmentName || ''}`,
      })),
    [employeeData]
  );

  const openAddModal = () => {
    setFormDept(departmentFilter || '');
    setFormEmpId('');
    setFormYear(yearFilter !== 'ALL' ? yearFilter : String(currentYear));
    setFormDate(getTodayIso());
    setFormAmount('');
    setFormRemarks('');
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveBonus = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!formEmpId) {
      setFormError('Please select an employee.');
      return;
    }
    const amt = Number(formAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setFormError('Bonus amount must be greater than 0.');
      return;
    }

    try {
      await createBonus({
        department: formDept,
        employeeId: Number(formEmpId),
        bonusYear: Number(formYear),
        bonusDate: formDate,
        bonusAmount: amt,
        remarks: formRemarks.trim(),
      }).unwrap();
      toast.success(`Bonus saved for ${formYear}.`);
      setModalOpen(false);
    } catch (err) {
      const msg = err?.data?.message || 'Unable to save bonus.';
      setFormError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (bonus) => {
    const ok = await confirmDialog({
      title: 'Delete Bonus',
      message: `Delete ${bonus.bonusYear} bonus for ${bonus.employeeName}?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) {
      return;
    }
    try {
      await deleteBonus(bonus.id).unwrap();
      toast.success('Bonus deleted.');
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete bonus.');
    }
  };

  const lastYearBonus = historyData?.lastYearBonus || null;

  const columns = [
    {
      key: 'employee',
      header: 'Employee',
      render: (item) => (
        <div>
          <div className="font-semibold text-foreground">{item.employeeName}</div>
          <div className="text-xs text-muted-foreground">
            {item.employeeCode}
            {item.departmentName ? ` · ${item.departmentName}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'year',
      header: 'Bonus Year',
      render: (item) => <Badge variant="outline">{item.bonusYear}</Badge>,
    },
    {
      key: 'date',
      header: 'Date',
      cellClassName: 'text-xs text-muted-foreground',
      render: (item) => item.bonusDate || '—',
    },
    {
      key: 'bonusAmount',
      header: 'Bonus Amount',
      cellClassName: 'font-bold text-secondary',
      render: (item) => currency(item.bonusAmount),
    },
    {
      key: 'lastYearBonus',
      header: 'Last Year Bonus',
      render: (item) =>
        item.lastYearBonus ? (
          <div className="text-xs">
            <div className="font-semibold text-primary">
              {item.lastYearBonus.bonusYear}:{' '}
              {currency(item.lastYearBonus.bonusAmount)}
            </div>
            {item.lastYearBonus.bonusDate && (
              <div className="text-muted-foreground">
                {item.lastYearBonus.bonusDate}
              </div>
            )}
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">No prior bonus</span>
        ),
    },
    {
      key: 'remarks',
      header: 'Remarks',
      cellClassName: 'text-xs text-muted-foreground',
      render: (item) => item.remarks || '—',
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (item) => (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={() => handleDelete(item)}
          aria-label={`Delete bonus for ${item.employeeName}`}
          className="h-8 w-8 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:max-w-lg">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Bonus Records</span>
            <Users className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {summary.totalEmployees}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Bonus</span>
            <IndianRupee className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-secondary">
            {currency(summary.totalBonusAmount)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter bonus by Year"
              value={yearFilter}
              onChange={(e) => {
                setYearFilter(e.target.value);
                setPage(1);
              }}
              className="h-10 rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground focus-visible:border-primary focus-visible:outline-none"
            >
              <option value="ALL">All Years</option>
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <div className="w-full sm:w-52">
              <SearchableDropdown
                id="bonus-dept-filter"
                ariaLabel="Filter bonus by department"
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

            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Search bonuses"
                placeholder="Search employee or code..."
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>
          </div>

          <Button type="button" size="sm" onClick={openAddModal}>
            <Plus className="h-4 w-4" />
            Add Bonus
          </Button>
        </div>

        <DataTable
          columns={columns}
          rows={bonuses}
          page={page}
          pageSize={pageSize}
          isLoading={isFetching}
          loadingText="Loading bonuses..."
          errorMessage={
            error?.data?.message || (error ? 'Unable to load bonuses.' : '')
          }
          onRetry={refetch}
          emptyText='No bonus records found for this year. Click "Add Bonus" to create one.'
          getRowKey={(item) => item.id}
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
          selectId="bonus-page-size"
        />
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !isSaving && setModalOpen(false)}
        title="Add Employee Bonus"
        subtitle="Select an employee and year to view last year bonus and add next year bonus."
        titleId="add-bonus-modal-title"
        maxWidthClass="max-w-xl"
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="bonus-form"
              size="sm"
              disabled={isSaving}
            >
              <Award className="h-4 w-4" />
              {isSaving ? 'Saving...' : 'Save Bonus'}
            </Button>
          </>
        }
      >
        <form
          id="bonus-form"
          onSubmit={handleSaveBonus}
          noValidate
          className="space-y-4 p-5"
        >
          {formError && (
            <AlertBanner type="error" message={formError} className="text-xs" />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="bonus-dept"
                className="text-xs font-semibold text-foreground"
              >
                Department
              </label>
              <SearchableDropdown
                id="bonus-dept"
                ariaLabel="Bonus Department"
                value={formDept}
                options={departmentFilterOptions}
                placeholder="All Departments"
                searchPlaceholder="Search department..."
                clearable
                onChange={(val) => {
                  setFormDept(val);
                  setFormEmpId('');
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bonus-employee"
                className="text-xs font-semibold text-foreground"
              >
                Employee <span className="text-brand-magenta">*</span>
              </label>
              <SearchableDropdown
                id="bonus-employee"
                ariaLabel="Bonus Employee"
                value={formEmpId}
                options={employeeOptions}
                placeholder={
                  isLoadingEmployees ? 'Loading employees...' : 'Select employee...'
                }
                searchPlaceholder="Search employee..."
                onChange={setFormEmpId}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bonus-year"
                className="text-xs font-semibold text-foreground"
              >
                Bonus Year <span className="text-brand-magenta">*</span>
              </label>
              <select
                id="bonus-year"
                aria-label="Bonus Year"
                value={formYear}
                onChange={(e) => setFormYear(e.target.value)}
                className="flex h-10 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground focus-visible:border-primary focus-visible:outline-none"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bonus-date"
                className="text-xs font-semibold text-foreground"
              >
                Bonus Date <span className="text-brand-magenta">*</span>
              </label>
              <DatePicker
                id="bonus-date"
                ariaLabel="Bonus Date"
                align="right"
                value={formDate}
                onChange={setFormDate}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bonus-amount"
                className="text-xs font-semibold text-foreground"
              >
                Bonus Amount <span className="text-brand-magenta">*</span>
              </label>
              <Input
                id="bonus-amount"
                type="number"
                min="0"
                step="0.01"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                placeholder="e.g. 5000"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bonus-remarks"
                className="text-xs font-semibold text-foreground"
              >
                Remarks
              </label>
              <Input
                id="bonus-remarks"
                value={formRemarks}
                onChange={(e) => setFormRemarks(e.target.value)}
                placeholder="Optional note"
              />
            </div>
          </div>

          {formEmpId && (
            <div className="rounded-xl border border-primary/25 bg-[#f4fafe] p-3 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-primary">
                <History className="h-3.5 w-3.5" />
                <span>Last Year Bonus Reference (Before {formYear})</span>
              </div>
              {isLoadingHistory ? (
                <p className="mt-1 text-muted-foreground">
                  Checking previous bonus history...
                </p>
              ) : lastYearBonus ? (
                <p className="mt-1 text-foreground">
                  <strong>{lastYearBonus.bonusYear}</strong>:{' '}
                  <strong>{currency(lastYearBonus.bonusAmount)}</strong>
                  {lastYearBonus.bonusDate ? ` on ${lastYearBonus.bonusDate}` : ''}
                  {lastYearBonus.remarks ? ` (${lastYearBonus.remarks})` : ''}
                </p>
              ) : (
                <p className="mt-1 text-muted-foreground">
                  No bonus recorded for previous year(s).
                </p>
              )}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
