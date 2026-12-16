
import { z } from 'zod';

export const EMPTY_DEPARTMENT_FORM = {
  DepartmentCode: '',
  DepartmentName: '',
  status: 'Active',
  contactPerson: '',
  mobile: '',
  email: '',
  gstNo: '',
  address: '',
};

export function getNextDepartmentCode(departments = []) {
  const maxNum = departments.reduce((max, item) => {
    const match = String(item.DepartmentCode || '').match(/(\d+)$/);
    const num = match ? Number.parseInt(match[1], 10) : 0;
    return Math.max(max, num);
  }, 0);

  return `DEP-${String(maxNum + 1).padStart(3, '0')}`;
}

export const departmentSchema = z.object({
  DepartmentCode: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length > 0, 'Department Code is required.')
    .refine(
      (v) => /^[A-Za-z0-9-]{2,20}$/.test(v),
      'Code must be 2–20 letters, numbers, or hyphens.'
    ),

  DepartmentName: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length > 0, 'Department Name is required.')
    .refine(
      (v) => /^[A-Za-z0-9&.,'()\s-]{2,120}$/.test(v),
      'Department Name must be 2–120 valid characters.'
    ),

  status: z.enum(['Active', 'Inactive']),
});
