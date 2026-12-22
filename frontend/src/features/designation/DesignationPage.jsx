
import { useState } from 'react';
import { toast } from 'sonner';
import { confirmDialog } from '@/utils/confirmDialog';
import { AssignedEmployeesView } from '@/components/shared/AssignedEmployeesView';
import { AssignExistingEmployeesModal } from '@/components/shared/AssignExistingEmployeesModal';
import { useDebouncedValue } from '@/utils/useDebouncedValue';

import { DesignationFormModal } from './DesignationFormModal';
import { DesignationTable } from './DesignationTable';

import {
  useAssignEmployeesToDesignationMutation,
  useCreateDesignationMutation,
  useDeleteDesignationMutation,
  useGetDesignationEmployeesQuery,
  useGetDesignationsQuery,
  useRemoveEmployeeFromDesignationMutation,
  useUpdateDesignationMutation,
} from './designationApi';

import {
  EMPTY_DESIGNATION_FORM,
  getNextDesignationCode,
} from './DesignationSchema';

export function DesignationsPage() {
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
    EMPTY_DESIGNATION_FORM
  );
  const [modalError, setModalError] = useState('');

  const [activeDesignationId, setActiveDesignationId] = useState(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);

  const {
    data: designationsData,
    isFetching: isLoadingDesignations,
    error: designationsError,
    refetch: refetchDesignations,
  } = useGetDesignationsQuery({
    search: debouncedSearch,
    page,
    limit: pageSize,
  });

  const {
    data: drilldownData,
    isFetching: isLoadingEmployees,
    error: drilldownError,
    refetch: refetchDesignationEmployees,
  } = useGetDesignationEmployeesQuery(
    {
      designationId: activeDesignationId,
      search: debouncedEmpSearch,
      page: empPage,
      limit: empPageSize,
    },
    { skip: !activeDesignationId }
  );

  const [createDesignation, { isLoading: isCreating }] =
    useCreateDesignationMutation();

  const [updateDesignation, { isLoading: isUpdating }] =
    useUpdateDesignationMutation();

  const [deleteDesignation] = useDeleteDesignationMutation();
  const [assignEmployees, { isLoading: isAssigning }] =
    useAssignEmployeesToDesignationMutation();
  const [removeEmployee] = useRemoveEmployeeFromDesignationMutation();

  const designations = designationsData?.designations || [];
  const pagination = designationsData?.pagination || {
    total: designations.length,
    page,
    limit: pageSize,
    totalPages: 1,
  };

  const stats = designationsData?.stats || {
    total: designations.length,
    active: designations.filter((d) => d.status === 'Active').length,
    totalAssigned: designations.reduce(
      (total, designation) => total + Number(designation.employeeCount || 0),
      0
    ),
  };

  const selectedDesigFromList = activeDesignationId
    ? designations.find((d) => String(d.id) === String(activeDesignationId)) ||
      null
    : null;
  const matchedDrilldown =
    activeDesignationId &&
    String(drilldownData?.Designation?.id) === String(activeDesignationId)
      ? drilldownData
      : null;
  const activeDesignation = activeDesignationId
    ? matchedDrilldown?.Designation || selectedDesigFromList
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
    setEditingId(null);

    setModalInitialData({
      ...EMPTY_DESIGNATION_FORM,
      DesignationCode: getNextDesignationCode(designations),
    });

    setModalError('');
    setModalOpen(true);
  };
  const openEditModal = (designation) => {
    setEditingId(designation.id);
    setModalInitialData({ ...designation });
    setModalError('');
    setModalOpen(true);
  };

  const handleSaveDesignation = async (formData) => {
    setModalError('');

    try {
      const res = editingId
        ? await updateDesignation({
            id: editingId,
            ...formData,
          }).unwrap()
        : await createDesignation(formData).unwrap();

      setModalOpen(false);
      toast.success(res.message || 'Designation saved successfully.');
    } catch (err) {
      const msg = err?.data?.message || 'Unable to save designation.';
      setModalError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (designation) => {
    const ok = await confirmDialog({
      title: 'Delete Designation',
      message: `Delete designation "${designation.DesignationCode} - ${designation.DesignationName}"?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });

    if (!ok) return;

    try {
      await deleteDesignation(designation.id).unwrap();

      toast.success(`Deleted designation ${designation.DesignationName}.`);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete designation.');
    }
  };

  const handleAssignSubmit = async (selectedIds) => {
    if (!activeDesignation || selectedIds.length === 0) return;
    try {
      const res = await assignEmployees({
        designationId: activeDesignation.id,
        employeeIds: selectedIds,
      }).unwrap();
      setAssignModalOpen(false);
      toast.success(res.message || 'Employees assigned to designation.');
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to assign employees.');
    }
  };

  const handleRemoveAssignedEmployee = async (emp) => {
    if (!activeDesignation) return;
    const ok = await confirmDialog({
      title: 'Remove Employee',
      message: `Remove "${emp.employeeCode} - ${emp.name}" from ${activeDesignation.DesignationName}?`,
      confirmLabel: 'Remove',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await removeEmployee({
        designationId: activeDesignation.id,
        employeeId: emp.id,
      }).unwrap();
      toast.success(
        `Removed ${emp.name} from ${activeDesignation.DesignationName}.`
      );
    } catch (err) {
      toast.error(
        err?.data?.message || 'Unable to remove employee from designation.'
      );
    }
  };

  return (
    <div className="space-y-5">
      {activeDesignation ? (
        <AssignedEmployeesView
          entityName={activeDesignation.DesignationName}
          entityCode={activeDesignation.DesignationCode}
          entityStatus={activeDesignation.status}
          employeeCount={activeDesignation.employeeCount}
          backLabel="Back to Designations"
          secondaryColumnHeader="Department"
          renderSecondaryColumn={(emp) => emp.departmentName || '—'}
          selectId="designation-emp-page-size"
          emptyText='No employees assigned to this designation yet. Click "Assign Existing Employees".'
          employees={assignedEmployees}
          pagination={assignedPagination}
          page={empPage}
          pageSize={empPageSize}
          searchQuery={empSearchInput}
          isLoading={isLoadingEmployees}
          errorMessage={
            drilldownError?.data?.message ||
            (drilldownError ? 'Failed to load designation employees.' : '')
          }
          onRetry={refetchDesignationEmployees}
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
            setActiveDesignationId(null);
            setEmpSearchInput('');
            setEmpPage(1);
          }}
          onOpenAssignModal={() => setAssignModalOpen(true)}
          onRemoveEmployee={handleRemoveAssignedEmployee}
        />
      ) : (
        <DesignationTable
          designations={designations}
          stats={stats}
          pagination={pagination}
          page={page}
          pageSize={pageSize}
          isLoading={isLoadingDesignations}
          errorMessage={
            designationsError?.data?.message ||
            (designationsError ? 'Failed to load designations.' : '')
          }
          onRetry={refetchDesignations}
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
            setActiveDesignationId(item.id);
          }}
        />
      )}

      <AssignExistingEmployeesModal
        key={activeDesignation?.id || 'assign-desig-idle'}
        open={assignModalOpen && Boolean(activeDesignation)}
        title={`Assign Employees to ${activeDesignation?.DesignationName || ''}`}
        subtitle="Selected employees will be updated with this designation."
        titleId="assign-desig-emp-title"
        searchInputId="assign-desig-emp-search"
        formId="assign-desig-employees-form"
        isAlreadyAssigned={(emp) =>
          String(emp.designationId) === String(activeDesignation?.id)
        }
        getCurrentLabel={(emp) => emp.designationName}
        isAssigning={isAssigning}
        onAssign={handleAssignSubmit}
        onClose={() => setAssignModalOpen(false)}
      />

      <DesignationFormModal
        open={modalOpen}
        isEditing={Boolean(editingId)}
        initialData={modalInitialData}
        isSaving={isSaving}
        serverError={modalError}
        onClearServerError={() => setModalError('')}
        onSubmit={handleSaveDesignation}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
