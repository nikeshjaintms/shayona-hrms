import { Download, Loader2, Printer } from 'lucide-react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { SalarySlipDocument } from './SalarySlipDocument';
import { useGetSalarySlipQuery } from './salaryApi';

export function SalarySlipPreviewModal({
  target,
  onClose,
  onDownloadPdf,
  isDownloading = false,
}) {
  const { data, isFetching, error } = useGetSalarySlipQuery(
    {
      employeeId: target?.employeeId || '',
      month: target?.salaryMonth || '',
    },
    { skip: !target }
  );

  const slip = data?.slip || null;

  return (
    <Modal
      open={Boolean(target)}
      onClose={onClose}
      title="Salary Slip"
      subtitle={
        target
          ? `${target.employeeCode} - ${target.employeeName} (${target.salaryMonth})`
          : ''
      }
      titleId="salary-slip-modal-title"
      maxWidthClass="max-w-3xl"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!slip}
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!slip || isDownloading}
            onClick={() => target && onDownloadPdf?.(target)}
          >
            {isDownloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            {isDownloading ? 'Downloading...' : 'Download PDF'}
          </Button>
        </>
      }
    >
      <div className="max-h-[75vh] overflow-y-auto p-5">
        {isFetching ? (
          <div className="flex items-center justify-center p-10 text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" />
            Loading salary slip...
          </div>
        ) : error ? (
          <AlertBanner
            type="error"
            message={error?.data?.message || 'Unable to load salary slip.'}
          />
        ) : slip ? (
          <SalarySlipDocument slip={slip} />
        ) : null}
      </div>
    </Modal>
  );
}
