import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { EMPLOYEE_STATUS, FORM_MODES } from '@/constants/appConstants';
import { useGetContractorsQuery } from '@/features/contractors/contractorApi';
import { confirmDiscardChanges } from '@/utils/confirmUnsavedChanges';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import { EmployeeBulkDeleteModal } from './EmployeeBulkDeleteModal';
import { EmployeeDirectoryTable } from './EmployeeDirectoryTable';
import { EmployeeFormView } from './EmployeeFormView';
import {
  useBulkDeleteEmployeesMutation,
  useCreateEmployeeMutation,
  useDeleteEmployeeMutation,
  useGetEmployeeByIdQuery,
  useGetEmployeesQuery,
  useImportEmployeesMutation,
  useUpdateEmployeeMutation,
} from './employeeApi';
import {
  downloadEmployeeImportErrors,
  downloadEmployeeUploadTemplate,
  parseEmployeeCsv,
} from './employeeCsv';
import {
  getNextEmployeeDefaults,
  useEmployeeMasterOptions,
} from './employeeOptions';

function createInitialFormState(initialContractor) {
  const defaults = getNextEmployeeDefaults([]);
  if (!initialContractor) return defaults;
  return {
    ...defaults,
    employeeCode: null,
    userId: null,
    categoryId: '03 - CONTRACTOR',
    categoryName: 'CONTRACTOR',
    contractorId: String(initialContractor.id),
    contractorName: initialContractor.contractorName,
  };
}

export function EmployeesPage({
  onOpenContractors,
  initialContractor = null,
  onClearInitialContractor,
  onUnsavedChange,
}) {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState(EMPLOYEE_STATUS.ALL);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [view, setView] = useState(() =>
    initialContractor ? 'master' : 'directory'
  );
  const [formMode, setFormMode] = useState(() =>
    initialContractor ? FORM_MODES.ADD : FORM_MODES.VIEW
  );
  const [selectedId, setSelectedId] = useState(null);
  const [formData, setFormData] = useState(() =>
    createInitialFormState(initialContractor)
  );
  const [hasFormFieldChanges, setHasFormFieldChanges] = useState(false);
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [selectedBulkIds, setSelectedBulkIds] = useState([]);
  const [showBulkModal, setShowBulkModal] = useState(false);

  const csvInputRef = useRef(null);

  const masterOptions = useEmployeeMasterOptions();

  const {
    data: empData,
    isFetching: isLoading,
    error: employeesError,
    refetch: refetchEmployees,
  } = useGetEmployeesQuery({
    search: debouncedSearch,
    status: statusFilter,
    page,
    limit: pageSize,
  });

  const { data: detailData } = useGetEmployeeByIdQuery(selectedId, {
    skip: !selectedId || view !== 'master',
  });

  const { data: contractorData } = useGetContractorsQuery({ activeOnly: true });

  const [createEmployee, { isLoading: isCreating }] =
    useCreateEmployeeMutation();
  const [updateEmployee, { isLoading: isUpdating }] =
    useUpdateEmployeeMutation();
  const [deleteEmployee, { isLoading: isDeletingSingle }] =
    useDeleteEmployeeMutation();
  const [bulkDeleteEmployees, { isLoading: isBulkDeleting }] =
    useBulkDeleteEmployeesMutation();
  const [importEmployees, { isLoading: isImporting }] =
    useImportEmployeesMutation();

  const employees = empData?.employees || [];
  const pagination = empData?.pagination || {
    total: employees.length,
    page,
    limit: pageSize,
    totalPages: 1,
  };
  const contractors = contractorData?.contractors || [];
  const isSaving = isCreating || isUpdating;
  const isDeleting = isDeletingSingle || isBulkDeleting;

  const serverStats = empData?.stats;
  const nextDefaults = getNextEmployeeDefaults(
    employees,
    masterOptions,
    serverStats
  );
  const effectiveFormData =
    formMode === FORM_MODES.ADD && formData.employeeCode === null
      ? {
          ...formData,
          employeeCode: isLoading ? '' : nextDefaults.employeeCode,
          userId: isLoading ? '' : nextDefaults.employeeCode,
        }
      : formData;

  const detailEmployee =
    detailData?.employee && String(detailData.employee.id) === String(selectedId)
      ? detailData.employee
      : null;

  const resolvedFormData =
    formMode !== 'add' && detailEmployee
      ? { ...effectiveFormData, ...detailEmployee }
      : effectiveFormData;

  useEffect(() => {
    return () => {
      if (photoPreview) {
        URL.revokeObjectURL(photoPreview);
      }
    };
  }, [photoPreview]);

  const stats = serverStats || {
    total: employees.length,
    active: employees.filter((e) => e.status === EMPLOYEE_STATUS.ACTIVE).length,
    otEnabled: employees.filter((e) => e.otAllowed === 'Y').length,
    departments: new Set(employees.map((e) => e.departmentName).filter(Boolean))
      .size,
  };

  const isFormDirty =
    view === 'master' &&
    (formMode === 'add' || formMode === 'edit') &&
    (hasFormFieldChanges || Boolean(photoFile));

  useEffect(() => {
    onUnsavedChange?.(isFormDirty);
    return () => onUnsavedChange?.(false);
  }, [isFormDirty, onUnsavedChange]);

  useEffect(() => {
    if (!isFormDirty) return undefined;
    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isFormDirty]);

  const clearPendingPhoto = () => {
    setPhotoFile(null);
    setPhotoPreview('');
  };

  const handleSelectPhotoFile = (file) => {
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleRemovePhoto = () => {
    clearPendingPhoto();
    setFormData((prev) => ({ ...prev, ...resolvedFormData, photo: '' }));
  };

  const openMasterForEmployee = (emp, nextMode = 'view') => {
    setSelectedId(emp.id);
    setFormData({ ...emp });
    clearPendingPhoto();
    setHasFormFieldChanges(false);
    setFormMode(nextMode);
    setView('master');
  };

  const handleStartAdd = () => {
    setSelectedId(null);
    setFormData(getNextEmployeeDefaults(employees, masterOptions, serverStats));
    clearPendingPhoto();
    setHasFormFieldChanges(false);
    setFormMode(FORM_MODES.ADD);
    setView('master');
  };

  const handleSelectEmployeeInMaster = (id) => {
    if (!confirmDiscardChanges(isFormDirty)) return;
    const match = employees.find((e) => e.id === id);
    if (match) {
      setSelectedId(match.id);
      setFormData({ ...match });
      clearPendingPhoto();
      setHasFormFieldChanges(false);
      setFormMode('view');
    }
  };

  const handleSave = async (validFormValues) => {
    try {
      const payload = {
        ...validFormValues,
        userId: validFormValues.employeeCode,
        photoFile,
      };
      const result =
        formMode === 'add'
          ? await createEmployee(payload).unwrap()
          : await updateEmployee({ id: selectedId, ...payload }).unwrap();

      const saved = result.employee;
      onClearInitialContractor?.();
      setSelectedId(saved.id);
      setFormData({ ...saved });
      clearPendingPhoto();
      setHasFormFieldChanges(false);
      setFormMode('view');
      toast.success(result.message || 'Employee saved successfully.');
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to save employee.');
    }
  };

  const handleCancel = () => {
    if (!confirmDiscardChanges(isFormDirty)) return;
    onClearInitialContractor?.();
    clearPendingPhoto();
    setHasFormFieldChanges(false);
    if (formMode === 'add') {
      setView('directory');
      return;
    }
    const current =
      detailEmployee || employees.find((e) => e.id === selectedId);
    if (current) setFormData({ ...current });
    setFormMode('view');
  };

  const handleCloseMaster = () => {
    if (!confirmDiscardChanges(isFormDirty)) return;
    onClearInitialContractor?.();
    clearPendingPhoto();
    setHasFormFieldChanges(false);
    setFormMode('view');
    setView('directory');
  };

  const handleDeleteSingle = async (targetId = selectedId) => {
    const emp = employees.find((e) => e.id === targetId);
    if (!emp) return;

    const confirmed = window.confirm(
      `Delete employee "${emp.employeeCode} - ${emp.name}"?`
    );
    if (!confirmed) return;

    try {
      await deleteEmployee(emp.id).unwrap();
      setSelectedBulkIds((prev) => prev.filter((id) => id !== emp.id));

      if (view === 'master') {
        const remaining = employees.filter((e) => e.id !== emp.id);
        if (remaining.length > 0) {
          setSelectedId(remaining[0].id);
          setFormData({ ...remaining[0] });
          setHasFormFieldChanges(false);
          setFormMode('view');
        } else {
          setSelectedId(null);
          setHasFormFieldChanges(false);
          setView('directory');
        }
      }
      toast.success(`Deleted employee ${emp.employeeCode} - ${emp.name}.`);
    } catch (error) {
      toast.error(error?.data?.message || 'Unable to delete employee.');
    }
  };

  const handleBulkDeleteConfirm = async () => {
    if (selectedBulkIds.length === 0) return;

    try {
      const res = await bulkDeleteEmployees(selectedBulkIds).unwrap();
      setSelectedBulkIds([]);
      setShowBulkModal(false);
      toast.success(res.message || 'Selected employees deleted.');
    } catch (error) {
      toast.error(error?.data?.message || 'Bulk delete failed.');
    }
  };

  const handleCsvFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const rows = parseEmployeeCsv(text);
      const res = await importEmployees(rows).unwrap();
      if (res.errorRows?.length) {
        downloadEmployeeImportErrors(res.errorRows);
        toast.error(
          `${res.message}. Downloaded error file with ${res.errorRows.length} invalid row(s).`
        );
      } else if (res.errors?.length) {
        toast.error(`${res.message}. Errors: ${res.errors.join('; ')}`);
      } else if (res.skipped > 0 && res.created === 0) {
        toast.info(res.message);
      } else {
        toast.success(res.message);
      }
    } catch (error) {
      toast.error(
        error?.data?.message ||
          error?.message ||
          'Failed to import CSV file.'
      );
    }
  };

  const toggleBulkId = (id) => {
    setSelectedBulkIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (
      employees.length > 0 &&
      employees.every((emp) => selectedBulkIds.includes(emp.id))
    ) {
      setSelectedBulkIds([]);
    } else {
      setSelectedBulkIds(employees.map((e) => e.id));
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={csvInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleCsvFileChange}
        className="hidden"
      />

      {view === 'master' ? (
        <EmployeeFormView
          formData={resolvedFormData}
          masterOptions={masterOptions}
          photoPreview={photoPreview}
          mode={formMode}
          employees={employees}
          contractors={contractors}
          selectedId={selectedId}
          isSaving={isSaving}
          isDeleting={isDeleting}
          onSelectEmployee={handleSelectEmployeeInMaster}
          onSelectPhotoFile={handleSelectPhotoFile}
          onRemovePhoto={handleRemovePhoto}
          onDirtyChange={setHasFormFieldChanges}
          onEdit={() => {
            if (detailEmployee) setFormData({ ...detailEmployee });
            clearPendingPhoto();
            setHasFormFieldChanges(false);
            setFormMode(FORM_MODES.EDIT);
          }}
          onSave={handleSave}
          onCancel={handleCancel}
          onDelete={() => handleDeleteSingle(selectedId)}
          onClose={handleCloseMaster}
        />
      ) : (
        <EmployeeDirectoryTable
          employees={employees}
          stats={stats}
          pagination={pagination}
          page={page}
          pageSize={pageSize}
          isLoading={isLoading}
          errorMessage={
            employeesError?.data?.message ||
            (employeesError ? 'Failed to load employees.' : '')
          }
          onRetry={refetchEmployees}
          isImporting={isImporting}
          searchQuery={searchInput}
          statusFilter={statusFilter}
          selectedBulkIds={selectedBulkIds}
          onSearchChange={(next) => {
            setSearchInput(next);
            setPage(1);
          }}
          onSearchSubmit={(e) => {
            e.preventDefault();
          }}
          onStatusFilterChange={(nextStatus) => {
            setStatusFilter(nextStatus);
            setPage(1);
          }}
          onPageChange={setPage}
          onPageSizeChange={(nextLimit) => {
            setPageSize(nextLimit);
            setPage(1);
          }}
          onToggleBulkId={toggleBulkId}
          onToggleSelectAll={toggleSelectAll}
          onOpenBulkModal={() => setShowBulkModal(true)}
          onTriggerImport={() => csvInputRef.current?.click()}
          onDownloadTemplate={() => downloadEmployeeUploadTemplate(employees)}
          onOpenContractors={onOpenContractors}
          onStartAdd={handleStartAdd}
          onOpenMaster={openMasterForEmployee}
          onDeleteSingle={handleDeleteSingle}
        />
      )}

      <EmployeeBulkDeleteModal
        open={showBulkModal}
        employees={employees}
        selectedBulkIds={selectedBulkIds}
        isDeleting={isDeleting}
        onToggleBulkId={toggleBulkId}
        onConfirm={handleBulkDeleteConfirm}
        onClose={() => setShowBulkModal(false)}
      />
    </div>
  );
}
