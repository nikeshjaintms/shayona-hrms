import { useState } from 'react';
import {
  AlertTriangle,
  BriefcaseBusiness,
  Building2,
  CalendarCheck2,
  FolderLock,
  HardHat,
  IndianRupee,
  TrendingUp,
  Users,
  WalletCards,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/ui/badge';
import { ROUTES } from '@/constants/appConstants';
import { ChartEmptyState, DashboardChartCard } from './DashboardChartCard';
import {
  BRAND,
  CHART_INITIAL_SIZE,
  DONUT_COLORS,
  formatInrCompact,
  formatInrFull,
  getFirstName,
} from './dashboardFormatters';
import {
  CustomTooltip,
  DashboardHeader,
  KpiCard,
} from './DashboardPrimitives';

export function HrDashboard({
  user,
  summary,
  days,
  onDaysChange,
  onRefresh,
  isFetching,
  onNavigate,
}) {
  const [mixMode, setMixMode] = useState('category');
  const [breakdownMode, setBreakdownMode] = useState('designation');

  const permissions = summary.permissions || {};
  const workforce = summary.workforce;
  const masters = summary.masters || {};
  const attendance = summary.attendance;
  const payroll = summary.payroll;

  const firstName = getFirstName(user);
  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const kpiCards = [];
  if (workforce) {
    kpiCards.push({
      key: 'active-employees',
      label: 'Active Workforce',
      value: workforce.active,
      subtext: `${workforce.total} total · ${workforce.otEnabled} OT eligible`,
      icon: Users,
      iconBg: 'bg-[#e6f6ec] text-[#018136]',
      barColor: 'bg-[#018136]',
      onClick: onNavigate ? () => onNavigate(ROUTES.EMPLOYEES) : undefined,
    });
  }
  if (attendance) {
    kpiCards.push(
      {
        key: 'present',
        label: attendance.isHistoricalWindow ? 'Latest Present' : 'Present Today',
        value: attendance.summary.latestPresent,
        subtext: `Avg ${attendance.summary.avgDailyPresent}/day · ${attendance.summary.totalPunchesWindow} punches`,
        icon: CalendarCheck2,
        iconBg: 'bg-[#e6f7fe] text-[#0077a8]',
        barColor: 'bg-[#00adef]',
        onClick: onNavigate ? () => onNavigate(ROUTES.ATTENDANCE) : undefined,
      },
      {
        key: 'single-punch',
        label: `Single-Punch Alerts (${days}d)`,
        value: attendance.summary.singlePunchWindow,
        subtext:
          attendance.summary.singlePunchWindow > 0
            ? 'Missing IN/OUT pairs to review'
            : 'All punches properly paired',
        icon: AlertTriangle,
        iconBg: 'bg-[#fff8d6] text-[#9b7a00]',
        barColor: 'bg-[#ffcd00]',
        onClick: onNavigate ? () => onNavigate(ROUTES.ATTENDANCE) : undefined,
      },
    );
  }
  if (payroll?.latestMonth) {
    kpiCards.push({
      key: 'payroll',
      label: `Payroll (${payroll.latestMonth.label})`,
      value: formatInrCompact(payroll.latestMonth.netSalary),
      subtext: `${payroll.latestMonth.transferredCount}/${payroll.latestMonth.headcount} paid · OT ${formatInrCompact(payroll.latestMonth.overtimePay)}`,
      icon: IndianRupee,
      iconBg: 'bg-[#fde7f3] text-[#c40073]',
      barColor: 'bg-[#ee008c]',
      onClick: onNavigate ? () => onNavigate(ROUTES.SALARY) : undefined,
    });
  }
  if (masters.departments !== null && masters.departments !== undefined) {
    kpiCards.push({
      key: 'masters',
      label: 'Departments',
      value: masters.departments,
      subtext: [
        masters.designations !== null && masters.designations !== undefined
          ? `${masters.designations} designations`
          : null,
        masters.contractors !== null && masters.contractors !== undefined
          ? `${masters.contractors} contractors`
          : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'Active departments',
      icon: Building2,
      iconBg: 'bg-[#e6f7fe] text-[#0077a8]',
      barColor: 'bg-[#0077a8]',
      onClick: onNavigate ? () => onNavigate(ROUTES.DEPARTMENTS) : undefined,
    });
  }

  const quickActions = [
    permissions.canReadEmployees && {
      route: ROUTES.EMPLOYEES,
      label: 'Employees',
      icon: Users,
    },
    permissions.canReadAttendance && {
      route: ROUTES.ATTENDANCE,
      label: 'Attendance',
      icon: CalendarCheck2,
    },
    permissions.canReadSalary && {
      route: ROUTES.SALARY,
      label: 'Salary',
      icon: WalletCards,
    },
    permissions.canReadDepartments && {
      route: ROUTES.DEPARTMENTS,
      label: 'Departments',
      icon: Building2,
    },
    permissions.canReadDesignations && {
      route: ROUTES.DESIGNATIONS,
      label: 'Designations',
      icon: BriefcaseBusiness,
    },
    permissions.canReadContractors && {
      route: ROUTES.CONTRACTORS,
      label: 'Contractors',
      icon: HardHat,
    },
    permissions.canReadLocker && {
      route: ROUTES.LOCKER,
      label: 'DigiLocker',
      icon: FolderLock,
    },
  ].filter(Boolean);

  const mixData =
    mixMode === 'shift'
      ? (workforce?.byShiftType || []).map((item) => ({
          name: item.label,
          value: item.count,
        }))
      : (workforce?.byCategory || []).map((item) => ({
          name: item.name,
          value: item.count,
        }));

  const breakdownData =
    breakdownMode === 'contractor'
      ? workforce?.byContractor || []
      : workforce?.byDesignation || [];

  return (
    <section aria-label="HR operations hub dashboard" className="space-y-4">
      <DashboardHeader
        eyebrow="People & Operations"
        title={`HR Operations Hub — ${firstName}`}
        subtitle={`${todayFormatted}${
          attendance?.latestPunchDate
            ? ` · Attendance synced through ${attendance.latestPunchDate}`
            : ''
        }`}
        badgeLabel="HR View"
        badgeVariant="secondary"
        accentBarStyle={{
          background:
            'linear-gradient(90deg, #018136 0%, #00adef 60%, #ffcd00 100%)',
        }}
        icon={Users}
        iconClassName="bg-[#e6f6ec] text-[#018136]"
        days={days}
        onDaysChange={onDaysChange}
        onRefresh={onRefresh}
        isFetching={isFetching}
        quickActions={quickActions}
        onNavigate={onNavigate}
        surfaceClassName="bg-gradient-to-br from-white via-white to-[#f1fbf5]"
      />

      {kpiCards.length > 0 && (
        <div
          className={`grid gap-3 sm:grid-cols-2 ${
            kpiCards.length >= 5
              ? 'xl:grid-cols-5'
              : kpiCards.length === 4
                ? 'xl:grid-cols-4'
                : 'xl:grid-cols-3'
          }`}
        >
          {kpiCards.map(({ key, ...props }) => (
            <KpiCard key={key} {...props} />
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {attendance && (
          <DashboardChartCard
            title="Daily Attendance Trend"
            subtitle={`${attendance.windowStart} to ${attendance.windowEnd} · ${attendance.summary.activePunchDays} active day(s)`}
            icon={TrendingUp}
            accentClass="bg-[#e6f6ec] text-[#018136]"
            badge={
              attendance.isHistoricalWindow ? (
                <Badge variant="gold" className="text-[10px]">
                  Latest {days}d with data
                </Badge>
              ) : null
            }
            className={workforce ? 'lg:col-span-8' : 'lg:col-span-12'}
          >
            {attendance.trend.some((d) => d.totalPunches > 0) ? (
              <div className="h-[250px] w-full min-w-0">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  initialDimension={CHART_INITIAL_SIZE}
                >
                  <AreaChart
                    data={attendance.trend}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="hrPresent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={BRAND.green} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={BRAND.green} stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="hrPunches" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={BRAND.cyan} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={BRAND.cyan} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={BRAND.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={{ stroke: BRAND.grid }} tickLine={false} minTickGap={16} />
                    <YAxis allowDecimals={false} tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                    <Area type="monotone" dataKey="employeesPresent" name="Employees Present" stroke={BRAND.green} strokeWidth={2.2} fill="url(#hrPresent)" />
                    <Area type="monotone" dataKey="totalPunches" name="Total Punches" stroke={BRAND.cyan} strokeWidth={2.2} fill="url(#hrPunches)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmptyState message="No attendance records found in this window." />
            )}
          </DashboardChartCard>
        )}

        {workforce && (
          <DashboardChartCard
            title="Workforce Mix"
            subtitle={`Total ${workforce.total} employees`}
            icon={Users}
            accentClass="bg-[#e6f7fe] text-[#0077a8]"
            className={attendance ? 'lg:col-span-4' : 'lg:col-span-6'}
            action={
              <div className="inline-flex rounded-full border border-border bg-white p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setMixMode('category')}
                  className={
                    mixMode === 'category'
                      ? 'cursor-pointer rounded-full bg-secondary px-2.5 py-0.5 font-semibold text-white'
                      : 'cursor-pointer rounded-full px-2.5 py-0.5 text-muted-foreground hover:text-foreground'
                  }
                >
                  Category
                </button>
                <button
                  type="button"
                  onClick={() => setMixMode('shift')}
                  className={
                    mixMode === 'shift'
                      ? 'cursor-pointer rounded-full bg-secondary px-2.5 py-0.5 font-semibold text-white'
                      : 'cursor-pointer rounded-full px-2.5 py-0.5 text-muted-foreground hover:text-foreground'
                  }
                >
                  Shift
                </button>
              </div>
            }
          >
            {mixData.length > 0 ? (
              <div className="flex flex-col items-center">
                <div className="relative h-[195px] w-full min-w-0">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    minWidth={0}
                    initialDimension={{ width: 280, height: 195 }}
                  >
                    <PieChart>
                      <Pie
                        data={mixData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={54}
                        outerRadius={80}
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {mixData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-foreground tabular-nums">
                      {workforce.total}
                    </span>
                    <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                      Staff
                    </span>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs">
                  {mixData.map((item, idx) => (
                    <span key={item.name} className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                      />
                      <span className="text-muted-foreground">{item.name}</span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {item.value}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <ChartEmptyState message="No workforce records yet." />
            )}
          </DashboardChartCard>
        )}

        {workforce && (
          <DashboardChartCard
            title="Department Headcount"
            subtitle="Employee strength across departments"
            icon={Building2}
            accentClass="bg-[#fde7f3] text-[#c40073]"
            className="lg:col-span-6"
          >
            {workforce.byDepartment.length > 0 ? (
              <div className="h-[235px] w-full min-w-0">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  initialDimension={CHART_INITIAL_SIZE}
                >
                  <BarChart
                    data={workforce.byDepartment}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 8, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={BRAND.grid} horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={{ stroke: BRAND.grid }} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={105} tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" name="Employees" radius={[0, 8, 8, 0]} barSize={22}>
                      {workforce.byDepartment.map((entry, idx) => (
                        <Cell key={entry.name} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmptyState message="No departments assigned yet." />
            )}
          </DashboardChartCard>
        )}

        {workforce && (
          <DashboardChartCard
            title={
              breakdownMode === 'contractor'
                ? 'Contractor Manpower Split'
                : 'Designation Breakdown'
            }
            subtitle="Active workforce distribution"
            icon={breakdownMode === 'contractor' ? HardHat : BriefcaseBusiness}
            accentClass="bg-[#fff8d6] text-[#9b7a00]"
            className="lg:col-span-6"
            action={
              <div className="inline-flex rounded-full border border-border bg-white p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setBreakdownMode('designation')}
                  className={
                    breakdownMode === 'designation'
                      ? 'cursor-pointer rounded-full bg-primary px-2.5 py-0.5 font-semibold text-white'
                      : 'cursor-pointer rounded-full px-2.5 py-0.5 text-muted-foreground hover:text-foreground'
                  }
                >
                  Designation
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownMode('contractor')}
                  className={
                    breakdownMode === 'contractor'
                      ? 'cursor-pointer rounded-full bg-primary px-2.5 py-0.5 font-semibold text-white'
                      : 'cursor-pointer rounded-full px-2.5 py-0.5 text-muted-foreground hover:text-foreground'
                  }
                >
                  Contractor
                </button>
              </div>
            }
          >
            {breakdownData.length > 0 ? (
              <div className="h-[235px] w-full min-w-0">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  initialDimension={CHART_INITIAL_SIZE}
                >
                  <BarChart
                    data={breakdownData}
                    margin={{ top: 8, right: 16, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={BRAND.grid} vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: BRAND.slate, fontSize: 10 }} axisLine={{ stroke: BRAND.grid }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="count" name="Employees" radius={[6, 6, 0, 0]} barSize={32}>
                      {breakdownData.map((entry, idx) => (
                        <Cell key={entry.name} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmptyState message="No breakdown data available." />
            )}
          </DashboardChartCard>
        )}

        {payroll && (
          <DashboardChartCard
            title="Monthly Payroll Summary"
            subtitle="Regular pay, overtime & allowances"
            icon={WalletCards}
            accentClass="bg-[#fff8d6] text-[#9b7a00]"
            className={
              attendance?.singlePunchAlerts ? 'lg:col-span-7' : 'lg:col-span-12'
            }
          >
            {payroll.monthlyTrend.length > 0 ? (
              <div className="h-[245px] w-full min-w-0">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  initialDimension={CHART_INITIAL_SIZE}
                >
                  <BarChart data={payroll.monthlyTrend} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={BRAND.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={{ stroke: BRAND.grid }} tickLine={false} />
                    <YAxis tickFormatter={(v) => formatInrCompact(v).replace('₹', '')} tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip valueFormatter={(v) => formatInrFull(v)} />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                    <Bar dataKey="regularPay" name="Regular Pay" stackId="gross" fill={BRAND.cyan} />
                    <Bar dataKey="overtimePay" name="Overtime" stackId="gross" fill={BRAND.gold} />
                    <Bar dataKey="allowances" name="Allowances" stackId="gross" fill={BRAND.green} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmptyState message="No payroll transfers recorded yet." />
            )}
          </DashboardChartCard>
        )}

        {attendance && (
          <DashboardChartCard
            title="Single-Punch Alerts"
            subtitle="Employees needing missing punch review"
            icon={AlertTriangle}
            accentClass="bg-[#fff8d6] text-[#9b7a00]"
            className={payroll ? 'lg:col-span-5' : 'lg:col-span-12'}
          >
            {attendance.singlePunchAlerts?.length > 0 ? (
              <div className="divide-y divide-border/60 text-xs">
                {attendance.singlePunchAlerts.map((alert) => (
                  <div
                    key={`${alert.employeeId}-${alert.date}`}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">
                        {alert.name}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {alert.employeeCode}
                        {alert.departmentName ? ` · ${alert.departmentName}` : ''}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <Badge variant="gold">{alert.label}</Badge>
                      <p className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                        In: {alert.firstPunch}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-[200px] items-center justify-center rounded-xl border border-dashed border-border bg-[#f1fbf5] px-4 text-center text-xs font-medium text-[#018136]">
                No single-punch anomalies in the last {days} days.
              </div>
            )}
          </DashboardChartCard>
        )}

        {payroll?.recentTransfers?.length > 0 && (
          <DashboardChartCard
            title="Recent Salary Transfers"
            subtitle="Latest processed employee payouts"
            icon={IndianRupee}
            accentClass="bg-[#e6f6ec] text-[#018136]"
            className="lg:col-span-12"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    <th className="pb-2 pr-3">Employee</th>
                    <th className="pb-2 pr-3">Month</th>
                    <th className="pb-2 pr-3">Department</th>
                    <th className="pb-2 pr-3 text-right">Days</th>
                    <th className="pb-2 pr-3 text-right">OT Hrs</th>
                    <th className="pb-2 pr-3 text-right">Net Salary</th>
                    <th className="pb-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {payroll.recentTransfers.map((tr) => (
                    <tr key={tr.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-foreground">{tr.employeeName}</div>
                        <div className="text-[11px] text-muted-foreground">{tr.employeeCode}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-muted-foreground">{tr.label}</td>
                      <td className="py-2.5 pr-3 text-muted-foreground">{tr.departmentName || '—'}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{tr.presentDays}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{tr.overtimeHours}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold text-foreground tabular-nums">
                        {formatInrFull(tr.netSalary)}
                      </td>
                      <td className="py-2.5 text-right">
                        <Badge variant={tr.status === 'Transferred' ? 'secondary' : 'gold'}>
                          {tr.status}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DashboardChartCard>
        )}
      </div>
    </section>
  );
}
