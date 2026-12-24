import { useGetEmployeeMasterOptionsQuery } from './employeeApi';

const EMPTY_MASTER_OPTIONS = {
  companies: [],
  departments: [],
  designations: [],
  contractors: [],
  categories: [],
  otAllowedOptions: [],
  entryRequiredOptions: [],
  statusOptions: [],
  shiftTypes: [],
  shifts: [],
  weeklyOffDays: [],
  saturdayOrdinals: [],
  genderOptions: [],
  qualifications: [],
  statesAndCities: {},
};

export function useEmployeeMasterOptions(queryOptions) {
  const { data, isLoading, isFetching, error } =
    useGetEmployeeMasterOptionsQuery(undefined, queryOptions);
  const raw = data?.options || EMPTY_MASTER_OPTIONS;
  const statesAndCities = raw.statesAndCities || {};
  const stateOptions = Object.keys(statesAndCities).sort((a, b) =>
    a.localeCompare(b)
  );

  return {
    companies: raw.companies || EMPTY_MASTER_OPTIONS.companies,
    departments: raw.departments || EMPTY_MASTER_OPTIONS.departments,
    designations: raw.designations || EMPTY_MASTER_OPTIONS.designations,
    contractors: raw.contractors || EMPTY_MASTER_OPTIONS.contractors,
    categories: raw.categories || EMPTY_MASTER_OPTIONS.categories,
    otAllowedOptions:
      raw.otAllowedOptions || EMPTY_MASTER_OPTIONS.otAllowedOptions,
    entryRequiredOptions:
      raw.entryRequiredOptions || EMPTY_MASTER_OPTIONS.entryRequiredOptions,
    statusOptions: raw.statusOptions || EMPTY_MASTER_OPTIONS.statusOptions,
    shiftTypes: raw.shiftTypes || EMPTY_MASTER_OPTIONS.shiftTypes,
    shifts: raw.shifts || EMPTY_MASTER_OPTIONS.shifts,
    weeklyOffDays: raw.weeklyOffDays || EMPTY_MASTER_OPTIONS.weeklyOffDays,
    saturdayOrdinals:
      raw.saturdayOrdinals || EMPTY_MASTER_OPTIONS.saturdayOrdinals,
    genderOptions: raw.genderOptions || EMPTY_MASTER_OPTIONS.genderOptions,
    qualifications:
      raw.qualifications || EMPTY_MASTER_OPTIONS.qualifications,
    statesAndCities,
    stateOptions,
    isLoading,
    isFetching,
    error,
  };
}

export function parseMasterOption(item) {
  const id = String(item?.id ?? '').trim();
  const label = String(item?.label || '').trim();
  let code = String(item?.code || item?.departmentCode || item?.DepartmentCode || item?.contractorCode || '').trim();
  let name = String(item?.name || item?.departmentName || item?.DepartmentName || item?.contractorName || '').trim();

  if (!name && label) {
    if (label.includes(' - ')) {
      const [prefix, ...rest] = label.split(' - ');
      if (!code) code = prefix.trim();
      name = rest.join(' - ').trim();
    } else {
      name = label;
    }
  }
  return {
    id,
    code,
    name,
    label: label || (code ? `${code} - ${name}` : name),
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
  masterOptions = EMPTY_MASTER_OPTIONS,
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

  const companies = masterOptions.companies || EMPTY_MASTER_OPTIONS.companies;
  const departments =
    masterOptions.departments || EMPTY_MASTER_OPTIONS.departments;
  const designations =
    masterOptions.designations || EMPTY_MASTER_OPTIONS.designations;
  const categories =
    masterOptions.categories || EMPTY_MASTER_OPTIONS.categories;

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
    companyId: companies[0]?.id || '',
    companyName: companies[0]?.label || '',
    departmentId: departments[0]?.id || '',
    departmentName: departments[0]?.label || '',
    designationId: designations[0]?.id || '',
    designationName: designations[0]?.label || '',
    categoryId: categories[0]?.id || '',
    categoryName: categories[0]?.label || '',
    contractorId: '',
    contractorName: '',
    otAllowed: 'Y',
    swipeCardNo: '',
    joiningDateEnabled: true,
    joiningDate: new Date().toISOString().slice(0, 10),
    resignDateEnabled: false,
    resignDate: '',
    entryRequired: '',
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
