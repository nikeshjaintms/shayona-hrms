import { Calendar, PickerShell } from '@/components/ui/calendar';

const SHORT_MONTHS = [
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

function formatDisplayDate(isoDate) {
  const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return isoDate;
  return `${match[3]} ${SHORT_MONTHS[monthIdx]} ${match[1]}`;
}

export function DatePicker({
  id,
  value = '',
  onChange,
  onBlur,
  min = '',
  max = '',
  placeholder = 'Select date...',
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
      displayText={formatDisplayDate(value)}
      placeholder={placeholder}
      ariaLabel={ariaLabel}
      ariaInvalid={ariaInvalid}
      disabled={disabled}
      clearable={clearable}
      align={align}
      popoverWidthClass="w-72"
      className={className}
      onClear={() => onChange?.('')}
      onBlur={onBlur}
    >
      {({ closePicker }) => (
        <Calendar
          key={value || 'no-date'}
          selected={value}
          min={min}
          max={max}
          clearable={clearable}
          onSelect={(nextIso) => {
            onChange?.(nextIso);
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
