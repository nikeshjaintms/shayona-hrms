import { Building2, CheckCircle2, Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

const currency = (value) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

function SlipMetaRow({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-semibold text-foreground">
        {value || '—'}
      </span>
    </div>
  );
}

export function SalarySlipDocument({ slip }) {
  if (!slip) return null;

  const emp = slip.employee || {};
  const att = slip.attendance || {};
  const totals = slip.totals || {};
  const earnings = slip.earnings || [];
  const deductions = slip.deductions || [];
  const isTransferred = slip.status === 'Transferred';

  return (
    <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm print:border-slate-300 print:shadow-none">
      <div
        aria-hidden="true"
        className="h-1.5 w-full"
        style={{ background: 'var(--brand-prism-gradient)' }}
      />

      <div className="space-y-5 p-5 sm:p-7">
        {/* Header */}
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-lg font-bold tracking-tight text-foreground uppercase">
              <Building2 className="h-5 w-5 text-primary" />
              <span>{slip.companyName || 'Shayona Glass Decor Pvt Ltd'}</span>
            </div>
            <p className="text-xs font-medium text-muted-foreground">
              Pay Period: <span className="font-semibold text-foreground">{slip.monthLabel}</span> ({slip.salaryMonth})
            </p>
          </div>

          <div className="flex flex-col items-start gap-1.5 sm:items-end">
            <span className="text-sm font-bold tracking-wider text-primary uppercase">
              Salary Slip
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {slip.slipNumber}
            </span>
            <Badge
              variant={isTransferred ? 'secondary' : 'outline'}
              className="gap-1"
            >
              {isTransferred ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <Clock className="h-3 w-3" />
              )}
              {slip.status}
            </Badge>
          </div>
        </header>

        {/* Employee & Attendance Grid */}
        <div className="grid gap-4 rounded-xl border border-border bg-[#f8fcfe] p-4 sm:grid-cols-2">
          <div className="divide-y divide-border/60 sm:border-r sm:border-border sm:pr-4">
            <SlipMetaRow label="Employee Name" value={emp.name} />
            <SlipMetaRow label="Employee Code" value={emp.employeeCode} />
            <SlipMetaRow label="Department" value={emp.departmentName} />
            <SlipMetaRow label="Designation" value={emp.designationName} />
            <SlipMetaRow
              label="Category"
              value={
                emp.contractorName
                  ? `${emp.categoryName} (${emp.contractorName})`
                  : emp.categoryName
              }
            />
            <SlipMetaRow label="Swipe Card No." value={emp.swipeCardNo} />
            <SlipMetaRow label="Joining Date" value={emp.joiningDate} />
          </div>

          <div className="divide-y divide-border/60 sm:pl-1">
            <SlipMetaRow label="Pay Basis" value={att.payBasis || 'Per Hour'} />
            <SlipMetaRow
              label="Per-Hour Rate"
              value={`${currency(att.perHourCharge)} / hr`}
            />
            <SlipMetaRow label="Present Days" value={String(att.presentDays ?? 0)} />
            <SlipMetaRow label="Regular Hours" value={`${att.regularHours ?? 0} hrs`} />
            <SlipMetaRow label="Overtime Hours" value={`${att.overtimeHours ?? 0} hrs`} />
            <SlipMetaRow label="Total Worked Hours" value={`${att.workedHours ?? 0} hrs`} />
            <SlipMetaRow label="PAN Number" value={emp.panNo} />
          </div>
        </div>

        {/* Earnings & Deductions Breakdown */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="overflow-hidden rounded-xl border border-border">
            <div className="flex items-center justify-between border-b border-border bg-[#f4f9fc] px-4 py-2.5 text-xs font-bold tracking-wide text-foreground uppercase">
              <span>Earnings</span>
              <span>Amount</span>
            </div>
            <div className="divide-y divide-border/70 px-4">
              {earnings.map((item) => (
                <div
                  key={item.label}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <span className="text-foreground">{item.label}</span>
                  <span className="font-semibold text-foreground">
                    {currency(item.amount)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between border-t border-border bg-[#f8fcfe] px-4 py-2.5 text-xs font-bold">
              <span>Total Earnings</span>
              <span className="text-secondary">
                {currency(totals.grossEarnings)}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between overflow-hidden rounded-xl border border-border">
            <div>
              <div className="flex items-center justify-between border-b border-border bg-[#f4f9fc] px-4 py-2.5 text-xs font-bold tracking-wide text-foreground uppercase">
                <span>Deductions</span>
                <span>Amount</span>
              </div>
              <div className="divide-y divide-border/70 px-4">
                {deductions.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <span className="text-foreground">{item.label}</span>
                    <span className="font-semibold text-foreground">
                      {currency(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-border bg-[#f8fcfe] px-4 py-2.5 text-xs font-bold">
              <span>Total Deductions</span>
              <span className="text-brand-magenta">
                {currency(totals.totalDeductions)}
              </span>
            </div>
          </div>
        </div>

        {/* Net Payable */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-5 py-4">
          <div>
            <div className="text-xs font-bold tracking-wide text-emerald-900 uppercase">
              Net Salary Payable
            </div>
            <div className="mt-1 text-xs font-medium text-emerald-800">
              In Words: {totals.amountInWords}
            </div>
          </div>
          <div className="text-2xl font-extrabold text-emerald-700">
            {currency(totals.netSalary)}
          </div>
        </div>

        <footer className="flex flex-wrap items-end justify-between gap-4 border-t border-border pt-4 text-xs text-muted-foreground">
          <span>
            This is a system-generated salary slip from Shayona Glass Decor HRMS.
          </span>
          <div className="border-t border-slate-400 px-6 pt-1.5 font-semibold text-foreground">
            Authorized Signatory
          </div>
        </footer>
      </div>
    </article>
  );
}
