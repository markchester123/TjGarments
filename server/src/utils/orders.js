import { DEPARTMENTS } from './constants.js';
import { displayFileName, mimeFromName } from './files.js';

const num = (v) => Number(v) || 0;

// Which step of the progress strip an order is on (the React app's STAGES list)
function stageOf(dept, total, hasDesign) {
  if (total > 0 && dept.Ready === total) return 'Ready';
  const working = ['Cutting', 'Printing', 'Sewing', 'Finishing'].find((d) => dept[d] > 0);
  if (working) return working;
  const moved = DEPARTMENTS.reduce((n, d) => n + dept[d], 0);
  if (moved > 0) return 'Cutting'; // some pieces are done, the rest are still waiting to start
  return hasDesign ? 'Layout' : 'Pending';
}

/**
 * Loads orders together with everything the React pages need on each order:
 *   customer, items (+ sizes), pieces per department, paid / balance, payment status, stage ...
 * `db` is the pool or a transaction connection. `where` / `orderBy` are fixed SQL written in our
 * own code (never user input) - user values always go through `params`.
 */
export async function loadOrders(db, { where = '1=1', params = [], orderBy = 'o.order_id DESC', baseUrl = '' } = {}) {
  const [rows] = await db.query(
    `SELECT o.*,
            c.name AS c_name, c.customer_type AS c_type, c.address AS c_address,
            c.contact_no AS c_contact, c.fb_name AS c_fb, c.email AS c_email
       FROM customer_order o
       JOIN customers c ON c.customer_id = o.customer_id
      WHERE ${where}
      ORDER BY ${orderBy}`,
    params
  );
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.order_id);
  const [items] = await db.query(
    `SELECT i.item_id, i.order_id, i.product_id, i.quantity, i.unit_price, i.subtotal, p.product_name
       FROM order_item i JOIN product p ON p.product_id = i.product_id
      WHERE i.order_id IN (?) ORDER BY i.item_id`,
    [ids]
  );
  const itemIds = items.map((i) => i.item_id);
  const [sizes] = itemIds.length
    ? await db.query('SELECT item_id, size_label, quantity FROM item_size WHERE item_id IN (?) ORDER BY size_id', [itemIds])
    : [[]];
  const [deptRows] = await db.query('SELECT order_id, dept, pieces FROM order_dept_qty WHERE order_id IN (?)', [ids]);
  const [paidRows] = await db.query('SELECT order_id, SUM(amount) AS paid FROM payment WHERE order_id IN (?) GROUP BY order_id', [ids]);
  const [designRows] = await db.query('SELECT DISTINCT order_id FROM design WHERE order_id IN (?)', [ids]);

  const sizesByItem = new Map();
  for (const s of sizes) {
    if (!sizesByItem.has(s.item_id)) sizesByItem.set(s.item_id, []);
    sizesByItem.get(s.item_id).push({ size_label: s.size_label, quantity: num(s.quantity) });
  }
  const itemsByOrder = new Map();
  for (const i of items) {
    if (!itemsByOrder.has(i.order_id)) itemsByOrder.set(i.order_id, []);
    itemsByOrder.get(i.order_id).push({
      item_id: i.item_id,
      product_id: i.product_id,
      product_name: i.product_name,
      quantity: num(i.quantity),
      unit_price: num(i.unit_price),
      subtotal: num(i.subtotal),
      sizes: sizesByItem.get(i.item_id) || [],
    });
  }
  const deptByOrder = new Map();
  for (const d of deptRows) {
    if (!deptByOrder.has(d.order_id)) deptByOrder.set(d.order_id, {});
    deptByOrder.get(d.order_id)[d.dept] = num(d.pieces);
  }
  const paidByOrder = new Map(paidRows.map((p) => [p.order_id, num(p.paid)]));
  const withDesign = new Set(designRows.map((d) => d.order_id));

  return rows.map((r) => {
    const orderItems = itemsByOrder.get(r.order_id) || [];
    const total_amount = orderItems.reduce((s, i) => s + i.subtotal, 0);
    const total_qty = orderItems.reduce((s, i) => s + i.quantity, 0);
    const paid = paidByOrder.get(r.order_id) || 0;
    const balance = Math.max(total_amount - paid, 0);

    const dept = Object.fromEntries(DEPARTMENTS.map((d) => [d, deptByOrder.get(r.order_id)?.[d] || 0]));
    const inDepartments = DEPARTMENTS.reduce((n, d) => n + dept[d], 0);

    const order = {
      ...r,
      customer: {
        customer_id: r.customer_id,
        name: r.c_name,
        customer_type: r.c_type,
        address: r.c_address,
        contact_no: r.c_contact,
        fb_name: r.c_fb,
        email: r.c_email,
      },
      customer_name: r.c_name,
      items: orderItems,
      item_summary: orderItems.map((i) => i.product_name).join(', '),
      total_amount,
      total_qty,
      paid,
      balance,
      payment_status: balance <= 0 && total_amount > 0 ? 'Paid' : paid > 0 ? 'Partial' : 'Unpaid',
      dept,
      not_started: Math.max(total_qty - inDepartments, 0),
      in_production_qty: inDepartments - dept.Ready,
      stage: stageOf(dept, total_qty, withDesign.has(r.order_id)),
      // the reference file the customer attached when ordering
      reference_file: r.reference_file ? displayFileName(r.reference_file) : '',
      reference_url: r.reference_file
        ? (/^https?:\/\//i.test(r.reference_file) ? r.reference_file : `${baseUrl}/${r.reference_file}`)
        : null,
      reference_type: r.reference_file ? mimeFromName(r.reference_file) : null,
    };
    for (const k of ['c_name', 'c_type', 'c_address', 'c_contact', 'c_fb', 'c_email']) delete order[k];
    return order;
  });
}

export async function loadOrder(db, orderId, baseUrl = '') {
  const [order] = await loadOrders(db, { where: 'o.order_id = ?', params: [orderId], baseUrl });
  return order || null;
}
