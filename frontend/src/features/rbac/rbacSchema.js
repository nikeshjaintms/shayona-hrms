import { z } from 'zod';

const roleNameRegex = /^[a-z0-9][a-z0-9_-]*$/;

export const EMPTY_ROLE_FORM = {
  name: '',
  displayName: '',
  description: '',
  isActive: true,
};

export const EMPTY_PERMISSION_FORM = {
  action: '',
  subject: '',
  description: '',
  fieldsText: '',
  conditionsText: '',
  inverted: false,
};

export const roleSchema = z.object({
  name: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'Role key must be at least 2 characters.')
    .max(60, 'Role key cannot exceed 60 characters.')
    .regex(
      roleNameRegex,
      'Use only lowercase letters, numbers, hyphens, or underscores.'
    ),
  displayName: z
    .string()
    .trim()
    .max(120, 'Display name cannot exceed 120 characters.')
    .optional()
    .default(''),
  description: z
    .string()
    .trim()
    .max(255, 'Description cannot exceed 255 characters.')
    .optional()
    .default(''),
  isActive: z.boolean().optional().default(true),
});

export const permissionSchema = z.object({
  action: z
    .string()
    .trim()
    .min(1, 'Action is required.')
    .max(50, 'Action cannot exceed 50 characters.'),
  subject: z
    .string()
    .trim()
    .min(1, 'Subject is required.')
    .max(80, 'Subject cannot exceed 80 characters.'),
  description: z
    .string()
    .trim()
    .max(255, 'Description cannot exceed 255 characters.')
    .optional()
    .default(''),
  fieldsText: z.string().optional().default(''),
  conditionsText: z
    .string()
    .optional()
    .default('')
    .refine((value) => {
      const trimmed = String(value || '').trim();
      if (!trimmed) return true;
      try {
        const parsed = JSON.parse(trimmed);
        return Boolean(
          parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        );
      } catch {
        return false;
      }
    }, 'Conditions must be a valid JSON object (e.g. {"department":"HR"}).'),
  inverted: z.boolean().optional().default(false),
});

export function toPermissionForm(permission) {
  if (!permission) return { ...EMPTY_PERMISSION_FORM };
  return {
    action: permission.action || '',
    subject: permission.subject || '',
    description: permission.description || '',
    fieldsText: Array.isArray(permission.fields)
      ? permission.fields.join(', ')
      : '',
    conditionsText: permission.conditions
      ? JSON.stringify(permission.conditions, null, 2)
      : '',
    inverted: Boolean(permission.inverted),
  };
}

export function toPermissionPayload(formData) {
  const fields = String(formData.fieldsText || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const trimmedConditions = String(formData.conditionsText || '').trim();
  const conditions = trimmedConditions ? JSON.parse(trimmedConditions) : null;

  return {
    action: String(formData.action || '').trim(),
    subject: String(formData.subject || '').trim(),
    description: String(formData.description || '').trim(),
    fields: fields.length > 0 ? [...new Set(fields)] : null,
    conditions:
      conditions && Object.keys(conditions).length > 0 ? conditions : null,
    inverted: Boolean(formData.inverted),
  };
}
