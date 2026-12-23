import {
  Activity,
  Building2,
  CalendarCheck2,
  Clock3,
  FolderLock,
  IndianRupee,
  KeyRound,
  ShieldCheck,
  TrendingUp,
  UserCog,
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
  formatBytes,
  formatDateTime,
  formatInrCompact,
  formatInrFull,
  getFirstName,
} from './dashboardFormatters';
import {
  CustomTooltip,
  DashboardHeader,
  KpiCard,
} from './DashboardPrimitives';

export function AdminDashboard({
  user,
  summary,
  days,
  onDaysChange,
  onRefresh,
  isFetching,
  onNavigate,
}) {
  const permissions = summary.permissions || {};
  const workforce = summary.workforce;
  const attendance = summary.attendance;
  const payroll = summary.payroll;
  const system = summary.system;
  const locker = summary.locker;
  const personal = summary.personal;

  const firstName = getFirstName(user);
  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const kpiCards = [];
  if (system?.users) {
    kpiCards.push({
      key: 'users',
      label: 'System Users',
      value: system.users.total,
      subtext: `${system.users.active} active · ${system.users.inactive} inactive`,
      icon: UserCog,
      iconBg: 'bg-[#e6f7fe] text-[#0077a8]',
      barColor: 'bg-[#00adef]',
      onClick: onNavigate ? () => onNavigate(ROUTES.USERS) : undefined,
    });
  }
  if (system?.rbac) {
    kpiCards.push({
      key: 'rbac',
      label: 'Roles & Rules',
      value: system.rbac.totalRoles,
      subtext: `${system.rbac.totalPermissions} permissions · ${system.rbac.assignedLinks} links`,
      icon: ShieldCheck,
      iconBg: 'bg-[#fde7f3] text-[#c40073]',
      barColor: 'bg-[#ee008c]',
      onClick: onNavigate
        ? () => onNavigate(ROUTES.ROLES_PERMISSIONS)
        : undefined,
    });
  }
  if (workforce) {
    kpiCards.push({
      key: 'employees',
      label: 'Total Employees',
      value: workforce.total,
      subtext: `${workforce.active} active · ${workforce.otEnabled} OT eligible`,
      icon: Users,
      iconBg: 'bg-[#e6f6ec] text-[#018136]',
      barColor: 'bg-[#018136]',
      onClick: onNavigate ? () => onNavigate(ROUTES.EMPLOYEES) : undefined,
    });
  }
  if (payroll?.latestMonth) {
    kpiCards.push({
      key: 'payroll',
      label: `Net Payroll (${payroll.latestMonth.label})`,
      value: formatInrCompact(payroll.latestMonth.netSalary),
      subtext: `${payroll.latestMonth.transferredCount}/${payroll.latestMonth.headcount} transferred`,
      icon: IndianRupee,
      iconBg: 'bg-[#fff8d6] text-[#9b7a00]',
      barColor: 'bg-[#ffcd00]',
      onClick: onNavigate ? () => onNavigate(ROUTES.SALARY) : undefined,
    });
  }
  if (locker) {
    kpiCards.push({
      key: 'locker',
      label: 'DigiLocker Vault',
      value: locker.totalDocuments,
      subtext: `${formatBytes(locker.totalSizeBytes)} · ${locker.auditEventCount} audit logs`,
      icon: FolderLock,
      iconBg: 'bg-[#e6f7fe] text-[#0077a8]',
      barColor: 'bg-[#0077a8]',
      onClick: onNavigate ? () => onNavigate(ROUTES.LOCKER) : undefined,
    });
  }

  const quickActions = [
    permissions.canReadUsers && {
      route: ROUTES.USERS,
      label: 'Users',
      icon: UserCog,
    },
    (permissions.canManageAll ||
      String(user?.role || '').toLowerCase() === 'admin') && {
      route: ROUTES.ROLES_PERMISSIONS,
      label: 'Roles & Permissions',
      icon: ShieldCheck,
    },
    (permissions.canManageAll ||
      String(user?.role || '').toLowerCase() === 'admin') && {
      route: ROUTES.PERMISSIONS,
      label: 'Permissions',
      icon: KeyRound,
    },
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
    permissions.canReadLocker && {
      route: ROUTES.LOCKER,
      label: 'DigiLocker',
      icon: FolderLock,
    },
  ].filter(Boolean);

  return (
    <section aria-label="Admin command center dashboard" className="space-y-4">
      <DashboardHeader
        eyebrow="Administration & Security"
        title={`Admin Command Center — ${firstName}`}
        subtitle={`${todayFormatted}${
          attendance?.latestPunchDate
            ? ` · Latest punch sync: ${attendance.latestPunchDate}`
            : ''
        }`}
        badgeLabel="Admin View"
        badgeVariant="default"
        icon={ShieldCheck}
        iconClassName="bg-[#1e242b] text-[#00adef]"
        days={days}
        onDaysChange={onDaysChange}
        onRefresh={onRefresh}
        isFetching={isFetching}
        quickActions={quickActions}
        onNavigate={onNavigate}
        surfaceClassName="bg-gradient-to-br from-white via-white to-[#f0f9fd]"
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
            title="Organization Attendance Trend"
            subtitle={`${attendance.windowStart} to ${attendance.windowEnd} · Avg ${attendance.summary.avgDailyPresent}/day`}
            icon={TrendingUp}
            accentClass="bg-[#e6f7fe] text-[#0077a8]"
            badge={
              attendance.isHistoricalWindow ? (
                <Badge variant="gold" className="text-[10px]">
                  Latest {days}d with data
                </Badge>
              ) : null
            }
            className={system?.users ? 'lg:col-span-8' : 'lg:col-span-12'}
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
                      <linearGradient id="admPunches" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={BRAND.cyan} stopOpacity={0.35} />
                        <stop offset="95%" stopColor={BRAND.cyan} stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="admPresent" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={BRAND.green} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={BRAND.green} stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={BRAND.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={{ stroke: BRAND.grid }} tickLine={false} minTickGap={16} />
                    <YAxis allowDecimals={false} tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 12, paddingTop: 6 }} />
                    <Area type="monotone" dataKey="totalPunches" name="Total Punches" stroke={BRAND.cyan} strokeWidth={2.2} fill="url(#admPunches)" />
                    <Area type="monotone" dataKey="employeesPresent" name="Employees Present" stroke={BRAND.green} strokeWidth={2.2} fill="url(#admPresent)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <ChartEmptyState message="No attendance punches recorded in this window." />
            )}
          </DashboardChartCard>
        )}

        {system?.users && (
          <DashboardChartCard
            title="Accounts by Role"
            subtitle={`${system.users.total} total HRMS login accounts`}
            icon={UserCog}
            accentClass="bg-[#fde7f3] text-[#c40073]"
            className={attendance ? 'lg:col-span-4' : 'lg:col-span-6'}
          >
            {system.users.byRole.length > 0 ? (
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
                        data={system.users.byRole}
                        dataKey="count"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={54}
                        outerRadius={80}
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {system.users.byRole.map((entry, idx) => (
                          <Cell
                            key={entry.role}
                            fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold text-foreground tabular-nums">
                      {system.users.total}
                    </span>
                    <span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                      Users
                    </span>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-xs">
                  {system.users.byRole.map((item, idx) => (
                    <span key={item.role} className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                      />
                      <span className="text-muted-foreground">{item.label}</span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {item.count}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <ChartEmptyState message="No user accounts found." />
            )}
          </DashboardChartCard>
        )}

        {payroll && (
          <DashboardChartCard
            title="Executive Payroll Trend"
            subtitle="Monthly regular pay, overtime & allowances"
            icon={WalletCards}
            accentClass="bg-[#fff8d6] text-[#9b7a00]"
            className={workforce ? 'lg:col-span-7' : 'lg:col-span-12'}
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

        {workforce && (
          <DashboardChartCard
            title="Headcount by Department"
            subtitle={`${workforce.active} active of ${workforce.total} employees`}
            icon={Building2}
            accentClass="bg-[#e6f6ec] text-[#018136]"
            className={payroll ? 'lg:col-span-5' : 'lg:col-span-6'}
          >
            {workforce.byDepartment.length > 0 ? (
              <div className="h-[245px] w-full min-w-0">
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
                    <YAxis type="category" dataKey="name" width={100} tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={false} tickLine={false} />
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
              <ChartEmptyState message="No employee department data available." />
            )}
          </DashboardChartCard>
        )}

        {system?.users?.recentLogins?.length > 0 && (
          <DashboardChartCard
            title="Recent User Activity"
            subtitle="Latest login timestamps across HRMS accounts"
            icon={Activity}
            accentClass="bg-[#e6f7fe] text-[#0077a8]"
            className={locker ? 'lg:col-span-6' : 'lg:col-span-12'}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                    <th className="pb-2 pr-3">User</th>
                    <th className="pb-2 pr-3">Role</th>
                    <th className="pb-2 pr-3">Status</th>
                    <th className="pb-2 text-right">Last Login</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {system.users.recentLogins.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-foreground">{item.name}</div>
                        <div className="text-[11px] text-muted-foreground">{item.email}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant="outline" className="capitalize">
                          {item.role}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={item.isActive ? 'secondary' : 'destructive'}>
                          {item.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right text-muted-foreground tabular-nums">
                        {formatDateTime(item.lastLoginAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </DashboardChartCard>
        )}

        {locker && (
          <DashboardChartCard
            title="DigiLocker Security Summary"
            subtitle={`${locker.verifiedEmails}/${locker.totalDocuments} email-verified · ${locker.lockedDocuments} currently locked`}
            icon={FolderLock}
            accentClass="bg-[#fde7f3] text-[#c40073]"
            className={system?.users?.recentLogins?.length ? 'lg:col-span-6' : 'lg:col-span-12'}
          >
            <div className="mb-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-border bg-[#f8fcfe] p-2.5">
                <p className="text-lg font-bold text-foreground tabular-nums">
                  {locker.totalDocuments}
                </p>
                <p className="text-[10px] font-medium text-muted-foreground uppercase">
                  Documents
                </p>
              </div>
              <div className="rounded-xl border border-border bg-[#e6f6ec]/60 p-2.5">
                <p className="text-lg font-bold text-[#018136] tabular-nums">
                  {locker.verifiedEmails}
                </p>
                <p className="text-[10px] font-medium text-muted-foreground uppercase">
                  Verified
                </p>
              </div>
              <div className="rounded-xl border border-border bg-[#fff8d6]/60 p-2.5">
                <p className="text-lg font-bold text-foreground tabular-nums">
                  {locker.auditEventCount}
                </p>
                <p className="text-[10px] font-medium text-muted-foreground uppercase">
                  Audit Events
                </p>
              </div>
            </div>
            {locker.recentDocuments.length > 0 ? (
              <div className="divide-y divide-border/60 text-xs">
                {locker.recentDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">{doc.title}</p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {doc.originalFilename} · {formatBytes(doc.fileSizeBytes)}
                      </p>
                    </div>
                    <Badge variant={doc.emailVerified ? 'secondary' : 'gold'}>
                      {doc.emailVerified ? 'Verified' : 'Unverified'}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-muted-foreground">
                No documents uploaded to DigiLocker yet.
              </p>
            )}
          </DashboardChartCard>
        )}

        {personal?.linked && (
          <DashboardChartCard
            title="My Attendance Snapshot"
            subtitle={`${personal.employee?.name || ''} (${personal.employee?.employeeCode || ''}) · ${personal.monthSummary?.label || ''}`}
            icon={Clock3}
            accentClass="bg-[#e6f6ec] text-[#018136]"
            className="lg:col-span-12"
          >
            {personal.dailyHours.some((d) => d.punchCount > 0) ? (
              <div className="h-[200px] w-full min-w-0">
                <ResponsiveContainer
                  width="100%"
                  height="100%"
                  minWidth={0}
                  initialDimension={{ width: 640, height: 200 }}
                >
                  <BarChart
                    data={personal.dailyHours}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={BRAND.grid} vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={{ stroke: BRAND.grid }} tickLine={false} minTickGap={16} />
                    <YAxis tick={{ fill: BRAND.slate, fontSize: 11 }} axisLine={false} tickLine={false} unit="h" />
                    <Tooltip
                      content={
                        <CustomTooltip
                          valueFormatter={(_val, entry) =>
                            `${entry.payload?.workHours || '00:00'} hrs (${entry.payload?.status || ''})`
                          }
                        />
                      }
                    />
                    <Bar dataKey="workHoursDecimal" name="Worked Hours" radius={[6, 6, 0, 0]}>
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
        )}
      </div>
    </section>
  );
}
