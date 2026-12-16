
import { useState } from 'react';
import { toast } from 'sonner';
import { useDebouncedValue } from '@/utils/useDebouncedValue';

import { DepartmentFormModal } from './DepartmentFormModal';
import { DepartmentTable } from './DepartmentTable';

import {
  useCreateDepartmentMutation,
  useDeleteDepartmentMutation,
  useGetDepartmentsQuery,
  useUpdateDepartmentMutation,
} from './departmentApi';

import {
  EMPTY_DEPARTMENT_FORM,
  getNextDepartmentCode,
} from './DepartmentSchema';

export function DepartmentsPage() {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [modalInitialData, setModalInitialData] = useState(
    EMPTY_DEPARTMENT_FORM
  );
  const [modalError, setModalError] = useState('');

  const {
    data: departmentsData,
    isFetching: isLoadingDepartments,
    error: departmentsError,
    refetch: refetchDepartments,
  } = useGetDepartmentsQuery({
    search: debouncedSearch,
    page,
    limit: pageSize,
  });

  const [createDepartment, { isLoading: isCreating }] =
    useCreateDepartmentMutation();

  const [updateDepartment, { isLoading: isUpdating }] =
    useUpdateDepartmentMutation();

  const [deleteDepartment] = useDeleteDepartmentMutation();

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

  const isSaving = isCreating || isUpdating;
const openAddModal = () => {
  setEditingId(null);

  setModalInitialData({
    ...EMPTY_DEPARTMENT_FORM,
    DepartmentCode: getNextDepartmentCode(departments),
  });

  setModalError('');
  setModalOpen(true);
};
  const openEditModal = (department) => {
    setEditingId(department.id);
    setModalInitialData({ ...department });
    setModalError('');
    setModalOpen(true);
  };

  const handleSaveDepartment = async (formData) => {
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
  const ok = window.confirm(
    `Delete department "${department.DepartmentCode} - ${department.DepartmentName}"?`
  );

  if (!ok) return;

  try {
    await deleteDepartment(department.id).unwrap();

    toast.success(
      `Deleted department ${department.DepartmentName}.`
    );
  } catch (err) {
    toast.error(
      err?.data?.message || 'Unable to delete department.'
    );
  }
};

  return (
    <div className="space-y-5">
      <DepartmentTable
        departments={departments}
        stats={stats}
        pagination={pagination}
        page={page}
        pageSize={pageSize}
        isLoading={isLoadingDepartments}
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
