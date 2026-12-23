import {
  BriefcaseBusiness,
  Building2,
  CalendarCheck2,
  FolderLock,
  HardHat,
  KeyRound,
  LayoutGrid,
  ShieldCheck,
  UserCircle,
  UserCog,
  Users,
  WalletCards,
} from 'lucide-react';
import { ACTIONS, SUBJECTS } from '@/ability/abilityConstants';
import { ROUTE_PATHS, ROUTES } from '@/constants/appConstants';

export { ROUTES, ROUTE_PATHS };

const VALID_ROUTES = new Set(Object.values(ROUTES));

export const SIDEBAR_GROUPS = [
  {
    label: 'Dashboard',
    items: [{ id: ROUTES.OVERVIEW, label: 'Overview', icon: LayoutGrid }],
  },
  {
    label: 'Masters',
    items: [
      {
        id: ROUTES.DEPARTMENTS,
        label: 'Department Master',
        icon: Building2,
        permission: { action: ACTIONS.READ, subject: SUBJECTS.DEPARTMENT },
      },
      {
        id: ROUTES.DESIGNATIONS,
        label: 'Designation Master',
        icon: BriefcaseBusiness,
        permission: { action: ACTIONS.READ, subject: SUBJECTS.DESIGNATION },
      },
      {
        id: ROUTES.CONTRACTORS,
        label: 'Contractor Master',
        icon: HardHat,
        permission: { action: ACTIONS.READ, subject: SUBJECTS.CONTRACTOR },
      },
    ],
  },
  {
    label: 'Workforce',
    items: [
      {
        id: ROUTES.EMPLOYEES,
        label: 'Employees',
        icon: Users,
        permission: { action: ACTIONS.READ, subject: SUBJECTS.EMPLOYEE },
      },
    ],
  },
  {
    label: 'Attendance & Payroll',
    items: [
      {
        id: ROUTES.ATTENDANCE,
        label: 'Attendance',
        icon: CalendarCheck2,
        permission: { action: ACTIONS.READ, subject: SUBJECTS.ATTENDANCE },
      },
      {
        id: ROUTES.SALARY,
        label: 'Salary',
        icon: WalletCards,
        permission: { action: ACTIONS.READ, subject: SUBJECTS.SALARY },
      },
    ],
  },
  {
    label: 'Documents',
    items: [
      {
        id: ROUTES.LOCKER,
        label: 'DigiLocker',
        icon: FolderLock,
        permission: { action: ACTIONS.READ, subject: SUBJECTS.LOCKER },
      },
    ],
  },
  {
    label: 'Access Control',
    items: [
      {
        id: ROUTES.USERS,
        label: 'Users',
        icon: UserCog,
        permission: { action: ACTIONS.READ, subject: SUBJECTS.USER },
      },
      {
        id: ROUTES.ROLES_PERMISSIONS,
        label: 'Roles & Permissions',
        icon: ShieldCheck,
        allowedRoles: ['admin'],
      },
      {
        id: ROUTES.PERMISSIONS,
        label: 'Permissions',
        icon: KeyRound,
        allowedRoles: ['admin'],
      },
    ],
  },
  {
    label: 'Account',
    items: [
      {
        id: ROUTES.MY_ATTENDANCE,
        label: 'My Attendance',
        icon: CalendarCheck2,
      },
      { id: ROUTES.PROFILE, label: 'My Profile', icon: UserCircle },
    ],
  },
];

export function getRouteLabel(routeId) {
  for (const group of SIDEBAR_GROUPS) {
    const match = group.items.find((item) => item.id === routeId);
    if (match) return match.label;
  }
  return 'Overview';
}

export function getRouteFromLocation() {
  const segment = window.location.pathname
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  return VALID_ROUTES.has(segment) ? segment : ROUTES.OVERVIEW;
}

export function getPathForRoute(routeId) {
  return ROUTE_PATHS[routeId] || ROUTE_PATHS[ROUTES.OVERVIEW];
}
