// Helpers that only the mock layer uses. The real backend will return these
// computed fields itself (via SQL JOINs / SUM), in the same shape.
import { db } from './mockData';
import { emptyDept, sumDept, inProductionPieces } from '../utils/production';

export function paidFor(orderId) {
  return db.payments.filter((p) => p.order_id === orderId).reduce((s, p) => s + p.amount, 0);
}

export function enrichOrder(o) {
  const customer = db.customers.find((c) => c.customer_id === o.customer_id);
  const total_amount = o.items.reduce((s, it) => s + it.subtotal, 0);
  const paid = paidFor(o.order_id);
  const balance = Math.max(total_amount - paid, 0);
  const total_qty = o.items.reduce((s, it) => s + it.quantity, 0);
  const items = o.items.map((it) => ({
    ...it,
    product_name: db.products.find((p) => p.product_id === it.product_id)?.product_name || 'Unknown',
  }));
  // pieces per production department (+ the ones that have not started yet)
  const dept = { ...emptyDept(), ...(o.dept || {}) };
  const referenceFile = o.reference_file;
  const referenceName = typeof referenceFile === 'string' ? referenceFile : referenceFile?.name || '';
  const referenceUrl = typeof referenceFile === 'string'
    ? ''
    : (referenceFile && typeof URL !== 'undefined' ? URL.createObjectURL(referenceFile) : '');
  return {
    ...o,
    dept,
    not_started: Math.max(total_qty - sumDept(dept), 0),
    in_production_qty: inProductionPieces(dept),
    items,
    customer_name: customer?.name || 'Unknown',
    customer,
    total_amount,
    paid,
    balance,
    total_qty,
    item_summary: items.map((i) => i.product_name).join(', '),
    payment_status: balance <= 0 && total_amount > 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid',
    reference_name: referenceName,
    reference_url: referenceUrl,
  };
}

