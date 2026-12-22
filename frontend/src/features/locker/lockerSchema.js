import { z } from 'zod';

export const ALLOWED_LOCKER_EXTENSIONS =
  '.pdf,.jpg,.jpeg,.png,.webp,.txt,.docx';

export const MAX_LOCKER_FILE_BYTES = 10 * 1024 * 1024;

export const ALLOWED_LOCKER_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isPreviewableMimeType(mimeType = '') {
  const lower = String(mimeType).toLowerCase();
  return (
    lower.startsWith('image/') ||
    lower === 'application/pdf' ||
    lower === 'text/plain'
  );
}

export const uploadDocumentSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Document title is required')
      .min(2, 'Document title must be 2–180 characters')
      .max(180, 'Document title must be 2–180 characters'),
    password: z
      .string()
      .min(1, 'Encryption password is required')
      .min(8, 'Encryption password must be at least 8 characters')
      .max(128, 'Encryption password must be 128 characters or fewer'),
    confirmPassword: z.string().min(1, 'Please confirm the encryption password'),
    passwordHint: z
      .string()
      .trim()
      .max(120, 'Password hint must be 120 characters or fewer')
      .optional()
      .default(''),
  })
  .refine(
    (data) =>
      !data.confirmPassword ||
      !data.password ||
      data.password === data.confirmPassword,
    {
      path: ['confirmPassword'],
      message: 'Passwords do not match',
    }
  );

export const editMetadataSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Document title is required')
    .min(2, 'Document title must be 2–180 characters')
    .max(180, 'Document title must be 2–180 characters'),
  passwordHint: z
    .string()
    .trim()
    .max(120, 'Password hint must be 120 characters or fewer')
    .optional()
    .default(''),
});

export const unlockDocumentSchema = z.object({
  password: z.string().min(1, 'Document password is required'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(1, 'New password is required')
      .min(8, 'New password must be at least 8 characters')
      .max(128, 'New password must be 128 characters or fewer'),
    confirmNewPassword: z.string().min(1, 'Please confirm the new password'),
  })
  .refine(
    (data) =>
      !data.confirmNewPassword ||
      !data.newPassword ||
      data.newPassword === data.confirmNewPassword,
    {
      path: ['confirmNewPassword'],
      message: 'New passwords do not match',
    }
  );
