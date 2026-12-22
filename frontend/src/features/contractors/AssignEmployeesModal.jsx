import { useState } from 'react';
import { Loader2, Search, UserPlus } from 'lucide-react';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import { useGetAssignableEmployeesQuery } from './contractorApi';

export function AssignEmployeesModal({
  open,
  contractor,
  isAssigning,
  onAssign,
  onClose,
}) {
  const [assignSearch, setAssignSearch] = useState('');
  const debouncedAssignSearch = useDebouncedValue(assignSearch, 300);
  const [selectedIds, setSelectedIds] = useState([]);

  const {
    data,
    isLoading,
    error,
    refetch,
  } = useGetAssignableEmployeesQuery(debouncedAssignSearch, {
    skip: !open || !contractor,
  });

  const allEmployees = data?.employees || [];
  const assignableEmployees = contractor
    ? allEmployees.filter(
        (emp) => String(emp.contractorId) !== String(contractor.id)
      )
    : [];

  const handleRequestClose = async () => {
    if (isAssigning) return;
    if (
      !(await confirmDiscardChanges(
        selectedIds.length > 0,
        'Discard selected employees and close?'
      ))
    ) {
      return;
    }
    setSelectedIds([]);
    setAssignSearch('');
    onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedIds.length > 0) {
      await onAssign(selectedIds);
      setSelectedIds([]);
      setAssignSearch('');
    }
  };

  return (
    <Modal
      open={open && Boolean(contractor)}
      onClose={handleRequestClose}
      title={`Assign Employees to ${contractor?.contractorName || ''}`}
      subtitle="Selected employees will be linked to this contractor (Category: Contractor)."
      titleId="assign-emp-title"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRequestClose}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="assign-employees-form"
            size="sm"
            disabled={selectedIds.length === 0 || isAssigning}
          >
            <UserPlus className="h-3.5 w-3.5" />
            {isAssigning ? 'Assigning...' : `Assign (${selectedIds.length})`}
          </Button>
        </>
      }
    >
      <form
        id="assign-employees-form"
        onSubmit={handleSubmit}
        className="space-y-3 p-5"
      >
        <div className="relative">
          <label htmlFor="assign-emp-search" className="sr-only">
            Search employees to assign
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="assign-emp-search"
            type="search"
            value={assignSearch}
            onChange={(e) => setAssignSearch(e.target.value)}
            placeholder="Search employee code or name..."
            className="pl-9"
          />
        </div>

        {error && (
          <div className="space-y-2">
            <AlertBanner
              type="error"
              message={
                error?.data?.message || 'Unable to load employees list.'
              }
            />
            <Button type="button" variant="outline" size="sm" onClick={refetch}>
              Retry
            </Button>
          </div>
        )}

        <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              <span>Loading employees...</span>
            </div>
          ) : assignableEmployees.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No other employees available to assign.
            </p>
          ) : (
            assignableEmployees.map((emp) => {
              const checked = selectedIds.includes(emp.id);
              return (
                <label
                  key={emp.id}
                  className="flex cursor-pointer items-center justify-between rounded-lg border border-border px-3 py-2 text-xs hover:bg-[#f8fcfe]"
                >
                  <span className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(emp.id)
                            ? prev.filter((id) => id !== emp.id)
                            : [...prev, emp.id]
                        )
                      }
                      className="h-4 w-4 accent-primary"
                    />
                    <span className="font-mono font-semibold text-brand-cyan-dark">
                      {emp.employeeCode}
                    </span>
                    <span className="font-semibold text-foreground">
                      {emp.name}
                    </span>
                  </span>
                  <span className="text-muted-foreground">
                    {emp.departmentName}
                    {emp.contractorName ? ` (${emp.contractorName})` : ''}
                  </span>
                </label>
              );
            })
          )}
        </div>
      </form>
    </Modal>
  );
}
