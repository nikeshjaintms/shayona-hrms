import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar as CalendarIcon, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const MONTH_NAMES = [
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

function toIsoDate(year, monthIndex, day) {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseIsoParts(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return { year, monthIndex: month - 1, day };
}

export function PickerShell({
  id,
  value = '',
  displayText = '',
  placeholder = 'Select...',
  ariaLabel,
  ariaInvalid = false,
  disabled = false,
  clearable = false,
  align = 'left',
  popoverWidthClass = 'w-72',
  className = '',
  onClear,
  onBlur,
  children,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
        onBlur?.();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        onBlur?.();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onBlur]);

  const closePicker = () => {
    setOpen(false);
    onBlur?.();
  };

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <button
        id={id}
        type="button"
        value={value}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-invalid={ariaInvalid}
        disabled={disabled}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        className={cn(
          'flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 py-2 text-left text-sm text-foreground transition-colors',
          'hover:border-primary/50 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/20',
          'disabled:cursor-not-allowed disabled:bg-muted/60 disabled:opacity-75',
          ariaInvalid &&
            'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-brand-magenta/20',
          open && 'border-primary ring-2 ring-primary/15'
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span
            className={cn(
              'truncate',
              displayText ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {displayText || placeholder}
          </span>
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {clearable && value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label={`Clear ${ariaLabel || 'selection'}`}
              onClick={(e) => {
                e.stopPropagation();
                onClear?.();
                closePicker();
              }}
              className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'h-4 w-4 text-muted-foreground transition-transform',
              open && 'rotate-180'
            )}
          />
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          className={cn(
            'absolute z-50 mt-1.5 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg',
            popoverWidthClass,
            align === 'right' ? 'right-0' : 'left-0'
          )}
        >
          {typeof children === 'function' ? children({ closePicker }) : children}
        </div>
      )}
    </div>
  );
}

export function Calendar({
  selected = '',
  min = '',
  max = '',
  clearable = false,
  onSelect,
  onClear,
}) {
  const today = useMemo(() => {
    const now = new Date();
    return {
      year: now.getFullYear(),
      monthIndex: now.getMonth(),
      day: now.getDate(),
      iso: toIsoDate(now.getFullYear(), now.getMonth(), now.getDate()),
    };
  }, []);

  const parsedSelected = parseIsoParts(selected);
  const [viewYear, setViewYear] = useState(
    () => parsedSelected?.year ?? today.year
  );
  const [viewMonth, setViewMonth] = useState(
    () => parsedSelected?.monthIndex ?? today.monthIndex
  );

  const days = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        day: d,
        iso: toIsoDate(viewYear, viewMonth, d),
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const yearOptions = useMemo(() => {
    const minY = Math.min(today.year - 80, viewYear);
    const maxY = Math.max(today.year + 10, viewYear);
    const list = [];
    for (let y = maxY; y >= minY; y -= 1) list.push(y);
    return list;
  }, [today.year, viewYear]);

  const stepMonth = (delta) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const isDisabled = (iso) => {
    if (min && iso < min) return true;
    if (max && iso > max) return true;
    return false;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => stepMonth(-1)}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-accent"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-1">
          <select
            aria-label="Calendar month"
            value={viewMonth}
            onChange={(e) => setViewMonth(Number(e.target.value))}
            className="h-7 cursor-pointer rounded-md border border-input bg-card px-1.5 text-xs font-semibold text-foreground focus-visible:border-primary focus-visible:outline-none"
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx}>
                {name}
              </option>
            ))}
          </select>

          <select
            aria-label="Calendar year"
            value={viewYear}
            onChange={(e) => setViewYear(Number(e.target.value))}
            className="h-7 cursor-pointer rounded-md border border-input bg-card px-1.5 text-xs font-semibold text-foreground focus-visible:border-primary focus-visible:outline-none"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          aria-label="Next month"
          onClick={() => stepMonth(1)}
          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-border bg-card text-foreground hover:bg-accent"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((wd) => (
          <div
            key={wd}
            className="py-1 text-[11px] font-medium text-muted-foreground"
          >
            {wd}
          </div>
        ))}
        {days.map((cell, idx) => {
          if (!cell) {
            return <div key={`empty-${idx}`} className="h-8" />;
          }
          const isSelected = selected === cell.iso;
          const isToday = today.iso === cell.iso;
          const cellDisabled = isDisabled(cell.iso);
          return (
            <button
              key={cell.iso}
              type="button"
              disabled={cellDisabled}
              aria-label={cell.iso}
              aria-pressed={isSelected}
              onClick={() => onSelect?.(cell.iso)}
              className={cn(
                'inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-xs font-medium transition-colors',
                'hover:bg-accent hover:text-accent-foreground',
                'disabled:pointer-events-none disabled:opacity-40',
                isToday && !isSelected && 'border border-primary/40 bg-accent/60 font-semibold text-primary',
                isSelected && 'bg-primary font-semibold text-primary-foreground hover:bg-primary hover:text-primary-foreground'
              )}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between border-t border-border pt-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isDisabled(today.iso)}
          onClick={() => onSelect?.(today.iso)}
          className="h-7 px-2 text-xs"
        >
          Today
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
