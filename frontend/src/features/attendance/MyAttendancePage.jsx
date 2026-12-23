import { useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Fingerprint,
  Info,
  UserCheck,
} from 'lucide-react';
import { useSelector } from 'react-redux';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/ui/table';
import { useGetMyAttendanceQuery } from './attendanceApi';

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function shiftMonth(monthStr, delta) {
  const [y, m] = String(monthStr || getCurrentMonth())
    .split('-')
    .map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthStr) {
  const [y, m] = String(monthStr || getCurrentMonth())
    .split('-')
    .map(Number);
  const dt = new Date(Date.UTC(y, m - 1, 1));
  return dt.toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatDateDisplay(isoDate) {
  const [y, m, d] = String(isoDate || '').split('-').map(Number);
  if (!y || !m || !d) return isoDate || '—';
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatWeekday(isoDate) {
  const [y, m, d] = String(isoDate || '').split('-').map(Number);
  if (!y || !m || !d) return '—';
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' });
}

function formatTime12h(hhmmss) {
  const match = String(hhmmss || '').match(/^(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return '—';
  let hour = Number(match[1]);
  const minute = match[2];
  const suffix = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${String(hour).padStart(2, '0')}:${minute} ${suffix}`;
}

export function MyAttendancePage({ onOpenAttendance }) {
  const user = useSelector((state) => state.auth?.user);
  const isAdmin = String(user?.role || '').toLowerCase() === 'admin';
  const [month, setMonth] = useState(getCurrentMonth);

  const { data, isFetching, error, refetch } = useGetMyAttendanceQuery({
    month,
  });

  const linked = data?.linked !== false;
  const employee = data?.employee || null;
  const rows = data?.rows || [];
  const summary = data?.summary || {
    daysPresent: 0,
    totalPunches: 0,
    singlePunchDays: 0,
    totalWorkHours: '00:00',
  };

  const columns = [
    {
      key: 'date',
      header: 'Date',
      render: (row) => (
        <div>
          <div className="font-semibold text-foreground">
            {formatDateDisplay(row.date)}
          </div>
          <div className="text-[11px] text-muted-foreground">
            {formatWeekday(row.date)}
          </div>
        </div>
      ),
    },
    {
      key: 'firstPunch',
      header: 'First In',
      cellClassName: 'font-mono text-xs font-semibold text-secondary',
      render: (row) => formatTime12h(row.firstPunch),
    },
    {
      key: 'lastPunch',
      header: 'Last Out',
      cellClassName: 'font-mono text-xs font-semibold text-foreground',
      render: (row) => (row.lastPunch ? formatTime12h(row.lastPunch) : '—'),
    },
    {
      key: 'punches',
      header: 'All Punches',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(row.punches || []).map((punch, idx) => (
            <Badge
              key={punch.id || idx}
              variant={idx % 2 === 0 ? 'secondary' : 'outline'}
              className="font-mono text-[10px]"
            >
              {idx % 2 === 0 ? 'IN' : 'OUT'} {formatTime12h(punch.time)}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      key: 'workHours',
      header: 'Work Hours',
      cellClassName: 'font-mono text-xs font-bold text-brand-cyan-dark',
      render: (row) => row.workHours || '00:00',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.status === 'Single Punch' ? 'gold' : 'secondary'}>
          {row.status}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Card with Month Selector */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CalendarCheck2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">My Attendance</h2>
            <p className="text-xs text-muted-foreground">
              {employee
                ? `${employee.name} (${employee.employeeCode})${employee.departmentName ? ` · ${employee.departmentName}` : ''}`
                : 'Your personal daily punch records and monthly work hours.'}
            </p>
          </div>
        </div>

        <div className="flex w-full items-center gap-1.5 sm:w-auto">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous month"
            onClick={() => setMonth((prev) => shiftMonth(prev, -1))}
            className="h-9 w-9 shrink-0"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <input
            type="month"
            aria-label="Select month"
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
            className="flex h-9 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-sm font-medium text-foreground sm:flex-initial"
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next month"
            onClick={() => setMonth((prev) => shiftMonth(prev, 1))}
            className="h-9 w-9 shrink-0"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {!isFetching && !linked && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-primary/5 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                No employee profile linked to this account
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {isAdmin
                  ? 'This admin login is not linked to a personal punch record. Use the Attendance module to view all employees, or link an employee email/code in Users.'
                  : 'Your login account is not linked to an employee record yet. Please contact HR to link your employee code or email.'}
              </p>
            </div>
          </div>
          {onOpenAttendance && (
            <Button
              type="button"
              size="sm"
              onClick={onOpenAttendance}
              className="shrink-0"
            >
              Open Attendance
            </Button>
          )}
        </div>
      )}

      {error && (
        <AlertBanner
          type="error"
          message={error?.data?.message || 'Unable to load your attendance.'}
        />
      )}

      {/* Monthly Summary KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Days Present</span>
            <UserCheck className="h-4 w-4 text-secondary" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {summary.daysPresent}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Work Hours</span>
            <Clock3 className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-foreground">
            {summary.totalWorkHours}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Total Punches</span>
            <Fingerprint className="h-4 w-4 text-brand-cyan-dark" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {summary.totalPunches}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>Single Punch Days</span>
            <AlertTriangle className="h-4 w-4 text-brand-gold" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-foreground">
            {summary.singlePunchDays}
          </div>
        </div>
      </div>

      {/* Daily Attendance Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-[#f8fcfe] px-4 py-3.5 sm:px-5">
          <h3 className="text-sm font-bold text-foreground">
            {formatMonthLabel(month)}
          </h3>
          {employee?.shift1 && (
            <Badge variant="outline">Shift: {employee.shift1}</Badge>
          )}
        </div>

        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.date}
          page={1}
          pageSize={Math.max(rows.length, 31)}
          isLoading={isFetching}
          loadingText="Loading your attendance..."
          errorMessage={
            error?.data?.message ||
            (error ? 'Failed to load your attendance.' : '')
          }
          onRetry={refetch}
          emptyText={`No attendance punches recorded for ${formatMonthLabel(month)}.`}
        />
      </div>
    </div>
  );
}
