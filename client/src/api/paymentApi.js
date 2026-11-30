import http, { USE_MOCK } from './axios';
import { db, delay, fail, nextId } from './mockData';
import { enrichOrder } from './mockHelpers';
import { todayISO } from '../utils/dateHelpers';

// GET /api/payments  ->  payments with order_id + customer_name
export async function getPayments() {
  if (USE_MOCK) {
    const out = db.payments
      .map((p) => {
        const o = db.orders.find((x) => x.order_id === p.order_id);
        const c = db.customers.find((x) => x.customer_id === o?.customer_id);
        const rec = db.users.find((u) => u.user_id === p.recorded_by);
        return { ...p, customer_name: c?.name || '—', recorded_by_name: rec ? `${rec.firstname} ${rec.lastname}` : '—' };
      })
      .sort((a, b) => b.payment_id - a.payment_id);
    return delay(out);
  }
  return http.get('/payments').then((r) => r.data);
}

// POST /api/payments  { order_id, recorded_by, payment_date, amount, method, reference_no }
export async function recordPayment(data) {
  if (USE_MOCK) {
    const order = db.orders.find((o) => o.order_id === Number(data.order_id));
    if (!order) return fail('Choose an order.');
    const amount = Number(data.amount);
    if (!(amount > 0)) return fail('Amount must be greater than 0.');
    const { balance } = enrichOrder(order);
    if (amount > balance) return fail(`Amount is more than the remaining balance (₱${balance.toLocaleString()}).`);
    db.payments.push({
      payment_id: nextId('payment'),
      order_id: order.order_id,
      recorded_by: data.recorded_by,
      payment_date: data.payment_date || todayISO(),
      amount,
      method: data.method || 'Cash',
      reference_no: data.reference_no || '',
    });
    return delay({ ok: true });
  }
  return http.post('/payments', data).then((r) => r.data);
}
