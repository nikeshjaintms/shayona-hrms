import { z } from 'zod';
import {
  EMPLOYEE_STATUS_LIST,
  WEEKLY_OFF_DAY_CODES,
} from '@/constants/appConstants';
import { isContractorCategory } from './employeeOptions';

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

const str = (val = '') => String(val ?? '').trim();

export const employeeSchema = z
  .object({
    employeeCode: z
      .string()
      .transform(str)
      .refine((v) => v.length > 0, 'Employee / User Code is required.')
      .refine(
        (v) => /^[A-Za-z0-9-]{2,15}$/.test(v),
        'Use 2–15 letters, numbers, or hyphens.'
      ),
    name: z
      .string()
      .transform(str)
      .refine((v) => v.length > 0, 'Full Name is required.')
      .refine(
        (v) => /^[A-Za-z.\s'-]{2,100}$/.test(v),
        'Full Name must be 2–100 alphabetic characters.'
      ),
    codeAlias: z
      .string()
      .transform(str)
      .refine(
        (v) => !v || /^[A-Za-z0-9_-]{1,20}$/.test(v),
        'Short Tag may only use letters, numbers, - or _ (max 20).'
      ),
    fatherName: z
      .string()
      .transform(str)
      .refine((v) => v.length > 0, "Father's Name is required.")
      .refine(
        (v) => /^[A-Za-z.\s'-]{2,100}$/.test(v),
        "Father's Name must be 2–100 alphabetic characters."
      ),
    dateOfBirth: z.string().transform(str),
    sex: z.string().transform(str),
    email: z.string().transform(str),
    mobile: z
      .string()
      .transform(str)
      .refine((v) => v.length > 0, 'Mobile Number is required.')
      .refine(
        (v) => /^[6-9]\d{9}$/.test(v),
        'Enter a valid 10-digit Indian mobile number.'
      ),
    qualification: z.string().transform(str),
    aadhaarNo: z.string().transform(str),
    panNo: z.string().transform((v) => str(v).toUpperCase()),
    permanentAddress: z.string().transform(str),
    localAddress: z.string().transform(str),
    state: z.string().transform(str),
    city: z.string().transform(str),
    pin: z.string().transform(str),
    experienceHistory: z
      .string()
      .transform(str)
      .refine(
        (v) => v.length <= 300,
        'Experience / History cannot exceed 300 characters.'
      ),
    companyId: z.string().transform(str),
    departmentId: z.string().transform(str),
    designationId: z.string().transform(str),
    categoryId: z.string().transform(str).refine(Boolean, 'Category is required.'),
    contractorId: z.union([z.string(), z.number(), z.null()]).optional(),
    status: z.string().transform(str),
    userId: z.union([z.string(), z.null()]).optional(),
    swipeCardNo: z.string().transform(str),
    joiningDate: z.string().transform(str),
    resignDate: z.string().transform(str),
    otAllowed: z.string().transform(str),
    entryRequired: z.string().transform(str),
    shiftType: z.string().transform(str),
    shift1: z.string().transform(str),
    weeklyOff1: z.string().transform(str),
    weeklyOff2: z.string().transform(str),
  })
  .passthrough()
  .superRefine((data, ctx) => {
    const isContractor = isContractorCategory(data.categoryId);

    const addIssue = (field, message) => {
      ctx.addIssue({ code: 'custom', path: [field], message });
    };

    if (data.dateOfBirth) {
      if (!isValidIsoDate(data.dateOfBirth)) {
        addIssue('dateOfBirth', 'Enter a valid Date of Birth.');
      } else {
        const dob = new Date(`${data.dateOfBirth}T00:00:00Z`);
        const age = (Date.now() - dob.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
        if (age < 16 || age > 80) {
          addIssue('dateOfBirth', 'Employee age must be between 16 and 80 years.');
        }
      }
    } else if (!isContractor) {
      addIssue('dateOfBirth', 'Date of Birth is required.');
    }

    if (data.sex) {
      if (!['M', 'F'].includes(data.sex)) {
        addIssue('sex', 'Please select Gender.');
      }
    } else if (!isContractor) {
      addIssue('sex', 'Please select Gender.');
    }

    if (data.email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(data.email)) {
        addIssue('email', 'Enter a valid email address.');
      }
    } else if (!isContractor) {
      addIssue('email', 'Email Address is required.');
    }

    if (data.qualification) {
      if (data.qualification.length < 2 || data.qualification.length > 80) {
        addIssue('qualification', 'Qualification must be 2–80 characters.');
      }
    } else if (!isContractor) {
      addIssue('qualification', 'Qualification is required.');
    }

    if (data.aadhaarNo) {
      if (!/^\d{12}$/.test(data.aadhaarNo)) {
        addIssue('aadhaarNo', 'Aadhaar Number must be exactly 12 digits.');
      }
    } else if (!isContractor) {
      addIssue('aadhaarNo', 'Aadhaar Number is required.');
    }

    if (data.panNo) {
      if (!/^[A-Z]{5}\d{4}[A-Z]$/.test(data.panNo)) {
        addIssue('panNo', 'PAN must match format ABCDE1234F.');
      }
    } else if (!isContractor) {
      addIssue('panNo', 'PAN Number is required.');
    }

    if (data.permanentAddress) {
      if (data.permanentAddress.length < 5 || data.permanentAddress.length > 250) {
        addIssue('permanentAddress', 'Permanent Address must be 5–250 characters.');
      }
    } else if (!isContractor) {
      addIssue('permanentAddress', 'Permanent Address is required.');
    }

    if (data.localAddress) {
      if (data.localAddress.length < 5 || data.localAddress.length > 250) {
        addIssue('localAddress', 'Local Address must be 5–250 characters.');
      }
    } else if (!isContractor) {
      addIssue('localAddress', 'Local Address is required.');
    }

    if (!isContractor && !data.state) {
      addIssue('state', 'Please select a State.');
    }

    if (!isContractor && !data.city) {
      addIssue('city', 'Please select a City.');
    }

    if (data.pin) {
      if (!/^\d{6}$/.test(data.pin)) {
        addIssue('pin', 'PIN Code must be exactly 6 digits.');
      }
    } else if (!isContractor) {
      addIssue('pin', 'PIN Code is required.');
    }

    if (!data.companyId) addIssue('companyId', 'Company is required.');
    if (!data.departmentId) addIssue('departmentId', 'Department is required.');
    if (!data.designationId) addIssue('designationId', 'Designation is required.');

    if (data.status) {
      if (!EMPLOYEE_STATUS_LIST.includes(data.status)) {
        addIssue('status', 'Select Employment Status.');
      }
    } else {
      addIssue('status', 'Select Employment Status.');
    }

    if (data.swipeCardNo) {
      if (!/^[A-Za-z0-9-]{4,20}$/.test(data.swipeCardNo)) {
        addIssue('swipeCardNo', 'Swipe Card Number must be 4–20 alphanumeric characters.');
      }
    } else {
      addIssue('swipeCardNo', 'Swipe Card Number is required.');
    }

    if (data.joiningDate) {
      if (!isValidIsoDate(data.joiningDate)) {
        addIssue('joiningDate', 'Enter a valid Joining Date.');
      } else {
        const maxFuture = new Date();
        maxFuture.setFullYear(maxFuture.getFullYear() + 1);
        if (new Date(`${data.joiningDate}T00:00:00Z`) > maxFuture) {
          addIssue('joiningDate', 'Joining Date cannot be more than 1 year ahead.');
        }
      }
    } else {
      addIssue('joiningDate', 'Joining Date is required.');
    }

    if (data.otAllowed) {
      if (!['Y', 'N'].includes(data.otAllowed)) {
        addIssue('otAllowed', 'Select Overtime Allowed.');
      }
    } else {
      addIssue('otAllowed', 'Select Overtime Allowed.');
    }

    if (data.entryRequired) {
      if (!['1', '2', '4'].includes(data.entryRequired)) {
        addIssue('entryRequired', 'Select Daily Punches Required.');
      }
    } else {
      addIssue('entryRequired', 'Select Daily Punches Required.');
    }

    if (data.shiftType) {
      if (!['F', 'R', 'G'].includes(data.shiftType)) {
        addIssue('shiftType', 'Select Shift Type.');
      }
    } else {
      addIssue('shiftType', 'Select Shift Type.');
    }

    if (!data.shift1) {
      addIssue('shift1', 'Select Primary Shift.');
    }

    if (data.weeklyOff1) {
      if (data.weeklyOff1 === 'NONE') {
        addIssue('weeklyOff1', 'Select 1st Weekly Off day.');
      } else if (!WEEKLY_OFF_DAY_CODES.includes(data.weeklyOff1)) {
        addIssue('weeklyOff1', 'Invalid Weekly Off day.');
      }
    } else {
      addIssue('weeklyOff1', 'Select 1st Weekly Off day.');
    }

    if (data.weeklyOff2 && !WEEKLY_OFF_DAY_CODES.includes(data.weeklyOff2)) {
      addIssue('weeklyOff2', 'Invalid 2nd Weekly Off day.');
    }

    if (
      data.dateOfBirth &&
      isValidIsoDate(data.dateOfBirth) &&
      data.joiningDate &&
      isValidIsoDate(data.joiningDate) &&
      data.joiningDate <= data.dateOfBirth
    ) {
      addIssue('joiningDate', 'Joining Date must be after Date of Birth.');
    }

    if (data.status === 'Resigned' && !data.resignDate) {
      addIssue('resignDate', 'Resign Date is required when status is Resigned.');
    } else if (data.resignDate) {
      if (!isValidIsoDate(data.resignDate)) {
        addIssue('resignDate', 'Enter a valid Resign Date.');
      } else if (
        data.joiningDate &&
        isValidIsoDate(data.joiningDate) &&
        data.resignDate < data.joiningDate
      ) {
        addIssue('resignDate', 'Resign Date cannot be before Joining Date.');
      }
    }

    if (isContractor && !String(data.contractorId ?? '').trim()) {
      addIssue('contractorId', 'Please select a Contractor from Contractor Master.');
    }
  });
