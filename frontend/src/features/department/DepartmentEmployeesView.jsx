import { AssignedEmployeesView } from '@/components/shared/AssignedEmployeesView';

export function DepartmentEmployeesView({
  department,
  canAssign = false,
  ...rest
}) {
  return (
    <AssignedEmployeesView
      entityName={department.DepartmentName}
      entityCode={department.DepartmentCode}
      entityStatus={department.status}
      employeeCount={department.employeeCount}
      backLabel="Back to Departments"
      secondaryColumnHeader="Designation"
      renderSecondaryColumn={(emp) => emp.designationName || '—'}
      selectId="department-emp-page-size"
      canAssign={canAssign}
      canRemove={canAssign}
      emptyText={
        canAssign
          ? 'No employees assigned to this department yet. Click "Assign Existing Employees".'
          : 'No employees assigned to this department yet.'
      }
      {...rest}
    />
  );
}
