// Display code for an order: 360003 -> "TJ-003", 1042 -> "TJ-042"
export function orderCode(orderId) {
  const numericId = Number(orderId);
  if (!Number.isFinite(numericId) || numericId <= 0) return `TJ-${String(orderId)}`;
  const displayId = String(numericId % 1000).padStart(3, '0');
  return `TJ-${displayId}`;
}
