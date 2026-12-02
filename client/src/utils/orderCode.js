// Display code for an order: 1042 -> "TJ-1042", 1 -> "TJ-001"
export function orderCode(orderId) {
  const numericId = Number(orderId);
  const displayId = Number.isFinite(numericId) && numericId > 0
    ? String(numericId).padStart(3, '0')
    : String(orderId);
  return `TJ-${displayId}`;
}
