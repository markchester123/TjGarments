import { LEAD_TIME_DAYS, DUE_SOON_DAYS } from './constants';

const DAY = 24 * 60 * 60 * 1000;

// Returns a YYYY-MM-DD string for "today + n days"
export function daysFromNow(n = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function toISODate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function todayISO() {
  return daysFromNow(0);
}

// Whole days between today and a date (negative = in the past)
export function daysUntil(dateStr) {
  if (!dateStr) return null;
  const target = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today) / DAY);
}

// "Nov 22" style label
export function formatShortDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
  });
}

// "Nov 22, 2026" style label
export function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

// Feature 2: warn when the requested due date is shorter than the normal lead time.
// Returns a message string, or null when the date is fine.
export function leadTimeWarning(dueDate, orderDate = todayISO()) {
  if (!dueDate) return null;
  const days = Math.round(
    (new Date(dueDate + 'T00:00:00') - new Date(orderDate + 'T00:00:00')) / DAY
  );
  if (days < 0) return 'The due date is already in the past.';
  if (days < LEAD_TIME_DAYS) {
    return `Only ${days} day(s) from order date. The normal lead time is 2–3 weeks (${LEAD_TIME_DAYS}+ days). This deadline may not be possible.`;
  }
  return null;
}

// Feature 2: "overdue" | "soon" | "ok" for an order, used to turn rows red on dashboard/production
export function dueState(order) {
  if (!order || ['Completed', 'Released', 'Cancelled'].includes(order.status)) return 'ok';
  const d = daysUntil(order.due_date);
  if (d === null) return 'ok';
  if (d < 0) return 'overdue';
  if (d <= DUE_SOON_DAYS) return 'soon';
  return 'ok';
}
