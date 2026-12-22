import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Loader2,
  Search,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { confirmDialog } from '@/utils/confirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  useDeleteSalaryTransferMutation,
  useGetSalaryTransfersQuery,
  useTransferMonthlySalariesMutation,
} from './salaryApi';

const currency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function getCurrentMonth() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function SalaryTransferTab({ departmentFilterOptions }) {
  const [fromMonth, setFromMonth] = useState(getCurrentMonth);
  const [toMonth, setToMonth] = useState(getCurrentMonth);
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [slipTarget, setSlipTarget] = useState(null);
  const [downloadingKey, setDownloadingKey] = useState('');
  const [isDownloadingBatch, setIsDownloadingBatch] = useState(false);
  const [isDownloadingExcel, setIsDownloadingExcel] = useState(false);

  const { data, isFetching, error, refetch } = useGetSalaryTransfersQuery({
    fromMonth,
    toMonth,
    department: departmentFilter,
    search: debouncedSearch,
    page,
    limit: pageSize,
  });

  const [transferMonthlySalaries, { isLoading: isTransferring }] =
    useTransferMonthlySalariesMutation();
  const [deleteSalaryTransfer] = useDeleteSalaryTransferMutation();

  const transfers = data?.transfers || [];
  const pagination = data?.pagination || {
    page,
    limit: pageSize,
    totalPages: 1,
    total: transfers.length,
  };
  const summary = data?.summary || {
    totalEmployees: 0,
    totalWorkedHours: 0,
    totalDeductionsAndPf: 0,
    totalNetTransferred: 0,
  };

  const handleOneClickTransfer = async () => {
    try {
      const res = await transferMonthlySalaries({
        fromMonth,
        toMonth,
        department: departmentFilter,
      }).unwrap();
      if (res.transferredCount > 0) {
        toast.success(res.message);
      } else {
        toast.info(res.message);
      }
      setPage(1);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to transfer monthly salary.');
    }
  };

  const handleDeleteTransfer = async (transfer) => {
    const ok = await confirmDialog({
      title: 'Remove Salary Transfer',
      message: `Remove salary transfer for ${transfer.employeeName} (${transfer.salaryMonth})?`,
      confirmLabel: 'Remove',
      variant: 'danger',
    });
    if (!ok) {
      return;
    }
    try {
      await deleteSalaryTransfer(transfer.id).unwrap();
      toast.success('Salary transfer removed.');
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to remove salary transfer.');
    }
  };

  const handleDownloadSlipPdf = async (item) => {
    const key = `${item.employeeId}-${item.salaryMonth}`;
    setDownloadingKey(key);
    try {
      await downloadSalarySlipPdfFile({
        employeeId: item.employeeId,
        month: item.salaryMonth,
        employeeCode: item.employeeCode,
      });
      toast.success('Salary slip PDF downloaded.');
    } catch (err) {
      toast.error(err?.message || 'Unable to download salary slip PDF.');
    } finally {
      setDownloadingKey('');
    }
  };

  const handleDownloadMonthSlips = async () => {
    if (!fromMonth || !toMonth) return;
    setIsDownloadingBatch(true);
    try {
      await downloadMonthlySalarySlipsPdfFile({
        fromMonth,
        toMonth,
        department: departmentFilter,
        search: debouncedSearch,
        source: 'transfers',
      });
      toast.success('Downloaded month-wise salary slips PDF.');
    } catch (err) {
      toast.error(err?.message || 'Unable to download monthly salary slips PDF.');
    } finally {
      setIsDownloadingBatch(false);
    }
  };

  const handleDownloadExcelReport = async () => {
    if (!fromMonth || !toMonth) return;
    setIsDownloadingExcel(true);
    try {
      await downloadMonthlySalaryExcelReportFile({
        fromMonth,
        toMonth,
        department: departmentFilter,
        search: debouncedSearch,
      });
      toast.success('Downloaded monthly Excel report.');
    } catch (err) {
      toast.error(err?.message || 'Unable to download monthly Excel report.');
    } finally {
      setIsDownloadingExcel(false);
    }
  };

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
      key: 'month',
      header: 'Month',
      cellClassName: 'font-mono text-xs font-semibold text-brand-cyan-dark',
      render: (item) => item.salaryMonth,
    },
    {
      key: 'perHourCharge',
      header: 'Per Hour',
      render: (item) => `${currency(item.perHourCharge)} / hr`,
    },
    {
      key: 'hours',
      header: 'Attendance',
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
      key: 'hoursPay',
      header: 'Hours Pay',
      render: (item) => currency(item.hoursPay),
    },
    {
      key: 'additions',
      header: 'Additions',
      render: (item) => currency(item.allowancesAmount),
    },
    {
      key: 'pfAndDeductions',
      header: 'PF & Deductions',
      render: (item) => (
        <div className="text-xs">
          <div>PF: {currency(item.pfAmount)}</div>
          {item.deductionsAmount > 0 && (
            <div className="text-muted-foreground">
              Ded: {currency(item.deductionsAmount)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'netSalary',
      header: 'Net Salary',
      cellClassName: 'font-bold text-secondary',
      render: (item) => currency(item.netSalary),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => (
        <Badge variant="secondary" className="gap-1">
          <CheckCircle2 className="h-3 w-3" />
          {item.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (item) => {
        const key = `${item.employeeId}-${item.salaryMonth}`;
        const isDownloading = downloadingKey === key;
        return (
          <div className="inline-flex items-center justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setSlipTarget(item)}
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
              onClick={() => handleDownloadSlipPdf(item)}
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
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => handleDeleteTransfer(item)}
              aria-label={`Remove transfer for ${item.employeeName}`}
              className="h-8 w-8 text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Transferred Staff</span>
            <Users className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {summary.totalEmployees}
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
            <span>Total PF &amp; Deductions</span>
            <IndianRupee className="h-4 w-4 text-brand-magenta" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {currency(summary.totalDeductionsAndPf)}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Net Transferred</span>
            <CheckCircle2 className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-secondary">
            {currency(summary.totalNetTransferred)}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-t-2xl border-b border-border bg-[#f8fcfe] p-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="salary-transfer-from-month"
              className="flex items-center gap-2 text-xs font-medium text-muted-foreground"
            >
              <span>From Month</span>
              <MonthPicker
                id="salary-transfer-from-month"
                ariaLabel="From Month"
                value={fromMonth}
                onChange={(nextFrom) => {
                  if (nextFrom) {
                    setFromMonth(nextFrom);
                    if (toMonth < nextFrom) setToMonth(nextFrom);
                    setPage(1);
                  }
                }}
                className="w-44"
              />
            </label>

            <label
              htmlFor="salary-transfer-to-month"
              className="flex items-center gap-2 text-xs font-medium text-muted-foreground"
            >
              <span>To Month</span>
              <MonthPicker
                id="salary-transfer-to-month"
                ariaLabel="To Month"
                value={toMonth}
                min={fromMonth}
                onChange={(nextTo) => {
                  if (nextTo) {
                    setToMonth(nextTo);
                    if (fromMonth > nextTo) setFromMonth(nextTo);
                    setPage(1);
                  }
                }}
                className="w-44"
              />
            </label>

            <div className="w-full sm:w-52">
              <SearchableDropdown
                id="salary-transfer-dept-filter"
                ariaLabel="Filter transfers by department"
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
              <label htmlFor="salary-transfer-search" className="sr-only">
                Search salary transfers
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="salary-transfer-search"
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

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDownloadingExcel || !fromMonth || !toMonth}
              onClick={handleDownloadExcelReport}
            >
              {isDownloadingExcel ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" />
              )}
              {isDownloadingExcel ? 'Preparing Excel...' : 'Download Monthly Excel'}
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDownloadingBatch || transfers.length === 0}
              onClick={handleDownloadMonthSlips}
            >
              {isDownloadingBatch ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {isDownloadingBatch ? 'Preparing PDF...' : 'Download Month Slips PDF'}
            </Button>

            <Button
              type="button"
              size="sm"
              disabled={isTransferring || !fromMonth || !toMonth}
              onClick={handleOneClickTransfer}
            >
              {isTransferring ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {isTransferring ? 'Transferring...' : 'Transfer Month Salary'}
            </Button>
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={transfers}
          page={page}
          pageSize={pageSize}
          isLoading={isFetching}
          loadingText="Loading salary transfers..."
          errorMessage={
            error?.data?.message ||
            (error ? 'Unable to load salary transfers.' : '')
          }
          onRetry={refetch}
          emptyText='No salary transfers for this month yet. Click "Transfer Month Salary" to generate from attendance.'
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
          selectId="salary-transfer-page-size"
        />
      </div>

      <SalarySlipPreviewModal
        target={slipTarget}
        onClose={() => setSlipTarget(null)}
        onDownloadPdf={handleDownloadSlipPdf}
        isDownloading={
          Boolean(slipTarget) &&
          downloadingKey === `${slipTarget.employeeId}-${slipTarget.salaryMonth}`
        }
      />
    </div>
  );
}
