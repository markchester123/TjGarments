import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { pool, withTransaction } from '../db.js';
import { config } from '../config.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { toApiRole } from '../utils/roles.js';
import { clean } from '../utils/format.js';
import { CUSTOMER_TYPES } from '../utils/constants.js';

const router = express.Router();

export const USER_SQL = `SELECT u.*, d.department_name
                           FROM users u LEFT JOIN department d ON d.department_id = u.department_id`;

// The user object sent to the React app (never includes the password)
export function publicUser(row) {
  return {
    user_id: row.user_id,
    firstname: row.firstname,
    lastname: row.lastname,
    username: row.username,
    role: toApiRole(row.role),
    department: row.department_name || null,
    customer_id: row.customer_id ?? null,
    is_active: Boolean(row.is_active),
  };
}

const signToken = (userId) => jwt.sign({ user_id: userId }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

// POST /api/auth/login  { username, password }  ->  { user, token }
router.post('/login', asyncHandler(async (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!username || !password) throw new HttpError(400, 'Enter your username and password.');

  const [rows] = await pool.query(`${USER_SQL} WHERE u.username = ?`, [username]);
  const row = rows[0];
  const ok = row ? await bcrypt.compare(password, row.password) : false;
  if (!ok) throw new HttpError(401, 'Invalid username or password.');
  if (!row.is_active) throw new HttpError(403, 'This account is disabled. Contact the admin.');

  res.json({ user: publicUser(row), token: signToken(row.user_id) });
}));

// POST /api/auth/register  (customers only)  ->  { user, token }
// Creates the customer record and the login together, or neither.
router.post('/register', asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = clean(b.name, 100);
  const firstname = clean(b.firstname, 50);
  const lastname = clean(b.lastname, 50) || '';
  const username = clean(b.username, 50);
  const password = String(b.password || '');

  if (!name) throw new HttpError(400, 'Customer or organization name is required.');
  if (!firstname) throw new HttpError(400, 'First name is required.');
  if (!username) throw new HttpError(400, 'Username is required.');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
  const customer_type = CUSTOMER_TYPES.includes(b.customer_type) ? b.customer_type : 'Private';

  const hash = await bcrypt.hash(password, 10);
  let userId;
  try {
    userId = await withTransaction(async (conn) => {
      const [c] = await conn.query(
        'INSERT INTO customers (name, customer_type, address, contact_no, fb_name, email) VALUES (?, ?, ?, ?, ?, ?)',
        [name, customer_type, clean(b.address, 150), clean(b.contact_no, 20), clean(b.fb_name, 100), clean(b.email, 100)]
      );
      const [u] = await conn.query(
        "INSERT INTO users (customer_id, firstname, lastname, username, password, role) VALUES (?, ?, ?, ?, ?, 'Customer')",
        [c.insertId, firstname, lastname, username, hash]
      );
      return u.insertId;
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Username is already taken.');
    throw err;
  }

  const [rows] = await pool.query(`${USER_SQL} WHERE u.user_id = ?`, [userId]);
  res.status(201).json({ user: publicUser(rows[0]), token: signToken(userId) });
}));

export default router;
