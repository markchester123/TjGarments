// "₱27,000" - same look as the React app's formatPeso
export function formatPeso(value) {
  const n = Number(value) || 0;
  return '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

// '' / whitespace -> null, otherwise the trimmed text cut to max characters
export function clean(value, max) {
  if (value === undefined || value === null) return null;
  const s = String(value).trim();
  return s === '' ? null : s.slice(0, max);
}
