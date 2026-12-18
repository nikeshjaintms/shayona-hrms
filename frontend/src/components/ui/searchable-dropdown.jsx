import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/utils/cn';

export function SearchableDropdown({
  id,
  value = '',
  onChange,
  onBlur,
  options = [],
  placeholder = 'Select an option',
  searchPlaceholder = 'Search...',
  emptyText = 'No matching options found.',
  disabled = false,
  hasError = false,
  ariaLabel,
  clearable = false,
  className = '',
  onSearchChange,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const selectedOption = useMemo(
    () => options.find((opt) => String(opt.value) === String(value)) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const haystack = `${opt.label || ''} ${opt.sublabel || ''} ${opt.searchText || ''}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
        setQuery('');
        onBlur?.();
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setQuery('');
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

  useEffect(() => {
    if (open) {
      searchInputRef.current?.focus();
    }
  }, [open]);

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      const next = !prev;
      if (!next) {
        setQuery('');
        onBlur?.();
      }
      return next;
    });
  };

  const handleSelect = (optionValue) => {
    onChange?.(optionValue);
    setOpen(false);
    setQuery('');
    onSearchChange?.('');
    onBlur?.();
  };

  const handleClear = (event) => {
    event.stopPropagation();
    if (disabled) return;
    onChange?.('');
    setQuery('');
    onSearchChange?.('');
    onBlur?.();
  };

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-invalid={hasError}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={handleToggle}
        className={cn(
          'flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-input bg-card px-3 text-left text-sm text-foreground transition-colors focus-visible:border-primary focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
          hasError &&
            'border-brand-magenta focus-visible:border-brand-magenta focus-visible:ring-2 focus-visible:ring-brand-magenta/20'
        )}
      >
        <span
          className={cn(
            'truncate',
            !selectedOption && 'text-muted-foreground'
          )}
        >
          {selectedOption ? (
            <>
              <span>{selectedOption.label}</span>
              {selectedOption.sublabel ? (
                <span className="ml-1.5 text-xs text-muted-foreground">
                  ({selectedOption.sublabel})
                </span>
              ) : null}
            </>
          ) : (
            placeholder
          )}
        </span>

        <span className="flex shrink-0 items-center gap-1">
          {clearable && selectedOption && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              aria-label="Clear selection"
              onClick={handleClear}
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
        <div className="absolute right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          <div className="border-b border-border bg-[#f8fcfe] p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                ref={searchInputRef}
                type="search"
                value={query}
                aria-label={searchPlaceholder}
                placeholder={searchPlaceholder}
                onChange={(e) => {
                  const next = e.target.value;
                  setQuery(next);
                  onSearchChange?.(next);
                }}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>

          <ul
            role="listbox"
            className="max-h-48 overflow-y-auto p-1 text-sm"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-muted-foreground">
                {emptyText}
              </li>
            ) : (
              filteredOptions.map((opt) => {
                const selected = String(opt.value) === String(value);
                return (
                  <li key={`${opt.value}-${opt.label}`}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={selected}
                      onClick={() => handleSelect(opt.value)}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted',
                        selected &&
                          'bg-accent font-semibold text-accent-foreground'
                      )}
                    >
                      <span className="min-w-0 truncate">
                        <span className="block truncate">{opt.label}</span>
                        {opt.sublabel && (
                          <span className="block truncate text-[11px] font-normal text-muted-foreground">
                            {opt.sublabel}
                          </span>
                        )}
                      </span>
                      {selected && (
                        <Check className="h-3.5 w-3.5 shrink-0 text-primary" />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
