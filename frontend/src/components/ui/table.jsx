import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

export function DataTable({
  columns,
  rows,
  page = 1,
  pageSize = 10,
  getRowKey = (row) => row.id,
  isLoading = false,
  loadingText = 'Loading records...',
  errorMessage = '',
  onRetry,
  emptyText = 'No records found.',
  tableClassName = '',
  headerRowClassName = '',
  rowClassName = '',
}) {
  const serialNumberOffset = (Math.max(1, Number(page) || 1) - 1) * Number(pageSize || 10);
  const tableColumns = [
    {
      key: 'serialNumber',
      header: 'Sr. No.',
      headerClassName: 'w-14 sm:w-20',
      cellClassName: 'w-14 sm:w-20 font-medium text-muted-foreground',
      render: (_row, index) => serialNumberOffset + index + 1,
    },
    ...columns,
  ];
  const colSpan = tableColumns.length;

  return (
    <div className="w-full min-w-0 overflow-x-auto">
      <table
        className={cn(
          'w-full border-collapse text-left text-sm',
          tableClassName
        )}
      >
        <thead>
          <tr
            className={cn(
              'border-b border-border bg-[#f4f9fc] text-xs font-semibold tracking-wide text-muted-foreground uppercase',
              headerRowClassName
            )}
          >
            {tableColumns.map((col) => (
              <th key={col.key} className={cn('px-4 py-3', col.headerClassName)}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {isLoading ? (
            <tr>
              <td
                colSpan={colSpan}
                className="px-4 py-10 text-center text-muted-foreground"
              >
                <div className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>{loadingText}</span>
                </div>
              </td>
            </tr>
          ) : errorMessage ? (
            <tr>
              <td
                colSpan={colSpan}
                className="px-4 py-10 text-center text-brand-magenta"
              >
                <div className="inline-flex flex-col items-center gap-2">
                  <div className="inline-flex items-center gap-2 text-sm font-medium">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                  {onRetry && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={onRetry}
                    >
                      Try again
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ) : rows.length === 0 ? (
            <tr>
              <td
                colSpan={colSpan}
                className="px-4 py-10 text-center text-muted-foreground"
              >
                {emptyText}
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => (
              <tr
                key={getRowKey(row, idx)}
                className={cn(
                  'transition-colors hover:bg-[#f8fcfe]',
                  rowClassName
                )}
              >
                {tableColumns.map((col) => (
                  <td key={col.key} className={cn('px-4 py-3', col.cellClassName)}>
                    {col.render(row, idx)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function DataTablePagination({
  page = 1,
  pageSize = 10,
  total = 0,
  totalPages = 1,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50],
  selectId = 'datatable-page-size',
  itemLabel = 'matching',
}) {
  const safeTotalPages = Math.max(1, Number(totalPages) || 1);
  const safePage = Math.min(Math.max(1, Number(page) || 1), safeTotalPages);

  return (
    <div className="flex flex-col items-center justify-between gap-2.5 rounded-b-2xl border-t border-border bg-[#fcfdff] px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:gap-3 sm:px-6">
      <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
        <label htmlFor={selectId}>Rows per page</label>
        <select
          id={selectId}
          aria-label="Rows per page"
          value={pageSize}
          onChange={(e) => onPageSizeChange?.(Number(e.target.value))}
          className="h-7 rounded-full border border-border bg-card px-2.5 text-xs font-semibold text-foreground"
        >
          {pageSizeOptions.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
        <span>
          ({total || 0} {itemLabel})
        </span>
      </div>

      <div className="flex items-center gap-2">
        <span>
          Page {safePage} of {safeTotalPages}
        </span>
        <div className="inline-flex items-center gap-1">
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={safePage <= 1}
            onClick={() => onPageChange?.(1)}
            aria-label="First page"
            className="h-7 w-7 rounded-full"
          >
            <ChevronsLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={safePage <= 1}
            onClick={() => onPageChange?.(Math.max(1, safePage - 1))}
            aria-label="Previous page"
            className="h-7 w-7 rounded-full"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={safePage >= safeTotalPages}
            onClick={() =>
              onPageChange?.(Math.min(safeTotalPages, safePage + 1))
            }
            aria-label="Next page"
            className="h-7 w-7 rounded-full"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            disabled={safePage >= safeTotalPages}
            onClick={() => onPageChange?.(safeTotalPages)}
            aria-label="Last page"
            className="h-7 w-7 rounded-full"
          >
            <ChevronsRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
