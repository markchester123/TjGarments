import http, { USE_MOCK } from './axios';
import { db, delay, fail } from './mockData';
import { enrichOrder } from './mockHelpers';
import { DEPARTMENTS } from '../utils/constants';
import { deptLabel, emptyDept, previousDept, sumDept, NOT_STARTED } from '../utils/production';
import { orderCode } from '../utils/orderCode';

const activeOrders = () =>
  db.orders
    .filter((o) => !['Cancelled', 'Released'].includes(o.status))
    .map(enrichOrder)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));

// GET /api/orders?active=true  ->  every order that is not Cancelled / Released
// (used by the Designs page to choose which order a layout belongs to)
export async function getActiveOrders() {
  if (USE_MOCK) return delay(activeOrders());
  return http.get('/orders', { params: { active: true } }).then((r) => r.data);
}

// GET /api/production/orders
// Active orders with the number of pieces currently in each department:
//   { order_id, customer_name, item_summary, total_qty, due_date,
//     dept: { Cutting, Printing, Sewing, Finishing, Ready }, not_started }
export async function getProductionOrders() {
  if (USE_MOCK) return delay(activeOrders());
  return http.get('/production/orders').then((r) => r.data);
}

// GET /api/production/orders/:id   (same shape + the latest design)
export async function getProductionOrder(id) {
  if (USE_MOCK) {
    const o = db.orders.find((x) => x.order_id === Number(id));
    if (!o) return fail('Order not found.');
    const enriched = enrichOrder(o);
    enriched.design = db.designs.filter((d) => d.order_id === o.order_id).sort((a, b) => b.version_no - a.version_no)[0] || null;
    return delay(enriched);
  }
  return http.get(`/production/orders/${id}`).then((r) => r.data);
}

// POST /api/production/orders/:id/transfer
// body: { to, qty, materials: [{ material_id, qty_used }] }
//
// Business rules (done on the server in the real system):
//  - ONLY production staff may record a transfer (admin and staff are view-only).
//  - The previous department is deducted automatically, so nothing is counted twice.
//    (Cutting is fed by "Not started".)
//  - You cannot receive more pieces than the previous department has.
//  - Feature 4: nothing moves until the latest design is Approved by the customer.
//  - Feature 5: materials used are deducted from stock automatically.
//  - Feature 3: when every piece is "Ready", the order becomes Completed and the customer is notified.
export async function transferPieces(orderId, { to, qty, materials = [], updated_by }) {
  if (USE_MOCK) {
    const user = db.users.find((u) => u.user_id === updated_by);
    if (!user || user.role !== 'production') return fail('Only production staff can update production.');

    const o = db.orders.find((x) => x.order_id === Number(orderId));
    if (!o) return fail('Order not found.');
    if (['Cancelled', 'Released'].includes(o.status)) return fail(`This order is ${o.status.toLowerCase()}.`);
    if (!DEPARTMENTS.includes(to)) return fail('Choose a receiving department.');

    const pcs = Number(qty);
    if (!Number.isInteger(pcs) || pcs <= 0) return fail('Enter a whole number of pieces greater than 0.');

    // Design approval gate
    const latest = db.designs.filter((d) => d.order_id === o.order_id).sort((a, b) => b.version_no - a.version_no)[0];
    if (!latest) return fail('No layout has been uploaded yet. Upload a design and get the customer approval first.');
    if (latest.approval_status !== 'Approved') {
      return fail(`Design v${latest.version_no} is "${latest.approval_status}". Production cannot continue until the customer approves it.`);
    }

    // Both departments are updated together
    const total = o.items.reduce((s, it) => s + it.quantity, 0);
    const dept = { ...emptyDept(), ...(o.dept || {}) };
    const from = previousDept(to); // null = "Not started"
    const available = from ? dept[from] : Math.max(total - sumDept(dept), 0);
    if (pcs > available) return fail(`Only ${available} pcs available in ${from ? deptLabel(from) : NOT_STARTED}.`);

    // Stock deduction
    for (const m of materials) {
      const mat = db.materials.find((x) => x.material_id === Number(m.material_id));
      if (mat && Number(m.qty_used) > mat.qty_on_hand) {
        return fail(`Not enough ${mat.material_name}. Only ${mat.qty_on_hand} ${mat.unit} on hand.`);
      }
    }
    const lowStock = [];
    for (const m of materials) {
      const mat = db.materials.find((x) => x.material_id === Number(m.material_id));
      const used = Number(m.qty_used);
      if (!mat || !(used > 0)) continue;
      mat.qty_on_hand -= used;
      db.materialUsage.push({ usage_id: Date.now() + Math.random(), order_id: o.order_id, material_id: mat.material_id, qty_used: used, usage_date: new Date().toISOString().slice(0, 10) });
      if (mat.qty_on_hand <= mat.reorder_level) lowStock.push(mat.material_name);
    }

    if (from) dept[from] -= pcs;
    dept[to] += pcs;
    o.dept = dept;

    // The order status follows the pieces
    if (dept.Ready === total) {
      o.status = 'Completed';
      db.notifications.push({
        id: Date.now(),
        customer_id: o.customer_id,
        order_id: o.order_id,
        message: `Your order ${orderCode(o.order_id)} is ready for pickup.`,
        created: new Date().toISOString(),
      });
    } else if (o.status === 'Pending') {
      o.status = 'In Progress';
    }

    return delay({ ok: true, from: from || NOT_STARTED, to, qty: pcs, low_stock: lowStock });
  }
  return http.post(`/production/orders/${orderId}/transfer`, { to, qty, materials }).then((r) => r.data);
}

// GET /api/notifications?customer_id=1   (feature 3)
export async function getNotifications(customer_id) {
  if (USE_MOCK) {
    return delay(db.notifications.filter((n) => n.customer_id === customer_id).reverse());
  }
  return http.get('/notifications', { params: { customer_id } }).then((r) => r.data);
}
