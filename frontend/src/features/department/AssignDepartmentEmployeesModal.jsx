import { AssignExistingEmployeesModal } from '@/components/shared/AssignExistingEmployeesModal';

export function AssignDepartmentEmployeesModal({
  open,
  department,
  isAssigning,
  onAssign,
  onClose,
}) {
  return (
    <AssignExistingEmployeesModal
      open={open && Boolean(department)}
      title={`Assign Employees to ${department?.DepartmentName || ''}`}
      subtitle="Selected employees will be moved to this department."
      titleId="assign-dept-emp-title"
      searchInputId="assign-dept-emp-search"
      formId="assign-dept-employees-form"
      isAlreadyAssigned={(emp) =>
        String(emp.departmentId) === String(department?.id)
      }
      getCurrentLabel={(emp) => emp.departmentName}
      isAssigning={isAssigning}
      onAssign={onAssign}
      onClose={onClose}
    />
  );
}
