import shayonaLogo from '@/assets/shayona-logo.png';

const COMPANY_ADDRESS =
  'Plot No. 128/15, At & Pos. Vavli, Ta. Jambusar, Dist. Bharuch - 392150';

const currency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

export function SalarySlipDocument({ slip }) {
  if (!slip) return null;

  const emp = slip.employee || {};
  const att = slip.attendance || {};
  const totals = slip.totals || {};
  const earnings = slip.earnings || [];
  const deductions = slip.deductions || [];

  const infoRows = [
    [
      { label: 'Employee Name', value: emp.name },
      { label: 'Salary Month', value: slip.monthLabel || slip.salaryMonth },
    ],
    [
      { label: 'Employee Code', value: emp.employeeCode },
      { label: 'Slip No.', value: slip.slipNumber },
    ],
    [
      { label: 'Department', value: emp.departmentName },
      {
        label: 'Pay Basis',
        value: `${att.payBasis || 'Per Hour'} (${currency(att.perHourCharge)}/hr)`,
      },
    ],
    [
      { label: 'Designation', value: emp.designationName },
      { label: 'Present Days', value: String(att.presentDays ?? 0) },
    ],
    [
      {
        label: 'Category',
        value: emp.contractorName
          ? `${emp.categoryName} (${emp.contractorName})`
          : emp.categoryName,
      },
      { label: 'Regular Hours', value: `${att.regularHours ?? 0} hrs` },
    ],
    [
      { label: 'Swipe Card No.', value: emp.swipeCardNo },
      { label: 'Overtime Hours', value: `${att.overtimeHours ?? 0} hrs` },
    ],
    [
      { label: 'Joining Date', value: emp.joiningDate },
      { label: 'Total Worked Hours', value: `${att.workedHours ?? 0} hrs` },
    ],
    [
      { label: 'PAN Number', value: emp.panNo },
      { label: 'Status', value: slip.status },
    ],
  ];

  return (
    <article className="overflow-hidden rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-sm sm:p-8 print:border-slate-300 print:shadow-none">
      <div className="space-y-5">
        {/* Centered Header */}
        <header className="space-y-1 text-center">
          <img
            src={shayonaLogo}
            alt="Shayona Glass Decor"
            className="mx-auto h-14 w-auto object-contain"
          />
          <h2 className="pt-1 text-lg font-bold tracking-wide text-[#0f7a44] uppercase">
            {slip.companyName || 'Shayona Glass Decor Pvt Ltd'}
          </h2>
          <p className="text-[11px] text-slate-600">{COMPANY_ADDRESS}</p>
          <div className="pt-2">
            <div className="text-base font-bold tracking-wide text-[#1d70b8] uppercase">
              Salary Slip
            </div>
            <div className="text-xs font-bold text-slate-800">
              {slip.monthLabel || slip.salaryMonth}
            </div>
          </div>
        </header>

        {/* Employee & Attendance Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <tbody>
              {infoRows.map(([leftCell, rightCell]) => (
                <tr key={leftCell.label} className="border-b border-slate-300">
                  <th className="w-[19%] border-r border-slate-300 bg-[#e6f2f6] px-3 py-2 text-left font-bold text-slate-900">
                    {leftCell.label}
                  </th>
                  <td className="w-[31%] border-r border-slate-300 bg-white px-3 py-2 text-slate-800">
                    {leftCell.value || '—'}
                  </td>
                  <th className="w-[19%] border-r border-slate-300 bg-[#e6f2f6] px-3 py-2 text-left font-bold text-slate-900">
                    {rightCell.label}
                  </th>
                  <td className="w-[31%] bg-white px-3 py-2 text-slate-800">
                    {rightCell.value || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Stacked Earnings Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-[#e6f2f6]">
                <th className="border-r border-slate-300 px-3 py-2 text-left font-bold text-slate-900">
                  Earnings
                </th>
                <th className="w-[28%] px-3 py-2 text-right font-bold text-slate-900">
                  Amount (INR)
                </th>
              </tr>
            </thead>
            <tbody>
              {earnings.map((item) => (
                <tr key={item.label} className="border-b border-slate-300 bg-white">
                  <td className="border-r border-slate-300 px-3 py-2 text-slate-800">
                    {item.label}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-slate-900">
                    {currency(item.amount)}
                  </td>
                </tr>
              ))}
              <tr className="bg-[#f2f7f9] font-bold text-slate-900">
                <td className="border-r border-slate-300 px-3 py-2">
                  Total Earnings
                </td>
                <td className="px-3 py-2 text-right">
                  {currency(totals.grossEarnings)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Stacked Deductions & Net Pay Table */}
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-[#e6f2f6]">
                <th className="border-r border-slate-300 px-3 py-2 text-left font-bold text-slate-900">
                  Deductions
                </th>
                <th className="w-[28%] px-3 py-2 text-right font-bold text-slate-900">
                  Amount (INR)
                </th>
              </tr>
            </thead>
            <tbody>
              {deductions.map((item) => (
                <tr key={item.label} className="border-b border-slate-300 bg-white">
                  <td className="border-r border-slate-300 px-3 py-2 text-slate-800">
                    {item.label}
                  </td>
                  <td className="px-3 py-2 text-right font-medium text-slate-900">
                    {currency(item.amount)}
                  </td>
                </tr>
              ))}
              <tr className="border-b border-slate-300 bg-[#f2f7f9] font-bold text-slate-900">
                <td className="border-r border-slate-300 px-3 py-2">
                  Total Deductions
                </td>
                <td className="px-3 py-2 text-right">
                  {currency(totals.totalDeductions)}
                </td>
              </tr>
              <tr className="bg-[#e6f4ea] text-sm font-bold text-slate-900">
                <td className="border-r border-slate-300 px-3 py-2.5">
                  Net Pay
                </td>
                <td className="px-3 py-2.5 text-right">
                  {currency(totals.netSalary)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Net Pay in Words */}
        <p className="text-xs text-slate-800">
          <span className="font-bold text-slate-900">Net Pay in Words:</span>{' '}
          {totals.amountInWords || '—'}
        </p>

        {/* Signatures & Footer */}
        <footer className="space-y-5 pt-8">
          <div className="grid grid-cols-2 gap-8 px-4 sm:px-10">
            <div className="text-center">
              <div className="mx-auto w-40 border-t border-slate-500 pt-1.5 text-xs text-slate-600">
                Employee Signature
              </div>
            </div>
            <div className="text-center">
              <div className="mx-auto w-40 border-t border-slate-500 pt-1.5 text-xs text-slate-600">
                Authorized Signatory
              </div>
            </div>
          </div>
          <p className="text-center text-[11px] text-slate-500">
            This is a computer-generated salary slip.
          </p>
        </footer>
      </div>
    </article>
  );
}
