import { z } from 'zod';

export const EMPTY_CONTRACTOR_FORM = {
  contractorCode: '',
  contractorName: '',
  contactPerson: '',
  mobile: '',
  email: '',
  gstNo: '',
  address: '',
  status: 'Active',
};

export function getNextContractorCode(contractors = []) {
  const maxNum = contractors.reduce((max, item) => {
    const m = String(item.contractorCode || '').match(/(\d+)$/);
    const num = m ? Number.parseInt(m[1], 10) : 0;
    return num > max ? num : max;
  }, 0);
  return `CON-${String(maxNum + 1).padStart(3, '0')}`;
}

export const contractorSchema = z.object({
  contractorCode: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length > 0, 'Contractor Code is required.')
    .refine(
      (v) => /^[A-Za-z0-9-]{2,20}$/.test(v),
      'Code must be 2–20 letters, numbers, or hyphens (e.g. CON-001).'
    ),
  status: z.enum(['Active', 'Inactive'], {
    error: 'Please select a valid status.',
  }),
  contractorName: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length > 0, 'Contractor Name is required.')
    .refine(
      (v) => /^[A-Za-z0-9&.,'()\s-]{2,120}$/.test(v),
      'Contractor Name must be 2–120 valid characters.'
    ),
  contactPerson: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length > 0, 'Contact Person is required.')
    .refine(
      (v) => /^[A-Za-z.\s'-]{2,100}$/.test(v),
      'Contact Person must be 2–100 alphabetic characters.'
    ),
  mobile: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length > 0, 'Mobile Number is required.')
    .refine(
      (v) => /^[6-9]\d{9}$/.test(v),
      'Enter a valid 10-digit Indian mobile number.'
    ),
  email: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length > 0, 'Email Address is required.')
    .refine(
      (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),
      'Enter a valid email address.'
    ),
  gstNo: z
    .string()
    .transform((v) => v.trim().toUpperCase())
    .refine((v) => v.length > 0, 'GST Number is required.')
    .refine(
      (v) => /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v),
      'Enter a valid 15-character GSTIN (e.g. 24AABCS1429B1Z5).'
    ),
  address: z
    .string()
    .transform((v) => v.trim())
    .refine((v) => v.length > 0, 'Address is required.')
    .refine(
      (v) => v.length >= 5 && v.length <= 250,
      'Address must be 5–250 characters.'
    ),
});
