import { useState } from 'react';
import { toast } from 'sonner';
import { ACTIONS, SUBJECTS, useAbility } from '@/ability';
import { AlertBanner } from '@/components/ui/alert-banner';
import { confirmDialog } from '@/utils/confirmDialog';
import { useDebouncedValue } from '@/utils/useDebouncedValue';

import { AssignDepartmentEmployeesModal } from './AssignDepartmentEmployeesModal';
import { DepartmentEmployeesView } from './DepartmentEmployeesView';
import { DepartmentFormModal } from './DepartmentFormModal';
import { DepartmentTable } from './DepartmentTable';

import {
  useAssignEmployeesToDepartmentMutation,
  useCreateDepartmentMutation,
  useDeleteDepartmentMutation,
  useGetDepartmentEmployeesQuery,
  useGetDepartmentsQuery,
  useRemoveEmployeeFromDepartmentMutation,
  useUpdateDepartmentMutation,
} from './departmentApi';

import {
  EMPTY_DEPARTMENT_FORM,
  getNextDepartmentCode,
} from './DepartmentSchema';

export function DepartmentsPage() {
  const ability = useAbility();
  const canRead = ability.can(ACTIONS.READ, SUBJECTS.DEPARTMENT);
  const canCreate = ability.can(ACTIONS.CREATE, SUBJECTS.DEPARTMENT);
  const canUpdate = ability.can(ACTIONS.UPDATE, SUBJECTS.DEPARTMENT);
  const canDelete = ability.can(ACTIONS.DELETE, SUBJECTS.DEPARTMENT);
  const canAssign = ability.can(ACTIONS.ASSIGN, SUBJECTS.DEPARTMENT);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [empSearchInput, setEmpSearchInput] = useState('');
  const debouncedEmpSearch = useDebouncedValue(empSearchInput, 300);
  const [empPage, setEmpPage] = useState(1);
  const [empPageSize, setEmpPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [modalInitialData, setModalInitialData] = useState(
    EMPTY_DEPARTMENT_FORM
  );
  const [modalError, setModalError] = useState('');

  const [activeDepartmentId, setActiveDepartmentId] = useState(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);

  const {
    data: departmentsData,
    isFetching: isLoadingDepartments,
    error: departmentsError,
    refetch: refetchDepartments,
  } = useGetDepartmentsQuery(
    {
      search: debouncedSearch,
      page,
      limit: pageSize,
    },
    { skip: !canRead }
  );

  const {
    data: drilldownData,
    isFetching: isLoadingEmployees,
    error: drilldownError,
    refetch: refetchDepartmentEmployees,
  } = useGetDepartmentEmployeesQuery(
    {
      departmentId: activeDepartmentId,
      search: debouncedEmpSearch,
      page: empPage,
      limit: empPageSize,
    },
    { skip: !canRead || !activeDepartmentId }
  );

  const [createDepartment, { isLoading: isCreating }] =
    useCreateDepartmentMutation();
  const [updateDepartment, { isLoading: isUpdating }] =
    useUpdateDepartmentMutation();
  const [deleteDepartment] = useDeleteDepartmentMutation();
  const [assignEmployees, { isLoading: isAssigning }] =
    useAssignEmployeesToDepartmentMutation();
  const [removeEmployee] = useRemoveEmployeeFromDepartmentMutation();

  const departments = departmentsData?.departments || [];
  const pagination = departmentsData?.pagination || {
    total: departments.length,
    page,
    limit: pageSize,
    totalPages: 1,
  };

  const stats = departmentsData?.stats || {
    total: departments.length,
    active: departments.filter((d) => d.status === 'Active').length,
    totalAssigned: departments.reduce(
      (total, department) => total + Number(department.employeeCount || 0),
      0
    ),
  };

  const selectedDeptFromList = activeDepartmentId
    ? departments.find((d) => String(d.id) === String(activeDepartmentId)) ||
      null
    : null;
  const matchedDrilldown =
    activeDepartmentId &&
    String(drilldownData?.Department?.id) === String(activeDepartmentId)
      ? drilldownData
      : null;
  const activeDepartment = activeDepartmentId
    ? matchedDrilldown?.Department || selectedDeptFromList
    : null;
  const assignedEmployees = matchedDrilldown?.employees || [];
  const assignedPagination = matchedDrilldown?.pagination || {
    total: assignedEmployees.length,
    page: empPage,
    limit: empPageSize,
    totalPages: 1,
  };

  const isSaving = isCreating || isUpdating;

  const openAddModal = () => {
    if (!canCreate) {
      toast.error('You do not have permission to create departments.');
      return;
    }
    setEditingId(null);
    setModalInitialData({
      ...EMPTY_DEPARTMENT_FORM,
      DepartmentCode: getNextDepartmentCode(departments),
    });
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (department) => {
    if (!canUpdate) {
      toast.error('You do not have permission to update departments.');
      return;
    }
    setEditingId(department.id);
    setModalInitialData({ ...department });
    setModalError('');
    setModalOpen(true);
  };

  const handleSaveDepartment = async (formData) => {
    if (editingId ? !canUpdate : !canCreate) {
      toast.error('You do not have permission to save this department.');
      return;
    }
    setModalError('');

    try {
      const res = editingId
        ? await updateDepartment({
            id: editingId,
            ...formData,
          }).unwrap()
        : await createDepartment(formData).unwrap();

      setModalOpen(false);
      toast.success(res.message || 'Department saved successfully.');
    } catch (err) {
      const msg = err?.data?.message || 'Unable to save department.';
      setModalError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (department) => {
    if (!canDelete) {
      toast.error('You do not have permission to delete departments.');
      return;
    }
    const ok = await confirmDialog({
      title: 'Delete Department',
      message: `Delete department "${department.DepartmentCode} - ${department.DepartmentName}"?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });

    if (!ok) return;

    try {
      await deleteDepartment(department.id).unwrap();
      toast.success(`Deleted department ${department.DepartmentName}.`);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete department.');
    }
  };

  const handleAssignSubmit = async (selectedIds) => {
    if (!canAssign) {
      toast.error('You do not have permission to assign employees.');
      return;
    }
    if (!activeDepartment || selectedIds.length === 0) return;
    try {
      const res = await assignEmployees({
        departmentId: activeDepartment.id,
        employeeIds: selectedIds,
      }).unwrap();
      setAssignModalOpen(false);
      toast.success(res.message || 'Employees assigned to department.');
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to assign employees.');
    }
  };

  const handleRemoveAssignedEmployee = async (emp) => {
    if (!canAssign) {
      toast.error('You do not have permission to remove employees.');
      return;
    }
    if (!activeDepartment) return;
    const ok = await confirmDialog({
      title: 'Remove Employee',
      message: `Remove "${emp.employeeCode} - ${emp.name}" from ${activeDepartment.DepartmentName}?`,
      confirmLabel: 'Remove',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await removeEmployee({
        departmentId: activeDepartment.id,
        employeeId: emp.id,
      }).unwrap();
      toast.success(`Removed ${emp.name} from ${activeDepartment.DepartmentName}.`);
    } catch (err) {
      toast.error(
        err?.data?.message || 'Unable to remove employee from department.'
      );
    }
  };

  if (!canRead) {
    return (
      <AlertBanner
        type="error"
        message="You do not have permission to view Department Master."
      />
    );
  }

  return (
    <div className="space-y-5">
      {activeDepartment ? (
        <DepartmentEmployeesView
          department={activeDepartment}
          employees={assignedEmployees}
          pagination={assignedPagination}
          page={empPage}
          pageSize={empPageSize}
          searchQuery={empSearchInput}
          isLoading={isLoadingEmployees}
          canAssign={canAssign}
          errorMessage={
            drilldownError?.data?.message ||
            (drilldownError ? 'Failed to load department employees.' : '')
          }
          onRetry={refetchDepartmentEmployees}
          onSearchChange={(val) => {
            setEmpSearchInput(val);
            setEmpPage(1);
          }}
          onPageChange={setEmpPage}
          onPageSizeChange={(nextLimit) => {
            setEmpPageSize(nextLimit);
            setEmpPage(1);
          }}
          onBack={() => {
            setActiveDepartmentId(null);
            setEmpSearchInput('');
            setEmpPage(1);
          }}
          onOpenAssignModal={() => {
            if (!canAssign) {
              toast.error('You do not have permission to assign employees.');
              return;
            }
            setAssignModalOpen(true);
          }}
          onRemoveEmployee={handleRemoveAssignedEmployee}
        />
      ) : (
        <DepartmentTable
          departments={departments}
          stats={stats}
          pagination={pagination}
          page={page}
          pageSize={pageSize}
          isLoading={isLoadingDepartments}
          canCreate={canCreate}
          canUpdate={canUpdate}
          canDelete={canDelete}
          errorMessage={
            departmentsError?.data?.message ||
            (departmentsError ? 'Failed to load departments.' : '')
          }
          onRetry={refetchDepartments}
          searchQuery={searchInput}
          onSearchChange={(val) => {
            setSearchInput(val);
            setPage(1);
          }}
          onSearchSubmit={(e) => {
            e.preventDefault();
          }}
          onPageChange={setPage}
          onPageSizeChange={(nextLimit) => {
            setPageSize(nextLimit);
            setPage(1);
          }}
          onOpenAdd={openAddModal}
          onOpenEdit={openEditModal}
          onDelete={handleDelete}
          onOpenEmployees={(item) => {
            setEmpSearchInput('');
            setEmpPage(1);
            setActiveDepartmentId(item.id);
          }}
        />
      )}

      <AssignDepartmentEmployeesModal
        key={activeDepartment?.id || 'assign-dept-idle'}
        open={assignModalOpen && Boolean(activeDepartment)}
        department={activeDepartment}
        isAssigning={isAssigning}
        onAssign={handleAssignSubmit}
        onClose={() => setAssignModalOpen(false)}
      />

      <DepartmentFormModal
        open={modalOpen}
        isEditing={Boolean(editingId)}
        initialData={modalInitialData}
        isSaving={isSaving}
        serverError={modalError}
        onClearServerError={() => setModalError('')}
        onSubmit={handleSaveDepartment}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
