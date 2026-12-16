import { useRef } from 'react';
import { Camera, User, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { resolveAssetUrl } from '@/utils/assetUrl';
import { isContractorCategory } from './employeeOptions';

const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_PHOTO_SIZE_BYTES = 2 * 1024 * 1024;

export function EmployeeSummaryCard({
  formData,
  photoPreview = '',
  mode,
  isEditing,
  tabs,
  activeTab,
  tabErrorCounts,
  photoError,
  onSelectTab,
  onSelectPhotoFile,
  onRemovePhoto,
  onPhotoError,
}) {
  const photoInputRef = useRef(null);

  const displayPhotoUrl = resolveAssetUrl(photoPreview || formData.photo);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
      onPhotoError('Please select a valid JPG, PNG, or WEBP image file.');
      return;
    }
    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      onPhotoError('Photo size must be under 2 MB.');
      return;
    }

    onPhotoError('');
    onSelectPhotoFile?.(file);
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-xs sm:p-6">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="relative mx-auto shrink-0 sm:mx-0">
          <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-2 border-border bg-[#f4f9fc]">
            {displayPhotoUrl ? (
              <img
                src={displayPhotoUrl}
                alt={formData.name || 'Employee'}
                className="h-full w-full object-cover"
              />
            ) : (
              <User className="h-10 w-10 text-muted-foreground/60" />
            )}
          </div>

          <input
            ref={photoInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handlePhotoChange}
            className="hidden"
          />

          {isEditing && (
            <div className="mt-2 flex items-center justify-center gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => photoInputRef.current?.click()}
                className="h-7 px-2.5 text-xs"
              >
                <Camera className="h-3.5 w-3.5" />
                Photo
              </Button>
              {displayPhotoUrl && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove photo"
                  onClick={() => {
                    onPhotoError('');
                    onRemovePhoto?.();
                  }}
                  className="h-7 w-7 text-brand-magenta"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </div>
          )}

          {photoError && (
            <p className="mt-1 text-center text-[11px] font-medium text-brand-magenta">
              {photoError}
            </p>
          )}
        </div>

        <div className="flex-1 space-y-2 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <h2 className="text-xl font-bold text-foreground">
              {formData.name || 'New Employee'}
            </h2>
            <Badge
              variant={
                formData.status === 'Active'
                  ? 'secondary'
                  : formData.status === 'Resigned'
                    ? 'magenta'
                    : 'gold'
              }
            >
              {formData.status || 'Active'}
            </Badge>
            {isEditing && (
              <Badge variant="default">
                {mode === 'add' ? 'New Record' : 'Editing'}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-muted-foreground sm:justify-start">
            <span>
              Employee / User Code:{' '}
              <strong className="font-mono text-foreground">
                {formData.employeeCode || '—'}
              </strong>
            </span>
            <span>
              Dept:{' '}
              <strong className="text-foreground">
                {formData.departmentName || '—'}
              </strong>
            </span>
            <span>
              Role:{' '}
              <strong className="text-foreground">
                {formData.designationName || '—'}
              </strong>
            </span>
            {isContractorCategory(formData.categoryId) && (
              <span>
                Contractor:{' '}
                <strong className="text-foreground">
                  {formData.contractorName || '—'}
                </strong>
              </span>
            )}
          </div>
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Employee form sections"
        className="mt-6 flex flex-wrap gap-2 border-t border-border pt-4"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const errCount = tabErrorCounts[tab.id];
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onSelectTab(tab.id)}
              className={
                isActive
                  ? 'inline-flex cursor-pointer items-center gap-2 rounded-xl border border-primary/30 bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground shadow-xs'
                  : 'inline-flex cursor-pointer items-center gap-2 rounded-xl border border-transparent px-4 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground'
              }
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
              {errCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-magenta px-1.5 text-[11px] font-bold text-white">
                  {errCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
