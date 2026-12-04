import express from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db.js';
import { requireRole } from '../middleware/auth.js';
import { HttpError, asyncHandler } from '../utils/http.js';
import { clean } from '../utils/format.js';
import { toDbRole } from '../utils/roles.js';
import { USER_SQL, publicUser } from './auth.js';

const router = express.Router();
router.use(requireRole('admin'));

// GET /api/users
router.get('/', asyncHandler(async (req, res) => {
  const [rows] = await pool.query(`${USER_SQL} ORDER BY u.user_id`);
  res.json(rows.map(publicUser));
}));

// GET /api/users/departments -> names for the "production staff department" dropdown
// (Front Desk is where Staff work, so it is not offered for production staff)
router.get('/departments', asyncHandler(async (req, res) => {
  const [rows] = await pool.query("SELECT department_name FROM department WHERE department_name <> 'Front Desk' ORDER BY department_id");
  res.json(rows.map((r) => r.department_name));
}));

// POST /api/users  { firstname, lastname, username, password, role, department }
// The admin creates Staff / Production Staff / Admin accounts (customers register themselves).
router.post('/', asyncHandler(async (req, res) => {
  const b = req.body || {};
  const username = clean(b.username, 50);
  const password = String(b.password || '');
  if (!username || !password) throw new HttpError(400, 'Username and password are required.');
  if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');
  const firstname = clean(b.firstname, 50);
  if (!firstname) throw new HttpError(400, 'First name is required.');

  if (!['admin', 'staff', 'production'].includes(b.role)) throw new HttpError(400, 'Choose a role.');
  const role = toDbRole(b.role);

  let department_id = null;
  if (b.role === 'production' && b.department) {
    const [[d]] = await pool.query('SELECT department_id FROM department WHERE department_name = ?', [String(b.department)]);
    if (!d) throw new HttpError(400, 'Unknown department.');
    department_id = d.department_id;
  }

  const hash = await bcrypt.hash(password, 10);
  let id;
  try {
    const [r] = await pool.query(
      'INSERT INTO users (department_id, firstname, lastname, username, password, role) VALUES (?, ?, ?, ?, ?, ?)',
      [department_id, firstname, clean(b.lastname, 50) || '', username, hash, role]
    );
    id = r.insertId;
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Username is already taken.');
    throw err;
  }
  const [rows] = await pool.query(`${USER_SQL} WHERE u.user_id = ?`, [id]);
  res.status(201).json(publicUser(rows[0]));
}));

// PATCH /api/users/:id/active  { is_active }
router.patch('/:id/active', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const is_active = Boolean(req.body?.is_active);
  if (id === req.user.user_id && !is_active) throw new HttpError(400, 'You cannot disable your own account.');

  const [[u]] = await pool.query('SELECT user_id FROM users WHERE user_id = ?', [id]);
  if (!u) throw new HttpError(404, 'User not found.');
  await pool.query('UPDATE users SET is_active = ? WHERE user_id = ?', [is_active ? 1 : 0, id]);
  res.json({ ok: true });
}));

// PATCH /api/users/:id/profile  { firstname, lastname, username, password }
router.patch('/:id/profile', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  const firstname = clean(req.body?.firstname, 50);
  const lastname = clean(req.body?.lastname, 50) || '';
  const username = clean(req.body?.username, 50);
  const password = String(req.body?.password || '').trim();

  if (!firstname) throw new HttpError(400, 'First name is required.');
  if (!username) throw new HttpError(400, 'Username is required.');
  if (password && password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters.');

  const [[exists]] = await pool.query('SELECT user_id FROM users WHERE user_id = ?', [id]);
  if (!exists) throw new HttpError(404, 'User not found.');

  const fields = ['firstname = ?', 'lastname = ?', 'username = ?'];
  const params = [firstname, lastname, username];
  if (password) {
    fields.push('password = ?');
    params.push(await bcrypt.hash(password, 10));
  }
  params.push(id);

  try {
    await pool.query(`UPDATE users SET ${fields.join(', ')} WHERE user_id = ?`, params);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'Username is already taken.');
    throw err;
  }

  const [rows] = await pool.query(`${USER_SQL} WHERE u.user_id = ?`, [id]);
  res.json(publicUser(rows[0]));
}));

export default router;
