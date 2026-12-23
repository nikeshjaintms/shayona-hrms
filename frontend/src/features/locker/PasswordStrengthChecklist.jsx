import { Check, X } from 'lucide-react';
import { evaluatePasswordStrength } from './lockerSchema';

export function PasswordStrengthChecklist({ password = '' }) {
  const { checks, score, total, label } = evaluatePasswordStrength(password);
  const percent = Math.round((score / total) * 100);

  const barColor =
    score <= 2
      ? 'bg-brand-magenta'
      : score <= 4
        ? 'bg-brand-gold'
        : score === 5
          ? 'bg-primary'
          : 'bg-secondary';

  const labelColor =
    score <= 2
      ? 'text-brand-magenta'
      : score <= 4
        ? 'text-amber-700'
        : score === 5
          ? 'text-primary'
          : 'text-secondary';

  return (
    <div className="space-y-2 rounded-lg border border-border bg-[#f8fcfe] p-3">
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
        <span className="text-muted-foreground">Password Strength</span>
        {label && <span className={labelColor}>{label}</span>}
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/60">
        <div
          className={`h-full transition-all duration-200 ${barColor}`}
          style={{ width: `${password ? Math.max(percent, 8) : 0}%` }}
        />
      </div>
      <ul className="grid grid-cols-1 gap-1 pt-0.5 sm:grid-cols-2">
        {checks.map((item) => (
          <li
            key={item.key}
            className={`flex items-center gap-1.5 text-[11px] ${
              item.met ? 'font-medium text-secondary' : 'text-muted-foreground'
            }`}
          >
            {item.met ? (
              <Check className="h-3 w-3 shrink-0" />
            ) : (
              <X className="h-3 w-3 shrink-0 opacity-60" />
            )}
            <span>{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
