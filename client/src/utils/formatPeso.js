// Format a number as Philippine peso, e.g. 27000 -> "₱27,000"
export function formatPeso(value) {
  const n = Number(value) || 0;
  return '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}
