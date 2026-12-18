import { useState } from 'react';
import {
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Loader2,
  Search,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Input } from '@/components/ui/input';
import { MonthPicker } from '@/components/ui/month-picker';
import { SearchableDropdown } from '@/components/ui/searchable-dropdown';
import { DataTable, DataTablePagination } from '@/components/ui/table';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import { SalarySlipPreviewModal } from './SalarySlipPreviewModal';
import {
  downloadMonthlySalaryExcelReportFile,
  downloadMonthlySalarySlipsPdfFile,
  downloadSalarySlipPdfFile,
  useCalculateSalariesQuery,
} from './salaryApi';

const currency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function SalaryCalculationTab({ departmentFilterOptions }) {
  const [calcMode, setCalcMode] = useState('monthly');
  const [date, setDate] = useState(getTodayIso);
  const [month, setMonth] = useState(() => getTodayIso().slice(0, 7));
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [slipTarget, setSlipTarget] = useState(null);
  const [downloadingKey, setDownloadingKey] = useState('');
  const [isDownloadingMonthPdf, setIsDownloadingMonthPdf] = useState(false);
  const [isDownloadingMonthExcel, setIsDownloadingMonthExcel] = useState(false);

  const { data, isFetching, error, refetch } = useCalculateSalariesQuery({
    mode: calcMode,
    date,
    month,
    department: departmentFilter,
    search: debouncedSearch,
    page,
    limit: pageSize,
  });

  const entries = data?.entries || [];
  const pagination = data?.pagination || {
    page,
    limit: pageSize,
    totalPages: 1,
    total: entries.length,
  };
  const summary = data?.summary || {
    totalEmployees: 0,
    presentEmployees: 0,
    totalWorkedHours: 0,
    totalOvertimeHours: 0,
    totalBasePay: 0,
    totalOvertimePay: 0,
    totalPayable: 0,
  };

  const handleDownloadSinglePdf = async (target) => {
    const key = `${target.employeeId}-${target.salaryMonth}`;
    setDownloadingKey(key);
    try {
      await downloadSalarySlipPdfFile({
        employeeId: target.employeeId,
        month: target.salaryMonth,
        employeeCode: target.employeeCode,
      });
      toast.success('Salary slip PDF downloaded.');
    } catch (err) {
      toast.error(err?.message || 'Unable to download salary slip PDF.');
    } finally {
      setDownloadingKey('');
    }
  };

  const handleDownloadMonthSlips = async () => {
    if (!month) return;
    setIsDownloadingMonthPdf(true);
    try {
      await downloadMonthlySalarySlipsPdfFile({
        month,
        department: departmentFilter,
        search: debouncedSearch,
        source: 'auto',
      });
      toast.success(`Downloaded salary slips PDF for ${month}.`);
    } catch (err) {
      toast.error(err?.message || 'Unable to download monthly salary slips PDF.');
    } finally {
      setIsDownloadingMonthPdf(false);
    }
  };

  const handleDownloadMonthExcel = async () => {
    if (!month) return;
    setIsDownloadingMonthExcel(true);
    try {
      await downloadMonthlySalaryExcelReportFile({
        month,
        department: departmentFilter,
        search: debouncedSearch,
      });
      toast.success(`Downloaded monthly Excel report for ${month}.`);
    } catch (err) {
      toast.error(err?.message || 'Unable to download monthly Excel report.');
    } finally {
      setIsDownloadingMonthExcel(false);
    }
  };

  const baseColumns = [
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
      key: 'rates',
      header: 'Per Hour Charge',
      cellClassName: 'font-semibold text-primary',
      render: (item) => `${currency(item.perHourCharge)} / hr`,
    },
    {
      key: 'attendance',
      header: calcMode === 'daily' ? 'Hours Worked' : 'Days / Hours',
      render: (item) => (
        <div className="text-xs">
          <div className="font-medium text-foreground">
            {item.presentDays} {item.presentDays === 1 ? 'day' : 'days'} ·{' '}
            {item.workedHours} hrs
          </div>
          {item.overtimeHours > 0 && (
            <div className="text-primary">OT: {item.overtimeHours} hrs</div>
          )}
        </div>
      ),
    },
    {
      key: 'basePay',
      header: 'Regular Pay',
      render: (item) => currency(item.basePay),
    },
    {
      key: 'overtimePay',
      header: 'OT Hour Pay',
      render: (item) =>
        item.overtimePay > 0 ? (
          <span className="font-medium text-primary">
            {currency(item.overtimePay)}
          </span>
        ) : (
          '₹0.00'
        ),
    },
    {
      key: 'totalPay',
      header: calcMode === 'daily' ? 'Day Salary' : 'Monthly Salary',
      cellClassName: 'font-bold text-secondary',
      render: (item) => currency(item.totalPay),
    },
  ];

  const columns =
    calcMode === 'monthly'
      ? [
          ...baseColumns,
          {
            key: 'salarySlip',
            header: 'Salary Slip',
            headerClassName: 'text-right',
            cellClassName: 'text-right',
            render: (item) => {
              const target = {
                employeeId: item.employeeId,
                employeeCode: item.employeeCode,
                employeeName: item.employeeName,
                salaryMonth: month,
              };
              const isDownloading =
                downloadingKey === `${target.employeeId}-${target.salaryMonth}`;
              return (
                <div className="inline-flex items-center justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setSlipTarget(target)}
                    aria-label={`View salary slip for ${item.employeeName}`}
                    title="View Salary Slip"
                    className="h-8 w-8 text-primary hover:bg-primary/10 hover:text-primary"
                  >
                    <FileText className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isDownloading}
                    onClick={() => handleDownloadSinglePdf(target)}
                    aria-label={`Download salary slip PDF for ${item.employeeName}`}
                    title="Download Salary Slip PDF"
                    className="h-8 w-8 text-secondary hover:bg-secondary/10 hover:text-secondary"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              );
            },
          },
        ]
      : baseColumns;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Present / Active Staff</span>
            <Users className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {summary.presentEmployees} / {summary.totalEmployees}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Worked Hours</span>
            <Clock className="h-4 w-4 text-brand-cyan-dark" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {summary.totalWorkedHours} hrs
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>OT / Per-Hour Pay</span>
            <Clock className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {currency(summary.totalOvertimePay)}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>
              {calcMode === 'daily' ? 'Total Day Salary' : 'Total Monthly Salary'}
            </span>
            <IndianRupee className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-secondary">
            {currency(summary.totalPayable)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
          <div
            role="tablist"
            aria-label="Salary calculation period"
            className="inline-flex rounded-full border border-border bg-card p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={calcMode === 'daily'}
              onClick={() => {
                setCalcMode('daily');
                setPage(1);
              }}
              className={
                calcMode === 'daily'
                  ? 'cursor-pointer rounded-full bg-primary px-3.5 py-1 text-xs font-semibold text-white'
                  : 'cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground'
              }
            >
              Per Day Wise
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={calcMode === 'monthly'}
              onClick={() => {
                setCalcMode('monthly');
                setPage(1);
              }}
              className={
                calcMode === 'monthly'
                  ? 'cursor-pointer rounded-full bg-primary px-3.5 py-1 text-xs font-semibold text-white'
                  : 'cursor-pointer rounded-full px-3.5 py-1 text-xs font-medium text-muted-foreground hover:text-foreground'
              }
            >
              Monthly Wise
            </button>
          </div>

          <div className="w-44">
            {calcMode === 'daily' ? (
              <DatePicker
                id="salary-calc-date"
                ariaLabel="Salary date"
                value={date}
                onChange={(nextDate) => {
                  if (nextDate) {
                    setDate(nextDate);
                    setPage(1);
                  }
                }}
              />
            ) : (
              <MonthPicker
                id="salary-calc-month"
                ariaLabel="Salary month"
                value={month}
                onChange={(nextMonth) => {
                  if (nextMonth) {
                    setMonth(nextMonth);
                    setPage(1);
                  }
                }}
              />
            )}
          </div>

          <div className="w-full sm:w-52">
            <SearchableDropdown
              id="salary-calc-dept-filter"
              ariaLabel="Filter salary count by department"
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
            <label htmlFor="salary-calc-search" className="sr-only">
              Search salary count
            </label>
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="salary-calc-search"
              type="search"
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

          {calcMode === 'monthly' && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDownloadingMonthExcel || !month}
                onClick={handleDownloadMonthExcel}
              >
                {isDownloadingMonthExcel ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4" />
                )}
                {isDownloadingMonthExcel
                  ? 'Preparing Excel...'
                  : 'Download Monthly Excel'}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isDownloadingMonthPdf || entries.length === 0}
                onClick={handleDownloadMonthSlips}
              >
                {isDownloadingMonthPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {isDownloadingMonthPdf
                  ? 'Preparing PDF...'
                  : 'Download Month Slips PDF'}
              </Button>
            </div>
          )}
        </div>

        <DataTable
          columns={columns}
          rows={entries}
          page={page}
          pageSize={pageSize}
          isLoading={isFetching}
          loadingText="Calculating salaries from attendance..."
          errorMessage={
            error?.data?.message ||
            (error ? 'Unable to calculate salary count.' : '')
          }
          onRetry={refetch}
          emptyText="No active salary structures match the current filters."
          getRowKey={(item) => item.salaryId}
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
          selectId="salary-calc-page-size"
        />
      </div>

      <SalarySlipPreviewModal
        target={slipTarget}
        onClose={() => setSlipTarget(null)}
        onDownloadPdf={handleDownloadSinglePdf}
        isDownloading={
          Boolean(slipTarget) &&
          downloadingKey === `${slipTarget.employeeId}-${slipTarget.salaryMonth}`
        }
      />
    </div>
  );
}
