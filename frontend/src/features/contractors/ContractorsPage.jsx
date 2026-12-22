import { useState } from 'react';
import { toast } from 'sonner';
import { confirmDialog } from '@/utils/confirmDialog';
import { CONTRACTOR_STATUS } from '@/constants/appConstants';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import { AssignEmployeesModal } from './AssignEmployeesModal';
import { ContractorEmployeesView } from './ContractorEmployeesView';
import { ContractorFormModal } from './ContractorFormModal';
import { ContractorTable } from './ContractorTable';
import {
  useAssignEmployeesToContractorMutation,
  useCreateContractorMutation,
  useDeleteContractorMutation,
  useGetContractorEmployeesQuery,
  useGetContractorsQuery,
  useRemoveEmployeeFromContractorMutation,
  useUpdateContractorMutation,
} from './contractorApi';
import {
  EMPTY_CONTRACTOR_FORM,
  getNextContractorCode,
} from './contractorSchema';

export function ContractorsPage({ onAddEmployeeForContractor }) {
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
    EMPTY_CONTRACTOR_FORM
  );
  const [modalError, setModalError] = useState('');

  const [activeContractorId, setActiveContractorId] = useState(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);

  const {
    data: contractorsData,
    isFetching: isLoadingContractors,
    error: contractorsError,
    refetch: refetchContractors,
  } = useGetContractorsQuery({
    search: debouncedSearch,
    page,
    limit: pageSize,
  });

  const {
    data: drilldownData,
    isFetching: isLoadingEmployees,
    error: drilldownError,
    refetch: refetchContractorEmployees,
  } = useGetContractorEmployeesQuery(
    {
      contractorId: activeContractorId,
      search: debouncedEmpSearch,
      page: empPage,
      limit: empPageSize,
    },
    {
      skip: !activeContractorId,
    }
  );

  const [createContractor, { isLoading: isCreating }] =
    useCreateContractorMutation();
  const [updateContractor, { isLoading: isUpdating }] =
    useUpdateContractorMutation();
  const [deleteContractor] = useDeleteContractorMutation();
  const [assignEmployees, { isLoading: isAssigning }] =
    useAssignEmployeesToContractorMutation();
  const [removeEmployee] = useRemoveEmployeeFromContractorMutation();

  const contractors = contractorsData?.contractors || [];
  const pagination = contractorsData?.pagination || {
    total: contractors.length,
    page,
    limit: pageSize,
    totalPages: 1,
  };
  const stats = contractorsData?.stats || {
    total: contractors.length,
    active: contractors.filter((c) => c.status === CONTRACTOR_STATUS.ACTIVE)
      .length,
    totalAssigned: contractors.reduce(
      (sum, c) => sum + (c.employeeCount || 0),
      0
    ),
  };

  const selectedContractorFromList = activeContractorId
    ? contractors.find((c) => String(c.id) === String(activeContractorId)) ||
      null
    : null;
  const matchedDrilldown =
    activeContractorId &&
    String(drilldownData?.contractor?.id) === String(activeContractorId)
      ? drilldownData
      : null;
  const activeContractor = activeContractorId
    ? matchedDrilldown?.contractor || selectedContractorFromList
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
      ...EMPTY_CONTRACTOR_FORM,
      contractorCode: getNextContractorCode(contractors),
    });
    setModalError('');
    setModalOpen(true);
  };

  const openEditModal = (contractor) => {
    setEditingId(contractor.id);
    setModalInitialData({ ...contractor });
    setModalError('');
    setModalOpen(true);
  };

  const handleSaveContractor = async (formData) => {
    setModalError('');
    try {
      const res = editingId
        ? await updateContractor({ id: editingId, ...formData }).unwrap()
        : await createContractor(formData).unwrap();

      setModalOpen(false);
      toast.success(res.message || 'Contractor saved successfully.');
    } catch (err) {
      const msg = err?.data?.message || 'Unable to save contractor.';
      setModalError(msg);
      toast.error(msg);
    }
  };

  const handleDelete = async (contractor) => {
    const ok = await confirmDialog({
      title: 'Delete Contractor',
      message: `Delete contractor "${contractor.contractorCode} - ${contractor.contractorName}"?`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await deleteContractor(contractor.id).unwrap();
      toast.success(`Deleted contractor ${contractor.contractorName}.`);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete contractor.');
    }
  };

  const handleAssignSubmit = async (selectedIds) => {
    if (!activeContractor || selectedIds.length === 0) return;

    try {
      const res = await assignEmployees({
        contractorId: activeContractor.id,
        employeeIds: selectedIds,
      }).unwrap();
      setAssignModalOpen(false);
      toast.success(res.message || 'Employees assigned to contractor.');
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to assign employees.');
    }
  };

  const handleRemoveAssignedEmployee = async (emp) => {
    if (!activeContractor) return;
    const ok = await confirmDialog({
      title: 'Remove Employee',
      message: `Remove "${emp.employeeCode} - ${emp.name}" from ${activeContractor.contractorName}?`,
      confirmLabel: 'Remove',
      variant: 'danger',
    });
    if (!ok) return;

    try {
      await removeEmployee({
        contractorId: activeContractor.id,
        employeeId: emp.id,
      }).unwrap();
      toast.success(`Removed ${emp.name} from ${activeContractor.contractorName}.`);
    } catch (err) {
      toast.error(
        err?.data?.message || 'Unable to remove employee from contractor.'
      );
    }
  };

  return (
    <div className="space-y-5">
      {activeContractor ? (
        <ContractorEmployeesView
          contractor={activeContractor}
          employees={assignedEmployees}
          pagination={assignedPagination}
          page={empPage}
          pageSize={empPageSize}
          searchQuery={empSearchInput}
          isLoading={isLoadingEmployees}
          errorMessage={
            drilldownError?.data?.message ||
            (drilldownError ? 'Failed to load contractor employees.' : '')
          }
          onRetry={refetchContractorEmployees}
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
            setActiveContractorId(null);
            setEmpSearchInput('');
            setEmpPage(1);
          }}
          onOpenAssignModal={() => setAssignModalOpen(true)}
          onAddNewEmployee={onAddEmployeeForContractor}
          onRemoveEmployee={handleRemoveAssignedEmployee}
        />
      ) : (
        <ContractorTable
          contractors={contractors}
          stats={stats}
          pagination={pagination}
          page={page}
          pageSize={pageSize}
          isLoading={isLoadingContractors}
          errorMessage={
            contractorsError?.data?.message ||
            (contractorsError ? 'Failed to load contractors.' : '')
          }
          onRetry={refetchContractors}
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
            setActiveContractorId(item.id);
          }}
        />
      )}

      <AssignEmployeesModal
        key={activeContractor?.id || 'assign-idle'}
        open={assignModalOpen && Boolean(activeContractor)}
        contractor={activeContractor}
        isAssigning={isAssigning}
        onAssign={handleAssignSubmit}
        onClose={() => setAssignModalOpen(false)}
      />

      <ContractorFormModal
        open={modalOpen}
        isEditing={Boolean(editingId)}
        initialData={modalInitialData}
        isSaving={isSaving}
        serverError={modalError}
        onClearServerError={() => setModalError('')}
        onSubmit={handleSaveContractor}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
