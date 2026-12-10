import express from 'express';
import { pool, withTransaction } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { DEPARTMENTS, NOT_STARTED, previousDept } from '../utils/constants.js';
import { loadOrder, loadOrders } from '../utils/orders.js';
import { loadDesigns } from '../utils/designs.js';
import { baseUrl } from '../utils/files.js';
import { deductMaterialForUsage, hasMaterialUsageTrigger } from '../utils/inventory.js';

const router = express.Router();

const deptLabel = (d) => (d === 'Ready' ? 'Ready for release' : d);

// GET /api/production/orders -> every active order with the pieces in each department
router.get('/orders', requireRole('admin', 'production'), asyncHandler(async (req, res) => {
  res.json(await loadOrders(pool, {
    where: "o.status NOT IN ('Cancelled', 'Released')",
    orderBy: 'o.due_date ASC, o.order_id ASC',
    baseUrl: baseUrl(req),
  }));
}));

// GET /api/production/orders/:id -> same shape + the latest design
router.get('/orders/:id', requireRole('admin', 'production'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const order = await loadOrder(pool, id, baseUrl(req));
  if (!order) throw new HttpError(404, 'Order not found.');
  const designs = await loadDesigns(pool, { where: 'd.order_id = ?', params: [id], baseUrl: baseUrl(req) });
  order.design = designs.sort((a, b) => b.version_no - a.version_no)[0] || null;
  res.json(order);
}));

// POST /api/production/orders/:id/transfer   { to, qty, materials: [{ material_id, qty_used }] }
//
//  - Only production staff can record a transfer (admin and staff are view-only).
//  - The previous department is deducted automatically, so a piece is never counted twice.
//    (Cutting is fed by "Not started".)
//  - You cannot receive more pieces than the previous department has.
//  - Nothing moves until the latest design has been approved by the customer.
//  - Materials used are taken off the stock (trigger trg_material_usage_ai does the subtraction).
//  - When every piece is "Ready", the order becomes Completed and the customer gets a notice.
router.post('/orders/:id/transfer', requireRole('production'), asyncHandler(async (req, res) => {
  const orderId = Number(req.params.id);
  const to = req.body?.to;
  const pcs = Number(req.body?.qty);

  if (!DEPARTMENTS.includes(to)) throw new HttpError(400, 'Choose a receiving department.');
  if (!Number.isInteger(pcs) || pcs <= 0) throw new HttpError(400, 'Enter a whole number of pieces greater than 0.');

  // merge duplicate material rows and drop empty ones
  const used = new Map();
  for (const m of Array.isArray(req.body?.materials) ? req.body.materials : []) {
    const id = Number(m.material_id);
    const qty = Number(m.qty_used);
    if (id && qty > 0) used.set(id, (used.get(id) || 0) + qty);
  }

  const result = await withTransaction(async (conn) => {
    const [[o]] = await conn.query('SELECT order_id, customer_id, status FROM customer_order WHERE order_id = ? FOR UPDATE', [orderId]);
    if (!o) throw new HttpError(404, 'Order not found.');
    if (['Cancelled', 'Released'].includes(o.status)) throw new HttpError(400, `This order is ${o.status.toLowerCase()}.`);

    // Production is allowed to start only after the customer has paid at least 50%.
    const [[totalRow]] = await conn.query(
      'SELECT COALESCE(SUM(subtotal), 0) AS total_amount FROM order_item WHERE order_id = ?',
      [orderId]
    );
    const [[paidRow]] = await conn.query(
      'SELECT COALESCE(SUM(amount), 0) AS paid FROM payment WHERE order_id = ?',
      [orderId]
    );
    const totalAmount = Number(totalRow.total_amount);
    const paidAmount = Number(paidRow.paid);
    if (totalAmount > 0 && paidAmount + 0.005 < totalAmount * 0.5) {
      const remainingDownPayment = totalAmount * 0.5 - paidAmount;
      throw new HttpError(400, `Production cannot continue until at least 50% is paid. ₱${remainingDownPayment.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} more is required.`);
    }

    // design approval gate
    const [[latest]] = await conn.query(
      'SELECT version_no, approval_status FROM design WHERE order_id = ? ORDER BY version_no DESC LIMIT 1',
      [orderId]
    );
    if (!latest) throw new HttpError(400, 'No layout has been uploaded yet. Upload a design and get the customer approval first.');
    if (latest.approval_status !== 'Approved') {
      throw new HttpError(400, `Design v${latest.version_no} is "${latest.approval_status}". Production cannot continue until the customer approves it.`);
    }

    // current pieces per department (make sure a row exists for each, then lock them)
    await conn.query(
      `INSERT IGNORE INTO order_dept_qty (order_id, dept, pieces) VALUES ${DEPARTMENTS.map(() => '(?, ?, 0)').join(', ')}`,
      DEPARTMENTS.flatMap((d) => [orderId, d])
    );
    const [deptRows] = await conn.query('SELECT dept, pieces FROM order_dept_qty WHERE order_id = ? FOR UPDATE', [orderId]);
    const dept = Object.fromEntries(DEPARTMENTS.map((d) => [d, 0]));
    for (const r of deptRows) dept[r.dept] = Number(r.pieces);

    const [[t]] = await conn.query('SELECT COALESCE(SUM(quantity), 0) AS total FROM order_item WHERE order_id = ?', [orderId]);
    const total = Number(t.total);
    const inDepartments = DEPARTMENTS.reduce((n, d) => n + dept[d], 0);

    const from = previousDept(to); // null = "Not started"
    const available = from ? dept[from] : Math.max(total - inDepartments, 0);
    if (pcs > available) throw new HttpError(400, `Only ${available} pcs available in ${from ? deptLabel(from) : NOT_STARTED}.`);

    // Materials: validate stock, record usage, and return low-stock names.
    // MySQL triggers may not exist on a newly provisioned database, so the
    // transaction also deducts stock directly when the trigger is absent.
    const lowStock = [];
    const usageTriggerExists = await hasMaterialUsageTrigger(conn);
    for (const [materialId, qty] of used) {
      const [[mat]] = await conn.query('SELECT material_name, unit, qty_on_hand FROM material WHERE material_id = ? FOR UPDATE', [materialId]);
      if (!mat) throw new HttpError(400, 'Choose a material.');
      if (qty > Number(mat.qty_on_hand)) throw new HttpError(400, `Not enough ${mat.material_name}. Only ${Number(mat.qty_on_hand)} ${mat.unit} on hand.`);
    }
    for (const [materialId, qty] of used) {
      await conn.query(
        'INSERT INTO material_usage (order_id, material_id, qty_used) VALUES (?, ?, ?)',
        [orderId, materialId, qty]
      );
      await deductMaterialForUsage(conn, materialId, qty, usageTriggerExists);
    }

    // move the pieces: both departments change together
    if (from) await conn.query('UPDATE order_dept_qty SET pieces = pieces - ? WHERE order_id = ? AND dept = ?', [pcs, orderId, from]);
    await conn.query('UPDATE order_dept_qty SET pieces = pieces + ? WHERE order_id = ? AND dept = ?', [pcs, orderId, to]);
    await conn.query(
      'INSERT INTO production_transfer (order_id, from_dept, to_dept, pieces, transferred_by) VALUES (?, ?, ?, ?, ?)',
      [orderId, from, to, pcs, req.user.user_id]
    );
    dept[to] += pcs;
    if (from) dept[from] -= pcs;

    // the order status follows the pieces
    if (dept.Ready === total) {
      await conn.query("UPDATE customer_order SET status = 'Completed' WHERE order_id = ?", [orderId]);
      await conn.query('INSERT INTO notification (customer_id, order_id, message) VALUES (?, ?, ?)', [
        o.customer_id,
        orderId,
        `Your order TJ-${String(orderId % 1000).padStart(3, '0')} is ready for pickup.`,
      ]);
    } else if (o.status === 'Pending') {
      await conn.query("UPDATE customer_order SET status = 'In Progress' WHERE order_id = ?", [orderId]);
    }

    return { ok: true, from: from || NOT_STARTED, to, qty: pcs, low_stock: lowStock };
  });

  res.json(result);
}));

export default router;
