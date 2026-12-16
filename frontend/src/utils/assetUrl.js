const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function resolveAssetUrl(value) {
  const str = String(value || '').trim();
  if (!str) return '';
  if (
    str.startsWith('blob:') ||
    str.startsWith('data:') ||
    str.startsWith('http://') ||
    str.startsWith('https://')
  ) {
    return str;
  }
  return API_BASE_URL ? `${API_BASE_URL}${str}` : str;
}
