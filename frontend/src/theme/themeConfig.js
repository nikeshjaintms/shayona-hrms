import {
  LayoutGrid,
  Users,
  Clock,
  CalendarDays,
  Wallet,
  Building2,
  BarChart3,
  Settings,
} from 'lucide-react';

export const SHAYONA_PALETTE = [
  { name: 'Primary Cyan', token: '--brand-cyan', hex: '#00ADEF' },
  { name: 'Emerald Green', token: '--brand-green', hex: '#018136' },
  { name: 'Vivid Magenta', token: '--brand-magenta', hex: '#EE008C' },
  { name: 'Accent Gold', token: '--brand-gold', hex: '#FFCD00' },
];

export const SIDEBAR_GROUPS = [
  {
    label: 'Core HRMS',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutGrid },
      { id: 'employees', label: 'Employees', icon: Users },
      { id: 'attendance', label: 'Attendance', icon: Clock },
      { id: 'leave', label: 'Leave Management', icon: CalendarDays },
      { id: 'payroll', label: 'Payroll', icon: Wallet },
    ],
  },
  {
    label: 'Administration',
    items: [
      { id: 'departments', label: 'Departments', icon: Building2 },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];
