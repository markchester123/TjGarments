const DAY = 24 * 60 * 60 * 1000;
export const DUE_SOON_DAYS = 3;

// Whole days from today until "YYYY-MM-DD" (negative = in the past)
export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = String(dateStr).slice(0, 10).split('-').map(Number);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((new Date(y, m - 1, d) - today) / DAY);
}

// Same rule as the React app: "overdue" | "soon" | "ok"
export function dueState(order) {
  if (!order || ['Completed', 'Released', 'Cancelled'].includes(order.status)) return 'ok';
  const d = daysUntil(order.due_date);
  if (d === null) return 'ok';
  if (d < 0) return 'overdue';
  if (d <= DUE_SOON_DAYS) return 'soon';
  return 'ok';
}
