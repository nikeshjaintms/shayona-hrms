import { z } from 'zod';

export const MAX_SALARY_AMOUNT = 9999999999.99;

function getCurrentMonthAndDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return { salaryMonth: `${y}-${m}`, effectiveDate: `${y}-${m}-${d}` };
}

export const EMPTY_SALARY_FORM = {
  ...getCurrentMonthAndDate(),
  department: '',
  employeeId: '',
  perHourCharge: '',
  workingDaysPerMonth: '26',
  workingHoursPerDay: '8',
  hra: '',
  allowances: '',
  deductions: '',
  medicalOption: 'No',
  medicalAmount: '',
  pfAmount: '',
  status: 'Active',
};

const str = (val = '') => String(val ?? '').trim();
const round2 = (val) => Math.round((Number(val) || 0) * 100) / 100;

function validateOptionalNonNegative(rawVal, label, ctx, path) {
  const s = str(rawVal);
  if (!s) return 0;
  const num = Number(s);
  if (!Number.isFinite(num) || num < 0) {
    ctx.addIssue({
      code: 'custom',
      path: [path],
      message: `${label} must be a non-negative number.`,
    });
    return null;
  }
  if (num > MAX_SALARY_AMOUNT) {
    ctx.addIssue({
      code: 'custom',
      path: [path],
      message: `${label} cannot exceed ${MAX_SALARY_AMOUNT}.`,
    });
    return null;
  }
  return num;
}

export const salarySchema = z
  .object({
    salaryMonth: z
      .string()
      .transform(str)
      .refine(
        (v) => /^\d{4}-(0[1-9]|1[0-2])$/.test(v),
        'Please select salary month & year.'
      ),
    effectiveDate: z
      .string()
      .transform(str)
      .refine(
        (v) => /^\d{4}-\d{2}-\d{2}$/.test(v),
        'Please select a valid salary date.'
      ),
    department: z.string().transform(str),
    employeeId: z
      .string()
      .transform(str)
      .refine((v) => /^\d+$/.test(v) && Number(v) > 0, 'Please select an employee.'),
    perHourCharge: z.string().transform(str),
    workingDaysPerMonth: z.string().transform(str),
    workingHoursPerDay: z.string().transform(str),
    hra: z.string().transform(str),
    allowances: z.string().transform(str),
    deductions: z.string().transform(str),
    medicalOption: z.enum(['Yes', 'No']),
    medicalAmount: z.string().transform(str),
    pfAmount: z.string().transform(str),
    status: z.enum(['Active', 'Inactive']),
  })
  .superRefine((data, ctx) => {
    let workingDays = 26;
    if (data.workingDaysPerMonth) {
      const parsedDays = Number(data.workingDaysPerMonth);
      if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 31) {
        ctx.addIssue({
          code: 'custom',
          path: ['workingDaysPerMonth'],
          message: 'Working days must be a whole number from 1 to 31.',
        });
      } else {
        workingDays = parsedDays;
      }
    }

    let workingHours = 8;
    if (data.workingHoursPerDay) {
      const parsedHours = Number(data.workingHoursPerDay);
      if (!Number.isFinite(parsedHours) || parsedHours <= 0 || parsedHours > 24) {
        ctx.addIssue({
          code: 'custom',
          path: ['workingHoursPerDay'],
          message: 'Working hours per day must be between 0.5 and 24.',
        });
      } else {
        workingHours = parsedHours;
      }
    }

    let perHour = 0;
    if (!data.perHourCharge) {
      ctx.addIssue({
        code: 'custom',
        path: ['perHourCharge'],
        message: 'Per hour charge is required.',
      });
    } else {
      const num = Number(data.perHourCharge);
      if (!Number.isFinite(num) || num <= 0) {
        ctx.addIssue({
          code: 'custom',
          path: ['perHourCharge'],
          message: 'Per hour charge must be greater than 0.',
        });
      } else if (num > MAX_SALARY_AMOUNT) {
        ctx.addIssue({
          code: 'custom',
          path: ['perHourCharge'],
          message: `Per hour charge cannot exceed ${MAX_SALARY_AMOUNT}.`,
        });
      } else {
        perHour = num;
      }
    }

    const hra = validateOptionalNonNegative(data.hra, 'HRA', ctx, 'hra');
    const allowances = validateOptionalNonNegative(
      data.allowances,
      'Allowances',
      ctx,
      'allowances'
    );
    const deductions = validateOptionalNonNegative(
      data.deductions,
      'Deductions',
      ctx,
      'deductions'
    );
    const pfAmount = validateOptionalNonNegative(
      data.pfAmount,
      'PF amount',
      ctx,
      'pfAmount'
    );

    let medical = 0;
    if (data.medicalOption === 'Yes') {
      if (!data.medicalAmount) {
        ctx.addIssue({
          code: 'custom',
          path: ['medicalAmount'],
          message: 'Medical amount is required when Medical is Yes.',
        });
      } else {
        const medNum = Number(data.medicalAmount);
        if (!Number.isFinite(medNum) || medNum <= 0) {
          ctx.addIssue({
            code: 'custom',
            path: ['medicalAmount'],
            message: 'Medical amount must be greater than 0.',
          });
        } else if (medNum > MAX_SALARY_AMOUNT) {
          ctx.addIssue({
            code: 'custom',
            path: ['medicalAmount'],
            message: `Medical amount cannot exceed ${MAX_SALARY_AMOUNT}.`,
          });
        } else {
          medical = medNum;
        }
      }
    }

    if (
      perHour > 0 &&
      hra !== null &&
      allowances !== null &&
      deductions !== null &&
      pfAmount !== null
    ) {
      const monthlyBasic = round2(perHour * workingHours * workingDays);
      const gross = monthlyBasic + hra + allowances + medical;
      if (deductions + pfAmount > gross) {
        ctx.addIssue({
          code: 'custom',
          path: ['deductions'],
          message: 'Deductions and PF amount cannot exceed monthly gross equivalent.',
        });
      }
    }
  });
