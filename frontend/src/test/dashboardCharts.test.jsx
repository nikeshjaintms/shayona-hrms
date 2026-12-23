import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import authReducer from '@/features/auth/authSlice';
import { DashboardAnalytics } from '@/features/dashboard/DashboardAnalytics';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
      auth: authReducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

function mockSummaryResponse(summary, requestedUrls = []) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
    const url = typeof input === 'string' ? input : input.url;
    requestedUrls.push(url);
    return new Response(JSON.stringify({ success: true, summary }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  });
}

describe('Role-specific DashboardAnalytics', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders Admin Command Center with system users, RBAC, vault, and payroll', async () => {
    const requestedUrls = [];
    const onNavigate = vi.fn();

    mockSummaryResponse(
      {
        days: 14,
        dashboardVariant: 'admin',
        permissions: {
          canManageAll: true,
          canReadEmployees: true,
          canReadAttendance: true,
          canReadSalary: true,
          canReadLocker: true,
          canReadUsers: true,
          canReadRoles: true,
          canReadPermissions: true,
        },
        system: {
          users: {
            total: 3,
            active: 3,
            inactive: 0,
            byRole: [
              { role: 'admin', label: 'Admin', count: 1 },
              { role: 'hr', label: 'Hr', count: 1 },
              { role: 'employee', label: 'Employee', count: 1 },
            ],
            recentLogins: [
              {
                id: '1',
                name: 'Admin User',
                email: 'admin@shayonaglass.com',
                role: 'admin',
                isActive: true,
                lastLoginAt: '2026-12-22T11:48:33.000Z',
              },
            ],
          },
          rbac: {
            totalRoles: 3,
            activeRoles: 3,
            totalPermissions: 59,
            assignedLinks: 99,
          },
        },
        locker: {
          totalDocuments: 2,
          totalSizeBytes: 118765,
          verifiedEmails: 2,
          lockedDocuments: 0,
          auditEventCount: 89,
          recentDocuments: [
            {
              id: '1',
              title: 'Aadhar Card',
              originalFilename: 'aadhar.pdf',
              fileSizeBytes: 4096,
              emailVerified: true,
            },
          ],
        },
        workforce: {
          total: 3,
          active: 3,
          otEnabled: 2,
          byDepartment: [{ name: 'PLANNING', count: 2 }],
        },
        attendance: {
          windowStart: '2026-12-09',
          windowEnd: '2026-12-22',
          latestPunchDate: '2026-12-22',
          isHistoricalWindow: true,
          trend: [
            {
              date: '2026-12-22',
              label: '22 Dec',
              employeesPresent: 3,
              totalPunches: 10,
              singlePunchEmployees: 0,
            },
          ],
          summary: {
            latestPresent: 3,
            avgDailyPresent: 3,
            totalPunchesWindow: 10,
          },
        },
        payroll: {
          latestMonth: {
            month: '2026-12',
            label: 'Dec 2026',
            headcount: 3,
            netSalary: 103150,
            transferredCount: 3,
            overtimePay: 5180,
          },
          monthlyTrend: [
            {
              month: '2026-12',
              label: 'Dec 2026',
              regularPay: 94770,
              overtimePay: 5180,
              allowances: 8600,
              netSalary: 103150,
            },
          ],
        },
        personal: {
          linked: true,
          employee: { id: '1', employeeCode: '0001', name: 'Sachin Patel' },
          monthSummary: { label: 'Dec 2026' },
          dailyHours: [
            {
              date: '2026-12-22',
              label: '22 Dec',
              punchCount: 4,
              workHours: '09:00',
              workHoursDecimal: 9,
              status: 'Present',
            },
          ],
        },
      },
      requestedUrls,
    );

    render(
      <Provider store={createTestStore()}>
        <DashboardAnalytics
          user={{ name: 'Admin User', role: 'admin' }}
          onNavigate={onNavigate}
        />
      </Provider>,
    );

    expect(
      await screen.findByText(/Admin Command Center/i),
    ).toBeInTheDocument();
    expect(screen.getByText('System Users')).toBeInTheDocument();
    expect(screen.getByText('Roles & Rules')).toBeInTheDocument();
    expect(screen.getByText('Accounts by Role')).toBeInTheDocument();
    expect(screen.getByText('Executive Payroll Trend')).toBeInTheDocument();
    expect(screen.getByText('Recent User Activity')).toBeInTheDocument();
    expect(screen.getByText('DigiLocker Security Summary')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '30D' }));
    await waitFor(() => {
      expect(requestedUrls.some((url) => url.includes('days=30'))).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Users' }));
    expect(onNavigate).toHaveBeenCalledWith('users');
  }, 15000);

  it('renders HR Operations Hub with alerts, contractor split, and recent transfers', async () => {
    mockSummaryResponse({
      days: 14,
      dashboardVariant: 'hr',
      permissions: {
        canReadEmployees: true,
        canReadAttendance: true,
        canReadSalary: true,
        canReadDepartments: true,
        canReadDesignations: true,
        canReadContractors: true,
      },
      system: null,
      locker: null,
      masters: { departments: 3, designations: 2, contractors: 2 },
      workforce: {
        total: 3,
        active: 3,
        otEnabled: 2,
        byDepartment: [{ name: 'PLANNING', count: 2 }],
        byCategory: [{ name: 'PERMANENT', count: 2 }],
        byShiftType: [{ code: 'G', label: 'General', count: 3 }],
        byDesignation: [{ name: 'Engineer', count: 2 }],
        byContractor: [{ name: 'Direct / On-Roll', count: 2 }],
      },
      attendance: {
        windowStart: '2026-12-09',
        windowEnd: '2026-12-22',
        isHistoricalWindow: true,
        trend: [
          {
            date: '2026-12-22',
            label: '22 Dec',
            employeesPresent: 3,
            totalPunches: 9,
            singlePunchEmployees: 1,
          },
        ],
        singlePunchAlerts: [
          {
            date: '2026-12-22',
            label: '22 Dec',
            employeeId: '2',
            employeeCode: '0002',
            name: 'Priya Sharma',
            departmentName: 'PLANNING',
            firstPunch: '09:00:00',
          },
        ],
        summary: {
          latestPresent: 3,
          avgDailyPresent: 3,
          totalPunchesWindow: 9,
          singlePunchWindow: 1,
          activePunchDays: 1,
        },
      },
      payroll: {
        latestMonth: {
          month: '2026-12',
          label: 'Dec 2026',
          headcount: 3,
          netSalary: 103150,
          transferredCount: 3,
          overtimePay: 5180,
        },
        monthlyTrend: [
          {
            month: '2026-12',
            label: 'Dec 2026',
            regularPay: 94770,
            overtimePay: 5180,
            allowances: 8600,
          },
        ],
        recentTransfers: [
          {
            id: '10',
            label: 'Dec 2026',
            employeeCode: '0002',
            employeeName: 'Priya Sharma',
            departmentName: 'PLANNING',
            presentDays: 25,
            overtimeHours: 0,
            netSalary: 33800,
            status: 'Transferred',
          },
        ],
      },
      personal: { linked: false, dailyHours: [] },
    });

    render(
      <Provider store={createTestStore()}>
        <DashboardAnalytics
          user={{ name: 'Priya Sharma', role: 'hr' }}
          onNavigate={vi.fn()}
        />
      </Provider>,
    );

    expect(await screen.findByText(/HR Operations Hub/i)).toBeInTheDocument();
    expect(screen.getByText('Active Workforce')).toBeInTheDocument();
    expect(screen.getByText('Single-Punch Alerts')).toBeInTheDocument();
    expect(screen.getByText('Recent Salary Transfers')).toBeInTheDocument();
    expect(screen.getByText('Designation Breakdown')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Contractor' }));
    expect(screen.getByText('Contractor Manpower Split')).toBeInTheDocument();

    expect(screen.queryByText('System Users')).not.toBeInTheDocument();
    expect(screen.queryByText('Roles & Rules')).not.toBeInTheDocument();
  }, 15000);

  it('renders Employee Portal with personal hours, attendance history, and own salary slips', async () => {
    mockSummaryResponse({
      days: 14,
      dashboardVariant: 'employee',
      permissions: {
        canReadEmployees: false,
        canReadAttendance: false,
        canReadSalary: false,
        canReadDepartments: false,
        canReadDesignations: false,
        canReadContractors: false,
        canReadLocker: false,
        canReadUsers: false,
      },
      workforce: null,
      masters: {
        departments: null,
        designations: null,
        contractors: null,
        users: null,
      },
      attendance: null,
      payroll: null,
      system: null,
      locker: null,
      personal: {
        linked: true,
        employee: {
          id: '3',
          employeeCode: '0003',
          name: 'Aarav Mehta',
          departmentName: 'PLANNING',
          designationName: 'Operator',
          shift1: 'Morning (06:00 - 14:00)',
        },
        windowStart: '2026-12-09',
        windowEnd: '2026-12-22',
        isHistoricalWindow: true,
        windowSummary: { totalPunches: 40 },
        monthSummary: {
          month: '2026-12',
          label: 'Dec 2026',
          daysPresent: 18,
          totalPunches: 72,
          singlePunchDays: 0,
          totalWorkHours: '154:30',
          avgHoursPerDay: 8.6,
        },
        dailyHours: [
          {
            date: '2026-12-22',
            label: '22 Dec',
            punchCount: 4,
            firstPunch: '06:00:00',
            lastPunch: '14:30:00',
            workHours: '08:30',
            workHoursDecimal: 8.5,
            status: 'Present',
          },
        ],
        recentPunches: [
          {
            date: '2026-12-22',
            label: '22 Dec',
            punchCount: 4,
            firstPunch: '06:00:00',
            lastPunch: '14:30:00',
            workHours: '08:30',
            status: 'Present',
          },
        ],
        mySalary: [
          {
            month: '2026-12',
            label: 'Dec 2026',
            presentDays: 24,
            workedHours: 192,
            overtimeHours: 4,
            netSalary: 30900,
            status: 'Transferred',
          },
        ],
        myDocumentsCount: 1,
      },
    });

    render(
      <Provider store={createTestStore()}>
        <DashboardAnalytics
          user={{ name: 'Aarav Mehta', role: 'employee' }}
          onNavigate={vi.fn()}
        />
      </Provider>,
    );

    expect(await screen.findByText('Employee Portal')).toBeInTheDocument();
    expect(screen.getByText('Days Present (Dec 2026)')).toBeInTheDocument();
    expect(screen.getByText('154:30')).toBeInTheDocument();
    expect(screen.getByText('Daily Work Hours Trend')).toBeInTheDocument();
    expect(screen.getByText('My Summary Card')).toBeInTheDocument();
    expect(screen.getByText('Recent Attendance History')).toBeInTheDocument();
    expect(screen.getByText('My Recent Salary Slips')).toBeInTheDocument();
    expect(screen.queryByText('System Users')).not.toBeInTheDocument();
    expect(screen.queryByText('Single-Punch Alerts')).not.toBeInTheDocument();
    expect(
      screen.queryByText('Executive Payroll Trend'),
    ).not.toBeInTheDocument();
  }, 15000);
});
