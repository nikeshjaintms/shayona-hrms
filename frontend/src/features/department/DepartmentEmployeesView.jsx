import { AssignedEmployeesView } from '@/components/shared/AssignedEmployeesView';

export function DepartmentEmployeesView({ department, ...rest }) {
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
      emptyText='No employees assigned to this department yet. Click "Assign Existing Employees".'
      {...rest}
    />
  );
}
