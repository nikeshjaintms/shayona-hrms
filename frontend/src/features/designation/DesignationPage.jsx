
import { useState } from 'react';
import { toast } from 'sonner';
import { useDebouncedValue } from '@/utils/useDebouncedValue';

import { DesignationFormModal } from './DesignationFormModal';
import { DesignationTable } from './DesignationTable';

import {
  useCreateDesignationMutation,
  useDeleteDesignationMutation,
  useGetDesignationsQuery,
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

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [modalInitialData, setModalInitialData] = useState(
    EMPTY_DESIGNATION_FORM
  );
  const [modalError, setModalError] = useState('');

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

  const [createDesignation, { isLoading: isCreating }] =
    useCreateDesignationMutation();

  const [updateDesignation, { isLoading: isUpdating }] =
    useUpdateDesignationMutation();

  const [deleteDesignation] = useDeleteDesignationMutation();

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
    const ok = window.confirm(
      `Delete designation "${designation.DesignationCode} - ${designation.DesignationName}"?`
    );

    if (!ok) return;

    try {
      await deleteDesignation(designation.id).unwrap();

      toast.success(`Deleted designation ${designation.DesignationName}.`);
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to delete designation.');
    }
  };

  return (
    <div className="space-y-5">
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
