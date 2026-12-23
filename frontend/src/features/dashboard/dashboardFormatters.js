export const BRAND = {
  cyan: '#00adef',
  cyanDark: '#0077a8',
  green: '#018136',
  gold: '#ffcd00',
  magenta: '#ee008c',
  ink: '#1e242b',
  slate: '#5f7285',
  grid: '#e6f0f5',
};

export const DONUT_COLORS = [
  BRAND.cyan,
  BRAND.green,
  BRAND.gold,
  BRAND.magenta,
  '#0077a8',
  '#7c8ea1',
];

export const RANGE_OPTIONS = [7, 14, 30];

export const CHART_INITIAL_SIZE = { width: 520, height: 240 };

export function formatInrCompact(value) {
  const num = Number(value || 0);
  if (num >= 10000000) return `₹${(num / 10000000).toFixed(2)} Cr`;
  if (num >= 100000) return `₹${(num / 100000).toFixed(2)} L`;
  if (num >= 1000) return `₹${(num / 1000).toFixed(1)}K`;
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

export function formatInrFull(value) {
  return `₹${Math.round(Number(value || 0)).toLocaleString('en-IN')}`;
}

export function formatBytes(bytes) {
  const num = Number(bytes || 0);
  if (num >= 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  if (num >= 1024) return `${(num / 1024).toFixed(1)} KB`;
  return `${num} B`;
}

export function formatDateTime(iso) {
  if (!iso) return 'Never';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Never';
  return dt.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getFirstName(user) {
  return (
    String(user?.name || 'there')
      .trim()
      .split(/\s+/)[0] || 'there'
  );
}
