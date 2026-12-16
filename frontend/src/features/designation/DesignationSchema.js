
import { z } from 'zod';

export const EMPTY_DESIGNATION_FORM = {
  DesignationCode: '',
  DesignationName: '',
  status: 'Active',
};

export function getNextDesignationCode(designations = []) {
  const maxNum = designations.reduce((max, item) => {
    const match = String(item.DesignationCode || '').match(/(\d+)$/);
    const num = match ? Number.parseInt(match[1], 10) : 0;
    return Math.max(max, num);
  }, 0);

  return `DES-${String(maxNum + 1).padStart(3, '0')}`;
}

export const designationSchema = z.object({
  DesignationCode: z
    .string()
    .transform((value) => value.trim())
    .refine((value) => /^[A-Za-z0-9-]{2,20}$/.test(value), {
      message: 'Code must be 2-20 letters, numbers, or hyphens.',
    }),
  DesignationName: z
    .string()
    .transform((value) => value.trim())
    .refine((value) => /^[A-Za-z0-9&.,'()\s-]{2,120}$/.test(value), {
      message: 'Designation Name must be 2-120 valid characters.',
    }),
  status: z.enum(['Active', 'Inactive']),
});
