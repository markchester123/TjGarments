import http, { USE_MOCK } from './axios';
import { db, delay, fail, nextId } from './mockData';
import { enrichOrder } from './mockHelpers';
import { getUnitPrice } from '../utils/pricing';
import { todayISO } from '../utils/dateHelpers';
import { formatPeso } from '../utils/formatPeso';

// GET /api/orders?customer_id=1  ->  list of orders (with customer_name, total_amount, paid, balance, payment_status)
export async function getOrders(params = {}) {
  if (USE_MOCK) {
    let list = db.orders;
    if (params.customer_id) list = list.filter((o) => o.customer_id === params.customer_id);
    const out = list.map(enrichOrder).sort((a, b) => b.order_id - a.order_id);
    return delay(out);
  }
  return http.get('/orders', { params }).then((r) => r.data);
}

// GET /api/orders/:id
export async function getOrder(id) {
  if (USE_MOCK) {
    const o = db.orders.find((x) => x.order_id === Number(id));
    if (!o) return fail('Order not found.');
    const enriched = enrichOrder(o);
    enriched.payments = db.payments.filter((p) => p.order_id === o.order_id);
    enriched.designs = db.designs.filter((d) => d.order_id === o.order_id);
    return delay(enriched);
  }
  return http.get(`/orders/${id}`).then((r) => r.data);
}

// POST /api/orders
// payload: { customer_id, created_by, order_channel, payment_terms, po_number, due_date, notes,
//            items: [{ product_id, quantity, sizes: [{ size_label, quantity }] }],
//            down_payment, payment_method }
// The server recomputes the prices (feature 1) so the client cannot cheat.
export async function createOrder(payload) {
  if (USE_MOCK) {
    if (!payload.customer_id) return fail('Please choose a customer.');
    if (!payload.items?.length) return fail('Add at least one product.');
    const order_id = nextId('order');
    const items = payload.items.map((it) => {
      const product = db.products.find((p) => p.product_id === Number(it.product_id));
      const unit_price = getUnitPrice(product, it.quantity);
      return {
        item_id: nextId('item'),
        product_id: product.product_id,
        quantity: Number(it.quantity),
        unit_price,
        subtotal: unit_price * Number(it.quantity),
        sizes: (it.sizes || []).filter((s) => Number(s.quantity) > 0),
      };
    });
    const orderTotal = items.reduce((sum, item) => sum + item.subtotal, 0);
    const downPayment = Number(payload.down_payment) || 0;
    if (downPayment < 0) return fail('The amount paid cannot be negative.');
    if (downPayment > orderTotal) return fail('The down payment is more than the order total.');

    db.orders.push({
      order_id,
      customer_id: Number(payload.customer_id),
      created_by: payload.created_by,
      order_channel: payload.order_channel || 'Walk-in',
      payment_terms: payload.payment_terms || 'Cash',
      po_number: payload.po_number || '',
      order_date: todayISO(),
      due_date: payload.due_date,
      status: 'Pending',
      stage: 'Pending',
      notes: payload.notes || '',
      reference_file: payload.reference_file || '',
      items,
    });
    if (downPayment > 0) {
      db.payments.push({
        payment_id: nextId('payment'),
        order_id,
        recorded_by: payload.created_by,
        payment_date: todayISO(),
        amount: downPayment,
        method: payload.payment_method || 'Cash',
        reference_no: '',
      });
    }
    if (payload.reference_file && typeof payload.reference_file !== 'string') {
      const ref = payload.reference_file;
      db.designs.push({
        design_id: nextId('design'),
        order_id,
        uploaded_by: payload.created_by,
        file_name: ref.name,
        file_url: typeof URL !== 'undefined' ? URL.createObjectURL(ref) : '',
        file_type: ref.type,
        version_no: 1,
        approval_status: 'Approved',
        approved_date: todayISO(),
      });
    }
    return delay({ order_id });
  }
  // The reference picture is a File, which cannot travel inside JSON: save the order first,
  // then upload the picture to it.
  const { reference_file: refFile, ...body } = payload;
  const { data } = await http.post('/orders', body);
  if (typeof File !== 'undefined' && refFile instanceof File) {
    const form = new FormData();
    form.append('file', refFile);
    try {
      await http.post(`/orders/${data.order_id}/reference-file`, form);
    } catch (err) {
      console.warn('The order was saved, but its reference file could not be uploaded:', err.message);
    }
  }
  return data;
}

// PATCH /api/orders/:id/cancel   (only while the order is still Pending, i.e. production has not started)
export async function cancelOrder(id) {
  if (USE_MOCK) {
    const o = db.orders.find((x) => x.order_id === Number(id));
    if (!o) return fail('Order not found.');
    if (['Cancelled', 'Released'].includes(o.status)) return fail(`This order is already ${o.status.toLowerCase()}.`);
    if (o.status !== 'Pending') return fail('This order has already started production and can no longer be cancelled.');
    o.status = 'Cancelled';
    return delay({ ok: true });
  }
  return http.patch(`/orders/${id}/cancel`).then((r) => r.data);
}

// PATCH /api/orders/:id/release   (only when the order is Ready AND fully paid)
export async function releaseOrder(id) {
  if (USE_MOCK) {
    const o = db.orders.find((x) => x.order_id === Number(id));
    if (!o) return fail('Order not found.');
    if (o.status !== 'Completed') return fail('Only orders that are Ready can be released.');
    const { total_amount, paid, balance } = enrichOrder(o);
    if (!(total_amount > 0 && balance <= 0)) {
      return fail(`This order is ${paid > 0 ? 'only partially paid' : 'not paid'}. Settle the remaining balance (${formatPeso(balance)}) before releasing it.`);
    }
    o.status = 'Released';
    return delay({ ok: true });
  }
  return http.patch(`/orders/${id}/release`).then((r) => r.data);
}
