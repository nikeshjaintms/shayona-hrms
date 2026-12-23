import {
  Activity,
  BriefcaseBusiness,
  Building2,
  CalendarCheck2,
  Clock3,
  FolderLock,
  HardHat,
  IndianRupee,
  Timer,
  UserCircle,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertBanner } from '@/components/ui/alert-banner';
import { Badge } from '@/components/ui/badge';
import { ROUTES } from '@/constants/appConstants';
import { ChartEmptyState, DashboardChartCard } from './DashboardChartCard';
import {
  BRAND,
  CHART_INITIAL_SIZE,
  formatInrFull,
  getFirstName,
} from './dashboardFormatters';
import {
  CustomTooltip,
  DashboardHeader,
  KpiCard,
} from './DashboardPrimitives';

export function EmployeeDashboard({
  user,
  summary,
  days,
  onDaysChange,
  onRefresh,
  isFetching,
  onNavigate,
}) {
  const permissions = summary.permissions || {};
  const masters = summary.masters || {};
  const workforce = summary.workforce;
  const personal = summary.personal || {};

  const firstName = getFirstName(user);
  const employee = personal.employee;
  const monthSummary = personal.monthSummary;
  const latestSalary = personal.mySalary?.[0] || null;

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const subtitleParts = [todayFormatted];
  if (employee?.employeeCode) subtitleParts.push(`ID: ${employee.employeeCode}`);
  if (employee?.departmentName) subtitleParts.push(employee.departmentName);
  if (employee?.designationName) subtitleParts.push(employee.designationName);

  const quickActions = [
    { route: ROUTES.MY_ATTENDANCE, label: 'My Attendance', icon: Clock3 },
    { route: ROUTES.PROFILE, label: 'My Profile', icon: UserCircle },
    permissions.canReadLocker && {
      route: ROUTES.LOCKER,
      label: 'DigiLocker',
      icon: FolderLock,
    },
    permissions.canReadEmployees && {
      route: ROUTES.EMPLOYEES,
      label: 'Employees',
      icon: Users,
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
  ].filter(Boolean);

  const assignedModules = [
    workforce && {
      key: 'emp',
      label: 'Employees Directory',
      value: workforce.total,
      icon: Users,
      route: ROUTES.EMPLOYEES,
    },
    masters.departments !== null &&
      masters.departments !== undefined && {
        key: 'dept',
        label: 'Departments',
        value: masters.departments,
        icon: Building2,
        route: ROUTES.DEPARTMENTS,
      },
    masters.designations !== null &&
      masters.designations !== undefined && {
        key: 'desg',
        label: 'Designations',
        value: masters.designations,
        icon: BriefcaseBusiness,
        route: ROUTES.DESIGNATIONS,
      },
    masters.contractors !== null &&
      masters.contractors !== undefined && {
        key: 'cont',
        label: 'Contractors',
        value: masters.contractors,
        icon: HardHat,
        route: ROUTES.CONTRACTORS,
      },
    permissions.canReadLocker && {
      key: 'locker',
      label: 'My Locker Vault',
      value: personal.myDocumentsCount ?? masters.lockerDocuments ?? 0,
      icon: FolderLock,
      route: ROUTES.LOCKER,
    },
  ].filter(Boolean);

  return (
    <section aria-label="Employee self-service dashboard" className="space-y-4">
      <DashboardHeader
        eyebrow="My Workspace"
        title={`Hello, ${firstName}`}
        subtitle={subtitleParts.join(' · ')}
        badgeLabel="Employee Portal"
        badgeVariant="outline"
        accentBarStyle={{
          background: 'linear-gradient(90deg, #00adef 0%, #018136 100%)',
        }}
        icon={UserCircle}
        iconClassName="bg-[#e6f7fe] text-[#0077a8]"
        days={days}
        onDaysChange={onDaysChange}
        onRefresh={onRefresh}
        isFetching={isFetching}
        quickActions={quickActions}
        onNavigate={onNavigate}
        surfaceClassName="bg-gradient-to-br from-white via-white to-[#f0f9fd]"
      />

      {!personal.linked ? (
        <AlertBanner
          variant="info"
          title="No employee record linked yet"
          message="Please contact HR to link your employee code in the Users module to view your attendance hours, punch history, and salary slips."
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label={`Days Present (${monthSummary?.label || 'Month'})`}
              value={monthSummary?.daysPresent ?? 0}
              subtext={`${monthSummary?.totalPunches ?? 0} total punches recorded`}
              icon={CalendarCheck2}
              iconBg="bg-[#e6f6ec] text-[#018136]"
              barColor="bg-[#018136]"
              onClick={
                onNavigate ? () => onNavigate(ROUTES.MY_ATTENDANCE) : undefined
              }
            />
            <KpiCard
              label="Total Work Hours"
              value={monthSummary?.totalWorkHours || '00:00'}
              subtext={`Avg ${monthSummary?.avgHoursPerDay ?? 0} hrs / active day`}
              icon={Clock3}
              iconBg="bg-[#e6f7fe] text-[#0077a8]"
              barColor="bg-[#00adef]"
              onClick={
                onNavigate ? () => onNavigate(ROUTES.MY_ATTENDANCE) : undefined
              }
            />
            <KpiCard
              label="Total Punches"
              value={monthSummary?.totalPunches ?? 0}
              subtext={`${personal.windowSummary?.totalPunches ?? 0} in last ${days} days`}
              icon={Activity}
              iconBg="bg-[#fde7f3] text-[#c40073]"
              barColor="bg-[#ee008c]"
            />
            <KpiCard
              label="Single-Punch Days"
              value={monthSummary?.singlePunchDays ?? 0}
              subtext={
                (monthSummary?.singlePunchDays ?? 0) > 0
                  ? 'Please inform HR about missing punch'
                  : 'All punch pairs complete'
              }
              icon={Timer}
              iconBg="bg-[#fff8d6] text-[#9b7a00]"
              barColor="bg-[#ffcd00]"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <DashboardChartCard
              title="Daily Work Hours Trend"
              subtitle={`${personal.windowStart || ''} to ${personal.windowEnd || ''}`}
              icon={Clock3}
              accentClass="bg-[#e6f7fe] text-[#0077a8]"
              badge={
                personal.isHistoricalWindow ? (
                  <Badge variant="gold" className="text-[10px]">
                    Latest {days}d with data
                  </Badge>
                ) : null
              }
              className="lg:col-span-8"
            >
              {personal.dailyHours?.some((d) => d.punchCount > 0) ? (
                <div className="h-[250px] w-full min-w-0">
                  <ResponsiveContainer
                    width="100%"
                    height="100%"
                    minWidth={0}
                    initialDimension={CHART_INITIAL_SIZE}
                  >
                    <BarChart
                      data={personal.dailyHours}
                      margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={BRAND.grid}
                        vertical={false}
                      />
                      <XAxis
                        dataKey="label"
                        tick={{ fill: BRAND.slate, fontSize: 11 }}
                        axisLine={{ stroke: BRAND.grid }}
                        tickLine={false}
                        minTickGap={16}
                      />
                      <YAxis
                        tick={{ fill: BRAND.slate, fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                        unit="h"
                      />
                      <Tooltip
                        content={
                          <CustomTooltip
                            valueFormatter={(_val, entry) =>
                              `${entry.payload?.workHours || '00:00'} hrs (${entry.payload?.status || ''})`
                            }
                          />
                        }
                      />
                      <Bar
                        dataKey="workHoursDecimal"
                        name="Worked Hours"
                        radius={[6, 6, 0, 0]}
                      >
                        {personal.dailyHours.map((entry) => (
                          <Cell
                            key={entry.date}
                            fill={
                              entry.status === 'Single Punch'
                                ? BRAND.gold
                                : entry.status === 'Present'
                                  ? BRAND.cyan
                                  : BRAND.grid
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <ChartEmptyState message="No personal attendance punches recorded in this window." />
              )}
            </DashboardChartCard>

            <DashboardChartCard
              title="My Summary Card"
              subtitle="Shift, latest salary & vault status"
              icon={IndianRupee}
              accentClass="bg-[#e6f6ec] text-[#018136]"
              className="lg:col-span-4"
            >
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-border bg-[#f8fcfe] p-3">
                  <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                    Assigned Shift
                  </p>
                  <p className="mt-1 font-semibold text-foreground">
                    {employee?.shift1 && employee.shift1 !== 'NA'
                      ? employee.shift1
                      : 'Flexible / As Scheduled'}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-[#e6f6ec]/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                      Latest Salary
                    </p>
                    {latestSalary && (
                      <Badge
                        variant={
                          latestSalary.status === 'Transferred'
                            ? 'secondary'
                            : 'gold'
                        }
                      >
                        {latestSalary.status}
                      </Badge>
                    )}
                  </div>
                  {latestSalary ? (
                    <>
                      <p className="mt-1 text-xl font-bold text-foreground tabular-nums">
                        {formatInrFull(latestSalary.netSalary)}
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {latestSalary.label} · {latestSalary.presentDays} days ·{' '}
                        {latestSalary.overtimeHours} OT hrs
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-muted-foreground">
                      No salary slip processed yet.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-border bg-[#f8fcfe] p-3">
                  <div>
                    <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                      My DigiLocker Docs
                    </p>
                    <p className="mt-0.5 text-lg font-bold text-foreground tabular-nums">
                      {personal.myDocumentsCount ?? 0}
                    </p>
                  </div>
                  <FolderLock className="h-5 w-5 text-primary" />
                </div>
              </div>
            </DashboardChartCard>

            <DashboardChartCard
              title="Recent Attendance History"
              subtitle="Your latest recorded punch days"
              icon={CalendarCheck2}
              accentClass="bg-[#e6f6ec] text-[#018136]"
              className={
                personal.mySalary?.length ? 'lg:col-span-7' : 'lg:col-span-12'
              }
            >
              {personal.recentPunches?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                        <th className="pb-2 pr-3">Date</th>
                        <th className="pb-2 pr-3">First In</th>
                        <th className="pb-2 pr-3">Last Out</th>
                        <th className="pb-2 pr-3 text-right">Punches</th>
                        <th className="pb-2 pr-3 text-right">Hours</th>
                        <th className="pb-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60">
                      {personal.recentPunches.map((row) => (
                        <tr key={row.date}>
                          <td className="py-2 pr-3 font-medium text-foreground">
                            {row.label}
                          </td>
                          <td className="py-2 pr-3 font-mono text-muted-foreground">
                            {row.firstPunch || '—'}
                          </td>
                          <td className="py-2 pr-3 font-mono text-muted-foreground">
                            {row.lastPunch || '—'}
                          </td>
                          <td className="py-2 pr-3 text-right tabular-nums">
                            {row.punchCount}
                          </td>
                          <td className="py-2 pr-3 text-right font-semibold tabular-nums">
                            {row.workHours}
                          </td>
                          <td className="py-2 text-right">
                            <Badge
                              variant={
                                row.status === 'Single Punch'
                                  ? 'gold'
                                  : 'secondary'
                              }
                            >
                              {row.status}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <ChartEmptyState message="No recent attendance punches found." />
              )}
            </DashboardChartCard>

            {personal.mySalary?.length > 0 && (
              <DashboardChartCard
                title="My Recent Salary Slips"
                subtitle="Latest monthly salary payouts"
                icon={IndianRupee}
                accentClass="bg-[#fff8d6] text-[#9b7a00]"
                className="lg:col-span-5"
              >
                <div className="divide-y divide-border/60 text-xs">
                  {personal.mySalary.map((slip) => (
                    <div
                      key={slip.month}
                      className="flex items-center justify-between gap-3 py-2.5"
                    >
                      <div>
                        <p className="font-semibold text-foreground">
                          {slip.label}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {slip.presentDays} days · {slip.workedHours} hrs
                          {slip.overtimeHours > 0
                            ? ` · ${slip.overtimeHours} OT`
                            : ''}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-foreground tabular-nums">
                          {formatInrFull(slip.netSalary)}
                        </p>
                        <Badge
                          variant={
                            slip.status === 'Transferred' ? 'secondary' : 'gold'
                          }
                          className="mt-0.5"
                        >
                          {slip.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </DashboardChartCard>
            )}
          </div>
        </>
      )}

      {assignedModules.length > 0 && (
        <div className="rounded-2xl border border-border bg-card p-4 shadow-xs">
          <p className="mb-3 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
            Assigned Module Access
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {assignedModules.map(({ key, label, value, icon: Icon, route }) => (
              <button
                key={key}
                type="button"
                onClick={() => onNavigate?.(route)}
                className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-[#f8fcfe] px-3.5 py-2.5 text-left transition-colors hover:border-primary/50 hover:bg-[#e6f7fe]"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-medium text-muted-foreground">
                    {label}
                  </p>
                  <p className="text-lg font-bold text-foreground tabular-nums">
                    {value}
                  </p>
                </div>
                <Icon className="h-4 w-4 shrink-0 text-primary" />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
