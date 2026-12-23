import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { SalaryPage } from '@/features/salary/SalaryPage';
import { baseApi } from '@/services/baseApi';

function createTestStore() {
  return configureStore({
    reducer: {
      [baseApi.reducerPath]: baseApi.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(baseApi.middleware),
  });
}

describe('SalaryPage per-day, monthly, and per-hour charges', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('submits Per Hour salary rate and fetches Day-wise & Month-wise salary counts', async () => {
    const requestedUrls = [];
    let submittedSalary = null;
    let submittedTransfer = null;
    let submittedBonus = null;
    let submittedIncrement = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.url;
      const method = typeof input === 'string' ? 'GET' : input.method;
      requestedUrls.push(`${method} ${url}`);

      if (url.includes('/api/departments')) {
        return new Response(
          JSON.stringify({
            success: true,
            departments: [
              {
                id: '1',
                DepartmentCode: 'DEP-001',
                DepartmentName: 'PRODUCTION',
                status: 'Active',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/employees')) {
        return new Response(
          JSON.stringify({
            success: true,
            employees: [
              {
                id: '10',
                employeeCode: '0010',
                name: 'Rameshbhai Patel',
                departmentName: 'PRODUCTION',
                designationName: 'Operator',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (
        url.includes('/api/salary/report/excel') ||
        url.includes('/api/salary/report/monthly-excel')
      ) {
        return new Response('xlsx-report', {
          status: 200,
          headers: {
            'Content-Type':
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          },
        });
      }

      if (url.includes('/api/salary/slip/monthly-pdf')) {
        return new Response(new Blob(['%PDF-1.4 monthly mock'], { type: 'application/pdf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        });
      }

      if (url.includes('/api/salary/slip/pdf')) {
        return new Response(new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' }), {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        });
      }

      if (url.includes('/api/salary/slip')) {
        return new Response(
          JSON.stringify({
            success: true,
            slip: {
              slipNumber: 'SLP-202612-0010',
              salaryMonth: '2026-12',
              monthLabel: 'December 2026',
              companyName: 'Shayona Glass Decor Pvt Ltd',
              status: 'Transferred',
              employee: {
                id: '10',
                employeeCode: '0010',
                name: 'Rameshbhai Patel',
                departmentName: 'PRODUCTION',
                designationName: 'Operator',
                categoryName: 'PERMANENT',
                swipeCardNo: '11620670',
                joiningDate: '2022-01-01',
                panNo: 'ABCDE1234F',
              },
              attendance: {
                payBasis: 'Per Hour',
                presentDays: 20,
                workedHours: 160,
                regularHours: 150,
                overtimeHours: 10,
                perHourCharge: 150,
              },
              earnings: [
                { label: 'Regular Hours Pay (150 hrs @ 150.00/hr)', amount: 22500 },
                { label: 'Overtime Pay (10 hrs @ 150.00/hr)', amount: 1500 },
              ],
              deductions: [{ label: 'Provident Fund (PF)', amount: 1800 }],
              totals: {
                grossEarnings: 24000,
                totalDeductions: 1800,
                netSalary: 22200,
                amountInWords: 'Twenty Two Thousand Two Hundred Rupees Only',
              },
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary/bonuses/history')) {
        return new Response(
          JSON.stringify({
            success: true,
            targetYear: 2026,
            lastYearBonus: {
              id: '11',
              bonusYear: 2025,
              bonusDate: '2025-11-05',
              bonusAmount: 5000,
              remarks: 'Diwali 2025',
            },
            previousBonuses: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary/bonuses') && method === 'POST') {
        submittedBonus = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            bonus: {
              id: '12',
              ...submittedBonus,
              employeeCode: '0010',
              employeeName: 'Rameshbhai Patel',
              departmentName: 'PRODUCTION',
              lastYearBonus: { bonusYear: 2025, bonusAmount: 5000 },
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary/bonuses')) {
        return new Response(
          JSON.stringify({
            success: true,
            bonuses: [],
            summary: { totalEmployees: 0, totalBonusAmount: 0 },
            pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary/increments/history')) {
        return new Response(
          JSON.stringify({
            success: true,
            currentPerHourCharge: 150,
            lastIncrement: {
              id: '21',
              effectiveMonth: '2026-12',
              incrementDate: '2026-12-17',
              previousRate: 130,
              incrementAmount: 20,
              newRate: 150,
              remarks: 'Review',
            },
            previousIncrements: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary/increments') && method === 'POST') {
        submittedIncrement = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            increment: {
              id: '22',
              ...submittedIncrement,
              previousRate: 150,
              newRate: 180,
              employeeCode: '0010',
              employeeName: 'Rameshbhai Patel',
              departmentName: 'PRODUCTION',
              lastIncrement: { incrementAmount: 20, newRate: 150 },
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary/increments')) {
        return new Response(
          JSON.stringify({
            success: true,
            increments: [],
            summary: { totalIncrements: 0, totalIncrementAmount: 0 },
            pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary/transfers') && method === 'POST') {
        submittedTransfer = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            month: submittedTransfer.month,
            transferredCount: 1,
            skippedAlreadyTransferred: 0,
            message: `Transferred salary for 1 employee(s) for ${submittedTransfer.month}`,
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary/transfers')) {
        return new Response(
          JSON.stringify({
            success: true,
            transfers: submittedTransfer
              ? [
                  {
                    id: '501',
                    employeeId: '10',
                    employeeCode: '0010',
                    employeeName: 'Rameshbhai Patel',
                    departmentName: 'PRODUCTION',
                    salaryMonth: submittedTransfer.toMonth || submittedTransfer.fromMonth,
                    perHourCharge: 150,
                    presentDays: 20,
                    workedHours: 160,
                    overtimeHours: 0,
                    hoursPay: 24000,
                    allowancesAmount: 0,
                    pfAmount: 0,
                    deductionsAmount: 0,
                    netSalary: 24000,
                    status: 'Transferred',
                  },
                ]
              : [],
            summary: {
              totalEmployees: submittedTransfer ? 1 : 0,
              totalWorkedHours: submittedTransfer ? 160 : 0,
              totalDeductionsAndPf: 0,
              totalNetTransferred: submittedTransfer ? 24000 : 0,
            },
            pagination: {
              total: submittedTransfer ? 1 : 0,
              page: 1,
              limit: 10,
              totalPages: 1,
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary/calculate')) {
        const isDaily = url.includes('mode=daily');
        return new Response(
          JSON.stringify({
            success: true,
            mode: isDaily ? 'daily' : 'monthly',
            period: isDaily ? '2026-12-17' : '2026-12',
            summary: {
              totalEmployees: 1,
              presentEmployees: 1,
              totalWorkedHours: isDaily ? 9 : 180,
              totalOvertimeHours: isDaily ? 1 : 10,
              totalBasePay: isDaily ? 1000 : 20000,
              totalOvertimePay: isDaily ? 150 : 1500,
              totalPayable: isDaily ? 1150 : 21500,
            },
            entries: [
              {
                salaryId: '1',
                employeeId: '10',
                employeeCode: '0010',
                employeeName: 'Rameshbhai Patel',
                departmentName: 'PRODUCTION',
                salaryType: 'Per Hour',
                perDaySalary: 1200,
                perHourCharge: 150,
                monthlySalary: 31200,
                presentDays: isDaily ? 1 : 20,
                workedHours: isDaily ? 9 : 180,
                overtimeHours: isDaily ? 1 : 10,
                basePay: isDaily ? 1000 : 20000,
                overtimePay: isDaily ? 150 : 1500,
                totalPay: isDaily ? 1150 : 21500,
              },
            ],
            pagination: { total: 1, page: 1, limit: 10, totalPages: 1 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }

      if (url.includes('/api/salary') && method === 'POST') {
        submittedSalary = await input.clone().json();
        return new Response(
          JSON.stringify({
            success: true,
            salary: {
              id: '1',
              employeeId: '10',
              employeeCode: '0010',
              employeeName: 'Rameshbhai Patel',
              departmentName: 'PRODUCTION',
              salaryType: 'Per Hour',
              basicSalary: 31200,
              perDaySalary: 1200,
              perHourCharge: 150,
              computedPerDaySalary: 1200,
              computedPerHourCharge: 150,
              hra: 0,
              allowances: 0,
              deductions: 0,
              medicalOption: 'No',
              medicalAmount: 0,
              pfAmount: 0,
              status: 'Active',
              netSalary: 31200,
            },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({
          success: true,
          salaries: [],
          pagination: { total: 0, page: 1, limit: 10, totalPages: 1 },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    });

    render(
      <Provider store={createTestStore()}>
        <SalaryPage />
      </Provider>
    );

    fireEvent.change(screen.getByLabelText(/filter by year/i), {
      target: { value: '2026' },
    });
    fireEvent.change(screen.getByLabelText(/filter by month/i), {
      target: { value: '12' },
    });

    await waitFor(() => {
      expect(
        requestedUrls.some((u) => u.includes('/api/salary?') && u.includes('salaryMonth=2026-12'))
      ).toBe(true);
    });

    fireEvent.click(screen.getByRole('button', { name: /add salary/i }));

    const empCombo = await screen.findByRole('combobox', { name: 'Employee' });
    fireEvent.click(empCombo);
    fireEvent.click(
      await screen.findByRole('option', { name: /0010 - Rameshbhai Patel/i })
    );

    fireEvent.change(screen.getByLabelText(/per hour charges/i), {
      target: { value: '150' },
    });

    fireEvent.click(screen.getByRole('button', { name: /save salary/i }));

    await waitFor(() => {
      expect(submittedSalary).toMatchObject({
        employeeId: 10,
        salaryMonth: '2026-12',
        salaryType: 'Per Hour',
        perHourCharge: 150,
        perDaySalary: 1200,
        basicSalary: 31200,
        workingDaysPerMonth: 26,
        workingHoursPerDay: 8,
      });
    });

    fireEvent.click(
      screen.getByRole('tab', { name: /salary count \(day \/ month\)/i })
    );

    expect(await screen.findByText('Rameshbhai Patel')).toBeInTheDocument();
    expect(
      requestedUrls.some((u) => u.includes('/api/salary/calculate?mode=monthly'))
    ).toBe(true);
    expect(
      screen.queryByRole('tab', { name: /salary slip/i })
    ).not.toBeInTheDocument();

    const origCreateObjectUrl = URL.createObjectURL;
    const origRevokeObjectUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:salary-slip-pdf');
    URL.revokeObjectURL = vi.fn();

    try {
      // View slip modal and download month-wise slips PDF directly from Monthly Wise view
      fireEvent.click(
        screen.getByRole('button', { name: /view salary slip for rameshbhai patel/i })
      );
      expect(await screen.findByText(/SLP-202612-0010/i)).toBeInTheDocument();
      expect(
        screen.getByText(/Twenty Two Thousand Two Hundred Rupees Only/i)
      ).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /download pdf/i }));
      await waitFor(() => {
        expect(
          requestedUrls.some((u) => u.includes('/api/salary/slip/pdf?'))
        ).toBe(true);
      });
      fireEvent.click(screen.getByRole('button', { name: /^close$/i }));

      fireEvent.click(
        screen.getByRole('button', { name: /download month slips pdf/i })
      );
      await waitFor(() => {
        expect(
          requestedUrls.some((u) => u.includes('/api/salary/slip/monthly-pdf?'))
        ).toBe(true);
      });

      fireEvent.click(
        screen.getByRole('button', { name: /download full excel/i })
      );
      await waitFor(() => {
        expect(
          requestedUrls.some((u) => u.includes('/api/salary/report/excel?'))
        ).toBe(true);
      });

      fireEvent.click(
        screen.getByRole('button', { name: /download monthly excel/i })
      );
      await waitFor(() => {
        expect(
          requestedUrls.some((u) =>
            u.includes('/api/salary/report/monthly-excel?')
          )
        ).toBe(true);
      });
    } finally {
      URL.createObjectURL = origCreateObjectUrl;
      URL.revokeObjectURL = origRevokeObjectUrl;
    }

    fireEvent.click(screen.getByRole('tab', { name: 'Per Day Wise' }));

    await waitFor(() => {
      expect(
        requestedUrls.some((u) => u.includes('/api/salary/calculate?mode=daily'))
      ).toBe(true);
    });

    fireEvent.click(screen.getByRole('tab', { name: /salary transfer/i }));
    const fromMonthBtn = await screen.findByRole('button', {
      name: /from month/i,
    });
    fireEvent.click(fromMonthBtn);
    fireEvent.click(
      await screen.findByRole('button', { name: /november 2026/i })
    );

    const toMonthBtn = screen.getByRole('button', { name: /to month/i });
    fireEvent.click(toMonthBtn);
    fireEvent.click(
      await screen.findByRole('button', { name: /december 2026/i })
    );

    fireEvent.click(
      screen.getByRole('button', { name: /transfer month salary/i })
    );

    await waitFor(() => {
      expect(submittedTransfer).toMatchObject({
        fromMonth: '2026-11',
        toMonth: '2026-12',
      });
    });
    expect(await screen.findByText('Transferred')).toBeInTheDocument();

    // Verify Bonus tab shows Last Year Bonus when creating next year bonus
    fireEvent.click(screen.getByRole('tab', { name: /^bonus$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /add bonus/i }));
    fireEvent.click(screen.getByRole('combobox', { name: 'Bonus Employee' }));
    fireEvent.click(
      await screen.findByRole('option', { name: /0010 - Rameshbhai Patel/i })
    );
    expect(await screen.findByText(/2025-11-05/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/bonus amount/i), {
      target: { value: '6500' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save bonus/i }));
    await waitFor(() => {
      expect(submittedBonus).toMatchObject({
        employeeId: 10,
        bonusAmount: 6500,
      });
    });

    // Verify Increments tab shows Last Increment history when creating a future increment
    fireEvent.click(screen.getByRole('tab', { name: /^increments$/i }));
    fireEvent.click(await screen.findByRole('button', { name: /add increment/i }));
    fireEvent.click(screen.getByRole('combobox', { name: 'Increment Employee' }));
    fireEvent.click(
      await screen.findByRole('option', { name: /0010 - Rameshbhai Patel/i })
    );
    expect(await screen.findByText(/last increment:/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/increment amount/i), {
      target: { value: '30' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save increment/i }));
    await waitFor(() => {
      expect(submittedIncrement).toMatchObject({
        employeeId: 10,
        previousRate: 150,
        incrementAmount: 30,
      });
    });
  }, 15000);
});
