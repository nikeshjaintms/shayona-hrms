import { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Eye,
  FolderLock,
  History,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { ACTIONS, SUBJECTS, useAbility } from '@/ability';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable, DataTablePagination } from '@/components/ui/table';
import { useDebouncedValue } from '@/utils/useDebouncedValue';
import { ChangePasswordModal } from './ChangePasswordModal';
import { DeleteDocumentModal } from './DeleteDocumentModal';
import { DocumentLogsModal } from './DocumentLogsModal';
import { EditMetadataModal } from './EditMetadataModal';
import { UnlockDocumentModal } from './UnlockDocumentModal';
import { UploadDocumentModal } from './UploadDocumentModal';
import {
  useGetLockerDocumentsQuery,
  useLazyVerifyLockerAuditChainQuery,
  useUpdateLockerDocumentMutation,
  useUploadLockerDocumentMutation,
} from './lockerApi';
import {
  formatDateTime,
  formatFileSize,
  isPreviewableMimeType,
} from './lockerSchema';

export function LockerPage() {
  const ability = useAbility();
  const canRead = ability.can(ACTIONS.READ, SUBJECTS.LOCKER);
  const canCreate = ability.can(ACTIONS.CREATE, SUBJECTS.LOCKER);
  const canUpdate = ability.can(ACTIONS.UPDATE, SUBJECTS.LOCKER);
  const canDelete = ability.can(ACTIONS.DELETE, SUBJECTS.LOCKER);
  const canVerifyChain = ability.can(ACTIONS.VERIFY, SUBJECTS.LOCKER);

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [uploadOpen, setUploadOpen] = useState(false);
  const [unlockState, setUnlockState] = useState({
    doc: null,
    action: 'preview',
  });
  const [editingDoc, setEditingDoc] = useState(null);
  const [passwordDoc, setPasswordDoc] = useState(null);
  const [deleteDoc, setDeleteDoc] = useState(null);
  const [logsDoc, setLogsDoc] = useState(null);
  const [auditResult, setAuditResult] = useState(null);

  const {
    data,
    isFetching,
    error,
    refetch,
  } = useGetLockerDocumentsQuery(
    {
      search: debouncedSearch,
      page,
      limit: pageSize,
    },
    { skip: !canRead }
  );

  const [uploadDocument, { isLoading: isUploading }] =
    useUploadLockerDocumentMutation();
  const [updateDocument, { isLoading: isUpdating }] =
    useUpdateLockerDocumentMutation();
  const [verifyAuditChain, { isFetching: isVerifying }] =
    useLazyVerifyLockerAuditChainQuery();

  const documents = useMemo(() => data?.documents || [], [data?.documents]);

  const pagination = data?.pagination || {
    total: documents.length,
    page,
    limit: pageSize,
    totalPages: 1,
  };

  const stats = data?.stats || {
    total: pagination.total,
    totalBytes: documents.reduce(
      (sum, doc) => sum + Number(doc.fileSizeBytes || 0),
      0
    ),
  };

  const handleUpload = async (formData) => {
    const res = await uploadDocument(formData).unwrap();
    toast.success(`Encrypted & stored "${res.document?.title || 'document'}".`);
  };

  const handleUpdateMetadata = async (payload) => {
    const res = await updateDocument(payload).unwrap();
    toast.success(`Updated "${res.document?.title || 'document'}".`);
  };

  const handleDeleteSuccess = () => {
    if (documents.length === 1 && pagination.page > 1) {
      setPage((prev) => Math.max(1, prev - 1));
    } else {
      refetch();
    }
  };

  const columns = [
    {
      key: 'document',
      header: 'Document',
      render: (doc) => (
        <div>
          <p className="font-semibold text-foreground">{doc.title}</p>
          <p className="text-xs text-muted-foreground">
            {doc.originalFilename}
            {doc.ownerEmailMasked ? ` · ${doc.ownerEmailMasked}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'size',
      header: 'Size',
      cellClassName: 'text-xs text-muted-foreground',
      render: (doc) => formatFileSize(doc.fileSizeBytes),
    },
    {
      key: 'security',
      header: 'Security',
      render: () => <Badge variant="secondary">AES-256-GCM</Badge>,
    },
    {
      key: 'uploaded',
      header: 'Uploaded',
      cellClassName: 'text-xs text-muted-foreground',
      render: (doc) => formatDateTime(doc.createdAt),
    },
    {
      key: 'actions',
      header: 'Actions',
      headerClassName: 'text-right',
      cellClassName: 'text-right',
      render: (doc) => (
        <div className="inline-flex items-center gap-1">
          {isPreviewableMimeType(doc.mimeType) && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Unlock & Preview"
              aria-label={`Preview ${doc.title}`}
              onClick={() => setUnlockState({ doc, action: 'preview' })}
            >
              <Eye className="h-4 w-4" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Unlock & Download"
            aria-label={`Download ${doc.title}`}
            onClick={() => setUnlockState({ doc, action: 'download' })}
          >
            <Download className="h-4 w-4" />
          </Button>
          {canUpdate && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Edit Details"
                aria-label={`Edit ${doc.title}`}
                onClick={() => setEditingDoc(doc)}
              >
                <Edit3 className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                title="Change Password"
                aria-label={`Change password for ${doc.title}`}
                onClick={() => setPasswordDoc(doc)}
              >
                <KeyRound className="h-4 w-4" />
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            title="Audit History"
            aria-label={`View logs for ${doc.title}`}
            onClick={() => setLogsDoc(doc)}
          >
            <History className="h-4 w-4" />
          </Button>
          {canDelete && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              title="Delete Document"
              aria-label={`Delete ${doc.title}`}
              className="text-brand-magenta hover:bg-brand-magenta/10 hover:text-brand-magenta"
              onClick={() => setDeleteDoc(doc)}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  const handleVerifyChain = async () => {
    try {
      const res = await verifyAuditChain().unwrap();
      setAuditResult(res.verification);
      if (res.verification?.valid) {
        toast.success(
          `Audit chain valid (${res.verification.total} blocks verified).`
        );
      } else {
        toast.error(
          `Tampering detected at block #${res.verification?.brokenAtId}!`
        );
      }
    } catch (err) {
      toast.error(err?.data?.message || 'Unable to verify audit chain.');
    }
  };

  if (!canRead) {
    return (
      <AlertBanner
        type="error"
        message="You do not have permission to view DigiLocker."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FolderLock className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">
              Secure DigiLocker
            </h2>
            <p className="text-xs text-muted-foreground">
              AES-256-GCM encrypted document vault with password protection and
              hash-chained audit logs.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canVerifyChain && (
            <Button
              type="button"
              variant="outline"
              onClick={handleVerifyChain}
              disabled={isVerifying}
            >
              <ShieldCheck className="h-4 w-4" />
              {isVerifying ? 'Verifying...' : 'Verify Audit Chain'}
            </Button>
          )}
          {canCreate && (
            <Button type="button" onClick={() => setUploadOpen(true)}>
              <Plus className="h-4 w-4" />
              Upload Document
            </Button>
          )}
        </div>
      </div>

      {/* Audit Verification Result Banner */}
      {auditResult && (
        <AlertBanner
          type={auditResult.valid ? 'success' : 'error'}
          message={
            auditResult.valid
              ? `Audit Chain Verified: All ${auditResult.total} block(s) are intact with no tampering detected.`
              : `Audit Chain Broken at Block #${auditResult.brokenAtId}: ${auditResult.reason}`
          }
          onDismiss={() => setAuditResult(null)}
        />
      )}

      {/* Summary Stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-xs">
          <p className="text-xs font-medium text-muted-foreground">
            Encrypted Documents
          </p>
          <p className="mt-1 text-2xl font-bold text-foreground">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card px-4 py-3 shadow-xs">
          <p className="text-xs font-medium text-muted-foreground">
            Stored Vault Size
          </p>
          <p className="mt-1 text-2xl font-bold text-foreground">
            {formatFileSize(stats.totalBytes)}
          </p>
        </div>
      </div>

      {/* Filters & Table Card */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border bg-[#f8fcfe] p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search title or filename..."
              className="pl-9"
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={documents}
          page={pagination.page}
          pageSize={pageSize}
          isLoading={isFetching}
          loadingText="Loading encrypted vault..."
          errorMessage={
            error?.data?.message ||
            (error ? 'Failed to load encrypted documents.' : '')
          }
          onRetry={refetch}
          emptyText="No encrypted documents yet"
        />

        <DataTablePagination
          page={pagination.page}
          pageSize={pageSize}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          onPageSizeChange={(nextLimit) => {
            setPageSize(nextLimit);
            setPage(1);
          }}
          selectId="locker-page-size"
        />
      </div>

      {/* Modals */}
      <UploadDocumentModal
        open={uploadOpen}
        isUploading={isUploading}
        onClose={() => setUploadOpen(false)}
        onSubmit={handleUpload}
      />

      <UnlockDocumentModal
        key={`${unlockState.doc?.id || 'unlock-idle'}-${unlockState.action}`}
        open={Boolean(unlockState.doc)}
        doc={unlockState.doc}
        initialAction={unlockState.action}
        onClose={() => setUnlockState({ doc: null, action: 'preview' })}
      />

      <EditMetadataModal
        key={editingDoc?.id || 'edit-idle'}
        open={Boolean(editingDoc)}
        doc={editingDoc}
        isSaving={isUpdating}
        onClose={() => setEditingDoc(null)}
        onSubmit={handleUpdateMetadata}
      />

      <ChangePasswordModal
        key={passwordDoc?.id || 'password-idle'}
        open={Boolean(passwordDoc)}
        doc={passwordDoc}
        onClose={() => setPasswordDoc(null)}
        onSuccess={refetch}
      />

      <DeleteDocumentModal
        key={deleteDoc?.id || 'delete-idle'}
        open={Boolean(deleteDoc)}
        doc={deleteDoc}
        onClose={() => setDeleteDoc(null)}
        onSuccess={handleDeleteSuccess}
      />

      <DocumentLogsModal
        open={Boolean(logsDoc)}
        doc={logsDoc}
        onClose={() => setLogsDoc(null)}
      />
    </div>
  );
}
