import { z } from 'zod';

export const ALLOWED_LOCKER_EXTENSIONS =
  '.pdf,.jpg,.jpeg,.png,.webp,.txt,.docx';

export const MAX_LOCKER_FILE_BYTES = 10 * 1024 * 1024;
export const MIN_LOCKER_PASSWORD_LENGTH = 12;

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

export function evaluatePasswordStrength(password = '') {
  const value = String(password || '');
  const checks = [
    {
      key: 'length',
      label: `At least ${MIN_LOCKER_PASSWORD_LENGTH} characters`,
      met: value.length >= MIN_LOCKER_PASSWORD_LENGTH,
    },
    { key: 'upper', label: 'Uppercase letter (A-Z)', met: /[A-Z]/.test(value) },
    { key: 'lower', label: 'Lowercase letter (a-z)', met: /[a-z]/.test(value) },
    { key: 'digit', label: 'Number (0-9)', met: /\d/.test(value) },
    {
      key: 'symbol',
      label: 'Special character (!@#$...)',
      met: /[^A-Za-z0-9\s]/.test(value),
    },
    {
      key: 'noSpace',
      label: 'No spaces & no 4+ repeated chars',
      met: value.length > 0 && /^\S+$/.test(value) && !/(.)\1{3,}/i.test(value),
    },
  ];

  const score = checks.filter((c) => c.met).length;
  const label =
    value.length === 0
      ? ''
      : score <= 2
        ? 'Weak'
        : score <= 4
          ? 'Fair'
          : score === 5
            ? 'Good'
            : 'Very Strong';

  return { checks, score, total: checks.length, label, isStrong: score === checks.length };
}

const strongPasswordSchema = z
  .string()
  .min(1, 'Encryption password is required')
  .min(
    MIN_LOCKER_PASSWORD_LENGTH,
    `Password must be at least ${MIN_LOCKER_PASSWORD_LENGTH} characters`
  )
  .max(128, 'Password must be 128 characters or fewer')
  .regex(/^\S+$/, 'Password must not contain spaces')
  .regex(/[A-Z]/, 'Include at least 1 uppercase letter (A-Z)')
  .regex(/[a-z]/, 'Include at least 1 lowercase letter (a-z)')
  .regex(/\d/, 'Include at least 1 number (0-9)')
  .regex(
    /[^A-Za-z0-9\s]/,
    'Include at least 1 special character (!@#$%^&* etc.)'
  )
  .refine(
    (val) => !/(.)\1{3,}/i.test(val),
    'Avoid 4 or more repeated characters in a row'
  );

export const uploadDocumentSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Document title is required')
      .min(2, 'Document title must be 2–180 characters')
      .max(180, 'Document title must be 2–180 characters'),
    ownerEmail: z
      .string()
      .trim()
      .toLowerCase()
      .min(1, 'Email ID is required')
      .email('Enter a valid email address')
      .max(160, 'Email cannot exceed 160 characters'),
    password: strongPasswordSchema,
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
    newPassword: strongPasswordSchema,
    confirmNewPassword: z.string().min(1, 'Please confirm the new password'),
    otp: z.string().trim().optional().default(''),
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
  )
  .refine(
    (data) => !data.currentPassword || data.currentPassword !== data.newPassword,
    {
      path: ['newPassword'],
      message: 'New password must be different from your current password',
    }
  );
