import {
  BriefcaseBusiness,
  Building2,
  CalendarCheck2,
  FolderLock,
  HardHat,
  LayoutGrid,
  UserCircle,
  Users,
  WalletCards,
} from 'lucide-react';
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
      { id: ROUTES.DEPARTMENTS, label: 'Department Master', icon: Building2 },
      {
        id: ROUTES.DESIGNATIONS,
        label: 'Designation Master',
        icon: BriefcaseBusiness,
      },
      { id: ROUTES.CONTRACTORS, label: 'Contractor Master', icon: HardHat },
    ],
  },
  {
    label: 'Workforce',
    items: [{ id: ROUTES.EMPLOYEES, label: 'Employees', icon: Users }],
  },
  {
    label: 'Attendance & Payroll',
    items: [
      {
        id: ROUTES.ATTENDANCE,
        label: 'Attendance',
        icon: CalendarCheck2,
        allowedRoles: ['admin', 'hr'],
      },
      {
        id: ROUTES.SALARY,
        label: 'Salary',
        icon: WalletCards,
        allowedRoles: ['admin', 'hr'],
      },
    ],
  },
  {
    label: 'Documents',
    items: [{ id: ROUTES.LOCKER, label: 'DigiLocker', icon: FolderLock }],
  },
  {
    label: 'Account',
    items: [{ id: ROUTES.PROFILE, label: 'My Profile', icon: UserCircle }],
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
