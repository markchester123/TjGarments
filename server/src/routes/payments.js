import express from 'express';
import { pool, withTransaction } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { clean } from '../utils/format.js';
import { PAYMENT_METHODS } from '../utils/constants.js';

const router = express.Router();

// GET /api/payments -> every payment with its customer and who recorded it
router.get('/', requireRole('admin', 'staff'), asyncHandler(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.payment_id, p.order_id, p.recorded_by, p.payment_date, p.amount, p.method, p.reference_no,
            c.name AS customer_name,
            COALESCE(NULLIF(CONCAT_WS(' ', u.firstname, u.lastname), ''), '—') AS recorded_by_name
       FROM payment p
       JOIN customer_order o ON o.order_id = p.order_id
       JOIN customers c ON c.customer_id = o.customer_id
       LEFT JOIN users u ON u.user_id = p.recorded_by
      ORDER BY p.payment_id DESC`
  );
  res.json(rows.map((p) => ({ ...p, amount: Number(p.amount) })));
}));

// POST /api/payments  { order_id, payment_date, amount, method, reference_no }
router.post('/', requireRole('admin', 'staff'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const order_id = Number(b.order_id);
  if (!order_id) throw new HttpError(400, 'Choose an order.');
  const amount = Number(b.amount);
  if (!(amount > 0)) throw new HttpError(400, 'Amount must be greater than 0.');
  const method = PAYMENT_METHODS.includes(b.method) ? b.method : 'Cash';
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.payment_date || '')) ? b.payment_date : null;

  await withTransaction(async (conn) => {
    const [[o]] = await conn.query('SELECT order_id FROM customer_order WHERE order_id = ? FOR UPDATE', [order_id]);
    if (!o) throw new HttpError(400, 'Choose an order.');

    const [[totalRow]] = await conn.query(
      'SELECT COALESCE(SUM(subtotal), 0) AS total_amount FROM order_item WHERE order_id = ?',
      [order_id]
    );
    const [[sum]] = await conn.query('SELECT COALESCE(SUM(amount), 0) AS paid FROM payment WHERE order_id = ?', [order_id]);
    const balance = Math.max(Number(totalRow.total_amount) - Number(sum.paid), 0);
    if (amount > balance) throw new HttpError(400, `Amount is more than the remaining balance (₱${balance.toLocaleString()}).`);

    await conn.query(
      'INSERT INTO payment (order_id, recorded_by, payment_date, amount, method, reference_no) VALUES (?, ?, COALESCE(?, CURDATE()), ?, ?, ?)',
      [order_id, req.user.user_id, date, amount, method, clean(b.reference_no, 50)]
    );
  });
  res.status(201).json({ ok: true });
}));

export default router;
