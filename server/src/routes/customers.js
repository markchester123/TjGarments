import express from 'express';
import bcrypt from 'bcryptjs';
import { pool, withTransaction } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { clean } from '../utils/format.js';
import { CUSTOMER_TYPES } from '../utils/constants.js';
import { loadOrders } from '../utils/orders.js';

const router = express.Router();

// GET /api/customers -> every customer with their order totals
router.get('/', requireRole('admin', 'staff'), asyncHandler(async (req, res) => {
  const [customers] = await pool.query('SELECT * FROM customers ORDER BY name');
  const orders = await loadOrders(pool, { where: "o.status <> 'Cancelled'" });

  const byCustomer = new Map();
  for (const o of orders) {
    if (!byCustomer.has(o.customer_id)) byCustomer.set(o.customer_id, []);
    byCustomer.get(o.customer_id).push(o);
  }
  res.json(customers.map((c) => {
    const list = byCustomer.get(c.customer_id) || [];
    const balance = list.reduce((s, o) => s + o.balance, 0);
    return {
      ...c,
      orders: list.length,
      pieces: list.reduce((s, o) => s + o.total_qty, 0),
      total_billed: list.reduce((s, o) => s + o.total_amount, 0),
      paid: list.reduce((s, o) => s + o.paid, 0),
      balance,
      account: list.length === 0 ? '—' : balance > 0 ? 'Has balance' : 'Fully paid',
    };
  }));
}));

// GET /api/customers/:id   (customers can only read their own record)
router.get('/:id', requireRole('admin', 'staff', 'customer'), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (req.user.role === 'customer' && id !== req.user.customer_id) throw new HttpError(404, 'Customer not found.');
  const [rows] = await pool.query('SELECT * FROM customers WHERE customer_id = ?', [id]);
  if (!rows[0]) throw new HttpError(404, 'Customer not found.');
  res.json(rows[0]);
}));

// POST /api/customers
router.post('/', requireRole('admin', 'staff'), asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = clean(b.name, 100);
  const username = clean(b.username, 50);
  const password = String(b.password || '');
  if (!name) throw new HttpError(400, 'Customer name is required.');
  if (!username) throw new HttpError(400, 'Username is required.');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
  const customer_type = CUSTOMER_TYPES.includes(b.customer_type) ? b.customer_type : 'Private';
  const passwordHash = await bcrypt.hash(password, 10);

  let customerId;
  try {
    customerId = await withTransaction(async (conn) => {
      const [customer] = await conn.query(
        'INSERT INTO customers (name, customer_type, address, contact_no, fb_name, email) VALUES (?, ?, ?, ?, ?, ?)',
        [name, customer_type, clean(b.address, 150), clean(b.contact_no, 20), clean(b.fb_name, 100), clean(b.email, 100)]
      );
      await conn.query(
        "INSERT INTO users (customer_id, firstname, lastname, username, password, role) VALUES (?, ?, '', ?, ?, 'Customer')",
        [customer.insertId, clean(name, 50), username, passwordHash]
      );
      return customer.insertId;
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Username is already taken.');
    throw err;
  }

  const [rows] = await pool.query('SELECT * FROM customers WHERE customer_id = ?', [customerId]);
  res.status(201).json(rows[0]);
}));

export default router;
