import {
  EMPLOYEE_STATUS_LIST,
  WEEKLY_OFF_DAY_CODES,
} from '@/constants/appConstants';
import { useGetEmployeeMasterOptionsQuery } from './employeeApi';

const DEFAULT_FALLBACK_OPTIONS = {
  companies: [
    {
      id: '01 - Shayona Glass Decor Pvt Ltd',
      label: 'Shayona Glass Decor Pvt Ltd',
    },
  ],
  departments: [{ id: '01 - STAFF', label: 'STAFF' }],
  designations: [{ id: '01 - STAFF', label: 'STAFF' }],
  categories: [{ id: '01 - DEMO', label: 'DEMO' }],
  otAllowedOptions: ['Y', 'N'],
  entryRequiredOptions: ['1', '2', '4'],
  statusOptions: EMPLOYEE_STATUS_LIST,
  shiftTypes: [{ value: 'F', label: 'F (Fixed)' }],
  shifts: ['NA'],
  weeklyOffDays: WEEKLY_OFF_DAY_CODES,
  saturdayOrdinals: [1, 2, 3, 4, 5],
  genderOptions: [
    { value: 'M', label: 'Male' },
    { value: 'F', label: 'Female' },
  ],
  qualifications: [],
  statesAndCities: {},
};

export function useEmployeeMasterOptions() {
  const { data, isLoading, error } = useGetEmployeeMasterOptionsQuery();
  const raw = data?.options || DEFAULT_FALLBACK_OPTIONS;
  const statesAndCities = raw.statesAndCities || {};
  const stateOptions = Object.keys(statesAndCities).sort((a, b) =>
    a.localeCompare(b)
  );

  return {
    companies: raw.companies || DEFAULT_FALLBACK_OPTIONS.companies,
    departments: raw.departments || DEFAULT_FALLBACK_OPTIONS.departments,
    designations: raw.designations || DEFAULT_FALLBACK_OPTIONS.designations,
    categories: raw.categories || DEFAULT_FALLBACK_OPTIONS.categories,
    otAllowedOptions:
      raw.otAllowedOptions || DEFAULT_FALLBACK_OPTIONS.otAllowedOptions,
    entryRequiredOptions:
      raw.entryRequiredOptions || DEFAULT_FALLBACK_OPTIONS.entryRequiredOptions,
    statusOptions: raw.statusOptions || DEFAULT_FALLBACK_OPTIONS.statusOptions,
    shiftTypes: raw.shiftTypes || DEFAULT_FALLBACK_OPTIONS.shiftTypes,
    shifts: raw.shifts || DEFAULT_FALLBACK_OPTIONS.shifts,
    weeklyOffDays: raw.weeklyOffDays || DEFAULT_FALLBACK_OPTIONS.weeklyOffDays,
    saturdayOrdinals:
      raw.saturdayOrdinals || DEFAULT_FALLBACK_OPTIONS.saturdayOrdinals,
    genderOptions: raw.genderOptions || DEFAULT_FALLBACK_OPTIONS.genderOptions,
    qualifications:
      raw.qualifications || DEFAULT_FALLBACK_OPTIONS.qualifications,
    statesAndCities,
    stateOptions,
    isLoading,
    error,
  };
}

export function isContractorCategory(categoryId) {
  return /contract/i.test(String(categoryId || ''));
}

export function getCitiesForState(stateName, statesAndCities = {}) {
  if (!stateName) return [];
  return statesAndCities[stateName] || [];
}

export function resolveOptionLabel(options = [], id, fallback = '') {
  const match = options.find((opt) => opt.id === id);
  if (match) return match.label;
  const parts = String(id || '').split(' - ');
  return parts.length > 1 ? parts.slice(1).join(' - ') : fallback || id || '';
}

export function getNextEmployeeDefaults(
  employees = [],
  masterOptions = DEFAULT_FALLBACK_OPTIONS,
  serverStats = null
) {
  let nextCode = serverStats?.nextEmployeeCode;

  if (!nextCode) {
    const maxCode = employees.reduce((max, emp) => {
      const num = Number.parseInt(emp.employeeCode, 10);
      return Number.isFinite(num) && num > max ? num : max;
    }, 0);
    const nextNum = maxCode + 1;
    nextCode = String(nextNum).padStart(4, '0');
  }
  const nextUserId = nextCode;

  const companies = masterOptions.companies || DEFAULT_FALLBACK_OPTIONS.companies;
  const departments =
    masterOptions.departments || DEFAULT_FALLBACK_OPTIONS.departments;
  const designations =
    masterOptions.designations || DEFAULT_FALLBACK_OPTIONS.designations;
  const categories =
    masterOptions.categories || DEFAULT_FALLBACK_OPTIONS.categories;

  return {
    employeeCode: nextCode,
    codeAlias: '',
    name: '',
    fatherName: '',
    dateOfBirthEnabled: false,
    dateOfBirth: '',
    sex: 'M',
    email: '',
    qualification: '',
    permanentAddress: '',
    localAddress: '',
    city: '',
    pin: '',
    state: 'Gujarat',
    mobile: '',
    experienceHistory: '',
    aadhaarNo: '',
    panNo: '',
    photo: '',
    companyId: companies[0]?.id || '01 - Shayona Glass Decor Pvt Ltd',
    companyName: companies[0]?.label || 'Shayona Glass Decor Pvt Ltd',
    departmentId: departments[0]?.id || '01 - STAFF',
    departmentName: departments[0]?.label || 'STAFF',
    designationId: designations[0]?.id || '01 - STAFF',
    designationName: designations[0]?.label || 'STAFF',
    categoryId: categories[0]?.id || '01 - DEMO',
    categoryName: categories[0]?.label || 'DEMO',
    contractorId: '',
    contractorName: '',
    otAllowed: 'Y',
    swipeCardNo: '',
    joiningDateEnabled: true,
    joiningDate: new Date().toISOString().slice(0, 10),
    resignDateEnabled: false,
    resignDate: '',
    entryRequired: '2',
    status: 'Active',
    userId: nextUserId,
    shiftType: 'F',
    shift1: 'NA',
    weeklyOff1: 'SUN',
    weeklyOff2: 'SUN',
    saturdayOff: [],
    saturdayHalfDay: [],
    showOvertime: true,
  };
}

export const FIELD_TAB_MAP = {
  employeeCode: 'personal',
  name: 'personal',
  codeAlias: 'personal',
  fatherName: 'personal',
  dateOfBirth: 'personal',
  sex: 'personal',
  email: 'personal',
  mobile: 'personal',
  qualification: 'personal',
  aadhaarNo: 'personal',
  panNo: 'personal',
  permanentAddress: 'personal',
  localAddress: 'personal',
  state: 'personal',
  city: 'personal',
  pin: 'personal',
  experienceHistory: 'personal',
  photo: 'personal',
  companyId: 'department',
  departmentId: 'department',
  designationId: 'department',
  categoryId: 'personal',
  contractorId: 'personal',
  status: 'department',
  userId: 'personal',
  swipeCardNo: 'department',
  joiningDate: 'department',
  resignDate: 'department',
  otAllowed: 'department',
  entryRequired: 'department',
  shiftType: 'shift',
  shift1: 'shift',
  weeklyOff1: 'shift',
  weeklyOff2: 'shift',
};
