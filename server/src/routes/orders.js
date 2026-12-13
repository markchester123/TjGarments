import express from 'express';
import { pool, withTransaction } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { clean, formatPeso } from '../utils/format.js';
import { ORDER_CHANNELS, PAYMENT_TERMS, PAYMENT_METHODS } from '../utils/constants.js';
import { loadOrder, loadOrders } from '../utils/orders.js';
import { loadDesigns } from '../utils/designs.js';
import { baseUrl, checkUpload, randomTag, removeUpload, safeFileName, saveUpload, uploadMemory } from '../utils/files.js';
import { put, del } from '@vercel/blob';

const router = express.Router();

// A customer may only see and change their own orders; a missing/foreign order looks like "not found".
function assertOwnOrder(user, order) {
  if (!order || (user.role === 'customer' && order.customer_id !== user.customer_id)) {
    throw new HttpError(404, 'Order not found.');
  }
}

// GET /api/orders?customer_id=1&active=true
router.get('/', requireRole('admin', 'staff', 'production', 'customer'), asyncHandler(async (req, res) => {
  const where = [];
  const params = [];
  if (req.user.role === 'customer') {
    where.push('o.customer_id = ?');
    params.push(req.user.customer_id); // always their own, whatever the query says
  } else if (req.query.customer_id) {
    where.push('o.customer_id = ?');
    params.push(Number(req.query.customer_id));
  }
  const active = req.query.active === 'true';
  if (active) where.push("o.status NOT IN ('Cancelled', 'Released')");

  res.json(await loadOrders(pool, {
    where: where.join(' AND ') || '1=1',
    params,
    orderBy: active ? 'o.due_date ASC, o.order_id ASC' : 'o.order_id DESC',
    baseUrl: baseUrl(req),
  }));
}));

// GET /api/orders/:id  (the order + its payments and designs)
router.get('/:id', requireRole('admin', 'staff', 'production', 'customer'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const order = await loadOrder(pool, id, baseUrl(req));
  assertOwnOrder(req.user, order);

  const [[reference]] = await pool.query('SELECT reference_file FROM customer_order WHERE order_id = ?', [id]);
  if (reference?.reference_file) {
    const [[existing]] = await pool.query('SELECT design_id FROM design WHERE order_id = ? AND file_path = ? LIMIT 1', [id, reference.reference_file]);
    if (!existing) {
      const [[latest]] = await pool.query('SELECT COALESCE(MAX(version_no), 0) + 1 AS next_version FROM design WHERE order_id = ?', [id]);
      await pool.query(
        "INSERT INTO design (order_id, uploaded_by, file_path, version_no, approval_status, approved_date) SELECT ?, created_by, ?, ?, 'Approved', CURDATE() FROM customer_order WHERE order_id = ?",
        [id, reference.reference_file, latest.next_version, id]
      );
    }
  }

  const [payments] = await pool.query(
    'SELECT payment_id, order_id, recorded_by, payment_date, amount, method, reference_no FROM payment WHERE order_id = ? ORDER BY payment_id',
    [id]
  );
  order.payments = payments.map((p) => ({ ...p, amount: Number(p.amount) }));
  order.designs = await loadDesigns(pool, { where: 'd.order_id = ?', params: [id], baseUrl: baseUrl(req) });
  res.json(order);
}));

// POST /api/orders
// { customer_id, order_channel, payment_terms, po_number, due_date, notes,
//   items: [{ product_id, quantity, sizes: [{ size_label, quantity }] }], down_payment, payment_method }
// Prices are NOT taken from the client: the database trigger `trg_order_item_bi` looks them up in
// price_list (by product and quantity tier) and keeps customer_order.total_amount in sync.
router.post('/', requireRole('admin', 'staff', 'customer'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const isCustomer = req.user.role === 'customer';

  const customer_id = isCustomer ? req.user.customer_id : Number(b.customer_id);
  if (!customer_id) throw new HttpError(400, 'Please choose a customer.');
  if (!Array.isArray(b.items) || b.items.length === 0) throw new HttpError(400, 'Add at least one product.');

  const due_date = String(b.due_date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due_date)) throw new HttpError(400, 'Please set a due date.');

  // Customers ordering online can't pick the channel/terms or claim a payment.
  const order_channel = isCustomer ? 'Online' : ORDER_CHANNELS.includes(b.order_channel) ? b.order_channel : 'Walk-in';
  const payment_terms = isCustomer ? 'Cash' : PAYMENT_TERMS.includes(b.payment_terms) ? b.payment_terms : 'Cash';
  const down = isCustomer ? 0 : Number(b.down_payment) || 0;
  if (!isCustomer && (!Number.isFinite(down) || down < 0)) {
    throw new HttpError(400, 'The amount paid cannot be negative.');
  }
  const payment_method = PAYMENT_METHODS.includes(b.payment_method) ? b.payment_method : 'Cash';

  const items = b.items.map((it) => {
    const product_id = Number(it.product_id);
    const quantity = Number(it.quantity);
    if (!Number.isInteger(product_id) || product_id <= 0) throw new HttpError(400, 'Choose a product for every row.');
    if (!Number.isInteger(quantity) || quantity <= 0) throw new HttpError(400, 'Enter a whole number of pieces for every product.');
    const sizes = (Array.isArray(it.sizes) ? it.sizes : [])
      .map((s) => ({ size_label: clean(s.size_label, 30), quantity: Number(s.quantity) }))
      .filter((s) => s.size_label && s.quantity > 0);
    if (sizes.some((s) => !Number.isInteger(s.quantity))) throw new HttpError(400, 'Size quantities must be whole numbers.');
    if (sizes.length > 0 && sizes.reduce((n, s) => n + s.quantity, 0) !== quantity) {
      throw new HttpError(400, 'The sizes must add up to the number of pieces.');
    }
    return { product_id, quantity, sizes };
  });

  const order_id = await withTransaction(async (conn) => {
    const [[cust]] = await conn.query('SELECT customer_id FROM customers WHERE customer_id = ?', [customer_id]);
    if (!cust) throw new HttpError(400, 'Customer not found.');

    const [o] = await conn.query(
      `INSERT INTO customer_order (customer_id, created_by, order_channel, payment_terms, po_number, due_date, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [customer_id, req.user.user_id, order_channel, payment_terms, clean(b.po_number, 50), due_date, clean(b.notes, 500)]
    );

    for (const it of items) {
      const [[product]] = await conn.query('SELECT product_id FROM product WHERE product_id = ? AND is_active = 1', [it.product_id]);
      if (!product) throw new HttpError(400, 'One of the products is no longer available.');

      const [tiers] = await conn.query(
        'SELECT unit_price FROM price_list WHERE product_id = ? AND min_qty <= ? ORDER BY min_qty DESC LIMIT 1',
        [it.product_id, it.quantity]
      );
      if (tiers.length === 0) throw new HttpError(400, 'No price is configured for one of the products.');
      const unitPrice = Number(tiers[0].unit_price);
      const subtotal = unitPrice * it.quantity;

      const [i] = await conn.query(
        'INSERT INTO order_item (order_id, product_id, quantity, unit_price, subtotal) VALUES (?, ?, ?, ?, ?)',
        [o.insertId, it.product_id, it.quantity, unitPrice, subtotal]
      );
      for (const s of it.sizes) {
        await conn.query('INSERT INTO item_size (item_id, size_label, quantity) VALUES (?, ?, ?)', [i.insertId, s.size_label, s.quantity]);
      }
    }

    if (down > 0) {
      const [[t]] = await conn.query(
        'SELECT COALESCE(SUM(subtotal), 0) AS total_amount FROM order_item WHERE order_id = ?',
        [o.insertId]
      );
      if (down > Number(t.total_amount)) throw new HttpError(400, 'The down payment is more than the order total.');
      await conn.query(
        'INSERT INTO payment (order_id, recorded_by, payment_date, amount, method) VALUES (?, ?, CURDATE(), ?, ?)',
        [o.insertId, req.user.user_id, down, payment_method]
      );
    }

    return o.insertId;
  });

  res.status(201).json({ order_id });
}));

// POST /api/orders/:id/reference-file   (multipart: file)
// The picture/file a customer or staff member attaches as the design reference.
router.post('/:id/reference-file', requireRole('admin', 'staff', 'customer'), uploadMemory.single('file'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const file = checkUpload(req.file, 'Choose a file to upload.');

  const [[o]] = await pool.query('SELECT order_id, customer_id, reference_file FROM customer_order WHERE order_id = ?', [id]);
  assertOwnOrder(req.user, o);

  const name = `order${id}_${randomTag()}_${safeFileName(file.originalname)}`;
  let rel;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`references/${name}`, file.buffer, {
      access: 'public',
      addRandomSuffix: false,
      contentType: file.mimetype,
    });
    rel = blob.url;
  } else {
    rel = await saveUpload('references', name, file.buffer);
  }
  try {
    await withTransaction(async (conn) => {
      await conn.query('UPDATE customer_order SET reference_file = ? WHERE order_id = ?', [rel, id]);

      const [[latest]] = await conn.query(
        'SELECT COALESCE(MAX(version_no), 0) + 1 AS next_version FROM design WHERE order_id = ?',
        [id]
      );
      await conn.query(
        "INSERT INTO design (order_id, uploaded_by, file_path, version_no, approval_status, approved_date) VALUES (?, ?, ?, ?, 'Approved', CURDATE())",
        [id, req.user.user_id, rel, latest.next_version]
      );
    });
  } catch (err) {
    if (process.env.BLOB_READ_WRITE_TOKEN) await del(rel);
    else await removeUpload(rel);
    throw err;
  }
  // Keep prior versions intact; the new reference becomes the latest approved layout.
  res.json({ ok: true });
}));

// PATCH /api/orders/:id/cancel  (only while the order is still Pending, i.e. production has not started)
router.patch('/:id/cancel', requireRole('admin', 'staff', 'customer'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  await withTransaction(async (conn) => {
    const [[o]] = await conn.query('SELECT order_id, customer_id, status FROM customer_order WHERE order_id = ? FOR UPDATE', [id]);
    assertOwnOrder(req.user, o);
    if (['Cancelled', 'Released'].includes(o.status)) throw new HttpError(400, `This order is already ${o.status.toLowerCase()}.`);
    if (o.status !== 'Pending') throw new HttpError(400, 'This order has already started production and can no longer be cancelled.');
    await conn.query("UPDATE customer_order SET status = 'Cancelled' WHERE order_id = ?", [id]);
  });
  res.json({ ok: true });
}));

// PATCH /api/orders/:id/release  (only when the order is Ready AND fully paid)
router.patch('/:id/release', requireRole('admin', 'staff'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  await withTransaction(async (conn) => {
    const [[o]] = await conn.query('SELECT order_id, status FROM customer_order WHERE order_id = ? FOR UPDATE', [id]);
    if (!o) throw new HttpError(404, 'Order not found.');
    if (o.status !== 'Completed') throw new HttpError(400, 'Only orders that are Ready can be released.');

    const [[t]] = await conn.query(
      `SELECT COALESCE((SELECT SUM(subtotal) FROM order_item WHERE order_id = o.order_id), 0) AS total_amount,
              COALESCE((SELECT SUM(amount) FROM payment WHERE order_id = o.order_id), 0) AS paid
         FROM customer_order o WHERE o.order_id = ?`,
      [id]
    );
    const total = Number(t.total_amount);
    const paid = Number(t.paid);
    const balance = Math.max(total - paid, 0);
    if (!(total > 0 && balance <= 0)) {
      throw new HttpError(400, `This order is ${paid > 0 ? 'only partially paid' : 'not paid'}. Settle the remaining balance (${formatPeso(balance)}) before releasing it.`);
    }
    await conn.query("UPDATE customer_order SET status = 'Released' WHERE order_id = ?", [id]);
  });
  res.json({ ok: true });
}));

export default router;
