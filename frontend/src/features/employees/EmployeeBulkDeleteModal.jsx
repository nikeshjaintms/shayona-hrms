import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';

export function EmployeeBulkDeleteModal({
  open,
  employees,
  selectedBulkIds,
  isDeleting,
  onToggleBulkId,
  onConfirm,
  onClose,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Delete Selected Employees"
      titleId="bulk-delete-title"
      maxWidthClass="max-w-md"
      footer={
        <>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={selectedBulkIds.length === 0 || isDeleting}
            onClick={onConfirm}
            className="bg-brand-magenta text-white hover:bg-brand-magenta/90"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {isDeleting
              ? 'Deleting...'
              : `Delete (${selectedBulkIds.length})`}
          </Button>
        </>
      }
    >
      <div className="max-h-72 space-y-2 overflow-y-auto p-5">
        <p className="mb-2 text-xs text-muted-foreground">
          Confirm the employee records you want to permanently remove:
        </p>
        {employees
          .filter((emp) => selectedBulkIds.includes(emp.id))
          .map((emp) => (
            <label
              key={emp.id}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-border px-3 py-2 text-sm hover:bg-[#f8fcfe]"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={selectedBulkIds.includes(emp.id)}
                  onChange={() => onToggleBulkId(emp.id)}
                  className="h-4 w-4 accent-primary"
                />
                <span className="font-mono text-xs font-semibold text-brand-cyan-dark">
                  {emp.employeeCode}
                </span>
                <span className="font-medium text-foreground">{emp.name}</span>
              </span>
              <span className="text-xs text-muted-foreground">
                {emp.departmentName}
              </span>
            </label>
          ))}
      </div>
    </Modal>
  );
}
