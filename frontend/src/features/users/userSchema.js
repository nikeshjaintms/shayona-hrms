import { z } from 'zod';

export const EMPTY_USER_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'employee',
  department: '',
  employeeId: '',
  isActive: true,
  roleIds: [],
};

export const createUserSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters.')
    .max(120, 'Full name cannot exceed 120 characters.'),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Enter a valid email address.')
    .max(160, 'Email cannot exceed 160 characters.'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password cannot exceed 128 characters.'),
  role: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'Account type is required.')
    .max(60, 'Account type cannot exceed 60 characters.')
    .default('employee'),
  department: z
    .string()
    .trim()
    .max(120, 'Department cannot exceed 120 characters.')
    .optional()
    .default('General'),
  employeeId: z
    .string()
    .trim()
    .max(40, 'Employee ID cannot exceed 40 characters.')
    .optional()
    .default(''),
  isActive: z.boolean().default(true),
  roleIds: z.array(z.number()).optional().default([]),
});

export const editUserSchema = createUserSchema.extend({
  password: z
    .string()
    .max(128, 'Password cannot exceed 128 characters.')
    .refine(
      (v) => v === '' || v.length >= 8,
      'Password must be at least 8 characters.'
    )
    .optional()
    .default(''),
});

export const resetPasswordSchema = z
  .object({
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters.')
      .max(128, 'New password cannot exceed 128 characters.'),
    confirmPassword: z.string().min(1, 'Please confirm the new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });
