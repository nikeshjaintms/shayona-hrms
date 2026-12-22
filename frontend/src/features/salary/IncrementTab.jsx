import { useMemo, useState } from 'react';
import { History, IndianRupee, Plus, Search, Trash2, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { confirmDialog } from '@/utils/confirmDialog';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { MonthPicker } from '@/components/ui/month-picker';
import { SearchableDropdown } from '@/components/ui/searchable-dropdown';
import { DataTable, DataTablePagination } from '@/components/ui/table';
import { useGetEmployeesQuery } from '@/features/employees/employeeApi';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import {
  useCreateIncrementMutation,
  useDeleteIncrementMutation,
  useGetIncrementHistoryQuery,
  useGetIncrementsQuery,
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

export function IncrementTab({ departmentFilterOptions }) {
  const [monthFilter, setMonthFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [formDept, setFormDept] = useState('');
  const [formEmpId, setFormEmpId] = useState('');
  const [formMonth, setFormMonth] = useState(() => getTodayIso().slice(0, 7));
  const [formDate, setFormDate] = useState(getTodayIso);
  const [formPreviousRate, setFormPreviousRate] = useState('');
  const [formRateEdited, setFormRateEdited] = useState(false);
  const [formIncrementAmount, setFormIncrementAmount] = useState('');
  const [formRemarks, setFormRemarks] = useState('');
  const [formError, setFormError] = useState('');

  const { data, isFetching, error, refetch } = useGetIncrementsQuery({
    effectiveMonth: monthFilter,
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
    useGetIncrementHistoryQuery(
      { employeeId: formEmpId },
      { skip: !modalOpen || !formEmpId }
    );

  const effectivePreviousRate = formRateEdited
    ? formPreviousRate
    : formEmpId && historyData?.currentPerHourCharge !== undefined
      ? String(historyData.currentPerHourCharge)
      : '';

  const [createIncrement, { isLoading: isSaving }] =
    useCreateIncrementMutation();
  const [deleteIncrement] = useDeleteIncrementMutation();

  const increments = data?.increments || [];
  const pagination = data?.pagination || {
    page,
    limit: pageSize,
    totalPages: 1,
    total: increments.length,
  };
  const summary = data?.summary || {
    totalIncrements: 0,
    totalIncrementAmount: 0,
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
    setFormMonth(monthFilter || getTodayIso().slice(0, 7));
    setFormDate(getTodayIso());
    setFormPreviousRate('');
    setFormRateEdited(false);
    setFormIncrementAmount('');
    setFormRemarks('');
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveIncrement = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!formEmpId) {
      setFormError('Please select an employee.');
      return;
    }
    const incAmt = Number(formIncrementAmount);
    if (!Number.isFinite(incAmt) || incAmt <= 0) {
      setFormError('Increment amount must be greater than 0.');
      return;
    }

    try {
      await createIncrement({
        department: formDept,
        employeeId: Number(formEmpId),
        effectiveMonth: formMonth,
        incrementDate: formDate,
        previousRate:
          effectivePreviousRate === '' ? undefined : Number(effectivePreviousRate),
        incrementAmount: incAmt,
        remarks: formRemarks.trim(),
      }).unwrap();
      toast.success('Salary increment saved and applied.');
      setModalOpen(false);
    } catch (err) {
      const msg = err?.data?.message || 'Unable to save increment.';
      setFormError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (item) => {
    const ok = await confirmDialog({
      title: 'Delete Increment',
      message: `Delete increment record (${currency(item.incrementAmount)} / hr) for ${item.employeeName}?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) {
      return;
    }
    try {
      await deleteIncrement(item.id).unwrap();
      toast.success('Increment record deleted.');
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete increment.');
    }
  };

  const prevRateNum = Number(effectivePreviousRate || 0);
  const incAmtNum = Number(formIncrementAmount || 0);
  const newRatePreview = Math.round((prevRateNum + incAmtNum) * 100) / 100;
  const lastIncrement = historyData?.lastIncrement || null;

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
      key: 'period',
      header: 'Effective Month / Date',
      render: (item) => (
        <div className="text-xs">
          <div className="font-mono font-semibold text-brand-cyan-dark">
            {item.effectiveMonth}
          </div>
          {item.incrementDate && (
            <div className="text-muted-foreground">{item.incrementDate}</div>
          )}
        </div>
      ),
    },
    {
      key: 'previousRate',
      header: 'Previous Rate',
      render: (item) => `${currency(item.previousRate)} / hr`,
    },
    {
      key: 'incrementAmount',
      header: 'Increment (+)',
      cellClassName: 'font-semibold text-primary',
      render: (item) => `+${currency(item.incrementAmount)} / hr`,
    },
    {
      key: 'newRate',
      header: 'New Per Hour',
      cellClassName: 'font-bold text-secondary',
      render: (item) => `${currency(item.newRate)} / hr`,
    },
    {
      key: 'lastIncrement',
      header: 'Last Increment',
      render: (item) =>
        item.lastIncrement ? (
          <div className="text-xs">
            <div className="font-semibold text-primary">
              +{currency(item.lastIncrement.incrementAmount)} / hr (to{' '}
              {currency(item.lastIncrement.newRate)})
            </div>
            <div className="text-muted-foreground">
              {item.lastIncrement.effectiveMonth}
              {item.lastIncrement.incrementDate
                ? ` · ${item.lastIncrement.incrementDate}`
                : ''}
            </div>
          </div>
        ) : (
          <span className="text-xs text-muted-foreground">First increment</span>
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
          aria-label={`Delete increment for ${item.employeeName}`}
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
            <span>Total Increments</span>
            <TrendingUp className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {summary.totalIncrements}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Hourly Increase</span>
            <IndianRupee className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-secondary">
            +{currency(summary.totalIncrementAmount)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="w-48">
              <MonthPicker
                id="increment-month-filter"
                ariaLabel="Filter increments by month"
                clearable
                placeholder="All Months"
                value={monthFilter}
                onChange={(val) => {
                  setMonthFilter(val);
                  setPage(1);
                }}
              />
            </div>

            <div className="w-full sm:w-52">
              <SearchableDropdown
                id="increment-dept-filter"
                ariaLabel="Filter increments by department"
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
                aria-label="Search increments"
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
            Add Increment
          </Button>
        </div>

        <DataTable
          columns={columns}
          rows={increments}
          page={page}
          pageSize={pageSize}
          isLoading={isFetching}
          loadingText="Loading increments..."
          errorMessage={
            error?.data?.message || (error ? 'Unable to load increments.' : '')
          }
          onRetry={refetch}
          emptyText='No increments found. Click "Add Increment" to give a rate increment.'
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
          selectId="increment-page-size"
        />
      </div>

      <Modal
        open={modalOpen}
        onClose={() => !isSaving && setModalOpen(false)}
        title="Add Salary Increment"
        subtitle="Select an employee to view their last increment and update their per-hour charge."
        titleId="add-increment-modal-title"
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
              form="increment-form"
              size="sm"
              disabled={isSaving}
            >
              <TrendingUp className="h-4 w-4" />
              {isSaving ? 'Saving...' : 'Save Increment'}
            </Button>
          </>
        }
      >
        <form
          id="increment-form"
          onSubmit={handleSaveIncrement}
          noValidate
          className="space-y-4 p-5"
        >
          {formError && (
            <AlertBanner type="error" message={formError} className="text-xs" />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="inc-dept"
                className="text-xs font-semibold text-foreground"
              >
                Department
              </label>
              <SearchableDropdown
                id="inc-dept"
                ariaLabel="Increment Department"
                value={formDept}
                options={departmentFilterOptions}
                placeholder="All Departments"
                searchPlaceholder="Search department..."
                clearable
                onChange={(val) => {
                  setFormDept(val);
                  setFormEmpId('');
                  setFormRateEdited(false);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inc-employee"
                className="text-xs font-semibold text-foreground"
              >
                Employee <span className="text-brand-magenta">*</span>
              </label>
              <SearchableDropdown
                id="inc-employee"
                ariaLabel="Increment Employee"
                value={formEmpId}
                options={employeeOptions}
                placeholder={
                  isLoadingEmployees ? 'Loading employees...' : 'Select employee...'
                }
                searchPlaceholder="Search employee..."
                onChange={(val) => {
                  setFormEmpId(val);
                  setFormRateEdited(false);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inc-month"
                className="text-xs font-semibold text-foreground"
              >
                Effective Month <span className="text-brand-magenta">*</span>
              </label>
              <MonthPicker
                id="inc-month"
                ariaLabel="Effective Month"
                value={formMonth}
                onChange={(nextMonth) => {
                  setFormMonth(nextMonth);
                  if (nextMonth && !formDate.startsWith(nextMonth)) {
                    setFormDate(`${nextMonth}-01`);
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inc-date"
                className="text-xs font-semibold text-foreground"
              >
                Increment Date <span className="text-brand-magenta">*</span>
              </label>
              <DatePicker
                id="inc-date"
                ariaLabel="Increment Date"
                align="right"
                value={formDate}
                onChange={setFormDate}
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inc-prev-rate"
                className="text-xs font-semibold text-foreground"
              >
                Current Per Hour Rate
              </label>
              <Input
                id="inc-prev-rate"
                type="number"
                min="0"
                step="0.01"
                value={effectivePreviousRate}
                onChange={(e) => {
                  setFormPreviousRate(e.target.value);
                  setFormRateEdited(true);
                }}
                placeholder="0"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inc-amount"
                className="text-xs font-semibold text-foreground"
              >
                Increment Amount (+ / hr){' '}
                <span className="text-brand-magenta">*</span>
              </label>
              <Input
                id="inc-amount"
                type="number"
                min="0"
                step="0.01"
                value={formIncrementAmount}
                onChange={(e) => setFormIncrementAmount(e.target.value)}
                placeholder="e.g. 20"
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <label
                htmlFor="inc-remarks"
                className="text-xs font-semibold text-foreground"
              >
                Remarks
              </label>
              <Input
                id="inc-remarks"
                value={formRemarks}
                onChange={(e) => setFormRemarks(e.target.value)}
                placeholder="e.g. Annual appraisal"
              />
            </div>
          </div>

          {formEmpId && (
            <div className="space-y-2">
              <div className="rounded-xl border border-primary/25 bg-[#f4fafe] p-3 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-primary">
                  <History className="h-3.5 w-3.5" />
                  <span>Last Increment History</span>
                </div>
                {isLoadingHistory ? (
                  <p className="mt-1 text-muted-foreground">
                    Loading increment history...
                  </p>
                ) : lastIncrement ? (
                  <p className="mt-1 text-foreground">
                    Last increment:{' '}
                    <strong>+{currency(lastIncrement.incrementAmount)} / hr</strong>{' '}
                    ({currency(lastIncrement.previousRate)} →{' '}
                    {currency(lastIncrement.newRate)}) on{' '}
                    <strong>
                      {lastIncrement.incrementDate || lastIncrement.effectiveMonth}
                    </strong>
                    {lastIncrement.remarks ? ` · ${lastIncrement.remarks}` : ''}
                  </p>
                ) : (
                  <p className="mt-1 text-muted-foreground">
                    No prior increment recorded. Current rate:{' '}
                    {currency(historyData?.currentPerHourCharge || 0)} / hr.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border bg-[#f8fcfe] px-4 py-2 text-xs">
                <span>
                  Current Rate:{' '}
                  <strong className="text-foreground">
                    {currency(prevRateNum)} / hr
                  </strong>
                </span>
                <span>
                  New Per Hour Rate:{' '}
                  <strong className="text-secondary">
                    {currency(newRatePreview)} / hr
                  </strong>
                </span>
              </div>
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
