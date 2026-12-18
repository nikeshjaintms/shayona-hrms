import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PickerShell } from '@/components/ui/calendar';
import { cn } from '@/utils/cn';

const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function parseYearMonth(value) {
  const match = String(value || '').match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!match) return null;
  return {
    year: Number(match[1]),
    monthIndex: Number(match[2]) - 1,
  };
}

function formatYearMonth(value) {
  const parsed = parseYearMonth(value);
  if (!parsed) return '';
  return `${MONTH_FULL[parsed.monthIndex]} ${parsed.year}`;
}

function MonthGrid({ selected, min, max, clearable, onSelect, onClear }) {
  const today = useMemo(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      ym: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    };
  }, []);

  const parsed = parseYearMonth(selected);
  const [viewYear, setViewYear] = useState(() => parsed?.year ?? today.year);

  const isDisabled = (ym) => {
    if (min && ym < min) return true;
    if (max && ym > max) return true;
    return false;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label="Previous year"
          onClick={() => setViewYear((y) => y - 1)}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-accent"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <span className="text-sm font-semibold text-foreground">{viewYear}</span>

        <button
          type="button"
          aria-label="Next year"
          onClick={() => setViewYear((y) => y + 1)}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-accent"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {MONTH_SHORT.map((label, idx) => {
          const ym = `${viewYear}-${String(idx + 1).padStart(2, '0')}`;
          const isSelected = selected === ym;
          const isCurrent = today.ym === ym;
          const monthDisabled = isDisabled(ym);
          return (
            <button
              key={ym}
              type="button"
              disabled={monthDisabled}
              aria-label={`${MONTH_FULL[idx]} ${viewYear}`}
              aria-pressed={isSelected}
              onClick={() => onSelect?.(ym)}
              className={cn(
                'h-8 cursor-pointer rounded-md text-xs font-medium transition-colors',
                'hover:bg-accent hover:text-accent-foreground',
                'disabled:pointer-events-none disabled:opacity-40',
                isCurrent && !isSelected && 'border border-primary/40 bg-accent/60 font-semibold text-primary',
                isSelected && 'bg-primary font-semibold text-primary-foreground hover:bg-primary hover:text-primary-foreground'
              )}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t border-border pt-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isDisabled(today.ym)}
          onClick={() => onSelect?.(today.ym)}
          className="h-7 px-2 text-xs"
        >
          This Month
        </Button>
        {clearable && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onClear?.()}
            className="h-7 px-2 text-xs text-muted-foreground"
          >
            Clear
          </Button>
        )}
      </div>
    </div>
  );
}

export function MonthPicker({
  id,
  value = '',
  onChange,
  onBlur,
  min = '',
  max = '',
  placeholder = 'Select month...',
  ariaLabel,
  ariaInvalid = false,
  disabled = false,
  clearable = false,
  align = 'left',
  className = '',
}) {
  return (
    <PickerShell
      id={id}
      value={value}
      displayText={formatYearMonth(value)}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      ariaInvalid={ariaInvalid}
      disabled={disabled}
      clearable={clearable}
      align={align}
      popoverWidthClass="w-64"
      className={className}
      onClear={() => onChange?.('')}
      onBlur={onBlur}
    >
      {({ closePicker }) => (
        <MonthGrid
          key={value || 'no-month'}
          selected={value}
          min={min}
          max={max}
          clearable={clearable}
          onSelect={(nextYm) => {
            onChange?.(nextYm);
            closePicker();
          }}
          onClear={() => {
            onChange?.('');
            closePicker();
          }}
        />
      )}
    </PickerShell>
  );
}
