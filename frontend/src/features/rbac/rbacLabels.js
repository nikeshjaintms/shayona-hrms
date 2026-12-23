import {
  BriefcaseBusiness,
  Building2,
  CalendarCheck2,
  CalendarClock,
  FolderLock,
  HardHat,
  KeyRound,
  ShieldCheck,
  UserCircle,
  UserCog,
  Users,
  WalletCards,
} from 'lucide-react';

export const MODULE_META = {
  Department: {
    label: 'Department Master',
    description: 'Departments & employee assignments',
    icon: Building2,
    order: 1,
  },
  Designation: {
    label: 'Designation Master',
    description: 'Job titles & employee assignments',
    icon: BriefcaseBusiness,
    order: 2,
  },
  Contractor: {
    label: 'Contractor Master',
    description: 'Contractors & manpower assignments',
    icon: HardHat,
    order: 3,
  },
  Employee: {
    label: 'Employees',
    description: 'Employee directory & bulk import/export',
    icon: Users,
    order: 4,
  },
  Roster: {
    label: 'Shift Rosters',
    description: 'Shift calendar & monthly matrix',
    icon: CalendarClock,
    order: 5,
  },
  Attendance: {
    label: 'Attendance',
    description: 'Daily punches, imports & reports',
    icon: CalendarCheck2,
    order: 6,
  },
  Salary: {
    label: 'Salary & Payroll',
    description: 'Structures, slips, bonus & transfers',
    icon: WalletCards,
    order: 7,
  },
  Locker: {
    label: 'DigiLocker',
    description: 'Encrypted documents & audit verification',
    icon: FolderLock,
    order: 8,
  },
  Profile: {
    label: 'My Profile',
    description: 'Personal account details',
    icon: UserCircle,
    order: 9,
  },
  Role: {
    label: 'Roles',
    description: 'Access control roles',
    icon: ShieldCheck,
    order: 10,
  },
  Permission: {
    label: 'Permissions',
    description: 'CASL permission rules',
    icon: KeyRound,
    order: 11,
  },
  User: {
    label: 'Users',
    description: 'User accounts & role assignments',
    icon: UserCog,
    order: 12,
  },
};

export const ACTION_META = {
  read: { label: 'View', order: 1 },
  create: { label: 'Add', order: 2 },
  update: { label: 'Edit', order: 3 },
  delete: { label: 'Delete', order: 4 },
  assign: { label: 'Assign', order: 5 },
  import: { label: 'Import', order: 6 },
  export: { label: 'Export', order: 7 },
  verify: { label: 'Verify', order: 8 },
  manage: { label: 'Manage', order: 9 },
};

export const CORE_ACTIONS = ['read', 'create', 'update', 'delete'];

export function getModuleMeta(subject) {
  return (
    MODULE_META[subject] || {
      label: subject,
      description: '',
      icon: KeyRound,
      order: 99,
    }
  );
}

export function getActionLabel(action) {
  return ACTION_META[action]?.label || action;
}

export function sortActions(actions) {
  return [...actions].sort((a, b) => {
    const ao = ACTION_META[a]?.order ?? 99;
    const bo = ACTION_META[b]?.order ?? 99;
    if (ao !== bo) return ao - bo;
    return a.localeCompare(b);
  });
}

export function sortSubjects(subjects) {
  return [...subjects].sort((a, b) => {
    const ao = getModuleMeta(a).order;
    const bo = getModuleMeta(b).order;
    if (ao !== bo) return ao - bo;
    return a.localeCompare(b);
  });
}
