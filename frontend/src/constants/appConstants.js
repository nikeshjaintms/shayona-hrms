export const ROUTES = {
  OVERVIEW: 'overview',
  EMPLOYEES: 'employees',
  CONTRACTORS: 'contractors',
  DEPARTMENTS: 'departments',
  DESIGNATIONS: 'designations',
  ATTENDANCE: 'attendance',
  MY_ATTENDANCE: 'my-attendance',
  SALARY: 'salary',
  LOCKER: 'locker',
  USERS: 'users',
  ROLES_PERMISSIONS: 'roles-permissions',
  PERMISSIONS: 'permissions',
  PROFILE: 'profile',
};

export const ROUTE_PATHS = {
  [ROUTES.OVERVIEW]: '/',
  [ROUTES.EMPLOYEES]: '/employees',
  [ROUTES.CONTRACTORS]: '/contractors',
  [ROUTES.DEPARTMENTS]: '/departments',
  [ROUTES.DESIGNATIONS]: '/designations',
  [ROUTES.ATTENDANCE]: '/attendance',
  [ROUTES.MY_ATTENDANCE]: '/my-attendance',
  [ROUTES.SALARY]: '/salary',
  [ROUTES.LOCKER]: '/locker',
  [ROUTES.USERS]: '/users',
  [ROUTES.ROLES_PERMISSIONS]: '/roles-permissions',
  [ROUTES.PERMISSIONS]: '/permissions',
  [ROUTES.PROFILE]: '/profile',
};

export const EMPLOYEE_STATUS = {
  ALL: 'All',
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
  RESIGNED: 'Resigned',
};

export const EMPLOYEE_STATUS_LIST = [
  EMPLOYEE_STATUS.ACTIVE,
  EMPLOYEE_STATUS.INACTIVE,
  EMPLOYEE_STATUS.RESIGNED,
];

export const EMPLOYEE_STATUS_FILTERS = [
  EMPLOYEE_STATUS.ALL,
  ...EMPLOYEE_STATUS_LIST,
];

export const CONTRACTOR_STATUS = {
  ACTIVE: 'Active',
  INACTIVE: 'Inactive',
};

export const FORM_MODES = {
  VIEW: 'view',
  ADD: 'add',
  EDIT: 'edit',
};

export const ROSTER_TABS = {
  CALENDAR: 'calendar',
  MATRIX: 'matrix',
};

export const WEEKLY_OFF_DAY_CODES = [
  'NONE',
  'SUN',
  'MON',
  'TUE',
  'WED',
  'THU',
  'FRI',
  'SAT',
];
